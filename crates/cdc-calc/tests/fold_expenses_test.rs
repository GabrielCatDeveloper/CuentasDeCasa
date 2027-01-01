//! Las pruebas del plegado de los gastos: del libro de eventos al catálogo.

use cdc_calc::fold_expenses::plegar_expenses;
use cdc_calc::{Book, Rechazado};
use cdc_domain::event::{BookId, Event};
use cdc_domain::expense::{
    Categoria, EstadoResponsable, FrecuenciaGasto, ModoRepartoGasto, ModoResponsable,
};
use cdc_domain::ids::nuevo_id;
use uuid::Uuid;

/// El id de la casa de las pruebas.
fn id_casa() -> Uuid {
    Uuid::from_u128(9)
}

/// Quien escribe los eventos de las pruebas.
fn autor() -> Uuid {
    Uuid::from_u128(1)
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

/// Los datos de un gasto nuevo: los que el evento `expense_created` escribe.
fn datos_de_gasto(expense_id: Uuid) -> serde_json::Value {
    serde_json::json!({
        "expenseId": expense_id.to_string(),
        "category": "fixed",
        "name": "Alquiler",
        "amountCents": 50000,
        "frequency": "monthly",
        "startPeriod": "2026-03"
    })
}

#[test]
fn el_gasto_nace_activo() {
    let expense_id = Uuid::from_u128(20);
    let mut libro = Book::nuevo(BookId::casa(id_casa()));
    libro.anadir(evento(
        1,
        1_000,
        autor(),
        "expense_created",
        datos_de_gasto(expense_id),
    ));

    let plegado = plegar_expenses(&libro);
    let gasto = plegado
        .estado
        .gastos
        .get(&expense_id)
        .expect("el gasto está en el catálogo");

    // Nace activo.
    assert!(gasto.gasto.active);
    // Y los campos que el evento no trae, el plegado los pone.
    assert!(gasto.gasto.allocations.is_empty());
    assert!(gasto.gasto.responsibles.is_empty());
    assert_eq!(gasto.gasto.split, ModoRepartoGasto::Reparto);
    assert_eq!(gasto.gasto.estimate_min_cents, None);
    assert_eq!(gasto.gasto.estimate_max_cents, None);
    // En F1 el reparto es el de la casa: las partes las calcula `charges_of`.
    assert!(gasto.partes.is_empty());

    assert!(plegado.rechazados.is_empty());
}

#[test]
fn el_responsable_nace_pendiente() {
    let expense_id = Uuid::from_u128(20);
    let a = Uuid::from_u128(1);
    let mut datos = datos_de_gasto(expense_id);
    datos["responsibles"] = serde_json::json!([{ "personId": a.to_string(), "name": "A" }]);

    let mut libro = Book::nuevo(BookId::casa(id_casa()));
    libro.anadir(evento(1, 1_000, autor(), "expense_created", datos));

    let plegado = plegar_expenses(&libro);
    let gasto = plegado
        .estado
        .gastos
        .get(&expense_id)
        .expect("el gasto está en el catálogo");

    assert_eq!(gasto.gasto.responsibles.len(), 1);
    assert_eq!(gasto.gasto.responsibles[0].person_id, a);
    assert_eq!(gasto.gasto.responsibles[0].name, Some("A".to_string()));
    // El `status` lo pone el gasto al crearse: `pending`.
    assert_eq!(
        gasto.gasto.responsibles[0].status,
        EstadoResponsable::Pendiente
    );
}

#[test]
fn el_modo_de_responsables_lo_deriva_el_plegado() {
    let expense_id = Uuid::from_u128(20);
    let a = Uuid::from_u128(1);

    // Sin responsables: responde toda la casa.
    let mut libro = Book::nuevo(BookId::casa(id_casa()));
    libro.anadir(evento(
        1,
        1_000,
        autor(),
        "expense_created",
        datos_de_gasto(expense_id),
    ));
    let plegado = plegar_expenses(&libro);
    let gasto = plegado
        .estado
        .gastos
        .get(&expense_id)
        .expect("el gasto está en el catálogo");
    assert_eq!(gasto.gasto.responsible_mode, ModoResponsable::Todos);

    // Con responsables: solo los elegidos.
    let mut datos = datos_de_gasto(expense_id);
    datos["responsibles"] = serde_json::json!([{ "personId": a.to_string() }]);
    let mut libro = Book::nuevo(BookId::casa(id_casa()));
    libro.anadir(evento(1, 1_000, autor(), "expense_created", datos));
    let plegado = plegar_expenses(&libro);
    let gasto = plegado
        .estado
        .gastos
        .get(&expense_id)
        .expect("el gasto está en el catálogo");
    assert_eq!(gasto.gasto.responsible_mode, ModoResponsable::Elegidos);
}

#[test]
fn un_gasto_dejado_sigue_en_el_catalogo() {
    let expense_id = Uuid::from_u128(20);
    let mut libro = Book::nuevo(BookId::casa(id_casa()));
    libro.anadir(evento(
        1,
        1_000,
        autor(),
        "expense_created",
        datos_de_gasto(expense_id),
    ));
    // Se deja de prever: un `expense_updated` con `active: false`.
    libro.anadir(evento(
        2,
        2_000,
        autor(),
        "expense_updated",
        serde_json::json!({
            "expenseId": expense_id.to_string(),
            "active": false
        }),
    ));

    let plegado = plegar_expenses(&libro);
    let gasto = plegado
        .estado
        .gastos
        .get(&expense_id)
        .expect("el gasto sigue en el catálogo");

    // Dejado, pero en el catálogo.
    assert!(!gasto.gasto.active);
    // Y el `expense_updated` solo cambia lo que trae: lo demás no se toca.
    assert_eq!(gasto.gasto.name, Some("Alquiler".to_string()));
    assert_eq!(gasto.gasto.amount_cents, 50000);
    assert_eq!(gasto.gasto.category, Categoria::Fijo);
    assert_eq!(gasto.gasto.frequency, FrecuenciaGasto::Mensual);
    assert!(plegado.rechazados.is_empty());
}

#[test]
fn un_gasto_borrado_sale_del_catalogo() {
    let expense_id = Uuid::from_u128(20);
    let mut libro = Book::nuevo(BookId::casa(id_casa()));
    libro.anadir(evento(
        1,
        1_000,
        autor(),
        "expense_created",
        datos_de_gasto(expense_id),
    ));
    libro.anadir(evento(
        2,
        2_000,
        autor(),
        "expense_deleted",
        serde_json::json!({ "expenseId": expense_id.to_string() }),
    ));

    let plegado = plegar_expenses(&libro);

    assert!(plegado.estado.gastos.is_empty());
    assert!(plegado.rechazados.is_empty());
}

#[test]
fn un_gasto_repetido_no_se_duplica() {
    let expense_id = Uuid::from_u128(20);
    let mut libro = Book::nuevo(BookId::casa(id_casa()));
    libro.anadir(evento(
        1,
        1_000,
        autor(),
        "expense_created",
        datos_de_gasto(expense_id),
    ));
    // El mismo `expenseId` otra vez: el segundo evento se ignora.
    let mut datos = datos_de_gasto(expense_id);
    datos["name"] = serde_json::json!("Otro nombre");
    libro.anadir(evento(2, 2_000, autor(), "expense_created", datos));

    let plegado = plegar_expenses(&libro);

    assert_eq!(plegado.estado.gastos.len(), 1);
    let gasto = plegado
        .estado
        .gastos
        .get(&expense_id)
        .expect("el gasto está en el catálogo");
    // El primero gana: el repetido no lo cambia.
    assert_eq!(gasto.gasto.name, Some("Alquiler".to_string()));
    assert!(plegado.rechazados.is_empty());
}

#[test]
fn un_evento_mal_formado_no_para_el_plegado() {
    let mut libro = Book::nuevo(BookId::casa(id_casa()));

    // Un `amountCents` que no es un número.
    let mut datos = datos_de_gasto(Uuid::from_u128(21));
    datos["amountCents"] = serde_json::json!("mucho");
    libro.anadir(evento(1, 1_000, autor(), "expense_created", datos));

    // Un `startPeriod` que no es un mes.
    let mut datos = datos_de_gasto(Uuid::from_u128(22));
    datos["startPeriod"] = serde_json::json!("2026-13");
    libro.anadir(evento(2, 2_000, autor(), "expense_created", datos));

    // Una categoría que no existe.
    let mut datos = datos_de_gasto(Uuid::from_u128(23));
    datos["category"] = serde_json::json!("puntual");
    libro.anadir(evento(3, 3_000, autor(), "expense_created", datos));

    // Y un gasto bueno, después: el plegado sigue con los demás.
    libro.anadir(evento(
        4,
        4_000,
        autor(),
        "expense_created",
        datos_de_gasto(Uuid::from_u128(20)),
    ));

    let plegado = plegar_expenses(&libro);

    // Los tres malos no cuentan: se apuntan con su motivo.
    assert_eq!(plegado.rechazados.len(), 3);
    for rechazado in &plegado.rechazados {
        assert!(matches!(rechazado, Rechazado::DatosInvalidos { .. }));
    }
    // Y el bueno sí: el catálogo tiene su gasto.
    assert_eq!(plegado.estado.gastos.len(), 1);
    assert!(plegado.estado.gastos.contains_key(&Uuid::from_u128(20)));
}

#[test]
fn un_gasto_que_no_esta_no_cuenta() {
    let expense_id = Uuid::from_u128(20);
    let mut libro = Book::nuevo(BookId::casa(id_casa()));

    // Un `expense_updated` de un gasto que no está.
    libro.anadir(evento(
        1,
        1_000,
        autor(),
        "expense_updated",
        serde_json::json!({
            "expenseId": expense_id.to_string(),
            "amountCents": 50000
        }),
    ));
    // Un `expense_deleted` de un gasto que no está.
    libro.anadir(evento(
        2,
        2_000,
        autor(),
        "expense_deleted",
        serde_json::json!({ "expenseId": expense_id.to_string() }),
    ));

    let plegado = plegar_expenses(&libro);

    // No cuentan: van a los rechazados, con su motivo.
    assert_eq!(plegado.rechazados.len(), 2);
    for rechazado in &plegado.rechazados {
        match rechazado {
            Rechazado::DatosInvalidos { motivo, .. } => {
                assert_eq!(motivo, "ese gasto no está en el catálogo");
            }
            otro => panic!("esperaba DatosInvalidos: {:?}", otro),
        }
    }
    // Y el catálogo sigue vacío.
    assert!(plegado.estado.gastos.is_empty());
}

#[test]
fn un_libro_se_plega_siempre_igual() {
    let expense_id = Uuid::from_u128(20);
    let a = Uuid::from_u128(1);
    let mut libro = Book::nuevo(BookId::casa(id_casa()));
    let mut datos = datos_de_gasto(expense_id);
    datos["responsibles"] = serde_json::json!([{ "personId": a.to_string() }]);
    libro.anadir(evento(1, 1_000, autor(), "expense_created", datos));
    libro.anadir(evento(
        2,
        2_000,
        autor(),
        "expense_updated",
        serde_json::json!({
            "expenseId": expense_id.to_string(),
            "amountCents": 51000
        }),
    ));

    let primera = plegar_expenses(&libro);
    let segunda = plegar_expenses(&libro);

    // Plegar el mismo libro dos veces da el mismo estado.
    assert_eq!(primera, segunda);

    // Y da igual el orden de llegada: el plegado usa el orden total.
    let mut desordenado = libro.clone();
    desordenado.events.reverse();
    assert_eq!(plegar_expenses(&desordenado).estado, primera.estado);
}
