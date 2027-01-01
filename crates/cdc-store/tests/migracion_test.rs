//! La prueba de **migración**: el almacén congelado de la versión 1 se abre
//! **sin cambiarlo**.
//!
//! En F1 **no hay versión anterior**: lo que se comprueba es que el almacén de
//! ejemplo congelado (`cdc-fixtures`, la versión 1) se abre con la
//! `SqliteStore` de la app **sin escribir nada**: su `user_version` sigue en
//! 1, su fecha de modificación no cambia, sus bytes no cambian y su contenido
//! (la casa, las tres personas y los tres gastos) sigue ahí.
//!
//! Es el criterio 4 del roadmap de F1 (`docs/roadmap.md` §3): «en F1 no hay
//! versión anterior: la prueba comprueba que un almacén de la versión 1 se
//! abre sin cambiarlo».

use std::fs::FileTimes;
use std::path::PathBuf;
use std::time::{Duration, SystemTime};

use cdc_domain::event::BookId;
use cdc_store::sqlite::SqliteStore;
use cdc_store::Store;

use cdc_fixtures::generar::ejemplo;
use cdc_fixtures::{bytes, clave_aparato, VERSION};

/// Los segundos de la fecha de modificación que se le pone a la copia: una
/// **antigua** y fija, para que cualquier escritura la cambie (si la copia
/// nace ahora, una escritura en el mismo segundo no se vería).
const SEGUNDOS_DE_LA_FECHA_FIJA: u64 = 1_600_000_000;

/// La fecha fija de la copia.
fn fecha_fija() -> SystemTime {
    SystemTime::UNIX_EPOCH + Duration::from_secs(SEGUNDOS_DE_LA_FECHA_FIJA)
}

/// Una copia del almacén congelado en una carpeta temporal (el fichero del
/// repositorio no se toca).
fn copia_temporal() -> PathBuf {
    let carpeta =
        std::env::temp_dir().join(format!("cdc-migracion-{}", uuid::Uuid::new_v4().simple()));
    std::fs::create_dir_all(&carpeta).expect("se crea la carpeta");
    let destino = carpeta.join("almacen.sqlite");
    std::fs::write(&destino, bytes()).expect("se copia el almacén congelado");
    let fichero = std::fs::File::options()
        .write(true)
        .open(&destino)
        .expect("se abre la copia");
    fichero
        .set_times(FileTimes::new().set_modified(fecha_fija()))
        .expect("se pone la fecha fija");
    destino
}

/// El `user_version` del almacén: los bytes 60 a 64 de la cabecera del
/// fichero SQLite.
fn user_version(ruta: &PathBuf) -> u32 {
    let cabecera = std::fs::read(ruta).expect("se lee el fichero del almacén");
    assert!(
        cabecera.len() > 64,
        "el fichero del almacén tiene la cabecera de SQLite"
    );
    u32::from_be_bytes([cabecera[60], cabecera[61], cabecera[62], cabecera[63]])
}

/// Un almacén de la versión 1 se abre **sin cambiarlo**.
/// Criterio 4 del roadmap de F1.
#[test]
fn un_almacen_de_la_version_uno_se_abre_sin_cambiarlo() {
    let ruta = copia_temporal();
    let ejemplo = ejemplo();

    // La fecha de modificación y los bytes, **antes** de abrirlo.
    let antes = std::fs::metadata(&ruta)
        .expect("la copia está")
        .modified()
        .expect("la copia tiene fecha de modificación");
    let bytes_antes = std::fs::read(&ruta).expect("se leen los bytes");

    // Se abre con la `SqliteStore` de la app y la clave del aparato del
    // ejemplo (la del almacén congelado).
    let almacen = SqliteStore::abrir(&ruta, &clave_aparato()).expect("el almacén se abre");

    // La versión del esquema sigue siendo la 1.
    assert_eq!(
        user_version(&ruta),
        1,
        "el `user_version` del almacén sigue siendo el 1"
    );
    assert_eq!(VERSION, 1, "la versión del almacén congelado es la 1");

    // El libro de la casa sigue ahí: el del ejemplo.
    let libro = BookId::casa(ejemplo.house_id);
    let libros = almacen.list_books().expect("se listan los libros");
    assert_eq!(libros.len(), 1, "el almacén tiene un libro");
    assert_eq!(
        libros[0].book_id, libro,
        "el libro es el de la casa del ejemplo"
    );
    assert_eq!(libros[0].epoch, 1, "la casa está en la época 1");

    // Los eventos siguen ahí: la casa, las tres personas y los tres gastos.
    let eventos = almacen.load_events(&libro).expect("se leen los eventos");
    let tipos: Vec<&str> = eventos.iter().map(|evento| evento.kind.as_str()).collect();
    assert_eq!(
        tipos,
        vec![
            "house_created",
            "member_added",
            "member_added",
            "member_added",
            "house_shares_changed",
            "expense_created",
            "expense_created",
            "expense_created",
        ],
        "los eventos del ejemplo siguen ahí, en orden"
    );

    // La casa: su época y su nombre.
    let casa = &eventos[0].data;
    assert_eq!(casa["epoch"], 1, "la casa se creó en la época 1");
    assert!(
        casa["name"]
            .as_str()
            .is_some_and(|nombre| !nombre.is_empty()),
        "la casa sigue con nombre"
    );

    // Las tres personas: su id y su nombre.
    for (indice, (person_id, nombre)) in ejemplo.personas.iter().enumerate() {
        let evento = &eventos[1 + indice];
        assert_eq!(
            evento.data["personId"],
            person_id.to_string(),
            "{} sigue en la casa con su id",
            nombre
        );
        assert_eq!(
            evento.data["name"], *nombre,
            "{} sigue con su nombre",
            nombre
        );
    }

    // Los tres gastos: su id, su nombre y su importe.
    for (indice, (expense_id, nombre, importe, _, _)) in ejemplo.gastos.iter().enumerate() {
        let evento = &eventos[5 + indice];
        assert_eq!(
            evento.data["expenseId"],
            expense_id.to_string(),
            "el gasto {} sigue con su id",
            nombre
        );
        assert_eq!(evento.data["name"], *nombre, "el gasto sigue con su nombre");
        assert_eq!(
            evento.data["amountCents"], *importe,
            "el gasto {} sigue con su importe",
            nombre
        );
    }

    // Al cerrar el almacén, el fichero **no** ha cambiado: ni su fecha de
    // modificación ni sus bytes.
    drop(almacen);
    let despues = std::fs::metadata(&ruta)
        .expect("la copia está")
        .modified()
        .expect("la copia tiene fecha de modificación");
    let bytes_despues = std::fs::read(&ruta).expect("se leen los bytes");

    assert_eq!(
        antes, despues,
        "abrir el almacén no cambia su fecha de modificación"
    );
    assert_eq!(
        bytes_antes, bytes_despues,
        "abrir el almacén no cambia ni un byte"
    );

    // Y el almacén congelado del repositorio tampoco se ha tocado.
    assert_eq!(bytes(), bytes_antes, "el almacén congelado no se ha tocado");

    let _ = std::fs::remove_file(&ruta);
}
