//! El plegado de los gastos: del libro de eventos al catálogo de gastos.
//!
//! El gasto **se deriva del libro**, no se guarda en filas: el plegado es una
//! **función pura** sobre los eventos. No lee el reloj, no lee el almacén y no
//! depende del orden de llegada: plegar el mismo libro dos veces da el mismo
//! catálogo.
//!
//! Los eventos que no valen **no cuentan**: se quedan en el libro y se
//! apuntan en `rechazados` con su motivo.

use std::collections::BTreeMap;

use cdc_domain::book::{Book, Plegado, Rechazado};
use cdc_domain::event::Event;
use cdc_domain::expense::{
    validar_periodo, Allocation, Categoria, EstadoResponsable, FrecuenciaGasto, Gasto,
    GastoConReparto, ModoRepartoGasto, ModoResponsable, Responsable,
};
use uuid::Uuid;

/// El catálogo de gastos de una casa.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct CatalogoGastos {
    /// Los gastos, por `expenseId`.
    pub gastos: BTreeMap<Uuid, GastoConReparto>,
}

/// Plega el catálogo de gastos del libro de una casa.
///
/// Función **pura**. Los eventos que no valen **no cuentan** y van a
/// `rechazados`.
pub fn plegar_expenses(libro: &Book) -> Plegado<CatalogoGastos> {
    libro.plegar(|estado: &mut CatalogoGastos, evento: &Event| aplicar(estado, evento))
}

/// Aplica un evento al catálogo.
///
/// Los `kind` que no son de los gastos (los de la casa) se aceptan y no
/// cambian nada: este plegado es el del catálogo de gastos.
fn aplicar(estado: &mut CatalogoGastos, evento: &Event) -> Result<(), Rechazado> {
    match evento.kind.as_str() {
        "expense_created" => expense_created(estado, evento),
        "expense_updated" => expense_updated(estado, evento),
        "expense_deleted" => expense_deleted(estado, evento),
        "allocations_updated" => allocations_updated(estado, evento),
        _ => Ok(()),
    }
}

/// **Añade** el gasto del `expense_created`.
///
/// Los campos que no vienen los pone el plegado: `active` en `true`, sin
/// reparto propio, sin responsables, con el reparto de la casa y sin rango
/// orientativo. El `responsible_mode` lo **deriva**: los elegidos si trae
/// responsables y todos si no.
fn expense_created(estado: &mut CatalogoGastos, evento: &Event) -> Result<(), Rechazado> {
    let expense_id = match expense_id_de(evento) {
        Some(id) => id,
        None => return Err(mal(evento, "falta el expenseId del gasto")),
    };
    // Un gasto con el mismo `expenseId` no se duplica: el evento se ignora.
    if estado.gastos.contains_key(&expense_id) {
        return Ok(());
    }

    // Los campos del gasto se leen **antes** de añadirlo: si uno no vale, el
    // evento no cuenta entero y el catálogo se queda como estaba.
    let category = match valor_de(evento, "category") {
        Some(valor) => categoria_de_valor(valor, evento)?,
        None => return Err(mal(evento, "falta la categoría del gasto")),
    };
    let name = match valor_de(evento, "name") {
        Some(valor) => Some(texto_de(valor, evento, "el nombre del gasto")?),
        None => return Err(mal(evento, "falta el nombre del gasto")),
    };
    let amount_cents = match valor_de(evento, "amountCents") {
        Some(valor) => entero_de(valor, evento, "el importe del gasto")?,
        None => return Err(mal(evento, "falta el importe del gasto")),
    };
    let frequency = match valor_de(evento, "frequency") {
        Some(valor) => frecuencia_de_valor(valor, evento)?,
        None => return Err(mal(evento, "falta la frecuencia del gasto")),
    };
    let start_period = match valor_de(evento, "startPeriod") {
        Some(valor) => periodo_de_valor(valor, evento)?,
        None => return Err(mal(evento, "falta el mes de inicio del gasto")),
    };
    let active = match valor_de(evento, "active") {
        None | Some(serde_json::Value::Null) => true,
        Some(valor) => match valor.as_bool() {
            Some(activo) => activo,
            None => return Err(mal(evento, "el active del gasto no es un booleano")),
        },
    };
    let split = match valor_de(evento, "split") {
        None | Some(serde_json::Value::Null) => ModoRepartoGasto::Reparto,
        Some(valor) => split_de_valor(valor, evento)?,
    };
    let allocations = match valor_de(evento, "allocations") {
        None | Some(serde_json::Value::Null) => Vec::new(),
        Some(valor) => allocations_de(valor, evento)?,
    };
    let responsibles = match valor_de(evento, "responsibles") {
        None | Some(serde_json::Value::Null) => Vec::new(),
        Some(valor) => responsibles_de(valor, evento)?,
    };
    let estimate_min_cents = cents_de(evento, "estimateMinCents")?;
    let estimate_max_cents = cents_de(evento, "estimateMaxCents")?;

    let gasto = Gasto {
        expense_id,
        name,
        category,
        amount_cents,
        frequency,
        start_period,
        active,
        split,
        allocations,
        responsible_mode: modo_de_responsables(&responsibles),
        responsibles,
        estimate_min_cents,
        estimate_max_cents,
    };
    estado.gastos.insert(
        expense_id,
        GastoConReparto {
            gasto,
            // En F1 el reparto de un gasto es el de la casa: las partes las
            // calcula `charges_of`.
            partes: Vec::new(),
        },
    );
    Ok(())
}

/// **Cambia** el gasto del `expense_updated`.
///
/// Cambia **solo** los campos opcionales que vienen en el `data`: los que no
/// vienen se quedan como estaban.
fn expense_updated(estado: &mut CatalogoGastos, evento: &Event) -> Result<(), Rechazado> {
    let expense_id = match expense_id_de(evento) {
        Some(id) => id,
        None => return Err(mal(evento, "falta el expenseId del gasto")),
    };
    if !estado.gastos.contains_key(&expense_id) {
        return Err(mal(evento, "ese gasto no está en el catálogo"));
    }

    // Los campos que cambian se leen **antes** de tocar nada: si uno no vale,
    // el evento no cuenta entero y el gasto se queda como estaba.
    let category = match valor_de(evento, "category") {
        None | Some(serde_json::Value::Null) => None,
        Some(valor) => Some(categoria_de_valor(valor, evento)?),
    };
    let name = match valor_de(evento, "name") {
        None => None,
        Some(serde_json::Value::Null) => Some(None),
        Some(valor) => Some(Some(texto_de(valor, evento, "el nombre del gasto")?)),
    };
    let amount_cents = match valor_de(evento, "amountCents") {
        None | Some(serde_json::Value::Null) => None,
        Some(valor) => Some(entero_de(valor, evento, "el importe del gasto")?),
    };
    let frequency = match valor_de(evento, "frequency") {
        None | Some(serde_json::Value::Null) => None,
        Some(valor) => Some(frecuencia_de_valor(valor, evento)?),
    };
    let start_period = match valor_de(evento, "startPeriod") {
        None | Some(serde_json::Value::Null) => None,
        Some(valor) => Some(periodo_de_valor(valor, evento)?),
    };
    let active = match valor_de(evento, "active") {
        None | Some(serde_json::Value::Null) => None,
        Some(valor) => match valor.as_bool() {
            Some(activo) => Some(activo),
            None => return Err(mal(evento, "el active del gasto no es un booleano")),
        },
    };
    let split = match valor_de(evento, "split") {
        None | Some(serde_json::Value::Null) => None,
        Some(valor) => Some(split_de_valor(valor, evento)?),
    };
    let allocations = match valor_de(evento, "allocations") {
        None | Some(serde_json::Value::Null) => None,
        Some(valor) => Some(allocations_de(valor, evento)?),
    };
    let responsibles = match valor_de(evento, "responsibles") {
        None | Some(serde_json::Value::Null) => None,
        Some(valor) => Some(responsibles_de(valor, evento)?),
    };
    let estimate_min_cents = match valor_de(evento, "estimateMinCents") {
        None => None,
        Some(serde_json::Value::Null) => Some(None),
        Some(valor) => Some(Some(entero_de(valor, evento, "el rango del gasto")?)),
    };
    let estimate_max_cents = match valor_de(evento, "estimateMaxCents") {
        None => None,
        Some(serde_json::Value::Null) => Some(None),
        Some(valor) => Some(Some(entero_de(valor, evento, "el rango del gasto")?)),
    };

    // Ahora sí: el gasto cambia solo en lo que venía.
    if let Some(con_reparto) = estado.gastos.get_mut(&expense_id) {
        let gasto = &mut con_reparto.gasto;
        if let Some(category) = category {
            gasto.category = category;
        }
        if let Some(name) = name {
            gasto.name = name;
        }
        if let Some(amount_cents) = amount_cents {
            gasto.amount_cents = amount_cents;
        }
        if let Some(frequency) = frequency {
            gasto.frequency = frequency;
        }
        if let Some(start_period) = start_period {
            gasto.start_period = start_period;
        }
        if let Some(active) = active {
            gasto.active = active;
        }
        if let Some(split) = split {
            gasto.split = split;
        }
        if let Some(allocations) = allocations {
            gasto.allocations = allocations;
        }
        if let Some(responsibles) = responsibles {
            // El modo vuelve a derivarse: lo deriva el plegado.
            let modo = modo_de_responsables(&responsibles);
            gasto.responsibles = responsibles;
            gasto.responsible_mode = modo;
        }
        if let Some(estimate_min_cents) = estimate_min_cents {
            gasto.estimate_min_cents = estimate_min_cents;
        }
        if let Some(estimate_max_cents) = estimate_max_cents {
            gasto.estimate_max_cents = estimate_max_cents;
        }
    }
    Ok(())
}

/// **Quita** el gasto del `expense_deleted`.
fn expense_deleted(estado: &mut CatalogoGastos, evento: &Event) -> Result<(), Rechazado> {
    let expense_id = match expense_id_de(evento) {
        Some(id) => id,
        None => return Err(mal(evento, "falta el expenseId del gasto")),
    };
    if estado.gastos.remove(&expense_id).is_none() {
        return Err(mal(evento, "ese gasto no está en el catálogo"));
    }
    Ok(())
}

/// **Cambia** el reparto propio del gasto del `allocations_updated`.
///
/// En F1 ningún comando escribe este `kind` (los gastos `assigned` llegan con
/// D-L), pero el plegado lo conoce.
fn allocations_updated(estado: &mut CatalogoGastos, evento: &Event) -> Result<(), Rechazado> {
    let expense_id = match expense_id_de(evento) {
        Some(id) => id,
        None => return Err(mal(evento, "falta el expenseId del gasto")),
    };
    if !estado.gastos.contains_key(&expense_id) {
        return Err(mal(evento, "ese gasto no está en el catálogo"));
    }
    let allocations = match valor_de(evento, "allocations") {
        Some(valor) => allocations_de(valor, evento)?,
        None => return Err(mal(evento, "falta el reparto del gasto")),
    };
    if let Some(con_reparto) = estado.gastos.get_mut(&expense_id) {
        con_reparto.gasto.allocations = allocations;
    }
    Ok(())
}

/// El `expenseId` del `data`.
fn expense_id_de(evento: &Event) -> Option<Uuid> {
    evento
        .data
        .get("expenseId")
        .and_then(|valor| valor.as_str())
        .and_then(|texto| Uuid::parse_str(texto).ok())
}

/// El valor de un campo del `data`.
fn valor_de<'a>(evento: &'a Event, campo: &str) -> Option<&'a serde_json::Value> {
    evento.data.get(campo)
}

/// La categoría del `data`: en F1 valen `fixed` y `variable`.
///
/// Los textos son los del mapa (`docs/mapa/dominio.md` §4.2): el puntual del
/// legado no es una categoría (es `frequency: "once"`) y `assigned` entra con
/// D-L, después de F1.
fn categoria_de(texto: &str) -> Option<Categoria> {
    match texto {
        "fixed" => Some(Categoria::Fijo),
        "variable" => Some(Categoria::Variable),
        _ => None,
    }
}

/// La frecuencia del `data`: una de las seis.
fn frecuencia_de(texto: &str) -> Option<FrecuenciaGasto> {
    match texto {
        "monthly" => Some(FrecuenciaGasto::Mensual),
        "bimonthly" => Some(FrecuenciaGasto::Bimensual),
        "quarterly" => Some(FrecuenciaGasto::Trimestral),
        "semiannual" => Some(FrecuenciaGasto::Semestral),
        "yearly" => Some(FrecuenciaGasto::Anual),
        "once" => Some(FrecuenciaGasto::UnaVez),
        _ => None,
    }
}

/// El modo de responsables de un gasto: los elegidos si trae responsables, y
/// todos si no.
///
/// Lo **deriva** el plegado: ningún evento escribe el `responsibleMode`.
fn modo_de_responsables(responsibles: &[Responsable]) -> ModoResponsable {
    if responsibles.is_empty() {
        ModoResponsable::Todos
    } else {
        ModoResponsable::Elegidos
    }
}

/// La categoría del `data`: en F1 valen `fixed` y `variable`.
fn categoria_de_valor(valor: &serde_json::Value, evento: &Event) -> Result<Categoria, Rechazado> {
    let texto = match valor.as_str() {
        Some(texto) => texto,
        None => return Err(mal(evento, "la categoría del gasto no es un texto")),
    };
    match categoria_de(texto) {
        Some(categoria) => Ok(categoria),
        None => Err(mal(evento, "la categoría del gasto no vale")),
    }
}

/// La frecuencia del `data`: una de las seis.
fn frecuencia_de_valor(
    valor: &serde_json::Value,
    evento: &Event,
) -> Result<FrecuenciaGasto, Rechazado> {
    let texto = match valor.as_str() {
        Some(texto) => texto,
        None => return Err(mal(evento, "la frecuencia del gasto no es un texto")),
    };
    match frecuencia_de(texto) {
        Some(frecuencia) => Ok(frecuencia),
        None => Err(mal(evento, "la frecuencia del gasto no vale")),
    }
}

/// El mes de inicio del `data`: un "YYYY-MM" válido.
fn periodo_de_valor(valor: &serde_json::Value, evento: &Event) -> Result<String, Rechazado> {
    let texto = match valor.as_str() {
        Some(texto) => texto,
        None => return Err(mal(evento, "el mes de inicio del gasto no es un texto")),
    };
    if validar_periodo(texto).is_some() {
        return Err(mal(evento, "el mes de inicio del gasto no vale"));
    }
    Ok(texto.to_string())
}

/// El modo de reparto del `data`: "shares" o "income".
fn split_de_valor(
    valor: &serde_json::Value,
    evento: &Event,
) -> Result<ModoRepartoGasto, Rechazado> {
    match valor.as_str() {
        Some("shares") => Ok(ModoRepartoGasto::Reparto),
        Some("income") => Ok(ModoRepartoGasto::Ingreso),
        Some(_) => Err(mal(evento, "el modo de reparto del gasto no vale")),
        None => Err(mal(evento, "el modo de reparto del gasto no es un texto")),
    }
}

/// Un texto del `data`.
fn texto_de(valor: &serde_json::Value, evento: &Event, que: &str) -> Result<String, Rechazado> {
    match valor.as_str() {
        Some(texto) => Ok(texto.to_string()),
        None => Err(mal(evento, &format!("{} no es un texto", que))),
    }
}

/// Un número entero del `data`.
fn entero_de(valor: &serde_json::Value, evento: &Event, que: &str) -> Result<i64, Rechazado> {
    match valor.as_i64() {
        Some(entero) => Ok(entero),
        None => Err(mal(evento, &format!("{} no es un número entero", que))),
    }
}

/// Los céntimos de un campo del `data`: uno de los dos o ninguno.
fn cents_de(evento: &Event, campo: &str) -> Result<Option<i64>, Rechazado> {
    match valor_de(evento, campo) {
        None | Some(serde_json::Value::Null) => Ok(None),
        Some(valor) => Ok(Some(entero_de(valor, evento, "el rango del gasto")?)),
    }
}

/// El reparto propio del `data`: una lista de `{personId, weight}`.
fn allocations_de(valor: &serde_json::Value, evento: &Event) -> Result<Vec<Allocation>, Rechazado> {
    let filas = match valor.as_array() {
        Some(filas) => filas,
        None => return Err(mal(evento, "el reparto del gasto no es una lista")),
    };

    let mut allocations = Vec::with_capacity(filas.len());
    for fila in filas {
        let person_id = match fila
            .get("personId")
            .and_then(|valor| valor.as_str())
            .and_then(|texto| Uuid::parse_str(texto).ok())
        {
            Some(id) => id,
            None => return Err(mal(evento, "una parte del reparto no tiene su personId")),
        };
        let weight = match fila.get("weight").and_then(|valor| valor.as_i64()) {
            Some(weight) => weight,
            None => return Err(mal(evento, "una parte del reparto no tiene su peso")),
        };
        allocations.push(Allocation { person_id, weight });
    }
    Ok(allocations)
}

/// Los responsables del `data`: una lista de `{personId, name?, status}`.
///
/// El `status` lo pone el gasto al crearse: en F1 siempre `Pendiente` (el
/// `accepted` y el `rejected` los pone `responsibility_changed`, de F4).
fn responsibles_de(
    valor: &serde_json::Value,
    evento: &Event,
) -> Result<Vec<Responsable>, Rechazado> {
    let filas = match valor.as_array() {
        Some(filas) => filas,
        None => return Err(mal(evento, "los responsables del gasto no son una lista")),
    };

    let mut responsibles = Vec::with_capacity(filas.len());
    for fila in filas {
        let person_id = match fila
            .get("personId")
            .and_then(|valor| valor.as_str())
            .and_then(|texto| Uuid::parse_str(texto).ok())
        {
            Some(id) => id,
            None => return Err(mal(evento, "un responsable no tiene su personId")),
        };
        let name = match fila.get("name") {
            None | Some(serde_json::Value::Null) => None,
            Some(valor) => match valor.as_str() {
                Some(texto) => Some(texto.to_string()),
                None => return Err(mal(evento, "el nombre de un responsable no es un texto")),
            },
        };
        responsibles.push(Responsable {
            person_id,
            name,
            status: EstadoResponsable::Pendiente,
        });
    }
    Ok(responsibles)
}

/// El motivo por el que un evento no vale.
fn mal(evento: &Event, motivo: &str) -> Rechazado {
    Rechazado::DatosInvalidos {
        kind: evento.kind.clone(),
        motivo: motivo.to_string(),
    }
}
