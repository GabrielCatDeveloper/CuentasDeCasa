//! El periodo: el mes ("YYYY-MM") y las frecuencias de los gastos.
//!
//! El dominio no lee el reloj: el instante llega inyectado.

/// Un mes: "YYYY-MM".
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Period {
    pub anio: u16,
    pub mes: u8,
}

/// Cada cuánto se repite un gasto.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Frecuencia {
    Mensual,
    Bimensual,
    Trimestral,
    Semestral,
    Anual,
    UnaVez,
}

/// `true` si el texto tiene la forma "YYYY-MM" y el mes va de 1 a 12.
pub fn es_periodo_valido(texto: &str) -> bool {
    parsear_periodo(texto).is_some()
}

/// El mes de un texto "YYYY-MM". `None` si no es válido.
pub fn parsear_periodo(texto: &str) -> Option<Period> {
    let (anio_texto, mes_texto) = texto.split_once('-')?;
    if anio_texto.len() != 4 || mes_texto.len() != 2 {
        return None;
    }
    if !anio_texto.chars().all(|c| c.is_ascii_digit()) {
        return None;
    }
    if !mes_texto.chars().all(|c| c.is_ascii_digit()) {
        return None;
    }
    let anio: u16 = anio_texto.parse().ok()?;
    let mes: u8 = mes_texto.parse().ok()?;
    if !(1..=12).contains(&mes) {
        return None;
    }
    Some(Period { anio, mes })
}

/// El periodo como texto "YYYY-MM".
pub fn texto_periodo(period: Period) -> String {
    format!("{:04}-{:02}", period.anio, period.mes)
}

/// `true` si el gasto toca el mes `period`, contando desde `start`.
///
/// `monthly` = todos los meses; `bimonthly`/`quarterly`/`semiannual`/`yearly` =
/// cada 2/3/6/12 meses contando desde `start`; `once` = solo en `start`.
/// **Nunca antes de `start`.**
pub fn is_due(frecuencia: Frecuencia, start: Period, period: Period) -> bool {
    let meses = meses_entre(start, period);
    if meses < 0 {
        return false;
    }
    match frecuencia {
        Frecuencia::UnaVez => meses == 0,
        Frecuencia::Mensual => true,
        Frecuencia::Bimensual => meses % 2 == 0,
        Frecuencia::Trimestral => meses % 3 == 0,
        Frecuencia::Semestral => meses % 6 == 0,
        Frecuencia::Anual => meses % 12 == 0,
    }
}

/// El mes del `now` inyectado (el comando lo inyecta; el dominio no lee el reloj).
///
/// Los milisegundos se cuentan desde 1970 en UTC: el dominio no conoce husos
/// horarios.
pub fn periodo_de(epoch_millis: i64) -> Period {
    let segundos = epoch_millis.div_euclid(1_000);
    let dias = segundos.div_euclid(86_400);
    let (anio, mes, _) = civil_de_dias(dias);
    Period { anio, mes }
}

/// El instante en **ISO 8601 UTC** (como el legado: `new Date(at).toISOString()`).
///
/// Los milisegundos se cuentan desde 1970 en UTC: el dominio no conoce husos
/// horarios.
pub fn instante_iso(epoch_millis: i64) -> String {
    let segundos = epoch_millis.div_euclid(1_000);
    let dias = segundos.div_euclid(86_400);
    let resto_del_dia = segundos.rem_euclid(86_400);
    let (anio, mes, dia) = civil_de_dias(dias);

    format!(
        "{:04}-{:02}-{:02}T{:02}:{:02}:{:02}.{:03}Z",
        anio,
        mes,
        dia,
        resto_del_dia / 3_600,
        (resto_del_dia % 3_600) / 60,
        resto_del_dia % 60,
        epoch_millis.rem_euclid(1_000)
    )
}

/// Los meses entre dos periodos: negativo si `hasta` es anterior a `desde`.
fn meses_entre(desde: Period, hasta: Period) -> i64 {
    (hasta.anio as i64 - desde.anio as i64) * 12 + (hasta.mes as i64 - desde.mes as i64)
}

/// Los días desde 1970 -> el año, el mes y el día (algoritmo civil estándar).
fn civil_de_dias(dias: i64) -> (u16, u8, u8) {
    let z = dias + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let dia_del_era = z - era * 146_097; // [0, 146096]
    let anio_del_era =
        (dia_del_era - dia_del_era / 1460 + dia_del_era / 36524 - dia_del_era / 146_096) / 365; // [0, 399]
    let anio = anio_del_era + era * 400;
    let dia_del_anio = dia_del_era - (365 * anio_del_era + anio_del_era / 4 - anio_del_era / 100); // [0, 365]
    let mes_del_era = (5 * dia_del_anio + 2) / 153; // [0, 11]
    let dia = dia_del_anio - (153 * mes_del_era + 2) / 5 + 1; // [1, 31]
    let mes = if mes_del_era < 10 {
        mes_del_era + 3
    } else {
        mes_del_era - 9
    }; // [1, 12]
    let anio = if mes <= 2 { anio + 1 } else { anio };
    // El año no cabe en u16: se satura en vez de dar la vuelta.
    let anio = anio.clamp(0, u16::MAX as i64) as u16;
    (anio, mes as u8, dia as u8)
}
