//! Las pruebas del cifrado: la clave del aparato y el sobre del libro.

use cdc_crypto::device_key::ClaveAparato;
use cdc_crypto::libro::ClaveLibro;

/// La clave del sistema de ejemplo: son bytes de prueba, no una clave real.
const CLAVE_SISTEMA: &[u8] = b"clave-del-sistema-de-prueba";

/// El `salt` de ejemplo: en la app es el nombre de la app.
const SALT: &[u8] = b"cuentasdecasa";

/// El libro de ejemplo.
const LIBRO: &str = "house:11111111-1111-4111-8111-111111111111";

/// El AAD de ejemplo: ata el sobre a un libro y a una época.
const AAD: &[u8] = b"cdc-book-key-v1|house:11111111-1111-4111-8111-111111111111|1";

/// Un nonce de ejemplo: 24 bytes (XChaCha20-Poly1305).
const NONCE: [u8; 24] = [0u8; 24];

/// Otro nonce de ejemplo, distinto del anterior.
const OTRO_NONCE: [u8; 24] = [1u8; 24];

/// La clave del aparato de ejemplo.
fn aparato() -> ClaveAparato {
    ClaveAparato::derivar(CLAVE_SISTEMA, SALT)
}

#[test]
fn la_clave_del_aparato_es_determinista() {
    let una = ClaveAparato::derivar(CLAVE_SISTEMA, SALT);
    let otra = ClaveAparato::derivar(CLAVE_SISTEMA, SALT);

    assert_eq!(una, otra);
    assert_eq!(una.0.len(), 32);
}

#[test]
fn claves_distintas_dan_claves_distintas() {
    let una = ClaveAparato::derivar(b"clave-del-sistema-una", SALT);
    let otra = ClaveAparato::derivar(b"clave-del-sistema-otra", SALT);

    assert_ne!(una, otra);
}

#[test]
fn cada_libro_tiene_su_clave() {
    let aparato = aparato();
    let uno = aparato.clave_de_libro(LIBRO);
    let otro = aparato.clave_de_libro("house:22222222-2222-4222-8222-222222222222");

    // La misma clave del aparato y el mismo libro dan la misma clave.
    assert_eq!(uno, aparato.clave_de_libro(LIBRO));
    // Libros distintos, claves distintas.
    assert_ne!(uno, otro);
    assert_eq!(uno.len(), 32);
}

#[test]
fn el_texto_cifrado_se_abre() {
    let aparato = aparato();

    for texto in ["Luz", "82,30 €"] {
        let cifrado = aparato
            .cifrar(&NONCE, AAD, texto.as_bytes())
            .expect("el texto se cifra");

        let abierto = aparato
            .descifrar(&NONCE, AAD, &cifrado)
            .expect("el texto cifrado se abre");

        assert_eq!(abierto, texto.as_bytes().to_vec());

        // El AAD va autenticado, no cifrado: no aparece en el texto cifrado
        // (no se puede buscar el nombre de un libro dentro del cifrado).
        assert!(!cifrado.windows(AAD.len()).any(|trozo| trozo == AAD));
    }
}

#[test]
fn un_texto_vacio_se_abre() {
    let aparato = aparato();

    let cifrado = aparato.cifrar(&NONCE, AAD, b"").expect("el vacío se cifra");
    let abierto = aparato.descifrar(&NONCE, AAD, &cifrado).expect("se abre");

    assert!(abierto.is_empty());
}

#[test]
fn un_aad_distinto_no_abre() {
    let aparato = aparato();
    let cifrado = aparato
        .cifrar(&NONCE, AAD, "82,30 €".as_bytes())
        .expect("el texto se cifra");

    // El AAD va autenticado: con otro AAD el sobre no abre.
    let otro_aad = b"cdc-book-key-v1|house:11111111-1111-4111-8111-111111111111|2";
    assert!(aparato.descifrar(&NONCE, otro_aad, &cifrado).is_none());
}

#[test]
fn un_texto_tocado_no_abre() {
    let aparato = aparato();
    let mut cifrado = aparato
        .cifrar(&NONCE, AAD, "Luz".as_bytes())
        .expect("el texto se cifra");

    // Se toca un byte del cifrado: la etiqueta ya no vale.
    cifrado[0] ^= 0x01;
    assert!(aparato.descifrar(&NONCE, AAD, &cifrado).is_none());
}

#[test]
fn un_nonce_distinto_da_otro_cifrado() {
    let aparato = aparato();
    let uno = aparato.cifrar(&NONCE, AAD, b"Luz").expect("se cifra");
    let otro = aparato.cifrar(&OTRO_NONCE, AAD, b"Luz").expect("se cifra");

    // El mismo texto con otro nonce da otro cifrado.
    assert_ne!(uno, otro);
    // Y el cifrado anterior no abre con el nonce nuevo.
    assert!(aparato.descifrar(&OTRO_NONCE, AAD, &uno).is_none());
}

#[test]
fn la_clave_del_libro_se_abre() {
    let aparato = aparato();
    let clave = ClaveLibro::nueva();

    // Dos claves nuevas son distintas, y la clave son 32 bytes.
    assert_ne!(clave, ClaveLibro::nueva());
    assert_eq!(clave.0.len(), 32);

    let sobre = clave.cifrar(&aparato, LIBRO, 1).expect("la clave se cifra");
    let abierta = ClaveLibro::descifrar(&aparato, LIBRO, 1, &sobre).expect("la clave se abre");

    assert_eq!(clave, abierta);
}

#[test]
fn la_clave_de_otro_libro_no_abre() {
    let aparato = aparato();
    let clave = ClaveLibro::nueva();
    let sobre = clave.cifrar(&aparato, LIBRO, 1).expect("la clave se cifra");

    let otro_libro = "house:22222222-2222-4222-8222-222222222222";
    assert!(ClaveLibro::descifrar(&aparato, otro_libro, 1, &sobre).is_none());
}

#[test]
fn la_clave_de_otra_epoca_no_abre() {
    let aparato = aparato();
    let clave = ClaveLibro::nueva();
    let sobre = clave.cifrar(&aparato, LIBRO, 1).expect("la clave se cifra");

    assert!(ClaveLibro::descifrar(&aparato, LIBRO, 2, &sobre).is_none());
}

#[test]
fn la_clave_con_otra_clave_de_aparato_no_abre() {
    let aparato = aparato();
    let clave = ClaveLibro::nueva();
    let sobre = clave.cifrar(&aparato, LIBRO, 1).expect("la clave se cifra");

    let otro_aparato = ClaveAparato::derivar(b"otra-clave-del-sistema", SALT);
    assert!(ClaveLibro::descifrar(&otro_aparato, LIBRO, 1, &sobre).is_none());
}
