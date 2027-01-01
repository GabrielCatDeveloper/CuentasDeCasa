//! El reparto del mes: lo que le toca a cada persona, con el desglose.
//!
//! El **total** de una persona es un **dato**: la suma de sus conceptos, que se
//! calcula aquí. La interfaz pinta el total que viene; si no cuadra, el bug es
//! del backend.

use std::collections::BTreeMap;

use cdc_domain::house::{pesos_de_la_casa, Casa};
use cdc_domain::split::ErrorDeReparto;
use uuid::Uuid;

use crate::charges_of::charges_of;
use crate::fold_expenses::CatalogoGastos;

/// Lo que le toca a cada persona en un mes, con el desglose por concepto.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct RepartoDelMes {
    pub period: String,
    pub personas: Vec<LineaPersona>,
}

/// Una línea por persona que participa.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct LineaPersona {
    pub person_id: Uuid,
    pub name: Option<String>,
    pub total_cents: i64,
    pub conceptos: Vec<LineaConcepto>,
}

/// El desglose: de qué gasto viene el importe.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct LineaConcepto {
    pub expense_id: Uuid,
    pub name: Option<String>,
    pub amount_cents: i64,
}

/// Calcula el reparto del mes.
///
/// - `period`: el mes que se consulta.
/// - `now`: el instante del aparato (lo inyecta el comando).
/// - `gastos`: el catálogo plegado.
/// - `casa`: el estado de la casa.
///
/// **Err** con `ErrorDeReparto::SinParticipantes` si **nadie** en la casa
/// participa: es el error `no_participants` del comando.
///
/// Si hay participantes pero el mes **no tiene cargos**, la lista de personas
/// llega **vacía**: no es un error.
pub fn reparto_del_mes(
    gastos: &CatalogoGastos,
    casa: &Casa,
    period: &str,
    now: i64,
) -> Result<RepartoDelMes, ErrorDeReparto> {
    // Si no hay nadie en la casa entre quien repartir, el reparto no se puede
    // calcular.
    if pesos_de_la_casa(casa).is_empty() {
        return Err(ErrorDeReparto::SinParticipantes);
    }

    let cargos = charges_of(gastos, casa, period, now)?;

    // Los conceptos de cada persona: uno por cargo en el que tiene parte.
    // El mapa va por `person_id`, para que las personas salgan en el mismo
    // orden en todos los dispositivos.
    let mut por_persona: BTreeMap<Uuid, Vec<LineaConcepto>> = BTreeMap::new();
    for cargo in &cargos {
        let expense_id = match cargo.expense_id {
            Some(expense_id) => expense_id,
            // Un cargo sin gasto detrás (el suelto, de F2) no da concepto.
            None => continue,
        };
        for parte in &cargo.shares {
            por_persona
                .entry(parte.person_id)
                .or_default()
                .push(LineaConcepto {
                    expense_id,
                    name: cargo.name.clone(),
                    amount_cents: parte.amount_cents,
                });
        }
    }

    let mut personas = Vec::with_capacity(por_persona.len());
    for (person_id, mut conceptos) in por_persona {
        // Los conceptos salen por `expense_id`.
        conceptos.sort_by_key(|concepto| concepto.expense_id);
        // El total es la suma de sus conceptos.
        let total_cents = conceptos.iter().map(|concepto| concepto.amount_cents).sum();
        // La línea de quien no tiene nada que pagar en el mes no sale.
        if total_cents == 0 {
            continue;
        }
        personas.push(LineaPersona {
            person_id,
            name: nombre_de(casa, person_id),
            total_cents,
            conceptos,
        });
    }

    Ok(RepartoDelMes {
        period: period.to_string(),
        personas,
    })
}

/// El nombre de una persona: el que hay en el libro de la casa.
fn nombre_de(casa: &Casa, person_id: Uuid) -> Option<String> {
    casa.miembros
        .get(&person_id)
        .and_then(|miembro| miembro.name.clone())
}
