//! El reparto por pesos: el método del resto mayor.
//!
//! Las partes suman **exactamente** el importe, al céntimo. Los céntimos que
//! sobran van de uno en uno a las partes con mayor resto; a igual resto, a la que
//! va antes en la lista.

use uuid::Uuid;

use crate::money::Cents;

/// El motivo por el que un reparto no se puede calcular.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ErrorDeReparto {
    /// No hay nadie a quien repartir.
    SinParticipantes,
    /// Todos los pesos son 0.
    PesosEnCero,
    /// El importe no es un entero >= 0.
    ImporteInvalido,
    /// Un peso no es un entero >= 0.
    PesoInvalido,
}

/// Una persona y su peso.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Peso {
    pub person_id: Uuid,
    pub weight: i64,
}

/// Una parte: la persona y lo que le toca.
///
/// Es `serde` porque el gasto del dominio lleva sus partes dentro
/// (`GastoConReparto`).
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct Parte {
    pub person_id: Uuid,
    pub amount_cents: i64,
}

/// Reparte `amount_cents` entre los pesos por el método del resto mayor.
///
/// Devuelve `Err` con el motivo si el reparto no se puede calcular. Las partes
/// salen **en el mismo orden que los pesos** y suman **exactamente**
/// `amount_cents`.
pub fn repartir(amount_cents: i64, pesos: &[Peso]) -> Result<Vec<Parte>, ErrorDeReparto> {
    if amount_cents < 0 {
        return Err(ErrorDeReparto::ImporteInvalido);
    }
    if pesos.is_empty() {
        return Err(ErrorDeReparto::SinParticipantes);
    }
    if pesos.iter().any(|peso| peso.weight < 0) {
        return Err(ErrorDeReparto::PesoInvalido);
    }

    // El total y los productos van en i128: con importes altos, importe × peso
    // se sale de i64 y perdería precisión.
    let total: i128 = pesos.iter().map(|peso| peso.weight as i128).sum();
    if total == 0 {
        return Err(ErrorDeReparto::PesosEnCero);
    }

    let importe = amount_cents as i128;
    let mut bases: Vec<Cents> = Vec::with_capacity(pesos.len());
    let mut restos: Vec<i128> = Vec::with_capacity(pesos.len());
    for peso in pesos {
        let producto = importe * peso.weight as i128;
        bases.push(Cents((producto / total) as i64));
        restos.push(producto % total);
    }

    // Los céntimos que sobran se dan de uno en uno a las partes con mayor resto;
    // a igual resto, a la que va antes en la lista.
    let mut orden: Vec<usize> = (0..pesos.len()).collect();
    orden.sort_by(|a, b| restos[*b].cmp(&restos[*a]).then(a.cmp(b)));
    let repartido: i128 = bases.iter().map(|base| base.0 as i128).sum();
    let mut sobrantes = importe - repartido;
    for indice in orden {
        if sobrantes <= 0 {
            break;
        }
        bases[indice].0 += 1;
        sobrantes -= 1;
    }

    Ok(pesos
        .iter()
        .zip(bases)
        .map(|(peso, base)| Parte {
            person_id: peso.person_id,
            amount_cents: base.0,
        })
        .collect())
}
