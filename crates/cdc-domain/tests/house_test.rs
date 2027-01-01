//! Las pruebas de la casa: los límites del nombre, los porcentajes y los pesos.

use std::collections::BTreeMap;

use cdc_domain::error::{invalid_name, DetalleDeCampo};
use cdc_domain::house::{
    pesos_de_la_casa, validar_nombre, validar_porcentajes, Casa, Miembro, ModoExcedente,
    ModoReparto, Porcentaje, Rol, LIMITE_NOMBRE,
};
use uuid::Uuid;

/// Una casa con las personas dadas: si cada una participa o no.
fn casa_con(personas: &[(Uuid, bool)], shares: Option<Vec<Porcentaje>>) -> Casa {
    let mut miembros = BTreeMap::new();
    for (person_id, participa) in personas {
        miembros.insert(
            *person_id,
            Miembro {
                person_id: *person_id,
                name: None,
                role: Rol::Admin,
                is_treasurer: false,
                participates: *participa,
                surplus: ModoExcedente::Compensa,
                joined_at: 0,
            },
        );
    }
    Casa {
        house_id: Uuid::from_u128(9),
        name: Some("La casa".to_string()),
        created_by: None,
        epoch: 1,
        fixed_split: ModoReparto::Reparto,
        variable_split: ModoReparto::Reparto,
        own_only: false,
        shares,
        pending_invite_id: None,
        miembros,
    }
}

#[test]
fn un_nombre_de_casa_no_válido_no_entra() {
    // Vacío: no entra.
    let motivo = validar_nombre("").expect("el nombre vacío no vale");
    assert_eq!(motivo, "El nombre no puede estar vacío");

    // El motivo es el texto del `DetalleDeCampo` del error `invalid_name`.
    let error = invalid_name(vec![DetalleDeCampo {
        campo: "name".to_string(),
        mensaje: motivo.clone(),
    }]);
    assert_eq!(error.code, "invalid_name");
    let campos = error.campos.expect("el error señala el campo");
    assert_eq!(campos[0].mensaje, motivo);

    // Un nombre que sí vale, entra.
    assert_eq!(validar_nombre("La casa"), None);
}

#[test]
fn un_nombre_de_mas_de_60_no_entra() {
    // Justo de 60: vale.
    let justo = "a".repeat(LIMITE_NOMBRE);
    assert_eq!(validar_nombre(&justo), None);

    // Uno más: no entra.
    let de_mas = "a".repeat(LIMITE_NOMBRE + 1);
    assert_eq!(
        validar_nombre(&de_mas),
        Some("El nombre no puede pasar de 60 caracteres".to_string())
    );
}

#[test]
fn los_porcentajes_sumen_100_entre_los_que_participan() {
    let (a, b, c) = (Uuid::from_u128(1), Uuid::from_u128(2), Uuid::from_u128(3));
    let shares = vec![
        Porcentaje {
            person_id: a,
            percent: 50,
        },
        Porcentaje {
            person_id: b,
            percent: 25,
        },
        Porcentaje {
            person_id: c,
            percent: 25,
        },
    ];

    // 50 + 25 + 25 con tres participantes: vale.
    assert_eq!(validar_porcentajes(&shares, &[a, b, c]), None);

    // 60 + 25 + 25: no suma 100.
    let que_no_suman = vec![
        Porcentaje {
            person_id: a,
            percent: 60,
        },
        Porcentaje {
            person_id: b,
            percent: 25,
        },
        Porcentaje {
            person_id: c,
            percent: 25,
        },
    ];
    assert_eq!(
        validar_porcentajes(&que_no_suman, &[a, b, c]),
        Some("Los porcentajes tienen que sumar 100 entre los que participan".to_string())
    );

    // Un porcentaje de 101 no vale.
    assert_eq!(
        validar_porcentajes(
            &[Porcentaje {
                person_id: a,
                percent: 101
            }],
            &[a]
        ),
        Some("Cada porcentaje tiene que ser un número entero entre 0 y 100".to_string())
    );

    // Uno de -1 tampoco.
    assert_eq!(
        validar_porcentajes(
            &[Porcentaje {
                person_id: a,
                percent: -1
            }],
            &[a]
        ),
        Some("Cada porcentaje tiene que ser un número entero entre 0 y 100".to_string())
    );

    // Los que no participan no cuentan: 50 + 25 entre `a` y `b` no suma 100.
    assert_eq!(
        validar_porcentajes(&shares, &[a, b]),
        Some("Los porcentajes tienen que sumar 100 entre los que participan".to_string())
    );

    // Y el porcentaje de quien no participa no estropea la suma de los demás.
    let con_uno_que_no = vec![
        Porcentaje {
            person_id: a,
            percent: 100,
        },
        Porcentaje {
            person_id: c,
            percent: 25,
        },
    ];
    assert_eq!(validar_porcentajes(&con_uno_que_no, &[a]), None);
}

#[test]
fn sin_porcentajes_pesa_a_partes_iguales() {
    let (a, b, c) = (Uuid::from_u128(1), Uuid::from_u128(2), Uuid::from_u128(3));
    let casa = casa_con(&[(a, true), (b, true), (c, true)], None);

    let pesos = pesos_de_la_casa(&casa);

    // Sin porcentajes, todos pesan 1: el reparto es exacto a partes iguales
    // (no 34 · 33 · 33).
    assert_eq!(pesos.len(), 3);
    assert!(pesos.iter().all(|peso| peso.weight == 1));

    // La lista sale ordenada por `person_id`.
    let ids: Vec<Uuid> = pesos.iter().map(|peso| peso.person_id).collect();
    let mut ordenados = ids.clone();
    ordenados.sort();
    assert_eq!(ids, ordenados);

    // Los que no participan no pesan.
    let casa = casa_con(&[(a, true), (b, false)], None);
    let pesos = pesos_de_la_casa(&casa);
    assert_eq!(pesos.len(), 1);
    assert_eq!(pesos[0].person_id, a);
}

#[test]
fn quien_no_tiene_porcentaje_pesa_cero() {
    let (a, b, c) = (Uuid::from_u128(1), Uuid::from_u128(2), Uuid::from_u128(3));
    let shares = vec![
        Porcentaje {
            person_id: a,
            percent: 50,
        },
        Porcentaje {
            person_id: b,
            percent: 25,
        },
    ];
    let casa = casa_con(&[(a, true), (b, true), (c, true)], Some(shares));

    let pesos = pesos_de_la_casa(&casa);

    // Cada uno pesa su porcentaje; quien no tiene porcentaje, 0.
    assert_eq!(pesos.len(), 3);
    assert_eq!(pesos[0].weight, 50);
    assert_eq!(pesos[1].weight, 25);
    assert_eq!(pesos[2].weight, 0);
}
