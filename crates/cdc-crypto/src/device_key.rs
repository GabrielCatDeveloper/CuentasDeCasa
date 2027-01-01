//! La clave del aparato: la clave que sale del almacén de credenciales del
//! sistema y con la que se cifran las claves de los libros.
//!
//! En F1 el almacén de credenciales del sistema **no** se toca todavía: aquí
//! solo está el tipo y la derivación. Quien guarda y lee la clave en el
//! almacén del sistema es el módulo `device_key` del almacén (otra tarea).

use chacha20poly1305::aead::{Aead, KeyInit, Payload};
use chacha20poly1305::{XChaCha20Poly1305, XNonce};
use hkdf::Hkdf;
use sha2::Sha256;

/// La clave del aparato: 32 bytes, derivados de la clave del sistema.
///
/// En F1 el almacén de credenciales del sistema **no** se toca todavía: esta
/// tarea solo define el tipo y la derivación. Quien guarda y lee la clave en
/// el almacén del sistema es el módulo `device_key` del almacén (otra tarea).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ClaveAparato(pub [u8; 32]);

impl ClaveAparato {
    /// Deriva la clave del aparato de una **clave del sistema** con HKDF.
    ///
    /// El `salt` es lo que distingue una clave de otra: en F1 es el nombre de
    /// la app.
    pub fn derivar(clave_sistema: &[u8], salt: &[u8]) -> ClaveAparato {
        let hkdf = Hkdf::<Sha256>::new(Some(salt), clave_sistema);
        let mut clave = [0u8; 32];
        // 32 bytes caben de sobra en HKDF-SHA256 (su máximo es 255 bytes por
        // bloque): esto no puede fallar.
        hkdf.expand(&[], &mut clave)
            .expect("32 bytes caben en HKDF-SHA256");
        ClaveAparato(clave)
    }

    /// La clave del libro, a partir de la clave del aparato: 32 bytes.
    ///
    /// El `info` ata la clave derivada a su libro: dos libros con la misma
    /// clave del aparato tienen claves de libro **distintas**.
    pub fn clave_de_libro(&self, libro: &str) -> [u8; 32] {
        let hkdf = Hkdf::<Sha256>::new(None, &self.0);
        let mut clave = [0u8; 32];
        hkdf.expand(libro.as_bytes(), &mut clave)
            .expect("32 bytes caben en HKDF-SHA256");
        clave
    }

    /// Cifra un texto con la clave del aparato (XChaCha20-Poly1305).
    ///
    /// El `aad` va **autenticado** pero **no** cifrado: atar el sobre a un
    /// libro y a una época.
    ///
    /// Devuelve `None` si el **nonce** no tiene el tamaño que hace falta.
    pub fn cifrar(&self, nonce: &[u8; 24], aad: &[u8], texto: &[u8]) -> Option<Vec<u8>> {
        let cifrador = XChaCha20Poly1305::new_from_slice(self.0.as_slice()).ok()?;
        cifrador
            .encrypt(
                XNonce::from_slice(nonce.as_slice()),
                Payload { msg: texto, aad },
            )
            .ok()
    }

    /// Descifra lo que `cifrar` hizo. `None` si no abre (el nonce, el AAD o
    /// la etiqueta no valen).
    pub fn descifrar(&self, nonce: &[u8; 24], aad: &[u8], cifrado: &[u8]) -> Option<Vec<u8>> {
        let cifrador = XChaCha20Poly1305::new_from_slice(self.0.as_slice()).ok()?;
        cifrador
            .decrypt(
                XNonce::from_slice(nonce.as_slice()),
                Payload { msg: cifrado, aad },
            )
            .ok()
    }
}
