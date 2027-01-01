//! Las pruebas del dinero: los céntimos enteros, el tope, el parseo y el texto.

use cdc_domain::money::{cabe, formatear, importe, parsear, Cents, Importe, TOPE_IMPORTE_CENTS};

#[test]
fn los_céntimos_son_enteros() {
    // `Cents` solo admite enteros: `Cents(12.34)` ni compila.
    let doce = Cents(12);
    assert_eq!(doce.0, 12);

    // "12.34" son mil doscientos treinta y cuatro céntimos: nunca un decimal.
    assert_eq!(parsear("12.34"), Some(Cents(1234)));
    assert_eq!(parsear("12,34"), Some(Cents(1234)));
}

#[test]
fn un_importe_disparado_no_entra() {
    // El tope es el del legado: 100.000 €.
    assert_eq!(TOPE_IMPORTE_CENTS, 100_000_000);

    assert!(cabe(0));
    assert!(cabe(TOPE_IMPORTE_CENTS));
    assert!(!cabe(TOPE_IMPORTE_CENTS + 1));
    assert!(!cabe(-1));
    assert!(!cabe(i64::MAX));
    assert!(!cabe(i64::MIN));
}

#[test]
fn el_texto_formateado_se_vuelve_a_parsear() {
    for cents in [0_i64, 1, 99, 100, 123456789] {
        let texto = formatear(cents);
        assert_eq!(
            parsear(&texto),
            Some(Cents(cents)),
            "el texto «{texto}» no vuelve a leerse igual"
        );
    }
}

#[test]
fn el_texto_del_legado() {
    assert_eq!(formatear(123456), "1.234,56 €");
    assert_eq!(formatear(1200), "12,00 €");
    assert_eq!(formatear(50), "0,50 €");
    assert_eq!(formatear(-500), "-5,00 €");
    assert_eq!(formatear(0), "0,00 €");

    // El importe que cruza la interfaz lleva el número y su texto.
    let importe = importe(123456);
    assert_eq!(importe.cents, 123456);
    assert_eq!(importe.text, "1.234,56 €");
}

#[test]
fn los_textos_que_si_entran() {
    assert_eq!(parsear("12"), Some(Cents(1200)));
    assert_eq!(parsear("12,5"), Some(Cents(1250)));
    assert_eq!(parsear("12,50"), Some(Cents(1250)));
    assert_eq!(parsear("12.50"), Some(Cents(1250)));
    // El punto en grupos de tres son millares: mil doscientos treinta y cuatro.
    assert_eq!(parsear("1.234"), Some(Cents(123400)));
    assert_eq!(parsear("1.234,56"), Some(Cents(123456)));
    assert_eq!(parsear("1234.56"), Some(Cents(123456)));
    // Los espacios y el símbolo alrededor no estorban.
    assert_eq!(parsear(" 12,00 € "), Some(Cents(1200)));
}

#[test]
fn un_texto_raro_no_entra() {
    assert_eq!(parsear(""), None);
    assert_eq!(parsear("abc"), None);
    // Un signo menos es un importe negativo, no un importe.
    assert_eq!(parsear("-5"), None);
    assert_eq!(parsear("-5,00"), None);
    // Más de dos decimales: se perderían céntimos.
    assert_eq!(parsear("12,345"), None);
    // Millares mal formados.
    assert_eq!(parsear("1.23.4"), None);
    assert_eq!(parsear("1234.567"), None);
    // Un solo tipo de separador que aparece dos veces: es ambiguo.
    assert_eq!(parsear("1,234,567"), None);
    assert_eq!(parsear("12.34.56"), None);
}

#[test]
fn el_importe_cruza_como_json() {
    // El importe que cruza la interfaz lleva el número y su texto.
    let json = serde_json::to_string(&importe(123456)).expect("el importe se serializa");
    assert_eq!(json, r#"{"cents":123456,"text":"1.234,56 €"}"#);

    let vuelta: Importe = serde_json::from_str(&json).expect("el importe se vuelve a leer");
    assert_eq!(vuelta, importe(123456));
}
