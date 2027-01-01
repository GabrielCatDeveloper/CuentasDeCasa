//! Las pruebas del plegado de la casa: del libro de eventos al estado.

use cdc_calc::fold_house::plegar_house;
use cdc_calc::{Book, Rechazado};
use cdc_domain::event::{BookId, Event};
use cdc_domain::house::{ModoExcedente, Rol};
use cdc_domain::ids::nuevo_id;
use uuid::Uuid;

/// El id de la casa de las pruebas.
fn id_casa() -> Uuid {
    Uuid::from_u128(9)
}

/// Un evento con lo que el test necesita: el reloj lógico, el autor, el
/// instante y el `kind`.
fn evento(lamport: u64, at: i64, author: Uuid, kind: &str, data: serde_json::Value) -> Event {
    Event {
        v: 1,
        id: nuevo_id(),
        book: BookId::casa(id_casa()),
        author,
        device: nuevo_id(),
        seq: lamport as u32,
        lamport,
        at,
        kind: kind.to_string(),
        data,
        sig: None,
    }
}

/// El libro de una casa, con su `house_created`.
fn libro_de_la_casa() -> Book {
    let mut libro = Book::nuevo(BookId::casa(id_casa()));
    libro.anadir(evento(
        1,
        1_000,
        Uuid::from_u128(1),
        "house_created",
        serde_json::json!({ "name": "La casa", "epoch": 1 }),
    ));
    libro
}

#[test]
fn la_casa_nace_con_la_epoca_uno() {
    let plegado = plegar_house(&libro_de_la_casa());

    assert_eq!(plegado.estado.epoch, 1);
    assert!(plegado.rechazados.is_empty());

    // Si el `house_created` no trae la época, también es 1.
    let mut libro = Book::nuevo(BookId::casa(id_casa()));
    libro.anadir(evento(
        1,
        1_000,
        Uuid::from_u128(1),
        "house_created",
        serde_json::json!({ "name": "La casa" }),
    ));
    assert_eq!(plegar_house(&libro).estado.epoch, 1);
}

#[test]
fn la_casa_nace_sin_miembros() {
    let plegado = plegar_house(&libro_de_la_casa());

    assert!(plegado.estado.miembros.is_empty());
}

#[test]
fn la_casa_nace_sin_porcentajes() {
    let plegado = plegar_house(&libro_de_la_casa());

    // `None` = a partes iguales exactas.
    assert_eq!(plegado.estado.shares, None);
}

#[test]
fn al_entrar_o_salir_los_porcentajes_vuelven_a_iguales() {
    let (a, b, c) = (Uuid::from_u128(1), Uuid::from_u128(2), Uuid::from_u128(3));
    let mut libro = libro_de_la_casa();
    libro.anadir(evento(
        2,
        2_000,
        a,
        "member_added",
        serde_json::json!({ "personId": a.to_string(), "role": "admin", "name": "A" }),
    ));
    libro.anadir(evento(
        3,
        3_000,
        a,
        "member_added",
        serde_json::json!({ "personId": b.to_string(), "role": "member" }),
    ));
    libro.anadir(evento(
        4,
        4_000,
        a,
        "house_shares_changed",
        serde_json::json!({ "shares": [
            { "personId": a.to_string(), "percent": 50 },
            { "personId": b.to_string(), "percent": 50 }
        ]}),
    ));

    // Con porcentajes puestos, la casa los tiene.
    let plegado = plegar_house(&libro);
    assert_eq!(plegado.estado.shares.expect("hay porcentajes").len(), 2);

    // Entra alguien: los porcentajes vuelven a `null`.
    let mut entra = libro.clone();
    entra.anadir(evento(
        5,
        5_000,
        a,
        "member_added",
        serde_json::json!({ "personId": c.to_string(), "role": "member" }),
    ));
    let plegado = plegar_house(&entra);
    assert_eq!(plegado.estado.shares, None);

    // Sale alguien: los porcentajes vuelven a `null`.
    let mut sale = libro.clone();
    sale.anadir(evento(
        5,
        5_000,
        a,
        "member_removed",
        serde_json::json!({ "personId": b.to_string() }),
    ));
    let plegado = plegar_house(&sale);
    assert_eq!(plegado.estado.shares, None);
}

#[test]
fn volver_a_iguales_es_un_cambio_de_shares() {
    let (a, b) = (Uuid::from_u128(1), Uuid::from_u128(2));
    let mut libro = libro_de_la_casa();
    libro.anadir(evento(
        2,
        2_000,
        a,
        "member_added",
        serde_json::json!({ "personId": a.to_string(), "role": "admin", "name": "A" }),
    ));
    libro.anadir(evento(
        3,
        3_000,
        a,
        "member_added",
        serde_json::json!({ "personId": b.to_string(), "role": "member" }),
    ));
    libro.anadir(evento(
        4,
        4_000,
        a,
        "house_shares_changed",
        serde_json::json!({ "shares": [
            { "personId": a.to_string(), "percent": 50 },
            { "personId": b.to_string(), "percent": 50 }
        ]}),
    ));
    assert_eq!(
        plegar_house(&libro)
            .estado
            .shares
            .expect("hay porcentajes")
            .len(),
        2
    );

    // Volver a partes iguales es un `house_shares_changed` con `shares: null`.
    let mut vuelve = libro.clone();
    vuelve.anadir(evento(
        5,
        5_000,
        a,
        "house_shares_changed",
        serde_json::json!({ "shares": null }),
    ));
    let plegado = plegar_house(&vuelve);
    assert_eq!(plegado.estado.shares, None);
    assert!(plegado.rechazados.is_empty());
}

#[test]
fn el_id_no_cambia_al_cambiar_el_nombre() {
    let p = Uuid::from_u128(7);
    let mut libro = libro_de_la_casa();
    libro.anadir(evento(
        2,
        2_000,
        p,
        "member_added",
        serde_json::json!({ "personId": p.to_string(), "role": "admin", "name": "A" }),
    ));
    // La persona firma su nombre: el `member_profile` es del propio P.
    libro.anadir(evento(
        3,
        3_000,
        p,
        "member_profile",
        serde_json::json!({ "name": "B" }),
    ));

    let plegado = plegar_house(&libro);

    // El `person_id` sigue siendo P: cambiar el nombre no lo cambia.
    let miembro = plegado.estado.miembros.get(&p).expect("P sigue en la casa");
    assert_eq!(miembro.person_id, p);
    assert_eq!(miembro.name, Some("B".to_string()));
    // Y en la casa sigue habiendo una sola persona.
    assert_eq!(plegado.estado.miembros.len(), 1);
}

#[test]
fn quitar_a_una_persona_conserva_sus_importes() {
    let p = Uuid::from_u128(7);
    let mut libro = libro_de_la_casa();
    libro.anadir(evento(
        2,
        2_000,
        p,
        "member_added",
        serde_json::json!({ "personId": p.to_string(), "role": "admin", "name": "A" }),
    ));
    // Un gasto con P en el reparto.
    libro.anadir(evento(
        3,
        3_000,
        p,
        "expense_created",
        serde_json::json!({
            "expenseId": Uuid::from_u128(20).to_string(),
            "name": "Compra",
            "amountCents": 1000,
            "allocations": [ { "personId": p.to_string(), "weight": 1 } ]
        }),
    ));
    // Se quita a P de la casa.
    libro.anadir(evento(
        4,
        4_000,
        p,
        "member_removed",
        serde_json::json!({ "personId": p.to_string() }),
    ));

    let plegado = plegar_house(&libro);

    // P ya no está en la casa...
    assert!(!plegado.estado.miembros.contains_key(&p));
    // ...pero el libro conserva su historial: el gasto sigue ahí, con P en el
    // reparto, y el `person_id` no se le da a nadie más.
    assert_eq!(libro.events.len(), 4);
    let gasto = libro
        .events
        .iter()
        .find(|evento| evento.kind == "expense_created")
        .expect("el gasto sigue en el libro");
    let reparto = gasto
        .data
        .get("allocations")
        .and_then(|valor| valor.as_array())
        .expect("el gasto conserva su reparto");
    assert_eq!(reparto.len(), 1);
    assert_eq!(
        reparto[0].get("personId").and_then(|valor| valor.as_str()),
        Some(p.to_string().as_str())
    );
}

#[test]
fn un_libro_se_plega_siempre_igual() {
    let p = Uuid::from_u128(7);
    let mut libro = libro_de_la_casa();
    libro.anadir(evento(
        2,
        2_000,
        p,
        "member_added",
        serde_json::json!({ "personId": p.to_string(), "role": "admin", "name": "A" }),
    ));
    libro.anadir(evento(
        3,
        3_000,
        p,
        "house_shares_changed",
        serde_json::json!({ "shares": [ { "personId": p.to_string(), "percent": 100 } ]}),
    ));

    let primera = plegar_house(&libro);
    let segunda = plegar_house(&libro);

    // Plegar el mismo libro dos veces da el mismo estado.
    assert_eq!(primera, segunda);

    // Y da igual el orden de llegada: el plegado usa el orden total.
    let mut desordenado = libro.clone();
    desordenado.events.reverse();
    assert_eq!(plegar_house(&desordenado).estado, primera.estado);
}

#[test]
fn un_evento_mal_formado_no_para_el_plegado() {
    let p = Uuid::from_u128(7);
    let mut libro = libro_de_la_casa();
    // Un `member_added` sin `personId`.
    libro.anadir(evento(
        2,
        2_000,
        p,
        "member_added",
        serde_json::json!({ "role": "admin" }),
    ));
    // Un `house_shares_changed` con un porcentaje que no es un número.
    libro.anadir(evento(
        3,
        3_000,
        p,
        "house_shares_changed",
        serde_json::json!({ "shares": [
            { "personId": p.to_string(), "percent": "mucho" }
        ]}),
    ));
    // Un `house_renamed` sin nombre.
    libro.anadir(evento(4, 4_000, p, "house_renamed", serde_json::json!({})));
    // Y un evento bueno, después: el plegado sigue con los demás.
    libro.anadir(evento(
        5,
        5_000,
        p,
        "member_added",
        serde_json::json!({ "personId": p.to_string(), "role": "admin", "name": "A" }),
    ));

    let plegado = plegar_house(&libro);

    // Los tres malos no cuentan: se apuntan con su motivo.
    assert_eq!(plegado.rechazados.len(), 3);
    for rechazado in &plegado.rechazados {
        assert!(matches!(rechazado, Rechazado::DatosInvalidos { .. }));
    }
    // Y el bueno sí: la casa tiene a su persona y el nombre no cambió.
    assert_eq!(plegado.estado.miembros.len(), 1);
    assert_eq!(plegado.estado.name, Some("La casa".to_string()));
}

#[test]
fn un_kind_desconocido_no_rompe_el_plegado() {
    let mut libro = libro_de_la_casa();
    libro.anadir(evento(
        2,
        2_000,
        Uuid::from_u128(1),
        "inventado",
        serde_json::json!({}),
    ));

    let plegado = plegar_house(&libro);

    // El plegado no entra en pánico y la casa sigue en pie.
    assert_eq!(plegado.estado.epoch, 1);
    // El `kind` desconocido se apunta con su motivo.
    assert_eq!(
        plegado.rechazados,
        vec![Rechazado::KindDesconocido {
            kind: "inventado".to_string()
        }]
    );
}

#[test]
fn un_miembro_añadido_nace_con_los_valores_por_defecto() {
    let p = Uuid::from_u128(7);
    let mut libro = libro_de_la_casa();
    libro.anadir(evento(
        2,
        2_000,
        p,
        "member_added",
        serde_json::json!({ "personId": p.to_string(), "role": "admin", "name": "A" }),
    ));

    let plegado = plegar_house(&libro);
    let miembro = plegado.estado.miembros.get(&p).expect("P está en la casa");

    // Los que no van en el `member_added` los pone el plegado.
    assert_eq!(miembro.role, Rol::Admin);
    assert!(!miembro.is_treasurer);
    assert!(miembro.participates);
    assert_eq!(miembro.surplus, ModoExcedente::Compensa);
    // Y `joined_at` es el `at` del evento que lo añadió.
    assert_eq!(miembro.joined_at, 2_000);
}

#[test]
fn un_miembro_que_ya_esta_no_se_duplica() {
    let p = Uuid::from_u128(7);
    let mut libro = libro_de_la_casa();
    libro.anadir(evento(
        2,
        2_000,
        p,
        "member_added",
        serde_json::json!({ "personId": p.to_string(), "role": "admin", "name": "A" }),
    ));
    libro.anadir(evento(
        3,
        3_000,
        p,
        "member_added",
        serde_json::json!({ "personId": p.to_string(), "role": "admin", "name": "A" }),
    ));

    let plegado = plegar_house(&libro);

    // La persona no se duplica y el evento no es un error.
    assert_eq!(plegado.estado.miembros.len(), 1);
    assert!(plegado.rechazados.is_empty());
}

#[test]
fn quitar_a_una_persona_que_no_esta_no_cuenta() {
    let mut libro = libro_de_la_casa();
    libro.anadir(evento(
        2,
        2_000,
        Uuid::from_u128(1),
        "member_removed",
        serde_json::json!({ "personId": Uuid::from_u128(7).to_string() }),
    ));

    let plegado = plegar_house(&libro);

    // No cuenta: va a los rechazados, con su motivo.
    assert_eq!(
        plegado.rechazados,
        vec![Rechazado::DatosInvalidos {
            kind: "member_removed".to_string(),
            motivo: "esa persona no es miembro de la casa".to_string()
        }]
    );
    assert!(plegado.estado.miembros.is_empty());
}

#[test]
fn los_kinds_sin_efecto_en_f1_se_aceptan() {
    let p = Uuid::from_u128(7);
    let mut libro = libro_de_la_casa();
    libro.anadir(evento(
        2,
        2_000,
        p,
        "member_added",
        serde_json::json!({ "personId": p.to_string(), "role": "admin", "name": "A" }),
    ));
    // Los tres `kind` que en F1 no hacen nada (son de F4): se aceptan.
    libro.anadir(evento(
        3,
        3_000,
        p,
        "demotion_scheduled",
        serde_json::json!({ "personId": p.to_string(), "to": "editor", "effectiveAt": 3_000 }),
    ));
    libro.anadir(evento(
        4,
        4_000,
        p,
        "demotion_cancelled",
        serde_json::json!({ "personId": p.to_string() }),
    ));
    libro.anadir(evento(
        5,
        5_000,
        p,
        "member_left",
        serde_json::json!({ "personId": p.to_string() }),
    ));

    let plegado = plegar_house(&libro);

    // Ni errores ni cambios: en F1 no tienen efecto.
    assert!(plegado.rechazados.is_empty());
    let miembro = plegado.estado.miembros.get(&p).expect("P sigue en la casa");
    assert_eq!(miembro.role, Rol::Admin);
}
