//! Las pruebas de los ids: los nuevos y los quemados.

use cdc_domain::ids::{esta_quemado, nuevo_id, PersonId};

#[test]
fn un_id_quemado_no_se_vuelve_a_dar() {
    let id = nuevo_id();
    let quemados: Vec<PersonId> = vec![id];

    assert!(esta_quemado(&id, &quemados));

    // Un id que no está en la lista no está quemado.
    let otro = nuevo_id();
    assert!(!esta_quemado(&otro, &quemados));
    assert!(!esta_quemado(&otro, &[]));
}

#[test]
fn dos_ids_nuevos_son_distintos() {
    assert_ne!(nuevo_id(), nuevo_id());
}
