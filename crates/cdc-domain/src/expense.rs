//! El gasto: su estado, sus tipos y las reglas que se comprueban al escribir.
//!
//! El gasto **se deriva del libro**: su plegado está en `cdc-calc`. Aquí
//! están las **reglas** que se comprueban al escribir (las de
//! `docs/uml/F1/dominio.md` §4.3), que son funciones puras: sin almacén y sin
//! reloj.
//!
//! Los `allocations` (el reparto por pesos) existen desde F1 aunque F1 no los
//! use (D-L): el campo viaja en el evento desde el principio, para no tener
//! que reescribir un evento ya publicado.
//!
//! Las temporadas (`seasons_only_variable`) son de F6: la regla vive en este
//! módulo, pero en F1 el campo `seasons` no existe.

use uuid::Uuid;

use crate::money::cabe;
use crate::period::es_periodo_valido;
use crate::split::Parte;

/// La categoría del gasto. En F1 solo se usan `Fijo` y `Variable`.
/// `Asignado` existe desde F1 (D-L) pero no se usa en F1.
#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub enum Categoria {
    Fijo,
    Variable,
    Asignado,
}

/// Cada cuánto se repite.
#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub enum FrecuenciaGasto {
    Mensual,
    Bimensual,
    Trimestral,
    Semestral,
    Anual,
    UnaVez,
}

/// El modo de reparto de un gasto.
#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub enum ModoRepartoGasto {
    Reparto,
    Ingreso,
}

/// Quién responde del gasto. En F1 el `status` es siempre `Pendiente`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub enum EstadoResponsable {
    Pendiente,
    Aceptado,
    Rechazado,
}

/// Un reparto por pesos: el campo existe desde F1 aunque F1 no lo use (D-L).
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct Allocation {
    pub person_id: Uuid,
    pub weight: i64,
}

/// Un responsable del gasto.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct Responsable {
    pub person_id: Uuid,
    pub name: Option<String>,
    pub status: EstadoResponsable,
}

/// Quién responde del gasto: todos o los elegidos.
#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub enum ModoResponsable {
    Todos,
    Elegidos,
}

/// El estado de un gasto, tal y como lo ve el plegado.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct Gasto {
    pub expense_id: Uuid,
    pub name: Option<String>,
    pub category: Categoria,
    pub amount_cents: i64,
    pub frequency: FrecuenciaGasto,
    pub start_period: String,
    pub active: bool,
    pub split: ModoRepartoGasto,
    pub allocations: Vec<Allocation>,
    /// Derivado por el plegado: `chosen` si trae responsables, `all` si no.
    pub responsible_mode: ModoResponsable,
    pub responsibles: Vec<Responsable>,
    pub estimate_min_cents: Option<i64>,
    pub estimate_max_cents: Option<i64>,
}

/// Un gasto del catálogo.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct GastoConReparto {
    pub gasto: Gasto,
    /// Las partes del gasto: lo que le toca a cada persona. **Vacío** en F1
    /// (el reparto es el de la casa, y lo calcula `charges_of`).
    pub partes: Vec<Parte>,
}

/// El error de la validación de un gasto, con el campo que lo provoked.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ErrorDeGasto {
    pub code: &'static str,
    pub campo: String,
    pub mensaje: String,
}

/// Comprueba el nombre del gasto: solo no puede estar vacío.
///
/// `Some(ErrorDeGasto)` con `code: "invalid_name"` y `campo: "name"`.
pub fn validar_nombre(nombre: &str) -> Option<ErrorDeGasto> {
    if nombre.is_empty() {
        return Some(ErrorDeGasto {
            code: "invalid_name",
            campo: "name".to_string(),
            mensaje: "Pon un nombre".to_string(),
        });
    }
    None
}

/// Comprueba la categoría: en F1 valen `Fijo` y `Variable`.
///
/// `code: "validation"`, `campo: "category"`.
pub fn validar_categoria(categoria: &str) -> Option<ErrorDeGasto> {
    // En F1 valen "fixed" y "variable" (los textos son los del mapa,
    // `docs/mapa/dominio.md` §4.2): el puntual del legado no es una categoría
    // (es `frequency: "once"`) y `assigned` entra con D-L, después de F1.
    if categoria == "fixed" || categoria == "variable" {
        return None;
    }
    Some(ErrorDeGasto {
        code: "validation",
        campo: "category".to_string(),
        mensaje: "El tipo de gasto no vale".to_string(),
    })
}

/// Comprueba la frecuencia: una de las seis.
///
/// `code: "validation"`, `campo: "frequency"`.
pub fn validar_frecuencia(frecuencia: &str) -> Option<ErrorDeGasto> {
    // Las seis frecuencias (los textos son los del mapa,
    // `docs/mapa/dominio.md` §4.2).
    if [
        "monthly",
        "bimonthly",
        "quarterly",
        "semiannual",
        "yearly",
        "once",
    ]
    .contains(&frecuencia)
    {
        return None;
    }
    Some(ErrorDeGasto {
        code: "validation",
        campo: "frequency".to_string(),
        mensaje: "Cada cuánto no vale".to_string(),
    })
}

/// Comprueba el `startPeriod`: tiene que ser un "YYYY-MM" válido.
///
/// `code: "validation"`, `campo: "startPeriod"`.
pub fn validar_periodo(periodo: &str) -> Option<ErrorDeGasto> {
    if es_periodo_valido(periodo) {
        return None;
    }
    Some(ErrorDeGasto {
        code: "validation",
        campo: "startPeriod".to_string(),
        mensaje: "El mes no vale".to_string(),
    })
}

/// Comprueba el importe: tiene que caber en el tope de `money`.
///
/// `code: "validation"`, `campo: "amount"`.
pub fn validar_importe(cents: i64) -> Option<ErrorDeGasto> {
    if cabe(cents) {
        return None;
    }
    Some(ErrorDeGasto {
        code: "validation",
        campo: "amount".to_string(),
        mensaje: "El importe no vale".to_string(),
    })
}

/// Comprueba el rango orientativo: los dos o ninguno, y `min ≤ max`.
///
/// `code: "validation"`, `campo: "estimate"`.
pub fn validar_rango(min: Option<i64>, max: Option<i64>) -> Option<ErrorDeGasto> {
    match (min, max) {
        (None, None) => None,
        (Some(min), Some(max)) if min <= max => None,
        _ => Some(ErrorDeGasto {
            code: "validation",
            campo: "estimate".to_string(),
            mensaje: "El rango no vale".to_string(),
        }),
    }
}

/// Comprueba que los responsables sean miembros de la casa.
///
/// `code: "responsible_not_member"`, `campo: "responsibles"`.
pub fn validar_responsables(
    responsibles: &[Responsable],
    miembros: &[Uuid],
) -> Option<ErrorDeGasto> {
    for responsable in responsibles {
        if !miembros.contains(&responsable.person_id) {
            return Some(ErrorDeGasto {
                code: "responsible_not_member",
                campo: "responsibles".to_string(),
                mensaje: "Ese responsable no es miembro de la casa".to_string(),
            });
        }
    }
    None
}

/// Comprueba que las partes del reparto sean de miembros de la casa.
///
/// `code: "allocation_not_member"`, `campo: "allocations"`.
pub fn validar_allocations(allocations: &[Allocation], miembros: &[Uuid]) -> Option<ErrorDeGasto> {
    for allocation in allocations {
        if !miembros.contains(&allocation.person_id) {
            return Some(ErrorDeGasto {
                code: "allocation_not_member",
                campo: "allocations".to_string(),
                mensaje: "Esa persona no es miembro de la casa".to_string(),
            });
        }
    }
    None
}

/// Un gasto `assigned` solo tiene reparto propio: sobre otro, `not_assigned`.
///
/// `code: "not_assigned"`, `campo: "allocations"`.
pub fn validar_reparto_propio(
    category: Categoria,
    allocations: &[Allocation],
) -> Option<ErrorDeGasto> {
    if category != Categoria::Asignado && !allocations.is_empty() {
        return Some(ErrorDeGasto {
            code: "not_assigned",
            campo: "allocations".to_string(),
            mensaje: "Este gasto no tiene reparto propio".to_string(),
        });
    }
    None
}
