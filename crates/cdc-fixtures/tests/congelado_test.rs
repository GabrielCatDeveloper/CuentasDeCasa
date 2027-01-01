//! Las pruebas del almacén de ejemplo congelado de la versión 1.
//!
//! Comprueban que el almacén congelado tiene lo que tiene que tener (la casa
//! del ejemplo, sus tres personas y sus tres gastos), que **no se modifica** al
//! abrirlo con la `SqliteStore` de la app y que los ids del ejemplo son
//! **fijos**: dos generaciones dan los mismos ids.

use std::path::{Path, PathBuf};

use cdc_calc::fold_expenses::{plegar_expenses, CatalogoGastos};
use cdc_calc::fold_house::plegar_house;
use cdc_domain::book::Book;
use cdc_domain::event::BookId;
use cdc_domain::expense::{Categoria, EstadoResponsable, FrecuenciaGasto, Gasto};
use cdc_domain::house::Casa;
use cdc_store::sqlite::SqliteStore;
use cdc_store::Store;
use uuid::Uuid;

use cdc_fixtures::generar::{ejemplo, generar};
use cdc_fixtures::{bytes, clave_aparato, ruta, VERSION};

/// Una ruta temporal con un id único (el fichero se borra al acabar).
fn ruta_temporal() -> PathBuf {
    let id = Uuid::new_v4();
    std::env::temp_dir().join(format!("cdc-fixtures-{}.almacen", id))
}

/// El `user_version` del almacén: los bytes 60 a 64 de la cabecera del
/// fichero SQLite.
fn user_version(ruta: &Path) -> u32 {
    let cabecera = std::fs::read(ruta).expect("se lee el fichero del almacén");
    assert!(
        cabecera.len() > 64,
        "el fichero del almacén tiene la cabecera de SQLite"
    );
    u32::from_be_bytes([
        cabecera[60], cabecera[61], cabecera[62], cabecera[63],
    ])
}

/// El libro de la casa del ejemplo.
fn libro() -> BookId {
    BookId::casa(ejemplo().house_id)
}

/// Abre un almacén con la `SqliteStore` de la app.
fn abrir(ruta: &Path) -> SqliteStore {
    SqliteStore::abrir(ruta, &clave_aparato()).expect("el almacén se abre")
}

/// El libro de eventos del almacén, en el `Book` del dominio.
fn eventos_del_libro(ruta: &Path) -> Book {
    let almacen = abrir(ruta);
    let libro = libro();
    let eventos = almacen
        .load_events(&libro)
        .expect("se leen los eventos del libro");
    let mut book = Book::nuevo(libro);
    for evento in eventos {
        book.anadir(evento);
    }
    book
}

/// La casa del ejemplo, plegada de su libro.
fn casa(ruta: &Path) -> Casa {
    let plegado = plegar_house(&eventos_del_libro(ruta));
    assert!(
        plegado.rechazados.is_empty(),
        "ningún evento del ejemplo se rechaza"
    );
    plegado.estado
}

/// El catálogo de gastos del ejemplo, plegado de su libro.
fn catalogo(ruta: &Path) -> CatalogoGastos {
    let plegado = plegar_expenses(&eventos_del_libro(ruta));
    assert!(
        plegado.rechazados.is_empty(),
        "ningún evento del ejemplo se rechaza"
    );
    plegado.estado
}

/// El gasto del catálogo con ese nombre.
fn gasto(catalogo: &CatalogoGastos, nombre: &str) -> Gasto {
    catalogo
        .gastos
        .values()
        .find(|gasto| gasto.gasto.name.as_deref() == Some(nombre))
        .unwrap_or_else(|| panic!("el catálogo tiene el gasto {}", nombre))
        .gasto
        .clone()
}

/// `true` si los bytes buscados están en el fichero.
fn contiene(haystack: &[u8], needle: &[u8]) -> bool {
    haystack.windows(needle.len()).any(|trozo| trozo == needle)
}

/// Los ids de la casa, sus personas y sus gastos, tal como quedan en un
/// almacén.
fn ids_del_almacen(ruta: &Path) -> (Uuid, Vec<Uuid>, Vec<Uuid>) {
    let casa = casa(ruta);
    let catalogo = catalogo(ruta);
    let personas: Vec<Uuid> = casa.miembros.keys().copied().collect();
    let gastos: Vec<Uuid> = catalogo.gastos.keys().copied().collect();
    (casa.house_id, personas, gastos)
}

#[test]
fn el_almacen_congelado_tiene_la_version_uno() {
    assert_eq!(VERSION, 1, "la versión del almacén congelado es la 1");
    assert_eq!(
        VERSION,
        cdc_store::schema::SCHEMA_VERSION,
        "es la versión del esquema que entiende la app"
    );

    // El `user_version` del SQLite (los bytes 60 a 64 de la cabecera).
    assert_eq!(
        user_version(&ruta()),
        1,
        "el almacén congelado tiene la versión 1"
    );
}

#[test]
fn el_almacen_congelado_no_se_modifica_al_abrirlo() {
    let ruta = ruta();

    let antes = std::fs::metadata(&ruta)
        .expect("el almacén congelado está")
        .modified()
        .expect("el almacén congelado tiene fecha de modificación");
    let antes_bytes = bytes();

    // Se abre con la `SqliteStore` de la app.
    let almacen = abrir(&ruta);
    let libros = almacen.list_books().expect("se listan los libros");
    assert_eq!(libros.len(), 1, "el almacén congelado tiene un libro");
    drop(almacen);

    let despues = std::fs::metadata(&ruta)
        .expect("el almacén congelado está")
        .modified()
        .expect("el almacén congelado tiene fecha de modificación");
    assert_eq!(
        antes, despues,
        "abrir el almacén congelado no lo modifica"
    );
    assert_eq!(
        antes_bytes,
        bytes(),
        "el contenido del almacén congelado no cambia"
    );
    assert_eq!(
        user_version(&ruta),
        1,
        "la versión del almacén sigue siendo la 1"
    );
}

#[test]
fn el_congelado_tiene_la_casa_y_sus_personas() {
    let casa = casa(&ruta());
    let ejemplo = ejemplo();

    // Una casa: "Casa de Ana", con la época 1.
    assert_eq!(
        casa.house_id, ejemplo.house_id,
        "la casa es la del ejemplo"
    );
    assert_eq!(
        casa.name.as_deref(),
        Some("Casa de Ana"),
        "la casa se llama Casa de Ana"
    );
    assert_eq!(casa.epoch, 1, "la casa está en la época 1");

    // Los porcentajes: Ana 50 %, Bea 25 %, Carlos 25 %.
    let shares = casa.shares.as_ref().expect("la casa tiene porcentajes");
    assert_eq!(shares.len(), 3, "los tres tienen porcentaje");
    for ((person_id, nombre), percent) in ejemplo.personas.iter().zip([50, 25, 25]) {
        let share = shares
            .iter()
            .find(|share| share.person_id == *person_id)
            .expect("la persona tiene su porcentaje");
        assert_eq!(
            share.percent, percent,
            "{} tiene el porcentaje {}",
            nombre, percent
        );
    }

    // Tres personas, todas con su nombre y todas participando en el reparto.
    assert_eq!(casa.miembros.len(), 3, "la casa tiene tres personas");
    for (person_id, nombre) in &ejemplo.personas {
        let miembro = casa
            .miembros
            .get(person_id)
            .expect("la persona está en la casa");
        assert_eq!(
            miembro.name.as_deref(),
            Some(nombre.as_str()),
            "la persona se llama {}",
            nombre
        );
        assert!(
            miembro.participates,
            "{} participa en el reparto",
            nombre
        );
    }
}

#[test]
fn el_congelado_tiene_sus_tres_gastos() {
    let catalogo = catalogo(&ruta());
    assert_eq!(catalogo.gastos.len(), 3, "la casa tiene tres gastos");

    let luz = gasto(&catalogo, "Luz");
    assert_eq!(luz.amount_cents, 8230, "la Luz cuesta 8230 céntimos");
    assert_eq!(luz.category, Categoria::Fijo, "la Luz es fija");
    assert_eq!(luz.frequency, FrecuenciaGasto::Mensual, "la Luz es mensual");
    assert_eq!(luz.start_period, "2026-01", "la Luz empieza en 2026-01");
    assert!(luz.responsibles.is_empty(), "la Luz no tiene responsables");

    let ibi = gasto(&catalogo, "IBI");
    assert_eq!(ibi.amount_cents, 5000, "el IBI cuesta 5000 céntimos");
    assert_eq!(ibi.category, Categoria::Variable, "el IBI es variable");
    assert_eq!(ibi.frequency, FrecuenciaGasto::Anual, "el IBI es anual");
    assert_eq!(ibi.start_period, "2026-01", "el IBI empieza en 2026-01");
    assert!(ibi.responsibles.is_empty(), "el IBI no tiene responsables");

    let netflix = gasto(&catalogo, "Netflix");
    assert_eq!(
        netflix.amount_cents, 1299,
        "Netflix cuesta 1299 céntimos"
    );
    assert_eq!(netflix.category, Categoria::Fijo, "Netflix es fijo");
    assert_eq!(
        netflix.frequency,
        FrecuenciaGasto::Mensual,
        "Netflix es mensual"
    );
    assert_eq!(
        netflix.start_period, "2026-01",
        "Netflix empieza en 2026-01"
    );

    // Netflix sí tiene responsable: Ana, y está pendiente.
    assert_eq!(netflix.responsibles.len(), 1, "Netflix tiene un responsable");
    let responsable = &netflix.responsibles[0];
    assert_eq!(
        responsable.person_id,
        ejemplo().personas[0].0,
        "la responsable es Ana"
    );
    assert_eq!(
        responsable.status,
        EstadoResponsable::Pendiente,
        "la responsable está pendiente"
    );

    // El contenido del libro no está en claro en el fichero.
    let contenido = bytes();
    assert!(
        !contiene(&contenido, b"Luz"),
        "el nombre del gasto no está en claro en el fichero"
    );
    assert!(
        !contiene(&contenido, b"Netflix"),
        "el nombre del gasto no está en claro en el fichero"
    );
}

#[test]
fn los_ids_del_ejemplo_son_fijos() {
    let uno = ejemplo();
    let otro = ejemplo();

    assert_eq!(uno.house_id, otro.house_id, "el id de la casa es el mismo");
    assert_eq!(
        uno.personas, otro.personas,
        "los ids de las personas son los mismos"
    );
    assert_eq!(
        uno.gastos, otro.gastos,
        "los ids de los gastos son los mismos"
    );

    // Son UUID v4.
    assert_eq!(
        uno.house_id.get_version_num(),
        4,
        "el id de la casa es un UUID v4"
    );
    for (person_id, _) in &uno.personas {
        assert_eq!(
            person_id.get_version_num(),
            4,
            "el id de la persona es un UUID v4"
        );
    }
    for (expense_id, ..) in &uno.gastos {
        assert_eq!(
            expense_id.get_version_num(),
            4,
            "el id del gasto es un UUID v4"
        );
    }

    // Dos generaciones dan los mismos ids.
    let primera = ruta_temporal();
    let segunda = ruta_temporal();
    generar(&primera).expect("se genera el primer almacén");
    generar(&segunda).expect("se genera el segundo almacén");

    let una = ids_del_almacen(&primera);
    let otra = ids_del_almacen(&segunda);
    assert_eq!(una, otra, "dos generaciones dan los mismos ids");

    // Y son los del ejemplo.
    assert_eq!(una.0, uno.house_id, "la casa es la del ejemplo");
    let mut personas: Vec<Uuid> = uno.personas.iter().map(|(id, _)| *id).collect();
    personas.sort();
    assert_eq!(una.1, personas, "las personas son las del ejemplo");
    let mut gastos: Vec<Uuid> = uno.gastos.iter().map(|(id, ..)| *id).collect();
    gastos.sort();
    assert_eq!(una.2, gastos, "los gastos son los del ejemplo");

    let _ = std::fs::remove_file(&primera);
    let _ = std::fs::remove_file(&segunda);
}
