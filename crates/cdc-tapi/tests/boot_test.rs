//! Las pruebas del arranque: la versión del almacén y el rechazo del más nuevo.

use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};

use cdc_tapi::boot::{arrancar, MENSAJE_ALMACEN_NUEVO};
use rusqlite::Connection;
use uuid::Uuid;

/// Una ruta temporal con un id único (el fichero se borra al acabar).
fn ruta_temporal() -> PathBuf {
    let id = Uuid::new_v4();
    std::env::temp_dir().join(format!("cdc-tapi-boot-{}.db", id))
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

#[test]
fn un_almacen_de_la_version_uno_se_abre_sin_cambiarlo() {
    let ruta = ruta_temporal();

    // Un almacén **nuevo** se abre con el `user_version` en 1.
    {
        let almacen = arrancar(&ruta);
        assert!(almacen.is_ok(), "un almacén nuevo se abre");
    }
    assert_eq!(
        user_version(&ruta),
        1,
        "el almacén nuevo está en la versión 1"
    );

    let antes = mtime(&ruta);
    esperar_un_segundo();

    // Un almacén de la versión 1 se abre **sin cambiarlo**.
    let almacen = arrancar(&ruta);
    assert!(almacen.is_ok(), "el almacén de la versión 1 se abre");

    assert_eq!(
        mtime(&ruta),
        antes,
        "el almacén de la versión 1 no se escribe"
    );
    assert_eq!(user_version(&ruta), 1, "la versión sigue en 1");

    let _ = std::fs::remove_file(&ruta);
}

#[test]
fn un_almacen_mas_nuevo_se_rechaza_sin_escribir() {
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
    let error = match arrancar(&ruta) {
        Ok(_) => panic!("un almacén más nuevo no se abre"),
        Err(error) => error,
    };

    // El error es el del catálogo: `update_required` con su texto literal.
    assert_eq!(error.code, "update_required");
    assert_eq!(error.message, MENSAJE_ALMACEN_NUEVO);
    assert_eq!(error.message, "Actualiza la app para hacer cambios aquí.");
    assert!(error.campos.is_none(), "el error no señala campos");

    // No se ha escrito nada: el `mtime` no cambia y la versión sigue siendo 2.
    assert_eq!(mtime(&ruta), antes, "el almacén más nuevo no se escribe");
    assert_eq!(user_version(&ruta), 2, "la versión no cambia");

    let _ = std::fs::remove_file(&ruta);
}
