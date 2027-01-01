//! Las pruebas del reparto del mes: los totales y sus conceptos.

use cdc_calc::fold_expenses::{plegar_expenses, CatalogoGastos};
use cdc_calc::fold_house::plegar_house;
use cdc_calc::reparto_del_mes::reparto_del_mes;
use cdc_domain::book::Book;
use cdc_domain::event::{BookId, Event};
use cdc_domain::house::Casa;
use cdc_domain::ids::nuevo_id;
use cdc_domain::split::ErrorDeReparto;
use uuid::Uuid;

/// El id de la casa de las pruebas.
fn id_casa() -> Uuid {
    Uuid::from_u128(9)
}

/// Ana, Bea y Carlos: las tres personas de la casa.
fn ana() -> Uuid {
    Uuid::from_u128(1)
}

fn bea() -> Uuid {
    Uuid::from_u128(2)
}

fn carlos() -> Uuid {
    Uuid::from_u128(3)
}

/// Un evento del libro de la casa.
fn evento(lamport: u64, kind: &str, data: serde_json::Value) -> Event {
    Event {
        v: 1,
        id: nuevo_id(),
        book: BookId::casa(id_casa()),
        author: ana(),
        device: nuevo_id(),
        seq: lamport as u32,
        lamport,
        at: 1_000,
        kind: kind.to_string(),
        data,
        sig: None,
    }
}

/// El libro de una casa con Ana, Bea y Carlos (las tres participan).
fn libro_de_la_casa() -> Book {
    let mut libro = Book::nuevo(BookId::casa(id_casa()));
    libro.anadir(evento(
        1,
        "house_created",
        serde_json::json!({ "name": "La casa" }),
    ));
    for (lamport, persona, nombre) in [
        (2, ana(), "Ana"),
        (3, bea(), "Bea"),
        (4, carlos(), "Carlos"),
    ] {
        libro.anadir(evento(
            lamport,
            "member_added",
            serde_json::json!({
                "personId": persona.to_string(),
                "name": nombre,
                "role": "admin"
            }),
        ));
    }
    libro
}

/// Añade un gasto al libro.
fn anadir_gasto(
    libro: &mut Book,
    lamport: u64,
    expense_id: Uuid,
    name: &str,
    amount_cents: i64,
    frequency: &str,
    start_period: &str,
) {
    libro.anadir(evento(
        lamport,
        "expense_created",
        serde_json::json!({
            "expenseId": expense_id.to_string(),
            "category": "fixed",
            "name": name,
            "amountCents": amount_cents,
            "frequency": frequency,
            "startPeriod": start_period
        }),
    ));
}

/// Pone los porcentajes de la casa: Ana al 50 %, Bea al 25 % y Carlos al 25 %.
///
/// Van **después** de que entren las personas: al entrar alguien, los
/// porcentajes vuelven a partes iguales.
fn cambiar_porcentajes(libro: &mut Book, lamport: u64) {
    libro.anadir(evento(
        lamport,
        "house_shares_changed",
        serde_json::json!({ "shares": [
            { "personId": ana().to_string(), "percent": 50 },
            { "personId": bea().to_string(), "percent": 25 },
            { "personId": carlos().to_string(), "percent": 25 }
        ]}),
    ));
}

/// La casa y el catálogo de gastos del libro.
fn plegar(libro: &Book) -> (Casa, CatalogoGastos) {
    (plegar_house(libro).estado, plegar_expenses(libro).estado)
}

/// El instante (`now`) de un mes: el día 15 de ese mes, a las 12:00 UTC.
///
/// El dominio **no lee el reloj**: el `now` lo inyecta el comando.
fn now_de(mes: &str) -> i64 {
    match mes {
        "2026-01" => 1_768_478_400_000,
        "2026-03" => 1_773_576_000_000,
        otro => panic!("no hay instants de prueba para {}", otro),
    }
}

/// El libro del prototipo: Luz (82,30 €), IBI (50,00 €) y Netflix (12,99 €),
/// con Ana al 50 %, Bea al 25 % y Carlos al 25 %.
fn libro_del_prototipo() -> Book {
    let mut libro = libro_de_la_casa();
    anadir_gasto(
        &mut libro,
        10,
        Uuid::from_u128(20),
        "Luz",
        8230,
        "monthly",
        "2026-01",
    );
    anadir_gasto(
        &mut libro,
        11,
        Uuid::from_u128(21),
        "IBI",
        5000,
        "monthly",
        "2026-01",
    );
    anadir_gasto(
        &mut libro,
        12,
        Uuid::from_u128(22),
        "Netflix",
        1299,
        "monthly",
        "2026-01",
    );
    cambiar_porcentajes(&mut libro, 13);
    libro
}

#[test]
fn el_reparto_del_mes_cuadra_con_los_cargos() {
    let libro = libro_del_prototipo();
    let (casa, gastos) = plegar(&libro);

    let reparto = reparto_del_mes(&gastos, &casa, "2026-03", now_de("2026-03"))
        .expect("el reparto se calcula");

    assert_eq!(reparto.period, "2026-03");
    // Las tres personas participan y tienen algo que pagar.
    assert_eq!(reparto.personas.len(), 3);

    // Ana: Luz 4115 + IBI 2500 + Netflix 649 = 7264.
    let ana_linea = &reparto.personas[0];
    assert_eq!(ana_linea.person_id, ana());
    assert_eq!(ana_linea.name, Some("Ana".to_string()));
    assert_eq!(ana_linea.conceptos.len(), 3);
    assert_eq!(ana_linea.conceptos[0].name, Some("Luz".to_string()));
    assert_eq!(ana_linea.conceptos[0].amount_cents, 4115);
    assert_eq!(ana_linea.conceptos[1].name, Some("IBI".to_string()));
    assert_eq!(ana_linea.conceptos[1].amount_cents, 2500);
    assert_eq!(ana_linea.conceptos[2].name, Some("Netflix".to_string()));
    assert_eq!(ana_linea.conceptos[2].amount_cents, 649);
    assert_eq!(ana_linea.total_cents, 7264);

    // Bea: Luz 2058 + IBI 1250 + Netflix 325 = 3633.
    let bea_linea = &reparto.personas[1];
    assert_eq!(bea_linea.person_id, bea());
    assert_eq!(bea_linea.name, Some("Bea".to_string()));
    assert_eq!(bea_linea.conceptos[0].amount_cents, 2058);
    assert_eq!(bea_linea.conceptos[1].amount_cents, 1250);
    assert_eq!(bea_linea.conceptos[2].amount_cents, 325);
    assert_eq!(bea_linea.total_cents, 3633);

    // Carlos: Luz 2057 + IBI 1250 + Netflix 325 = 3632.
    let carlos_linea = &reparto.personas[2];
    assert_eq!(carlos_linea.person_id, carlos());
    assert_eq!(carlos_linea.name, Some("Carlos".to_string()));
    assert_eq!(carlos_linea.conceptos[0].amount_cents, 2057);
    assert_eq!(carlos_linea.conceptos[1].amount_cents, 1250);
    assert_eq!(carlos_linea.conceptos[2].amount_cents, 325);
    assert_eq!(carlos_linea.total_cents, 3632);

    // El total de cada persona es la suma de sus conceptos, al céntimo.
    for linea in &reparto.personas {
        let suma: i64 = linea
            .conceptos
            .iter()
            .map(|concepto| concepto.amount_cents)
            .sum();
        assert_eq!(linea.total_cents, suma);
    }
}

#[test]
fn el_total_de_las_personas_es_el_total_de_los_cargos() {
    let libro = libro_del_prototipo();
    let (casa, gastos) = plegar(&libro);

    let reparto = reparto_del_mes(&gastos, &casa, "2026-03", now_de("2026-03"))
        .expect("el reparto se calcula");

    // La suma de los totales es la suma de los importes de los cargos del mes:
    // Luz 8230 + IBI 5000 + Netflix 1299 = 14529.
    let suma: i64 = reparto.personas.iter().map(|linea| linea.total_cents).sum();
    assert_eq!(suma, 14529);
    assert_eq!(8230 + 5000 + 1299, suma);
}

#[test]
fn sin_participantes_no_se_reparte() {
    let mut libro = libro_del_prototipo();
    // Nadie participa.
    for (lamport, persona) in [(20, ana()), (21, bea()), (22, carlos())] {
        libro.anadir(evento(
            lamport,
            "member_participation_changed",
            serde_json::json!({
                "personId": persona.to_string(),
                "participates": false
            }),
        ));
    }
    let (casa, gastos) = plegar(&libro);

    assert_eq!(
        reparto_del_mes(&gastos, &casa, "2026-03", now_de("2026-03")),
        Err(ErrorDeReparto::SinParticipantes)
    );
}

#[test]
fn un_mes_sin_cargos_da_la_lista_vacia() {
    let mut libro = libro_de_la_casa();
    // Un gasto puntual de enero: en marzo no hay ningún cargo.
    anadir_gasto(
        &mut libro,
        10,
        Uuid::from_u128(20),
        "Luz",
        8230,
        "once",
        "2026-01",
    );
    let (casa, gastos) = plegar(&libro);

    let reparto = reparto_del_mes(&gastos, &casa, "2026-03", now_de("2026-03"))
        .expect("el reparto se calcula");

    // Hay participantes, pero el mes no tiene cargos: la lista llega vacía.
    assert_eq!(reparto.period, "2026-03");
    assert!(reparto.personas.is_empty());
}

#[test]
fn los_que_no_participan_no_reparten() {
    let mut libro = libro_del_prototipo();
    // Bea y Carlos dejan de participar.
    for (lamport, persona) in [(20, bea()), (21, carlos())] {
        libro.anadir(evento(
            lamport,
            "member_participation_changed",
            serde_json::json!({
                "personId": persona.to_string(),
                "participates": false
            }),
        ));
    }
    let (casa, gastos) = plegar(&libro);

    let reparto = reparto_del_mes(&gastos, &casa, "2026-03", now_de("2026-03"))
        .expect("el reparto se calcula");

    // Solo Ana sale: los que no participan no reparten, ni aunque su parte
    // fuera 0.
    assert_eq!(reparto.personas.len(), 1);
    assert_eq!(reparto.personas[0].person_id, ana());
    // Y su parte se reparte entre los que participan: ahora solo está Ana, así
    // que se lleva el gasto entero (8230 + 5000 + 1299 = 14529).
    assert_eq!(reparto.personas[0].conceptos.len(), 3);
    assert_eq!(reparto.personas[0].conceptos[0].amount_cents, 8230);
    assert_eq!(reparto.personas[0].conceptos[1].amount_cents, 5000);
    assert_eq!(reparto.personas[0].conceptos[2].amount_cents, 1299);
    assert_eq!(reparto.personas[0].total_cents, 14529);
}
