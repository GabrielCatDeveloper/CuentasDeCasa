//! Los eventos: el `blob` de la tabla `eventos` y su cifrado.
//!
//! El `blob` es **un libro entero**: la lista de sus eventos, en JSON. Va
//! **cifrado con la clave del libro**, que a su vez va cifrada con la clave
//! del aparato (C-1) en la tabla `libros`.
//!
//! Para abrir el contenido hace falta la **clave del aparato**: con el solo
//! fichero del almacén no se puede leer el libro (requisito de seguridad
//! F1-R1).

use cdc_crypto::device_key::ClaveAparato;
use cdc_crypto::libro::ClaveLibro;
use cdc_domain::event::{BookId, Event};
use uuid::Uuid;

/// La versión del formato del evento que esta versión entiende.
const VERSION_EVENTO: u8 = 1;

/// La versión del formato del `blob` de la tabla `eventos`.
const VERSION_BLOB: u32 = 1;

/// El `salt` de la derivación de la clave del contenido del libro.
const SALT_CONTENIDO: &[u8] = b"cdc-store-contenido-v1";

/// El prefijo del AAD del contenido del libro: ata el cifrado al libro.
const PREFIJO_AAD: &str = "cdc-book-content-v1";

/// El tamaño del nonce (XChaCha20-Poly1305).
const TAMANO_NONCE: usize = 24;

/// El `blob` de la tabla `eventos`: un libro entero.
#[derive(Debug, serde::Serialize, serde::Deserialize)]
struct Blob {
    /// La versión del formato del blob.
    v: u32,
    /// Los eventos del libro.
    eventos: Vec<Event>,
}

/// Serializa los eventos de un libro al `blob` que se guarda en la tabla.
///
/// El `blob` es **un libro entero**: la lista de sus eventos, en JSON.
///
/// Un evento de una versión de formato que no se entiende **no se serializa**:
/// así el libro entero se rechaza y no se guarda a medias.
pub fn serializar(eventos: &[Event]) -> Result<Vec<u8>, String> {
    for evento in eventos {
        if evento.v != VERSION_EVENTO {
            return Err("un evento de una versión que no se entiende no se guarda".to_string());
        }
    }

    let blob = Blob {
        v: VERSION_BLOB,
        eventos: eventos.to_vec(),
    };

    serde_json::to_vec(&blob).map_err(|_| "no se pudo serializar el libro".to_string())
}

/// Deserializa el `blob` de la tabla `eventos`.
///
/// Un `blob` **tocado** o de una versión que no se entiende **no abre**: se
/// devuelve `Err`.
pub fn deserializar(blob: &[u8]) -> Result<Vec<Event>, String> {
    let blob: Blob =
        serde_json::from_slice(blob).map_err(|_| "el libro guardado no se entiende".to_string())?;

    if blob.v != VERSION_BLOB {
        return Err("el libro guardado es de una versión que no se entiende".to_string());
    }

    for evento in &blob.eventos {
        if evento.v != VERSION_EVENTO {
            return Err("el libro guardado es de una versión que no se entiende".to_string());
        }
    }

    Ok(blob.eventos)
}

/// Los eventos en el **orden total**: el que da `Book::en_orden`.
pub(crate) fn en_orden(book_id: &BookId, eventos: Vec<Event>) -> Vec<Event> {
    let mut libro = cdc_domain::book::Book::nuevo(book_id.clone());
    for evento in eventos {
        libro.anadir(evento);
    }
    libro.en_orden().into_iter().cloned().collect()
}

/// Cifra el `blob` del libro con la **clave del libro**.
///
/// La clave del libro es la que está **cifrada** en la tabla `libros` (con la
/// clave del aparato): solo quien tiene la clave del aparato puede abrir el
/// sobre y, con él, el contenido del libro.
pub(crate) fn cifrar(
    clave_libro: &ClaveLibro,
    libro: &BookId,
    blob: &[u8],
) -> Result<Vec<u8>, String> {
    let clave = clave_de_contenido(clave_libro);
    let nonce = nonce();

    let cifrado = clave
        .cifrar(&nonce, aad(libro).as_bytes(), blob)
        .ok_or("no se pudo cifrar el libro".to_string())?;

    let mut sobre = nonce.to_vec();
    sobre.extend_from_slice(&cifrado);
    Ok(sobre)
}

/// Descifra el `blob` del libro con la **clave del libro**.
pub(crate) fn descifrar(
    clave_libro: &ClaveLibro,
    libro: &BookId,
    sobre: &[u8],
) -> Result<Vec<u8>, String> {
    if sobre.len() < TAMANO_NONCE {
        return Err("el libro guardado no vale".to_string());
    }
    let (nonce, cuerpo) = sobre.split_at(TAMANO_NONCE);

    let mut bytes = [0u8; TAMANO_NONCE];
    bytes.copy_from_slice(nonce);

    let clave = clave_de_contenido(clave_libro);
    clave
        .descifrar(&bytes, aad(libro).as_bytes(), cuerpo)
        .ok_or("el libro guardado no abre".to_string())
}

/// La clave con la que se cifra el contenido del libro: sale de la **clave
/// del libro** (la que va en el sobre de la tabla `libros`).
///
/// No sale del **sobre**: el sobre está en el fichero del almacén, y de él
/// solo no se puede sacar el contenido (requisito de seguridad F1-R1).
fn clave_de_contenido(clave_libro: &ClaveLibro) -> ClaveAparato {
    ClaveAparato::derivar(&clave_libro.0, SALT_CONTENIDO)
}

/// El AAD del contenido del libro: ata el cifrado al libro.
fn aad(libro: &BookId) -> String {
    format!("{}|{}", PREFIJO_AAD, libro.0)
}

/// 24 bytes al azar para el nonce (XChaCha20-Poly1305).
///
/// El crate no depende de `rand`: los bytes salen de dos UUID v4, que sí son
/// al azar.
fn nonce() -> [u8; TAMANO_NONCE] {
    let uno = Uuid::new_v4();
    let otro = Uuid::new_v4();

    let mut bytes = [0u8; TAMANO_NONCE];
    bytes[..16].copy_from_slice(uno.as_bytes());
    bytes[16..].copy_from_slice(&otro.as_bytes()[..8]);
    bytes
}
