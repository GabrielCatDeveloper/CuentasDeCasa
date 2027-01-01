//! Los comandos de los cargos y del reparto del mes.
//!
//! Los cuatro de `docs/uml/F1/backend.md` §3.2 (filas 19 a 22): los cargos de
//! un mes, un cargo, el reparto del mes y las acciones disponibles.
//!
//! **El `period` lo pasa la interfaz** (regla 5 del contrato) y **el `now` lo
//! inyecta el comando**: el dominio no lee el reloj. Un mes **posterior** al
//! del `now` no tiene cargos (duda **F1-D32**).

use cdc_calc::charges_of::charges_of;
use cdc_calc::reparto_del_mes::{
    reparto_del_mes as calcular_reparto, LineaConcepto as LineaConceptoDelCalculo,
    LineaPersona as LineaPersonaDelCalculo,
};
use cdc_domain::charge::{Cargo as CargoDelDominio, EstadoCargo};
use cdc_domain::expense::validar_periodo;
use cdc_domain::expense::Categoria;
use cdc_domain::money;
use cdc_domain::split::ErrorDeReparto;
use uuid::Uuid;

use crate::commands::expenses::estado_del_libro;
use crate::commands::{campo, existe, libro_de_la_casa, Contexto};
use crate::errors::{
    charge_not_found, expense_not_found, inesperado, member_not_found, no_participants, not_found,
    validation, ErrorDeDominio,
};
use crate::tipos::{
    AccionDisponible, Cargo, LineaConcepto, LineaPersona, ParteCargo, RepartoDelMes,
};

/// La acción de quitar a una persona de la casa.
const ACCION_QUITAR_MIEMBRO: &str = "quitar_miembro";

/// Las acciones de un gasto: las de las pantallas que las leen (#19, #22 y
/// #26).
const ACCIONES_DE_GASTO: [&str; 3] = ["obtener_gasto", "dejar_gasto", "quitar_gasto"];

/// Los cargos de un mes.
///
/// El `period` lo pasa la interfaz; el `now` lo inyecta el `Contexto`.
///
/// Errores: `not_found`, `validation`.
pub fn listar_cargos(
    ctx: &mut Contexto,
    house_id: &str,
    period: &str,
) -> Result<Vec<Cargo>, ErrorDeDominio> {
    let libro = libro_de_la_casa(house_id).ok_or_else(not_found)?;

    let (casa, catalogo, _) = estado_del_libro(ctx, &libro)?;
    if !existe(&casa) {
        return Err(not_found());
    }

    // El periodo tiene que ser un "YYYY-MM" válido.
    if let Some(error) = validar_periodo(period) {
        return Err(validation(vec![campo("period", &error.mensaje)]));
    }

    // Los cargos salen **en el orden** que da `charges_of`.
    let cargos = charges_of(&catalogo, &casa, period, ctx.now).map_err(|_| inesperado())?;

    Ok(cargos.iter().map(cargo_que_cruza).collect())
}

/// Un cargo.
///
/// El `charge_id` es "<expenseId>:<YYYY-MM>".
///
/// Errores: `not_found`, `charge_not_found`.
pub fn obtener_cargo(
    ctx: &mut Contexto,
    house_id: &str,
    charge_id: &str,
) -> Result<Cargo, ErrorDeDominio> {
    let libro = libro_de_la_casa(house_id).ok_or_else(not_found)?;

    let (casa, catalogo, _) = estado_del_libro(ctx, &libro)?;
    if !existe(&casa) {
        return Err(not_found());
    }

    // El id del cargo lleva el gasto y el mes: "<expenseId>:<YYYY-MM>".
    let (expense_id, period) = partes_del_cargo(charge_id).ok_or_else(charge_not_found)?;

    // El gasto tiene que estar en el catálogo.
    if !catalogo.gastos.contains_key(&expense_id) {
        return Err(charge_not_found());
    }

    // Y el cargo tiene que ser uno de los del mes.
    let cargos = charges_of(&catalogo, &casa, &period, ctx.now).map_err(|_| inesperado())?;
    let cargo = cargos
        .iter()
        .find(|cargo| cargo.charge_id == charge_id)
        .ok_or_else(charge_not_found)?;

    Ok(cargo_que_cruza(cargo))
}

/// Lo que le toca a cada persona en un mes, con el desglose por concepto.
///
/// El `total` viene **ya calculado**: la interfaz lo pinta, no lo recalcula.
///
/// Errores: `not_found`, `validation`, `no_participants`.
pub fn reparto_del_mes(
    ctx: &mut Contexto,
    house_id: &str,
    period: &str,
) -> Result<RepartoDelMes, ErrorDeDominio> {
    let libro = libro_de_la_casa(house_id).ok_or_else(not_found)?;

    let (casa, catalogo, _) = estado_del_libro(ctx, &libro)?;
    if !existe(&casa) {
        return Err(not_found());
    }

    // El periodo tiene que ser un "YYYY-MM" válido.
    if let Some(error) = validar_periodo(period) {
        return Err(validation(vec![campo("period", &error.mensaje)]));
    }

    // Lo que le toca a cada persona, con el desglose por concepto.
    let reparto = match calcular_reparto(&catalogo, &casa, period, ctx.now) {
        Ok(reparto) => reparto,
        // No hay nadie en la casa entre quien repartir: no es una lista vacía,
        // es un error.
        Err(ErrorDeReparto::SinParticipantes) => return Err(no_participants()),
        Err(_) => return Err(inesperado()),
    };

    // El total del mes: la suma de los importes de los cargos del mes. Sin
    // cargos no hay cifra (`None`): la pantalla pinta su estado vacío.
    let cargos = charges_of(&catalogo, &casa, period, ctx.now).map_err(|_| inesperado())?;
    let total = if cargos.is_empty() {
        None
    } else {
        Some(money::importe(
            cargos.iter().map(|cargo| cargo.amount_cents).sum(),
        ))
    };

    Ok(RepartoDelMes {
        period: reparto.period,
        total,
        personas: reparto.personas.into_iter().map(linea_que_cruza).collect(),
    })
}

/// Qué se puede hacer con una cosa de la casa y qué no, con el motivo.
///
/// Es la **única** fuente del estado «deshabilitado» de dominio.
/// El `motivo` es **el texto del backend**, literal.
///
/// La lista son **las acciones del objeto** (la que se pide va la primera):
/// cada una con su `habilitada` y su `motivo`.
///
/// Errores: `not_found`, `validation`.
pub fn acciones_disponibles(
    ctx: &mut Contexto,
    house_id: &str,
    objeto: &str,
    accion: &str,
) -> Result<Vec<AccionDisponible>, ErrorDeDominio> {
    let libro = libro_de_la_casa(house_id).ok_or_else(not_found)?;

    let (casa, catalogo, _) = estado_del_libro(ctx, &libro)?;
    if !existe(&casa) {
        return Err(not_found());
    }

    // El objeto: "persona:<person_id>" o "gasto:<expense_id>".
    let (tipo, id) = objeto.rsplit_once(':').ok_or_else(objeto_que_no_vale)?;

    match tipo {
        "persona" => {
            let person_id = Uuid::parse_str(id).map_err(|_| objeto_que_no_vale())?;
            if accion != ACCION_QUITAR_MIEMBRO {
                return Err(accion_que_no_vale());
            }

            // Se puede quitar a la persona si **es miembro** de la casa.
            let habilitada = casa.miembros.contains_key(&person_id);
            let motivo = if habilitada {
                None
            } else {
                // El motivo es el `message` del comando si se llamara.
                Some(member_not_found().message)
            };

            Ok(vec![accion_disponible(accion, habilitada, motivo)])
        }
        "gasto" => {
            let expense_id = Uuid::parse_str(id).map_err(|_| objeto_que_no_vale())?;
            if !ACCIONES_DE_GASTO.contains(&accion) {
                return Err(accion_que_no_vale());
            }

            // Se puede actuar sobre el gasto si **está** en el catálogo.
            let habilitada = catalogo.gastos.contains_key(&expense_id);
            let motivo = if habilitada {
                None
            } else {
                Some(expense_not_found().message)
            };

            // La acción que se pide va la primera; las demás, detrás.
            let mut acciones = vec![accion_disponible(accion, habilitada, motivo.clone())];
            for otra in ACCIONES_DE_GASTO {
                if otra != accion {
                    acciones.push(accion_disponible(otra, habilitada, motivo.clone()));
                }
            }

            Ok(acciones)
        }
        _ => Err(objeto_que_no_vale()),
    }
}

/// Una acción, con su estado y su motivo.
fn accion_disponible(accion: &str, habilitada: bool, motivo: Option<String>) -> AccionDisponible {
    AccionDisponible {
        accion: accion.to_string(),
        habilitada,
        motivo,
    }
}

/// Las partes del id de un cargo: el gasto y el mes.
///
/// `None` si el id no es "<expenseId>:<YYYY-MM>".
fn partes_del_cargo(charge_id: &str) -> Option<(Uuid, String)> {
    let (expense_id, period) = charge_id.rsplit_once(':')?;
    let expense_id = Uuid::parse_str(expense_id).ok()?;
    Some((expense_id, period.to_string()))
}

/// El cargo del dominio, tal como cruza la interfaz.
fn cargo_que_cruza(cargo: &CargoDelDominio) -> Cargo {
    Cargo {
        charge_id: cargo.charge_id.clone(),
        expense_id: cargo.expense_id.map(|id| id.to_string()),
        period: cargo.period.clone(),
        name: cargo.name.clone().unwrap_or_default(),
        category: categoria_que_cruza(cargo.category).to_string(),
        amount: money::importe(cargo.amount_cents),
        status: estado_cargo_que_cruza(cargo.status).to_string(),
        shares: cargo
            .shares
            .iter()
            .map(|parte| ParteCargo {
                person_id: parte.person_id.to_string(),
                weight: parte.weight,
                amount: money::importe(parte.amount_cents),
            })
            .collect(),
    }
}

/// Una línea de persona, tal como cruza la interfaz.
fn linea_que_cruza(linea: LineaPersonaDelCalculo) -> LineaPersona {
    LineaPersona {
        person_id: linea.person_id.to_string(),
        name: linea.name.unwrap_or_default(),
        total: money::importe(linea.total_cents),
        conceptos: linea
            .conceptos
            .into_iter()
            .map(concepto_que_cruza)
            .collect(),
    }
}

/// Un concepto, tal como cruza la interfaz.
fn concepto_que_cruza(concepto: LineaConceptoDelCalculo) -> LineaConcepto {
    LineaConcepto {
        expense_id: concepto.expense_id.to_string(),
        name: concepto.name.unwrap_or_default(),
        amount: money::importe(concepto.amount_cents),
    }
}

/// La categoría, tal como cruza la interfaz.
fn categoria_que_cruza(categoria: Categoria) -> &'static str {
    match categoria {
        Categoria::Fijo => "fixed",
        Categoria::Variable => "variable",
        Categoria::Asignado => "assigned",
    }
}

/// El estado del cargo, tal como cruza la interfaz.
fn estado_cargo_que_cruza(estado: EstadoCargo) -> &'static str {
    match estado {
        EstadoCargo::Previsto => "planned",
        EstadoCargo::Pagado => "paid",
        EstadoCargo::Saltado => "skipped",
    }
}

/// El objeto no vale: no es "persona:<id>" ni "gasto:<id>".
fn objeto_que_no_vale() -> ErrorDeDominio {
    validation(vec![campo("objeto", "Ese objeto no vale")])
}

/// La acción no vale: no es ninguna de las de F1, o no es de este objeto.
fn accion_que_no_vale() -> ErrorDeDominio {
    validation(vec![campo("accion", "Esa acción no vale")])
}
