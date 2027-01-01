//! La generación del almacén congelado: el ejemplo, sus ids fijos y el libro
//! de la casa.
//!
//! El script que llama a [`generar`] está en `src/bin/generar.rs`. El
//! fichero que se guarda en el repositorio es **el resultado** del script: si
//! el formato del almacén cambia, el script se cambia y el almacén **se vuelve
//! a generar**.

use std::path::Path;

use cdc_crypto::libro::ClaveLibro;
use cdc_domain::event::{BookId, Event};
use cdc_store::sqlite::SqliteStore;
use cdc_store::{Meta, Store};
use uuid::Uuid;

use crate::clave_aparato;

/// El id de la casa del ejemplo: UUID v4 **fijo**
/// (`80b56dc1-2dd3-4ff9-ba3e-4deca9efd795`).
const HOUSE_ID: Uuid = Uuid::from_u128(0x80b56dc12dd34ff9ba3e4deca9efd795);
/// El id de Ana: UUID v4 **fijo** (`a0e3ea55-825b-4068-9008-1d7da5400df9`).
const ANA_ID: Uuid = Uuid::from_u128(0xa0e3ea55825b406890081d7da5400df9);
/// El id de Bea: UUID v4 **fijo** (`696a3676-40bc-4738-b6c5-5d46b885ad30`).
const BEA_ID: Uuid = Uuid::from_u128(0x696a367640bc4738b6c55d46b885ad30);
/// El id de Carlos: UUID v4 **fijo** (`c4856020-230c-4391-b240-ce5d05442dd3`).
const CARLOS_ID: Uuid = Uuid::from_u128(0xc4856020230c4391b240ce5d05442dd3);
/// El id del gasto de la luz: UUID v4 **fijo**
/// (`7c3d3946-9bff-445e-8407-82451cded982`).
const LUZ_ID: Uuid = Uuid::from_u128(0x7c3d39469bff445e840782451cded982);
/// El id del gasto del IBI: UUID v4 **fijo**
/// (`3e1a305e-75b9-4739-91eb-90b68575d6f6`).
const IBI_ID: Uuid = Uuid::from_u128(0x3e1a305e75b9473991eb90b68575d6f6);
/// El id del gasto de Netflix: UUID v4 **fijo**
/// (`a50d1994-8747-43f5-9f97-6e65a810e036`).
const NETFLIX_ID: Uuid = Uuid::from_u128(0xa50d1994874743f59f976e65a810e036);
/// El id del aparato del ejemplo: UUID v4 **fijo**
/// (`c819f223-df6f-4126-be71-f6440be725e0`).
const DEVICE_ID: Uuid = Uuid::from_u128(0xc819f223df6f4126be71f6440be725e0);

/// La época de la clave de casa del ejemplo: la **1**.
const EPOCH: u32 = 1;

/// El nombre de la casa del ejemplo.
const NOMBRE_DE_LA_CASA: &str = "Casa de Ana";

/// El mes en el que empiezan los tres gastos del ejemplo.
const MES_INICIO: &str = "2026-01";

/// Los porcentajes de la casa del ejemplo: Ana 50 %, Bea 25 %, Carlos 25 %.
///
/// Van en el **mismo orden** que las personas del ejemplo.
const PORCENTAJES: [i64; 3] = [50, 25, 25];

/// La persona que crea la casa (la primera del ejemplo): Ana.
const PERSONA_CREADORA: usize = 0;

/// El instante de los eventos del ejemplo: el 1 de enero de 2026 (en
/// milisegundos).
const INSTANTE_DE_EJEMPLO: i64 = 1_767_225_600_000;

/// Los datos del ejemplo: la casa, sus personas y sus gastos.
///
/// Los ids son **fijos** (los mismos en cada generación): es lo que hace que
/// el almacén congelado sea **comparable** entre versiones.
pub struct Ejemplo {
    pub house_id: Uuid,
    /// Las personas de la casa: `(personId, nombre)`.
    pub personas: Vec<(Uuid, String)>,
    /// Los gastos de la casa: `(expenseId, nombre, importe en céntimos,
    /// categoría, frecuencia)`.
    pub gastos: Vec<(Uuid, String, i64, String, String)>,
}

/// Los datos del ejemplo: la casa, sus personas y sus gastos.
///
/// Los ids son **fijos** (los mismos en cada generación): es lo que hace que
/// el almacén congelado sea **comparable** entre versiones.
pub fn ejemplo() -> Ejemplo {
    Ejemplo {
        house_id: HOUSE_ID,
        personas: vec![
            (ANA_ID, "Ana".to_string()),
            (BEA_ID, "Bea".to_string()),
            (CARLOS_ID, "Carlos".to_string()),
        ],
        gastos: vec![
            (
                LUZ_ID,
                "Luz".to_string(),
                8230,
                "fixed".to_string(),
                "monthly".to_string(),
            ),
            (
                IBI_ID,
                "IBI".to_string(),
                5000,
                "variable".to_string(),
                "yearly".to_string(),
            ),
            (
                NETFLIX_ID,
                "Netflix".to_string(),
                1299,
                "fixed".to_string(),
                "monthly".to_string(),
            ),
        ],
    }
}

/// Genera el almacén congelado de la versión 1 en la ruta dada.
///
/// **Borra** lo que hubiera en esa ruta y lo vuelve a crear.
///
/// Usa la **misma** `SqliteStore` que la app (por eso el almacén congelado
/// tiene el mismo esquema que el de la app, y las migraciones de las fases
/// siguientes lo abren sin sorpresas).
pub fn generar(ruta: &Path) -> Result<(), String> {
    // Lo que hubiera en esa ruta se borra: el almacén se vuelve a crear.
    if ruta.exists() {
        std::fs::remove_file(ruta)
            .map_err(|_| "no se pudo borrar el almacén anterior".to_string())?;
    }
    if let Some(carpeta) = ruta.parent() {
        std::fs::create_dir_all(carpeta)
            .map_err(|_| "no se pudo crear la carpeta del almacén".to_string())?;
    }

    let ejemplo = ejemplo();
    let libro = BookId::casa(ejemplo.house_id);
    let aparato = clave_aparato();

    // La misma `SqliteStore` que la app: el almacén congelado tiene el mismo
    // esquema que el de la app.
    let mut almacen =
        SqliteStore::abrir(ruta, &aparato).map_err(|error| error.message)?;

    // La clave del libro, cifrada con la clave del aparato (C-1).
    let clave = ClaveLibro::nueva();
    let sobre = clave
        .cifrar(&aparato, &libro.0, EPOCH)
        .ok_or("no se pudo cifrar la clave del libro")?;
    almacen
        .save_book_key(&libro, EPOCH, &sobre)
        .map_err(|error| error.message)?;

    // Los eventos del libro, en orden.
    almacen
        .append_events(&libro, eventos(&ejemplo, &libro))
        .map_err(|error| error.message)?;

    // La meta del aparato: la persona y el aparato del ejemplo.
    almacen
        .set_meta(&Meta {
            person_id: ejemplo.personas[PERSONA_CREADORA].0,
            device_id: DEVICE_ID,
            clock_offset: None,
            up_to_date: None,
        })
        .map_err(|error| error.message)?;

    // El almacén se cierra: el fichero queda escrito y cerrado.
    drop(almacen);

    Ok(())
}

/// Los eventos del libro de la casa del ejemplo, en orden.
///
/// El libro de una casa lleva sus eventos de la casa (`house_created`,
/// `member_added`, `house_shares_changed`) y los de sus gastos
/// (`expense_created`).
fn eventos(ejemplo: &Ejemplo, libro: &BookId) -> Vec<Event> {
    let mut eventos = Vec::new();
    let mut seq = 0;

    // La casa: "Casa de Ana", con la época 1.
    seq += 1;
    eventos.push(evento(
        ejemplo,
        libro,
        seq,
        "house_created",
        serde_json::json!({
            "name": NOMBRE_DE_LA_CASA,
            "epoch": EPOCH,
        }),
    ));

    // Las tres personas. En F1 todas son admin (nadie lo lee: el rol es de
    // F4) y todas participan en el reparto.
    for (person_id, name) in &ejemplo.personas {
        seq += 1;
        eventos.push(evento(
            ejemplo,
            libro,
            seq,
            "member_added",
            serde_json::json!({
                "personId": person_id.to_string(),
                "name": name,
                "role": "admin",
            }),
        ));
    }

    // Los porcentajes: Ana 50 %, Bea 25 %, Carlos 25 %. Van **después** de
    // las personas: al entrar alguien, los porcentajes vuelven a ser iguales.
    let shares: Vec<serde_json::Value> = ejemplo
        .personas
        .iter()
        .zip(PORCENTAJES)
        .map(|((person_id, _), percent)| {
            serde_json::json!({
                "personId": person_id.to_string(),
                "percent": percent,
            })
        })
        .collect();
    seq += 1;
    eventos.push(evento(
        ejemplo,
        libro,
        seq,
        "house_shares_changed",
        serde_json::json!({ "shares": shares }),
    ));

    // Los tres gastos. Netflix lo responde Ana, y queda **pendiente**.
    for (expense_id, name, amount_cents, category, frequency) in &ejemplo.gastos {
        let mut data = serde_json::json!({
            "expenseId": expense_id.to_string(),
            "name": name,
            "category": category,
            "amountCents": amount_cents,
            "frequency": frequency,
            "startPeriod": MES_INICIO,
        });
        if *expense_id == NETFLIX_ID {
            data["responsibles"] = serde_json::json!([{
                "personId": ejemplo.personas[PERSONA_CREADORA].0.to_string(),
                "name": ejemplo.personas[PERSONA_CREADORA].1,
            }]);
        }
        seq += 1;
        eventos.push(evento(ejemplo, libro, seq, "expense_created", data));
    }

    eventos
}

/// Un evento del ejemplo: lo escribe Ana, desde su aparato, con el reloj
/// lógico en orden.
fn evento(
    ejemplo: &Ejemplo,
    libro: &BookId,
    seq: u32,
    kind: &str,
    data: serde_json::Value,
) -> Event {
    Event {
        v: 1,
        id: Uuid::new_v4(),
        book: libro.clone(),
        author: ejemplo.personas[PERSONA_CREADORA].0,
        device: DEVICE_ID,
        seq,
        lamport: seq as u64,
        at: INSTANTE_DE_EJEMPLO,
        kind: kind.to_string(),
        data,
        sig: None,
    }
}
