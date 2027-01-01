//! Las pruebas del cargo: su id determinista.

use cdc_domain::charge::id_de_cargo;
use uuid::Uuid;

#[test]
fn el_id_del_cargo_es_determinista() {
    let expense_id = Uuid::from_u128(20);

    let primero = id_de_cargo(&expense_id, "2026-03");
    let segundo = id_de_cargo(&expense_id, "2026-03");

    // Dos llamadas, el mismo id.
    assert_eq!(primero, segundo);
    // El id es "<expenseId>:<YYYY-MM>", con el `expenseId` en su forma
    // canónica.
    assert_eq!(primero, "00000000-0000-0000-0000-000000000014:2026-03");
    assert_eq!(primero, format!("{}:2026-03", expense_id));
}
