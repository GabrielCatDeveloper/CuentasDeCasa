//! El almacén de ejemplo congelado de la versión 1.
//!
//! Este crate **solo contiene datos**: el almacén SQLite de ejemplo que cada
//! versión publicada deja en el repositorio (la regla de los datos,
//! `docs/roadmap.md` §3). En F1 es el de la versión 1.
//!
//! El almacén **no se cambia nunca**: es la referencia de las migraciones de
//! las fases siguientes. La prueba de migración de cada fase abre el de F1,
//! lo migra y comprueba que siguen ahí **todas** las personas, los gastos, los
//! importes y los ids.
//!
//! El script que lo genera está en `src/bin/generar.rs`: si el formato del
//! almacén cambia, el script se cambia y el almacén **se vuelve a generar**.
//! El fichero que se guarda en el repositorio es el **resultado** del script.

use std::path::{Path, PathBuf};

use cdc_crypto::device_key::ClaveAparato;

pub mod generar;

/// La versión del esquema de este almacén congelado.
pub const VERSION: u32 = 1;

/// La versión del almacén congelado es la del esquema que entiende la app: si
/// una de las dos cambia, el almacén se vuelve a generar.
const _: () = assert!(VERSION == cdc_store::schema::SCHEMA_VERSION);

/// La clave del sistema del ejemplo: de ella se deriva la clave del aparato.
///
/// **No es un secreto**: el almacén congelado se publica en el repositorio y
/// su libro tiene que poder abrirse con la `SqliteStore` de la app.
const CLAVE_DEL_SISTEMA: &[u8] = b"cdc-fixtures-clave-del-sistema-v1";

/// El `salt` de la derivación de la clave del aparato: el nombre de la app
/// (como en el resto del proyecto).
const SALT_DE_LA_APP: &[u8] = b"cuentasdecasa";

/// La clave del aparato del almacén congelado: la que abre el sobre del libro
/// de ejemplo.
///
/// **No es un secreto**: es la clave de ejemplo, y el almacén congelado se
/// publica en el repositorio (requisito de seguridad F1-R1: sin la clave del
/// aparato no se puede leer el contenido del libro).
pub fn clave_aparato() -> ClaveAparato {
    ClaveAparato::derivar(CLAVE_DEL_SISTEMA, SALT_DE_LA_APP)
}

/// La ruta del almacén congelado, dentro del crate.
pub fn ruta() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("fixtures")
        .join("v1.0.0.almacen")
}

/// Los bytes del almacén congelado.
pub fn bytes() -> Vec<u8> {
    std::fs::read(ruta()).expect("el almacén congelado está en el crate")
}
