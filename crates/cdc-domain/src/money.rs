//! El dinero: céntimos enteros, su tope y el texto que teclea la gente.
//!
//! El importe es **siempre** un número entero de céntimos. Ningún módulo del
//! dominio usa un decimal para un importe.

/// El tope del importe, en céntimos (100.000 €). El legado usaba el mismo.
pub const TOPE_IMPORTE_CENTS: i64 = 100_000_000;

/// Un importe en céntimos enteros. Nunca un decimal.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub struct Cents(pub i64);

/// El importe que cruza la interfaz: el número y su texto.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct Importe {
    pub cents: i64,
    pub text: String,
}

/// Un importe que no vale: el motivo, para que el comando sepa qué campo señalar.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ErrorDeImporte {
    /// El texto no se entiende como un importe.
    Formato,
    /// El importe es mayor que `TOPE_IMPORTE_CENTS`, o es negativo.
    FueraDeRango,
}

/// El texto tecleado -> céntimos. `None` si no es un importe válido.
///
/// Acepta "12", "12,5", "12,50", "12.50", "1.234" (mil doscientos treinta y
/// cuatro: el punto en grupos de tres son millares), "1.234,56", "1234.56" y
/// espacios o "€" alrededor.
///
/// Rechaza el signo menos (un importe negativo no es un importe), más de dos
/// decimales, un formato ambiguo (un solo tipo de separador que aparece dos
/// veces) y los grupos de millares mal formados ("1.23.4", "1234.567").
pub fn parsear(texto: &str) -> Option<Cents> {
    let limpio = limpiar(texto);
    if !es_numero_con_separadores(&limpio) {
        return None;
    }

    let (entera, decimales) = partes_de(&limpio)?;
    let cents = entera.checked_mul(100)?.checked_add(decimales)?;
    Some(Cents(cents))
}

/// Los céntimos -> el texto que la interfaz enseña ("1.234,56 €").
///
/// Los millares van con un punto y los decimales con una coma; el símbolo va
/// detrás, con un espacio normal. Los negativos llevan el signo delante.
pub fn formatear(cents: i64) -> String {
    // El magnitud va en i128 para que el mínimo de i64 no se desborde al quitar
    // el signo.
    let negativo = cents < 0;
    let magnitud = if negativo {
        -(cents as i128)
    } else {
        cents as i128
    };
    let enteros = (magnitud / 100) as u128;
    let decimales = (magnitud % 100) as u8;
    let signo = if negativo { "-" } else { "" };
    format!("{}{},{:02} €", signo, con_millares(enteros), decimales)
}

/// Los céntimos -> `Importe` (el número y su texto).
pub fn importe(cents: i64) -> Importe {
    Importe {
        cents,
        text: formatear(cents),
    }
}

/// `true` si el importe cabe (0 <= cents <= TOPE_IMPORTE_CENTS).
pub fn cabe(cents: i64) -> bool {
    (0..=TOPE_IMPORTE_CENTS).contains(&cents)
}

/// Se quitan los espacios y el símbolo: el importe es lo que queda.
fn limpiar(texto: &str) -> String {
    texto
        .chars()
        .filter(|c| !c.is_whitespace() && *c != '€')
        .collect()
}

/// Solo se admiten dígitos y separadores: un signo menos es un importe
/// negativo, no un importe.
fn es_numero_con_separadores(texto: &str) -> bool {
    let mut anterior_separador = true; // al principio no puede haber separador
    for c in texto.chars() {
        if c.is_ascii_digit() {
            anterior_separador = false;
        } else if c == '.' || c == ',' {
            if anterior_separador {
                return false;
            }
            anterior_separador = true;
        } else {
            return false;
        }
    }
    !anterior_separador
}

/// Separa el importe en parte entera y céntimos. `None` si el formato no se
/// entiende.
fn partes_de(limpio: &str) -> Option<(i64, i64)> {
    let primera_coma = limpio.find(',');
    let ultima_coma = limpio.rfind(',');
    let primera_punto = limpio.find('.');
    let ultimo_punto = limpio.rfind('.');

    let decimal: Option<char>;
    let millares: Option<char>;

    if let (Some(ultima_coma), Some(ultimo_punto)) = (ultima_coma, ultimo_punto) {
        // Con los dos separadores, el último es el de decimales y el otro el de millares.
        if ultima_coma > ultimo_punto {
            decimal = Some(',');
            millares = Some('.');
        } else {
            decimal = Some('.');
            millares = Some(',');
        }
    } else if let Some(ultima_coma) = ultima_coma {
        // Con un solo tipo de separador, si aparece más de una vez no se sabe si
        // es de millares o de decimales: es un formato ambiguo y se rechaza en
        // vez de adivinar un importe.
        if primera_coma != Some(ultima_coma) {
            return None;
        }
        decimal = Some(',');
        millares = None;
    } else if let Some(ultimo_punto) = ultimo_punto {
        // Solo puntos: en España el punto separa los millares ("1.234" son mil
        // doscientos treinta y cuatro euros), así que si va en grupos de tres
        // tras un primer grupo sin cero delante, son millares. Si no, es el
        // punto decimal de quien escribe "12.50".
        if es_millares_con_puntos(limpio) {
            decimal = None;
            millares = Some('.');
        } else {
            if primera_punto != Some(ultimo_punto) {
                return None;
            }
            decimal = Some('.');
            millares = None;
        }
    } else {
        decimal = None;
        millares = None;
    }

    let (entera_texto, decimales_texto) = match decimal {
        Some(separador) => {
            let corte = limpio.rfind(separador)?;
            (&limpio[..corte], &limpio[corte + 1..])
        }
        None => (limpio, ""),
    };

    let entera_texto = match millares {
        Some(separador) => {
            // La parte entera va en grupos de tres: "1.234" vale, "1.23.4" no.
            let grupos: Vec<&str> = entera_texto.split(separador).collect();
            if grupos.len() < 2 {
                return None;
            }
            if !es_grupo_de_1_a_3(grupos[0]) {
                return None;
            }
            if !grupos[1..].iter().all(|grupo| es_grupo_de_3(grupo)) {
                return None;
            }
            grupos.concat()
        }
        None => entera_texto.to_string(),
    };

    if entera_texto.is_empty() || !entera_texto.chars().all(|c| c.is_ascii_digit()) {
        return None;
    }
    if !decimales_texto.chars().all(|c| c.is_ascii_digit()) {
        return None;
    }
    // Más de dos decimales no es un importe: se perderían céntimos.
    if decimales_texto.len() > 2 {
        return None;
    }

    let entera: i64 = entera_texto.parse().ok()?;
    let decimales: i64 = if decimales_texto.is_empty() {
        0
    } else {
        let valor: i64 = decimales_texto.parse().ok()?;
        valor * 10_i64.pow(2 - decimales_texto.len() as u32)
    };
    Some((entera, decimales))
}

/// El texto es un grupo de millares: "1.234", "12.345.678".
fn es_millares_con_puntos(texto: &str) -> bool {
    let grupos: Vec<&str> = texto.split('.').collect();
    if grupos.len() < 2 {
        return false;
    }
    // El primer grupo no puede empezar por cero (los millares no llevan ceros
    // de más) y va de una a tres cifras.
    let primero = grupos[0];
    if primero.is_empty() || primero.len() > 3 || !primero.chars().all(|c| c.is_ascii_digit()) {
        return false;
    }
    if primero.starts_with('0') {
        return false;
    }
    grupos[1..].iter().all(|grupo| es_grupo_de_3(grupo))
}

fn es_grupo_de_3(grupo: &str) -> bool {
    grupo.len() == 3 && grupo.chars().all(|c| c.is_ascii_digit())
}

fn es_grupo_de_1_a_3(grupo: &str) -> bool {
    !grupo.is_empty() && grupo.len() <= 3 && grupo.chars().all(|c| c.is_ascii_digit())
}

/// Los millares con un punto: 1234567 -> "1.234.567".
fn con_millares(enteros: u128) -> String {
    let digitos: Vec<char> = enteros.to_string().chars().collect();
    let mut salida = String::new();
    for (indice, digito) in digitos.iter().enumerate() {
        if indice > 0 && (digitos.len() - indice) % 3 == 0 {
            salida.push('.');
        }
        salida.push(*digito);
    }
    salida
}
