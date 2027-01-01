//! Las pruebas del gasto: el nombre, la categoría, la frecuencia, el mes, el
//! importe, el rango, los responsables y el reparto propio.

use cdc_domain::expense::{
    validar_allocations, validar_categoria, validar_frecuencia, validar_importe, validar_nombre,
    validar_periodo, validar_rango, validar_reparto_propio, validar_responsables, Allocation,
    Categoria, EstadoResponsable, Responsable,
};
use uuid::Uuid;

/// Un responsable de la casa (en F1 siempre `Pendiente`).
fn responsable(person_id: Uuid) -> Responsable {
    Responsable {
        person_id,
        name: None,
        status: EstadoResponsable::Pendiente,
    }
}

/// Una parte de un reparto por pesos.
fn parte(person_id: Uuid) -> Allocation {
    Allocation {
        person_id,
        weight: 1,
    }
}

#[test]
fn un_nombre_de_gasto_vacío_no_entra() {
    // Vacío: no entra.
    let error = validar_nombre("").expect("el nombre vacío no vale");
    assert_eq!(error.code, "invalid_name");
    assert_eq!(error.campo, "name");
    assert_eq!(error.mensaje, "Pon un nombre");

    // Con algo: entra.
    assert_eq!(validar_nombre("Compra"), None);
}

#[test]
fn una_categoria_invalida_no_entra() {
    // "fixed" y "variable" valen.
    assert_eq!(validar_categoria("fixed"), None);
    assert_eq!(validar_categoria("variable"), None);

    // "assigned" existe en el enum, pero en F1 no se usa: solo valen "fixed" y
    // "variable" (el puntual del legado es `frequency: "once"`, no una
    // categoría). Entra con D-L.
    assert!(validar_categoria("assigned").is_some());

    // Cualquier otra cosa: no entra.
    let error = validar_categoria("puntual").expect("una categoría que no existe no vale");
    assert_eq!(error.code, "validation");
    assert_eq!(error.campo, "category");
    assert_eq!(error.mensaje, "El tipo de gasto no vale");
}

#[test]
fn una_frecuencia_invalida_no_entra() {
    // Las seis valen.
    for frecuencia in [
        "monthly",
        "bimonthly",
        "quarterly",
        "semiannual",
        "yearly",
        "once",
    ] {
        assert_eq!(validar_frecuencia(frecuencia), None, "{}", frecuencia);
    }

    // Otra: no entra.
    let error = validar_frecuencia("mensual").expect("una frecuencia que no existe no vale");
    assert_eq!(error.code, "validation");
    assert_eq!(error.campo, "frequency");
    assert_eq!(error.mensaje, "Cada cuánto no vale");
}

#[test]
fn un_periodo_invalido_no_entra() {
    // Un mes de verdad: vale.
    assert_eq!(validar_periodo("2026-03"), None);

    // Ni un mes de más, ni uno de un dígito, ni el mes sin guion.
    for periodo in ["2026-13", "2026-3", "202603"] {
        assert!(validar_periodo(periodo).is_some(), "{}", periodo);
    }

    // El que no vale: no entra.
    let error = validar_periodo("2026-13").expect("un mes que no existe no vale");
    assert_eq!(error.code, "validation");
    assert_eq!(error.campo, "startPeriod");
    assert_eq!(error.mensaje, "El mes no vale");
}

#[test]
fn un_importe_disparado_no_entra() {
    // 0 y el tope (100.000.000 de céntimos) valen.
    assert_eq!(validar_importe(0), None);
    assert_eq!(validar_importe(100000000), None);

    // El tope + 1 no.
    let error = validar_importe(100000001).expect("el importe no vale");
    assert_eq!(error.code, "validation");
    assert_eq!(error.campo, "amount");
    assert_eq!(error.mensaje, "El importe no vale");

    // Y un negativo tampoco.
    assert!(validar_importe(-1).is_some());
}

#[test]
fn un_rango_invalido_no_entra() {
    // Los dos o ninguno.
    assert_eq!(validar_rango(None, None), None);
    assert_eq!(validar_rango(Some(10), Some(20)), None);

    // Solo uno de los dos: no entra.
    let error = validar_rango(Some(10), None).expect("un rango a medias no vale");
    assert_eq!(error.code, "validation");
    assert_eq!(error.campo, "estimate");
    assert_eq!(error.mensaje, "El rango no vale");
    assert!(validar_rango(None, Some(20)).is_some());

    // Y el mínimo tiene que ser menor o igual que el máximo.
    assert!(validar_rango(Some(10), Some(5)).is_some());
    assert_eq!(validar_rango(Some(10), Some(10)), None);
}

#[test]
fn un_responsable_que_no_es_miembro_no_entra() {
    let (a, b) = (Uuid::from_u128(1), Uuid::from_u128(2));

    // Los dos son miembros de la casa: vale.
    assert_eq!(
        validar_responsables(&[responsable(a), responsable(b)], &[a, b]),
        None
    );

    // B no es miembro: no entra.
    let error = validar_responsables(&[responsable(a), responsable(b)], &[a])
        .expect("B no es miembro de la casa");
    assert_eq!(error.code, "responsible_not_member");
    assert_eq!(error.campo, "responsibles");
    assert_eq!(error.mensaje, "Ese responsable no es miembro de la casa");
}

#[test]
fn una_parte_que_no_es_miembro_no_entra() {
    let (a, b) = (Uuid::from_u128(1), Uuid::from_u128(2));

    // Las dos son miembros de la casa: vale.
    assert_eq!(validar_allocations(&[parte(a), parte(b)], &[a, b]), None);

    // B no es miembro: no entra.
    let error =
        validar_allocations(&[parte(a), parte(b)], &[a]).expect("B no es miembro de la casa");
    assert_eq!(error.code, "allocation_not_member");
    assert_eq!(error.campo, "allocations");
    assert_eq!(error.mensaje, "Esa persona no es miembro de la casa");
}

#[test]
fn un_gasto_no_asignado_no_tiene_reparto_propio() {
    let a = Uuid::from_u128(1);

    // Un gasto que no es `assigned` con reparto propio: no entra.
    let error = validar_reparto_propio(Categoria::Variable, &[parte(a)]).expect("no vale");
    assert_eq!(error.code, "not_assigned");
    assert_eq!(error.campo, "allocations");
    assert_eq!(error.mensaje, "Este gasto no tiene reparto propio");

    // Sin reparto propio: vale.
    assert_eq!(validar_reparto_propio(Categoria::Variable, &[]), None);
    assert_eq!(validar_reparto_propio(Categoria::Fijo, &[]), None);

    // Un gasto `assigned` sí puede llevar reparto propio (aunque en F1 nadie
    // lo use: entra con D-L).
    assert_eq!(
        validar_reparto_propio(Categoria::Asignado, &[parte(a)]),
        None
    );
}
