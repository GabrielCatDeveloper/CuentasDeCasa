//! El almacén del aparato: el `trait Store`, el esquema de la versión 1, las
//! migraciones y sus **dos** implementaciones.
//!
//! El almacén **no guarda el estado**: guarda los **libros** (sus eventos) y
//! el estado sale de **plegarlos** (`cdc-calc`). Si algo se estropea, se tira
//! y se vuelve a plegar (decisión D2).
//!
//! Dos implementaciones: [`sqlite::SqliteStore`] (la de verdad, en el disco
//! del aparato) y [`memory::MemoryStore`] (la de las pruebas: **no tocan
//! disco**, son rápidas y deterministas).
//!
//! Ni `cdc-domain` ni `cdc-calc` conocen el almacén: el plegado es una
//! función pura sobre eventos.

use cdc_domain::event::{BookId, Event};
use uuid::Uuid;

pub mod books;
pub mod burned_ids;
pub mod events;
pub mod memory;
pub mod meta;
pub mod migrations;
pub mod schema;
pub mod sqlite;

/// El código de un error del disco o del formato del almacén.
const CODE_STORAGE: &str = "storage";

/// El código de un error que no se esperaba: el almacén está incoherente.
const CODE_UNEXPECTED: &str = "unexpected";

/// Lo que no es un evento: lo del aparato.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Meta {
    /// La persona de este dispositivo. En F4 es la real.
    pub person_id: Uuid,
    /// El aparato de este dispositivo.
    pub device_id: Uuid,
    /// El desfase con la hora del servidor. De F4.
    pub clock_offset: Option<i64>,
    /// La confirmación de «estoy al día». De F4.
    pub up_to_date: Option<i64>,
}

/// Un libro del que el almacén sabe.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct BookInfo {
    pub book_id: BookId,
    /// "house" | "me" | "pair".
    pub tipo: String,
    pub epoch: u32,
}

/// El almacén. Lo usan los comandos y, en F4, la sincronización.
///
/// Ni `cdc-domain` ni `cdc-calc` lo conocen.
pub trait Store {
    /// Lo del aparato.
    fn meta(&self) -> Result<Meta, ErrorDeAlmacen>;
    /// Cambia lo del aparato.
    fn set_meta(&mut self, meta: &Meta) -> Result<(), ErrorDeAlmacen>;

    /// Los libros que hay, con su tipo y su época.
    fn list_books(&self) -> Result<Vec<BookInfo>, ErrorDeAlmacen>;

    /// Guarda la clave de un libro, **cifrada con la clave del aparato**.
    fn save_book_key(
        &mut self,
        book_id: &BookId,
        epoch: u32,
        clave_cifrada: &[u8],
    ) -> Result<(), ErrorDeAlmacen>;
    /// La clave cifrada de un libro. `None` si no la hay.
    fn load_book_key(&self, book_id: &BookId) -> Result<Option<Vec<u8>>, ErrorDeAlmacen>;

    /// Los eventos de un libro, **en orden** (el orden total).
    fn load_events(&self, book_id: &BookId) -> Result<Vec<Event>, ErrorDeAlmacen>;

    /// Crea un libro: le pone su **clave** (cifrada con la clave del aparato) y
    /// su época.
    ///
    /// Un libro **que ya tiene** clave **no se toca**: la clave de un libro solo
    /// la rota `key_rotated` (F4).
    ///
    /// La clave la crea **el almacén**, porque es el único que tiene la clave
    /// del aparato (la que abre el sobre).
    fn crear_book(&mut self, book_id: &BookId, epoch: u32) -> Result<(), ErrorDeAlmacen>;

    /// Añade eventos a un libro. **Una transacción**: o se guardan todos, o
    /// no se guarda ninguno.
    fn append_events(
        &mut self,
        book_id: &BookId,
        eventos: Vec<Event>,
    ) -> Result<(), ErrorDeAlmacen>;

    /// Los ids quemados.
    fn burned_ids(&self) -> Result<Vec<Uuid>, ErrorDeAlmacen>;
    /// Quema ids: los que no se pueden volver a dar.
    fn burn_ids(&mut self, ids: Vec<Uuid>, motivo: &str) -> Result<(), ErrorDeAlmacen>;

    /// Los apartados (lo que no se entiende). De F4: en F1 **siempre vacío**.
    fn apartados(&self) -> Result<Vec<Apartado>, ErrorDeAlmacen> {
        Ok(Vec::new())
    }
}

/// Un apartado: lo que no se entiende o lo que se ha descartado.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Apartado {
    pub apartado_id: Uuid,
    pub book_id: BookId,
    pub eventos: Vec<Event>,
    pub apartado_at: i64,
}

/// Un error del almacén. **Nunca** lleva datos de la persona: ni nombres, ni
/// importes, ni claves (requisito de seguridad F1-R8).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ErrorDeAlmacen {
    /// El código estable: "unexpected", "storage", "locked".
    pub code: String,
    /// El mensaje, **sin datos de la persona**.
    pub message: String,
}

impl ErrorDeAlmacen {
    /// Un error del almacén: el disco, el SQL o el formato.
    pub(crate) fn storage(mensaje: &str) -> ErrorDeAlmacen {
        ErrorDeAlmacen {
            code: CODE_STORAGE.to_string(),
            message: mensaje.to_string(),
        }
    }

    /// Un error que no se esperaba: el almacén está incoherente.
    pub(crate) fn inesperado(mensaje: &str) -> ErrorDeAlmacen {
        ErrorDeAlmacen {
            code: CODE_UNEXPECTED.to_string(),
            message: mensaje.to_string(),
        }
    }
}
