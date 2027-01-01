//! Las pruebas del evento: el formato, el registro de tipos y el nombre del libro.

use cdc_domain::event::{BookId, Event, EventKind};
use cdc_domain::ids::nuevo_id;
use uuid::Uuid;

#[test]
fn los_tipos_de_evento_llevan_los_que_dice_el_mapa() {
    // Los diecinueve `kind` de F1, escritos a mano: dieciocho del libro de la
    // casa y uno del libro propio.
    let esperados: [(&str, EventKind); 19] = [
        ("house_created", EventKind::HouseCreated),
        ("house_renamed", EventKind::HouseRenamed),
        ("house_split_changed", EventKind::HouseSplitChanged),
        ("house_shares_changed", EventKind::HouseSharesChanged),
        ("member_added", EventKind::MemberAdded),
        ("member_removed", EventKind::MemberRemoved),
        ("member_left", EventKind::MemberLeft),
        ("member_role_changed", EventKind::MemberRoleChanged),
        (
            "member_treasurer_changed",
            EventKind::MemberTreasurerChanged,
        ),
        (
            "member_participation_changed",
            EventKind::MemberParticipationChanged,
        ),
        ("member_surplus_changed", EventKind::MemberSurplusChanged),
        ("member_profile", EventKind::MemberProfile),
        ("demotion_scheduled", EventKind::DemotionScheduled),
        ("demotion_cancelled", EventKind::DemotionCancelled),
        ("expense_created", EventKind::ExpenseCreated),
        ("expense_updated", EventKind::ExpenseUpdated),
        ("expense_deleted", EventKind::ExpenseDeleted),
        ("allocations_updated", EventKind::AllocationsUpdated),
        ("settings_changed", EventKind::SettingsChanged),
    ];
    assert_eq!(esperados.len(), 19);

    for (nombre, kind) in esperados {
        assert_eq!(
            EventKind::por_nombre(nombre),
            Some(kind),
            "el `kind` {} no está en el registro de tipos",
            nombre
        );
        assert_eq!(kind.nombre(), nombre);
    }

    // Cada `kind` va en su libro: todos menos `settings_changed` en el de la
    // casa, y `settings_changed` en el propio.
    for (_, kind) in esperados {
        if kind == EventKind::SettingsChanged {
            assert!(kind.es_de_mi());
            assert!(!kind.es_de_casa());
        } else {
            assert!(kind.es_de_casa());
            assert!(!kind.es_de_mi());
        }
    }
}

#[test]
fn un_kind_desconocido_no_rompe_el_plegado() {
    // Un `kind` que no está en el registro no es un error: es `None`.
    assert_eq!(EventKind::por_nombre("inventado"), None);
    assert_eq!(EventKind::por_nombre(""), None);
    // El nombre del `kind` es el del cable ("house_created"), no el de la variante.
    assert_eq!(EventKind::por_nombre("HouseCreated"), None);
}

#[test]
fn el_libro_de_la_casa_lleva_su_prefijo() {
    let house_id = Uuid::from_u128(7);
    let libro = BookId::casa(house_id);

    assert_eq!(libro.0, format!("house:{}", house_id));
    assert!(libro.prefijo_conocido());
}

#[test]
fn un_libro_me_se_abre_sin_quejarse() {
    // El libro propio existe desde F1 (aunque esté vacío).
    let person_id = Uuid::from_u128(3);
    let propio = BookId::me(person_id);
    assert_eq!(propio.0, format!("me:{}", person_id));
    assert!(propio.prefijo_conocido());

    // El libro de pareja también está registrado desde F1.
    let a = Uuid::from_u128(1);
    let b = Uuid::from_u128(2);
    let pareja = BookId::pair(a, b);
    assert_eq!(pareja.0, format!("pair:{}:{}", a, b));
    assert!(pareja.prefijo_conocido());

    // Un prefijo que no está en el registro no es un libro conocido.
    assert!(!BookId("otro:xyz".to_string()).prefijo_conocido());
}

#[test]
fn el_evento_lleva_los_once_campos() {
    let evento = Event {
        v: 1,
        id: nuevo_id(),
        book: BookId::casa(Uuid::from_u128(7)),
        author: nuevo_id(),
        device: nuevo_id(),
        seq: 1,
        lamport: 1,
        at: 1_767_225_600_000,
        kind: "house_created".to_string(),
        data: serde_json::json!({
            "name": "La casa",
            "epoch": 1,
            "signingPublicKey": "",
            "encryptionPublicKey": "",
        }),
        sig: None,
    };

    let json = serde_json::to_value(&evento).expect("el evento se serializa");
    let objeto = json.as_object().expect("el evento es un objeto");
    let mut campos: Vec<&str> = objeto.keys().map(|clave| clave.as_str()).collect();
    campos.sort();
    assert_eq!(
        campos,
        vec!["at", "author", "book", "data", "device", "id", "kind", "lamport", "seq", "sig", "v",]
    );

    // La versión del formato es 1 y la firma va vacía en F1 (la firma es de F4).
    assert_eq!(objeto["v"], serde_json::json!(1));
    assert!(objeto["sig"].is_null());
}
