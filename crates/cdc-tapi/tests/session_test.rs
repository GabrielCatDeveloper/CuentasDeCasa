//! Las pruebas de la sesión: el periodo en curso, el idioma y la persona local.

use cdc_tapi::session::Session;

/// El instante de ejemplo: el 1 de enero de 2026 (en milisegundos).
const INSTANTE: i64 = 1_767_225_600_000;

#[test]
fn el_author_es_el_person_id_local() {
    let sesion = Session::nueva(INSTANTE);

    // El `author` de los eventos de esta sesión es su persona local.
    assert_eq!(sesion.author(), sesion.person_id);
}

#[test]
fn una_sesion_nueva_tiene_autor_y_aparato_nuevos() {
    let primera = Session::nueva(INSTANTE);
    let segunda = Session::nueva(INSTANTE);

    // Cada sesión nueva tiene su persona y su aparato: **nuevos**.
    assert_ne!(
        primera.person_id, segunda.person_id,
        "la persona de una sesión nueva es nueva"
    );
    assert_ne!(
        primera.device_id, segunda.device_id,
        "el aparato de una sesión nueva es nuevo"
    );

    // Y la persona no es el aparato: son dos cosas distintas.
    assert_ne!(
        primera.person_id, primera.device_id,
        "la persona y el aparato son distintos"
    );
}

#[test]
fn el_idioma_por_defecto_es_el_castellano() {
    let sesion = Session::nueva(INSTANTE);

    assert_eq!(
        sesion.idioma, "es",
        "el idioma por defecto es el castellano"
    );
}

#[test]
fn el_periodo_en_curso_es_el_mes_del_now_inyectado() {
    let sesion = Session::nueva(INSTANTE);

    // El periodo en curso es el mes del `now` inyectado, en "YYYY-MM".
    assert_eq!(sesion.periodo, "2026-01");
}
