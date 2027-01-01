//! El arranque: abrir el almacén, migrar y comprobar la versión del esquema.
//!
//! El requisito de seguridad **F1-R9** manda: un almacén **más nuevo** se
//! rechaza **sin escribir nada**. La comprobación de la versión **es del
//! almacén** (`cdc-store`): el almacén sabe si su versión es más nueva y, en
//! ese caso, **no se abre ni se escribe**. Aquí no se abre el fichero por
//! cuenta propia: se abre el almacén y se traduce su fallo.

use std::path::Path;

use cdc_crypto::device_key::ClaveAparato;
use cdc_store::sqlite::SqliteStore;
use cdc_store::ErrorDeAlmacen;

use crate::errors::{self, ErrorDeDominio};

/// El mensaje de "el almacén es más nuevo": el del catálogo, literal.
pub const MENSAJE_ALMACEN_NUEVO: &str = "Actualiza la app para hacer cambios aquí.";

/// El `code` de "el almacén es más nuevo": el del catálogo.
const CODE_ALMACEN_NUEVO: &str = "update_required";

/// El fallo del almacén cuando su versión es **más nueva** que la de la app.
///
/// Es el diagnóstico del propio almacén (`cdc-store`): **no** es un texto que ve
/// la persona (el que ve es [`MENSAJE_ALMACEN_NUEVO`]). El almacén no da un
/// `code` aparte para este caso, así que su texto es lo que distingue este
/// fallo de los demás: si el almacén cambiara el texto, la prueba de
/// `un_almacen_mas_nuevo_se_rechaza_sin_escribir` se pondría en rojo.
const FALLO_DEL_ALMACEN_MAS_NUEVO: &str = "el almacén es más nuevo que esta versión";

/// El `salt` de la derivación de la clave del aparato: el nombre de la app.
const SALT_DE_LA_APP: &[u8] = b"cuentasdecasa";

/// Abre el almacén de la app: migra si hace falta y comprueba la versión.
///
/// Un almacén **más nuevo** se rechaza **sin escribir nada**.
///
/// Devuelve `Err(ErrorDeDominio)` con `code: "update_required"` y el mensaje
/// del catálogo si el almacén es más nuevo.
pub fn arrancar(ruta: &Path) -> Result<SqliteStore, ErrorDeDominio> {
    SqliteStore::abrir(ruta, &clave_del_aparato(ruta)).map_err(traducir_el_fallo)
}

/// Traduce el fallo del almacén al error que cruza la interfaz.
///
/// El almacén es quien comprueba su versión (`cdc_store::schema::comprobar_version`):
/// un almacén más nuevo **no se abre ni se escribe**. Aquí solo se traduce ese
/// fallo al `code` del catálogo; los demás fallos son de la maquinaria.
fn traducir_el_fallo(fallo: ErrorDeAlmacen) -> ErrorDeDominio {
    if fallo.message == FALLO_DEL_ALMACEN_MAS_NUEVO {
        ErrorDeDominio {
            code: CODE_ALMACEN_NUEVO.to_string(),
            message: MENSAJE_ALMACEN_NUEVO.to_string(),
            campos: None,
        }
    } else {
        errors::inesperado()
    }
}

/// La clave del aparato con la que se abre el almacén.
///
/// En F1 **el almacén de credenciales del sistema todavía no se toca** (el
/// módulo `device_key` del almacén es de otra tarea: la duda **C-4** del
/// mapa), así que la clave se deriva de la **ruta del almacén** con el mismo
/// `salt` que usa el resto del proyecto.
///
/// Es un **sustituto** de la clave del sistema: cuando llegue el módulo
/// `device_key`, esta derivación se cambia por la de verdad.
fn clave_del_aparato(ruta: &Path) -> ClaveAparato {
    ClaveAparato::derivar(ruta.as_os_str().as_encoded_bytes(), SALT_DE_LA_APP)
}
