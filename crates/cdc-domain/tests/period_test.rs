//! Las pruebas del periodo: el mes ("YYYY-MM") y las frecuencias de los gastos.

use cdc_domain::period::{
    es_periodo_valido, is_due, parsear_periodo, periodo_de, texto_periodo, Frecuencia, Period,
};

fn periodo(anio: u16, mes: u8) -> Period {
    Period { anio, mes }
}

#[test]
fn un_periodo_invalido_no_entra() {
    assert!(!es_periodo_valido("2026-13"));
    assert!(!es_periodo_valido("2026-00"));
    assert!(!es_periodo_valido("2026-1"));
    assert!(!es_periodo_valido("26-01"));
    assert!(!es_periodo_valido("2026-12-01"));
    assert!(!es_periodo_valido(""));

    assert_eq!(parsear_periodo("2026-13"), None);
    assert_eq!(parsear_periodo("2026-00"), None);
    assert_eq!(parsear_periodo("2026-1"), None);
    assert_eq!(parsear_periodo("26-01"), None);

    assert!(es_periodo_valido("2026-01"));
    assert!(es_periodo_valido("2026-12"));
    assert_eq!(parsear_periodo("2026-03"), Some(periodo(2026, 3)));
}

#[test]
fn un_cargo_mensual_da_un_cargo_al_mes() {
    let inicio = periodo(2026, 1);
    assert!(is_due(Frecuencia::Mensual, inicio, periodo(2026, 1)));
    assert!(is_due(Frecuencia::Mensual, inicio, periodo(2026, 2)));
    assert!(is_due(Frecuencia::Mensual, inicio, periodo(2027, 1)));

    // Nunca antes de empezar.
    assert!(!is_due(Frecuencia::Mensual, inicio, periodo(2025, 12)));
}

#[test]
fn un_gasto_no_toca_ese_mes() {
    let inicio = periodo(2026, 1);

    // Cada dos meses: sí en el mes de arranque, no en el siguiente.
    assert!(is_due(Frecuencia::Bimensual, inicio, periodo(2026, 1)));
    assert!(!is_due(Frecuencia::Bimensual, inicio, periodo(2026, 2)));
    assert!(is_due(Frecuencia::Bimensual, inicio, periodo(2026, 3)));
    assert!(is_due(Frecuencia::Bimensual, inicio, periodo(2026, 5)));

    // Cada tres meses.
    assert!(!is_due(Frecuencia::Trimestral, inicio, periodo(2026, 3)));
    assert!(is_due(Frecuencia::Trimestral, inicio, periodo(2026, 4)));

    // Cada seis meses.
    assert!(!is_due(Frecuencia::Semestral, inicio, periodo(2026, 6)));
    assert!(is_due(Frecuencia::Semestral, inicio, periodo(2026, 7)));

    // Cada doce meses.
    assert!(!is_due(Frecuencia::Anual, inicio, periodo(2026, 12)));
    assert!(is_due(Frecuencia::Anual, inicio, periodo(2027, 1)));
}

#[test]
fn una_vez_solo_en_su_mes() {
    let inicio = periodo(2026, 1);
    assert!(is_due(Frecuencia::UnaVez, inicio, periodo(2026, 1)));
    assert!(!is_due(Frecuencia::UnaVez, inicio, periodo(2026, 2)));
    assert!(!is_due(Frecuencia::UnaVez, inicio, periodo(2025, 12)));
}

#[test]
fn el_periodo_se_va_y_vuelve() {
    let p = periodo(2026, 3);
    assert_eq!(texto_periodo(p), "2026-03");
    assert_eq!(parsear_periodo(&texto_periodo(p)), Some(p));
}

#[test]
fn el_mes_del_instante_inyectado() {
    // El dominio no lee el reloj: el instante va inyectado, en milisegundos.
    assert_eq!(periodo_de(0), periodo(1970, 1));
    assert_eq!(periodo_de(1_767_225_600_000), periodo(2026, 1));
    assert_eq!(periodo_de(1_767_139_200_000), periodo(2025, 12));
    // El último milisegundo de enero sigue siendo enero.
    assert_eq!(periodo_de(1_769_903_999_999), periodo(2026, 1));
    assert_eq!(periodo_de(1_769_904_000_000), periodo(2026, 2));
}
