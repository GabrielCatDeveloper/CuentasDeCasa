//! Los cargos de un mes.
//!
//! El cargo **no se guarda**: se calcula al plegar. Del catálogo de gastos sale
//! un cargo por cada gasto que toca el mes, desde su mes de inicio y hasta el
//! mes del `now` inyectado, con el id determinista `<expenseId>:<YYYY-MM>`.

use cdc_domain::charge::{id_de_cargo, Cargo, EstadoCargo, Parte};
use cdc_domain::expense::FrecuenciaGasto;
use cdc_domain::house::{pesos_de_la_casa, Casa};
use cdc_domain::period::{is_due, parsear_periodo, periodo_de, Frecuencia};
use cdc_domain::split::{repartir, ErrorDeReparto, Peso};

use crate::fold_expenses::CatalogoGastos;

/// Los cargos de un mes.
///
/// - `period`: el mes que se consulta (lo pasa la interfaz).
/// - `now`: el instante del aparato (lo inyecta el comando). **Los ids se
///   generan hasta el mes de `now`**: un mes posterior no da cargos.
/// - `gastos`: el catálogo plegado.
/// - `casa`: el estado de la casa (para los pesos y los participantes).
///
/// Los cargos salen **ordenados por `charge_id`**, para que el mismo estado
/// dé siempre la misma lista.
///
/// **Err** solo si el importe o un peso del reparto no valen (negativos): son
/// datos que no deberían existir. Sin participantes, o con todos los pesos a 0,
/// **no** es un error: ese gasto no da cargo.
pub fn charges_of(
    gastos: &CatalogoGastos,
    casa: &Casa,
    period: &str,
    now: i64,
) -> Result<Vec<Cargo>, ErrorDeReparto> {
    // Un mes que no vale no es el mes de ningún gasto: no hay cargos.
    let mes = match parsear_periodo(period) {
        Some(mes) => mes,
        None => return Ok(Vec::new()),
    };
    // Los ids se generan hasta el mes del `now` inyectado.
    let mes_de_now = periodo_de(now);
    let pesos = pesos_de_la_casa(casa);

    let mut cargos = Vec::new();
    for con_reparto in gastos.gastos.values() {
        let gasto = &con_reparto.gasto;
        // Un gasto que no está activo no da cargos.
        if !gasto.active {
            continue;
        }
        // Un gasto cuyo mes de inicio no vale no da cargos.
        let inicio = match parsear_periodo(&gasto.start_period) {
            Some(inicio) => inicio,
            None => continue,
        };
        // El cargo sale solo en los meses en que el gasto toca, y nunca antes
        // de su mes de inicio.
        if !is_due(frecuencia_de(gasto.frequency), inicio, mes) {
            continue;
        }
        // Y nunca después del mes del `now`.
        if mes > mes_de_now {
            continue;
        }
        // El reparto del cargo: los pesos son los de la casa.
        let shares = match partes_de(gasto.amount_cents, &pesos) {
            Ok(shares) => shares,
            // Sin participantes, o con todos los pesos a 0, ese gasto no da
            // cargo en ese mes (no es un error del comando).
            Err(ErrorDeReparto::SinParticipantes) | Err(ErrorDeReparto::PesosEnCero) => continue,
            Err(error) => return Err(error),
        };
        cargos.push(Cargo {
            charge_id: id_de_cargo(&gasto.expense_id, period),
            expense_id: Some(gasto.expense_id),
            period: period.to_string(),
            // El nombre y la categoría del cargo son los del gasto.
            name: gasto.name.clone(),
            category: gasto.category,
            amount_cents: gasto.amount_cents,
            // En F1 el estado de un cargo es siempre `Previsto`.
            status: EstadoCargo::Previsto,
            shares,
        });
    }

    // Los cargos salen ordenados por `charge_id`.
    cargos.sort_by(|a, b| a.charge_id.cmp(&b.charge_id));
    Ok(cargos)
}

/// La frecuencia del gasto, la del periodo.
fn frecuencia_de(frecuencia: FrecuenciaGasto) -> Frecuencia {
    match frecuencia {
        FrecuenciaGasto::Mensual => Frecuencia::Mensual,
        FrecuenciaGasto::Bimensual => Frecuencia::Bimensual,
        FrecuenciaGasto::Trimestral => Frecuencia::Trimestral,
        FrecuenciaGasto::Semestral => Frecuencia::Semestral,
        FrecuenciaGasto::Anual => Frecuencia::Anual,
        FrecuenciaGasto::UnaVez => Frecuencia::UnaVez,
    }
}

/// Las partes del cargo: el reparto del importe entre los pesos de la casa.
///
/// El peso queda **congelado** en la parte. Las partes suman **exactamente**
/// el importe (resto mayor).
fn partes_de(amount_cents: i64, pesos: &[Peso]) -> Result<Vec<Parte>, ErrorDeReparto> {
    let partes = repartir(amount_cents, pesos)?;
    Ok(partes
        .iter()
        .zip(pesos)
        .map(|(parte, peso)| Parte {
            person_id: parte.person_id,
            weight: peso.weight,
            amount_cents: parte.amount_cents,
        })
        .collect())
}
