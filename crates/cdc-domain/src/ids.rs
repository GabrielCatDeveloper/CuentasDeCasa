//! Los ids: UUID v4 y la lista de los quemados.

use uuid::Uuid;

/// Un id de persona o de casa: un UUID v4.
pub type PersonId = Uuid;

/// Un id de gasto.
pub type ExpenseId = Uuid;

/// Un id de casa.
pub type HouseId = Uuid;

/// Un id nuevo (v4).
pub fn nuevo_id() -> Uuid {
    Uuid::new_v4()
}

/// `true` si el id está entre los quemados (los que no se pueden volver a dar).
///
/// Los quemados **son una tabla del almacén**, no un evento: aquí solo se
/// comprueba la lista. Quien guarda la lista es `cdc-store`.
pub fn esta_quemado(id: &Uuid, quemados: &[Uuid]) -> bool {
    quemados.contains(id)
}
