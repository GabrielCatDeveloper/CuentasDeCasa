//! La versión del esquema y el esquema de la versión 1.
//!
//! La versión del esquema **no es una columna**: es el `PRAGMA user_version`
//! del propio SQLite. Una sola fuente, no dos.

/// La versión del esquema que entiende esta app.
pub const SCHEMA_VERSION: u32 = 1;

/// El SQL del esquema de la versión 1: las cuatro tablas.
///
/// La tabla `meta` **no** tiene columna de versión: la versión es el
/// `PRAGMA user_version` del propio SQLite.
pub(crate) const ESQUEMA_V1: &str = "
CREATE TABLE meta (
    person_id TEXT NOT NULL,
    device_id TEXT NOT NULL,
    clock_offset INTEGER,
    up_to_date INTEGER
);

CREATE TABLE libros (
    book_id TEXT PRIMARY KEY,
    tipo TEXT NOT NULL,
    epoch INTEGER NOT NULL,
    clave BLOB
);

CREATE TABLE eventos (
    book_id TEXT PRIMARY KEY,
    eventos BLOB NOT NULL,
    lamport_max INTEGER NOT NULL
);

CREATE TABLE ids_quemados (
    id TEXT PRIMARY KEY,
    motivo TEXT NOT NULL
);
";

/// El resultado de comprobar el `user_version` de un almacén.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum VersionDelAlmacen {
    /// La del almacén es **más nueva** que la de la app: **no se abre**.
    MasNueva(u32),
    /// La del almacén es la de la app (o más vieja): se abre y se migra.
    Abrible(u32),
}

/// Comprueba el `user_version` de un almacén.
///
/// `MasNueva` significa **no abrir y no escribir nada**.
pub fn comprobar_version(user_version: u32) -> VersionDelAlmacen {
    if user_version > SCHEMA_VERSION {
        VersionDelAlmacen::MasNueva(user_version)
    } else {
        VersionDelAlmacen::Abrible(user_version)
    }
}
