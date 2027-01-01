//! El cargo: lo que se debe en un mes por un gasto.
//!
//! El cargo **no se guarda**: se **calcula** al plegar (`charges_of`, en
//! `cdc-calc`). Su estado sí se guarda, pero en cambios (y en F1 no hay
//! pagos: el estado es siempre `Previsto`).
//!
//! El **id** del cargo es **determinista** (`<expenseId>:<YYYY-MM>`): todos
//! los dispositivos calculan el mismo sin coordinarse.

use uuid::Uuid;

use crate::expense::Categoria;

/// El estado de un cargo. En F1 siempre `Previsto`:
/// `Pagado` es de F2 y `Saltado` de F3.
#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub enum EstadoCargo {
    Previsto,
    Pagado,
    Saltado,
}

/// Una parte del cargo: la persona, su peso (congelado) y lo que le toca.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct Parte {
    pub person_id: Uuid,
    pub weight: i64,
    pub amount_cents: i64,
}

/// Un cargo: lo que se debe en un mes por un gasto.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct Cargo {
    /// El id determinista: "<expenseId>:<YYYY-MM>".
    pub charge_id: String,
    pub expense_id: Option<Uuid>,
    pub period: String,
    pub name: Option<String>,
    pub category: Categoria,
    pub amount_cents: i64,
    pub status: EstadoCargo,
    pub shares: Vec<Parte>,
}

/// El id determinista de un cargo: "<expenseId>:<YYYY-MM>".
///
/// El `expenseId` va en su forma canónica (la de `Uuid::to_string()`:
/// minúsculas y con guiones).
pub fn id_de_cargo(expense_id: &Uuid, period: &str) -> String {
    format!("{}:{}", expense_id, period)
}
