//! El sobre del libro: la clave de casa, cifrada con la clave del aparato.
//!
//! El sobre lleva su propio nonce (24 bytes) delante del cifrado, porque el
//! nonce tiene que ser **único por cifrado** y la clave del libro se cifra
//! varias veces a lo largo de la vida del libro.

use rand::rngs::OsRng;
use rand::RngCore;

use crate::device_key::ClaveAparato;

/// La clave de un libro (la clave de casa): 32 bytes.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ClaveLibro(pub [u8; 32]);

/// El prefijo del AAD del sobre: dice qué versión del sobre es.
const PREFIJO_AAD: &str = "cdc-book-key-v1";

/// Los bytes del nonce: 24 bytes (XChaCha20-Poly1305).
const TAMANO_NONCE: usize = 24;

impl ClaveLibro {
    /// Una clave de libro **nueva**: 32 bytes al azar.
    pub fn nueva() -> ClaveLibro {
        let mut clave = [0u8; 32];
        OsRng.fill_bytes(&mut clave);
        ClaveLibro(clave)
    }

    /// Cifra la clave del libro **con la clave del aparato** (para la columna
    /// `clave` de la tabla `libros`).
    ///
    /// El AAD es `"cdc-book-key-v1|<book>|<epoch>"`: el sobre ata la clave a
    /// **un** libro y a **una** época.
    pub fn cifrar(&self, aparato: &ClaveAparato, libro: &str, epoch: u32) -> Option<Vec<u8>> {
        // El nonce es único por cifrado: se genera aquí y va delante del
        // cifrado, para que `descifrar` sepa con qué nonce se cifró.
        let mut nonce = [0u8; TAMANO_NONCE];
        OsRng.fill_bytes(&mut nonce);

        let cifrado = aparato.cifrar(&nonce, Self::aad(libro, epoch).as_bytes(), &self.0)?;

        let mut sobre = nonce.to_vec();
        sobre.extend_from_slice(&cifrado);
        Some(sobre)
    }

    /// Descifra lo que `cifrar` hizo. `None` si no abre.
    pub fn descifrar(
        aparato: &ClaveAparato,
        libro: &str,
        epoch: u32,
        cifrado: &[u8],
    ) -> Option<ClaveLibro> {
        if cifrado.len() < TAMANO_NONCE {
            return None;
        }
        let (nonce, cuerpo) = cifrado.split_at(TAMANO_NONCE);

        let mut bytes = [0u8; TAMANO_NONCE];
        bytes.copy_from_slice(nonce);

        let claro = aparato.descifrar(&bytes, Self::aad(libro, epoch).as_bytes(), cuerpo)?;
        if claro.len() != 32 {
            return None;
        }

        let mut clave = [0u8; 32];
        clave.copy_from_slice(&claro);
        Some(ClaveLibro(clave))
    }

    /// El AAD del sobre: `"cdc-book-key-v1|<book>|<epoch>"`.
    fn aad(libro: &str, epoch: u32) -> String {
        format!("{PREFIJO_AAD}|{libro}|{epoch}")
    }
}
