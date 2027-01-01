//! Los libros: su tipo (`house`, `me` o `pair`) a partir de su prefijo, y la
//! clave con la que va cifrado su contenido.
//!
//! El `bookId` es una **cadena opaca con prefijo**, no un enum: los tres
//! prefijos están registrados desde F1, aunque el libro propio y el de pareja
//! todavía no tengan nada dentro.

use cdc_crypto::device_key::ClaveAparato;
use cdc_crypto::libro::ClaveLibro;
use cdc_domain::event::BookId;

/// El tipo del libro de una casa.
const TIPO_CASA: &str = "house";

/// El tipo del libro propio de una persona.
const TIPO_MI: &str = "me";

/// El tipo del libro de una pareja.
const TIPO_PAREJA: &str = "pair";

/// El prefijo del libro de una casa (el de `cdc-domain::event`).
const PREFIJO_CASA: &str = "house:";

/// El prefijo del libro propio de una persona (el de `cdc-domain::event`).
const PREFIJO_MI: &str = "me:";

/// El prefijo del libro de una pareja (el de `cdc-domain::event`).
const PREFIJO_PAREJA: &str = "pair:";

/// El tipo de un libro: "house" | "me" | "pair". Los tres están registrados
/// desde F1 (aunque `me:` y `pair:` estén vacíos).
///
/// `None` si el prefijo no es uno de los tres: es un libro de una versión más
/// nueva.
pub fn tipo_de_libro(book_id: &BookId) -> Option<&'static str> {
    if book_id.0.starts_with(PREFIJO_CASA) {
        Some(TIPO_CASA)
    } else if book_id.0.starts_with(PREFIJO_MI) {
        Some(TIPO_MI)
    } else if book_id.0.starts_with(PREFIJO_PAREJA) {
        Some(TIPO_PAREJA)
    } else {
        None
    }
}

/// `true` si el libro es el de una casa.
pub fn es_libro_de_casa(book_id: &BookId) -> bool {
    tipo_de_libro(book_id) == Some(TIPO_CASA)
}

/// El libro de un tipo, con su id detrás del prefijo.
///
/// `None` si el tipo no es uno de los tres.
pub fn libro_de_tipo(tipo: &str, id: &str) -> Option<BookId> {
    match tipo {
        TIPO_CASA => Some(BookId(format!("{}{}", PREFIJO_CASA, id))),
        TIPO_MI => Some(BookId(format!("{}{}", PREFIJO_MI, id))),
        TIPO_PAREJA => Some(BookId(format!("{}{}", PREFIJO_PAREJA, id))),
        _ => None,
    }
}

/// El **sobre** de la clave de un libro nuevo: la clave del libro, cifrada con
/// la clave del aparato.
///
/// La clave es **nueva** (32 bytes al azar): cada libro tiene la suya, y solo
/// la rota `key_rotated` (F4) la cambia.
pub(crate) fn sobre_de_libro_nuevo(
    aparato: &ClaveAparato,
    libro: &BookId,
    epoch: u32,
) -> Result<Vec<u8>, String> {
    let clave = ClaveLibro::nueva();
    clave
        .cifrar(aparato, &libro.0, epoch)
        .ok_or_else(|| "no se pudo cifrar la clave del libro".to_string())
}

/// Abre el **sobre** de un libro (la columna `clave` de la tabla `libros`) y
/// devuelve la **clave del libro**.
///
/// El sobre va cifrado con la clave del aparato (C-1) y ata la clave al
/// **libro** y a la **época**: si no encaja, no abre. Sin la clave del
/// aparato no se abre ningún libro (requisito de seguridad F1-R1).
pub(crate) fn abrir_sobre(
    aparato: &ClaveAparato,
    libro: &BookId,
    epoch: u32,
    sobre: &[u8],
) -> Result<ClaveLibro, String> {
    ClaveLibro::descifrar(aparato, &libro.0, epoch, sobre)
        .ok_or_else(|| "la clave del libro no abre".to_string())
}
