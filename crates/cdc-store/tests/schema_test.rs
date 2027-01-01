//! Las pruebas del esquema: la versión, el rechazo del almacén más nuevo y
//! las migraciones.

use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};

use cdc_crypto::device_key::ClaveAparato;
use cdc_store::memory::MemoryStore;
use cdc_store::migrations::{aplicar_migraciones, migraciones, Migracion};
use cdc_store::schema::{comprobar_version, VersionDelAlmacen, SCHEMA_VERSION};
use cdc_store::sqlite::SqliteStore;
use cdc_store::Store;
use rusqlite::Connection;
use uuid::Uuid;

/// Una ruta temporal con un id único (el fichero se borra al acabar).
fn ruta_temporal() -> PathBuf {
    let id = Uuid::new_v4();
    std::env::temp_dir().join(format!("cdc-store-schema-{}.db", id))
}

/// La clave del aparato de las pruebas: la que abre los sobres de los libros.
fn aparato() -> ClaveAparato {
    ClaveAparato::derivar(b"clave-del-sistema-de-prueba", b"cuentasdecasa")
}

/// El `mtime` del fichero del almacén.
fn mtime(ruta: &Path) -> SystemTime {
    std::fs::metadata(ruta)
        .expect("el fichero del almacén existe")
        .modified()
        .expect("el fichero del almacén tiene mtime")
}

/// Espera a que el reloj del sistema pase un segundo.
///
/// El `mtime` de un fichero se guarda con una precisión que puede ser de un
/// segundo: sin esta espera, una escritura dentro del mismo segundo dejaría
/// el `mtime` igual y la comprobación no probaría nada.
fn esperar_un_segundo() {
    std::thread::sleep(Duration::from_millis(1100));
}

/// El `user_version` del fichero del almacén.
fn user_version(ruta: &Path) -> i64 {
    let conn = Connection::open(ruta).expect("se abre el fichero del almacén");
    conn.pragma_query_value(None, "user_version", |fila| fila.get(0))
        .expect("se lee el user_version")
}

/// Las columnas de una tabla del almacén.
fn columnas(conn: &Connection, tabla: &str) -> Vec<String> {
    let mut consulta = conn
        .prepare(&format!("PRAGMA table_info({})", tabla))
        .expect("se prepara la consulta de las columnas");
    let filas = consulta
        .query_map([], |fila| fila.get::<_, String>(1))
        .expect("se leen las columnas");
    filas
        .collect::<Result<Vec<String>, _>>()
        .expect("las columnas son texto")
}

#[test]
fn la_version_del_esquema_no_esta_en_meta() {
    // La versión del esquema es 1.
    assert_eq!(SCHEMA_VERSION, 1);

    // Un almacén de la versión de la app se abre; uno más nuevo, no.
    assert_eq!(comprobar_version(1), VersionDelAlmacen::Abrible(1));
    assert_eq!(comprobar_version(2), VersionDelAlmacen::MasNueva(2));

    let ruta = ruta_temporal();
    {
        let _ = SqliteStore::abrir(&ruta, &aparato()).expect("el almacén se abre");
    }

    let conn = Connection::open(&ruta).expect("se abre el fichero del almacén");

    // La tabla `meta` no tiene ninguna columna de versión: la versión es el
    // `PRAGMA user_version` del propio SQLite.
    assert_eq!(
        columnas(&conn, "meta"),
        vec!["person_id", "device_id", "clock_offset", "up_to_date"]
    );

    // Las otras tres tablas, con las columnas del diagrama.
    assert_eq!(
        columnas(&conn, "libros"),
        vec!["book_id", "tipo", "epoch", "clave"]
    );
    assert_eq!(
        columnas(&conn, "eventos"),
        vec!["book_id", "eventos", "lamport_max"]
    );
    assert_eq!(columnas(&conn, "ids_quemados"), vec!["id", "motivo"]);

    // Y el `user_version` vale 1.
    assert_eq!(user_version(&ruta), 1);

    let _ = std::fs::remove_file(&ruta);
}

#[test]
fn un_almacen_mas_nuevo_no_se_abre() {
    let ruta = ruta_temporal();

    // Un almacén de una versión más nueva que la de la app.
    {
        let conn = Connection::open(&ruta).expect("se abre el fichero del almacén");
        conn.pragma_update(None, "user_version", 2i64)
            .expect("se sube el user_version");
    }

    let antes = mtime(&ruta);
    esperar_un_segundo();

    // Abrirlo es un error: no se abre ni se modifica.
    let resultado = SqliteStore::abrir(&ruta, &aparato());
    assert!(resultado.is_err(), "un almacén más nuevo no se abre");

    // No se ha escrito nada: el `mtime` no cambia y la versión sigue siendo 2.
    assert_eq!(mtime(&ruta), antes, "el almacén más nuevo no se escribe");
    assert_eq!(user_version(&ruta), 2, "la versión no cambia");

    // El almacén de memoria con una versión más nueva tampoco se usa.
    let memoria = MemoryStore::con_version(2, &aparato());
    assert!(memoria.meta().is_err(), "un almacén más nuevo no se usa");

    let _ = std::fs::remove_file(&ruta);
}

#[test]
fn un_almacen_de_la_version_uno_se_abre_sin_cambiarlo() {
    let ruta = ruta_temporal();
    {
        let _ = SqliteStore::abrir(&ruta, &aparato()).expect("el almacén se abre");
    }

    let antes = mtime(&ruta);
    esperar_un_segundo();

    // Un almacén de la versión 1 se abre sin cambiarlo.
    let almacen = SqliteStore::abrir(&ruta, &aparato());
    assert!(almacen.is_ok(), "el almacén de la versión 1 se abre");

    assert_eq!(
        mtime(&ruta),
        antes,
        "el almacén de la versión 1 no se escribe"
    );
    assert_eq!(user_version(&ruta), 1, "la versión sigue en 1");

    let _ = std::fs::remove_file(&ruta);
}

/// Una migración que se equivoca: crea su tabla y luego falla.
fn migracion_que_falla(contexto: &mut dyn std::any::Any) -> Result<(), String> {
    let conn = contexto
        .downcast_mut::<Connection>()
        .ok_or("el contexto no es una conexión")?;
    conn.execute_batch("CREATE TABLE prueba_migracion (id INTEGER)")
        .map_err(|_| "no se pudo crear la tabla".to_string())?;
    Err("la migración falló".to_string())
}

#[test]
fn si_una_migracion_falla_no_cambia_nada() {
    // En F1 solo hay la versión 1: no hay migración que aplicar. Lo que sí
    // existe es el mecanismo.
    assert!(
        migraciones().is_empty(),
        "en F1 no hay migración que aplicar"
    );

    let ruta = ruta_temporal();
    {
        let _ = SqliteStore::abrir(&ruta, &aparato()).expect("el almacén se abre");
    }

    let mut conn = Connection::open(&ruta).expect("se abre el fichero del almacén");
    let antes = user_version(&ruta);

    // La migración va de la versión 1 a la 2 y falla.
    let migracion = Migracion {
        desde: 1,
        hasta: 2,
        aplicar: migracion_que_falla,
    };

    let mut version = 1;
    let resultado = aplicar_migraciones(&mut version, &[migracion], &mut |migracion| {
        // Una migración, una transacción.
        conn.execute_batch("BEGIN").expect("empieza la transacción");
        let contexto = &mut conn as &mut dyn std::any::Any;
        match (migracion.aplicar)(contexto) {
            Ok(()) => {
                conn.pragma_update(None, "user_version", migracion.hasta as i64)
                    .expect("avanza la versión");
                conn.execute_batch("COMMIT")
                    .expect("confirma la transacción");
                Ok(())
            }
            Err(motivo) => {
                let _ = conn.execute_batch("ROLLBACK");
                Err(motivo)
            }
        }
    });

    // La migración falla: no se cambia nada.
    assert!(resultado.is_err(), "la migración que falla avisa");
    assert_eq!(version, 1, "la versión no avanza");
    assert_eq!(user_version(&ruta), antes, "el user_version no avanza");

    // La tabla que la migración iba a crear no está: la transacción se deshizo.
    let tablas = conn
        .query_row(
            "SELECT count(*) FROM sqlite_master WHERE type = 'table' AND name = 'prueba_migracion'",
            [],
            |fila| fila.get::<_, i64>(0),
        )
        .expect("se leen las tablas");
    assert_eq!(tablas, 0, "la migración no dejó nada escrito");

    let _ = std::fs::remove_file(&ruta);
}

/// El contexto de las migraciones de prueba: guarda el orden en el que se
/// han aplicado.
struct Contexto {
    orden: Vec<&'static str>,
}

/// La migración de la versión 1 a la 2.
fn migracion_uno(contexto: &mut dyn std::any::Any) -> Result<(), String> {
    let contexto = contexto
        .downcast_mut::<Contexto>()
        .ok_or("el contexto no es el esperado")?;
    contexto.orden.push("1->2");
    Ok(())
}

/// La migración de la versión 2 a la 3.
fn migracion_dos(contexto: &mut dyn std::any::Any) -> Result<(), String> {
    let contexto = contexto
        .downcast_mut::<Contexto>()
        .ok_or("el contexto no es el esperado")?;
    contexto.orden.push("2->3");
    Ok(())
}

/// La migración de la versión 3 a la 4: la que no encaja en la versión 1.
fn migracion_tres(contexto: &mut dyn std::any::Any) -> Result<(), String> {
    let contexto = contexto
        .downcast_mut::<Contexto>()
        .ok_or("el contexto no es el esperado")?;
    contexto.orden.push("3->4");
    Ok(())
}

#[test]
fn las_migraciones_van_en_orden() {
    // Dos migraciones encadenadas (1→2 y 2→3): se aplican **en ese orden**,
    // una por versión del esquema.
    let migraciones = [
        Migracion {
            desde: 1,
            hasta: 2,
            aplicar: migracion_uno,
        },
        Migracion {
            desde: 2,
            hasta: 3,
            aplicar: migracion_dos,
        },
    ];

    let mut contexto = Contexto { orden: Vec::new() };
    let mut version = 1;

    let resultado = aplicar_migraciones(&mut version, &migraciones, &mut |migracion| {
        let contexto = &mut contexto as &mut dyn std::any::Any;
        (migracion.aplicar)(contexto)
    });

    assert!(resultado.is_ok(), "las migraciones se aplican");
    assert_eq!(
        contexto.orden,
        vec!["1->2", "2->3"],
        "las migraciones van en orden"
    );
    assert_eq!(version, 3, "la versión avanza hasta la última migración");

    // Una migración que no encaja en la versión actual **no se aplica**.
    let migraciones = [Migracion {
        desde: 3,
        hasta: 4,
        aplicar: migracion_tres,
    }];

    let mut contexto = Contexto { orden: Vec::new() };
    let mut version = 1;

    let resultado = aplicar_migraciones(&mut version, &migraciones, &mut |migracion| {
        let contexto = &mut contexto as &mut dyn std::any::Any;
        (migracion.aplicar)(contexto)
    });

    assert!(resultado.is_ok(), "no hay migración que aplicar");
    assert!(
        contexto.orden.is_empty(),
        "una migración que no encaja no se aplica"
    );
    assert_eq!(version, 1, "la versión no avanza");
}
