//! Las pruebas de los cargos de un mes: las frecuencias, el `now` y el reparto.

use cdc_calc::charges_of::charges_of;
use cdc_calc::fold_expenses::{plegar_expenses, CatalogoGastos};
use cdc_calc::fold_house::plegar_house;
use cdc_domain::book::Book;
use cdc_domain::charge::EstadoCargo;
use cdc_domain::event::{BookId, Event};
use cdc_domain::expense::Categoria;
use cdc_domain::house::Casa;
use cdc_domain::ids::nuevo_id;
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
        "2026-02" => 1_771_156_800_000,
        "2026-03" => 1_773_576_000_000,
        "2026-12" => 1_797_336_000_000,
        otro => panic!("no hay instants de prueba para {}", otro),
    }
}

#[test]
fn un_gasto_mensual_da_un_cargo_al_mes() {
    let expense_id = Uuid::from_u128(20);
    let mut libro = libro_de_la_casa();
    anadir_gasto(
        &mut libro, 10, expense_id, "Alquiler", 50000, "monthly", "2026-01",
    );
    let (casa, gastos) = plegar(&libro);

    // Un gasto mensual da un cargo en su mes y en todos los siguientes.
    for period in ["2026-01", "2026-03", "2026-12"] {
        let cargos =
            charges_of(&gastos, &casa, period, now_de("2026-12")).expect("los cargos se calculan");

        assert_eq!(cargos.len(), 1);
        let cargo = &cargos[0];
        assert_eq!(cargo.charge_id, format!("{}:{}", expense_id, period));
        assert_eq!(cargo.expense_id, Some(expense_id));
        assert_eq!(cargo.period, period);
        // El nombre y la categoría del cargo son los del gasto.
        assert_eq!(cargo.name, Some("Alquiler".to_string()));
        assert_eq!(cargo.category, Categoria::Fijo);
        assert_eq!(cargo.amount_cents, 50000);
        // En F1 el estado de un cargo es siempre `Previsto`.
        assert_eq!(cargo.status, EstadoCargo::Previsto);
    }

    // Y nunca antes de su mes de inicio.
    let antes =
        charges_of(&gastos, &casa, "2025-12", now_de("2026-12")).expect("los cargos se calculan");
    assert!(antes.is_empty());
}

#[test]
fn un_gasto_no_toca_ese_mes() {
    let expense_id = Uuid::from_u128(20);
    let mut libro = libro_de_la_casa();
    anadir_gasto(
        &mut libro,
        10,
        expense_id,
        "Luz",
        8230,
        "bimonthly",
        "2026-01",
    );
    let (casa, gastos) = plegar(&libro);
    let now = now_de("2026-12");

    // Un gasto bimensual da cargo en su mes...
    let en_su_mes = charges_of(&gastos, &casa, "2026-01", now).expect("los cargos se calculan");
    assert_eq!(en_su_mes.len(), 1);
    // ...y en el de +2 meses...
    let dos_meses_despues =
        charges_of(&gastos, &casa, "2026-03", now).expect("los cargos se calculan");
    assert_eq!(dos_meses_despues.len(), 1);
    // ...pero no en el de +1 mes.
    let un_mes_despues =
        charges_of(&gastos, &casa, "2026-02", now).expect("los cargos se calculan");
    assert!(un_mes_despues.is_empty());

    // Un gasto puntual da cargo **solo** en su mes.
    let puntual = Uuid::from_u128(21);
    let mut libro = libro_de_la_casa();
    anadir_gasto(&mut libro, 10, puntual, "Luz", 8230, "once", "2026-01");
    let (casa, gastos) = plegar(&libro);

    // En su mes, sí.
    let en_su_mes = charges_of(&gastos, &casa, "2026-01", now).expect("los cargos se calculan");
    assert_eq!(en_su_mes.len(), 1);
    // En los meses siguientes, no.
    let despues = charges_of(&gastos, &casa, "2026-02", now).expect("los cargos se calculan");
    assert!(despues.is_empty());
}

#[test]
fn un_gasto_dejado_no_da_cargos() {
    let expense_id = Uuid::from_u128(20);
    let mut libro = libro_de_la_casa();
    anadir_gasto(
        &mut libro, 10, expense_id, "Alquiler", 50000, "monthly", "2026-01",
    );
    // Se deja de prever.
    libro.anadir(evento(
        11,
        "expense_updated",
        serde_json::json!({
            "expenseId": expense_id.to_string(),
            "active": false
        }),
    ));
    let (casa, gastos) = plegar(&libro);

    let cargos =
        charges_of(&gastos, &casa, "2026-03", now_de("2026-03")).expect("los cargos se calculan");

    assert!(cargos.is_empty());
}

#[test]
fn un_gasto_que_empieza_despues_del_mes_de_now_no_da_cargos() {
    let expense_id = Uuid::from_u128(20);
    let mut libro = libro_de_la_casa();
    anadir_gasto(
        &mut libro, 10, expense_id, "Alquiler", 50000, "monthly", "2026-03",
    );
    let (casa, gastos) = plegar(&libro);

    // El `now` es de febrero: el gasto empieza después, así que todavía no ha
    // tocado (aunque el mes sí sea el suyo).
    let antes =
        charges_of(&gastos, &casa, "2026-03", now_de("2026-02")).expect("los cargos se calculan");
    assert!(antes.is_empty());

    // Con el `now` de marzo, el cargo sale: el resultado depende del `now`
    // inyectado, no de la hora del aparato.
    let despues =
        charges_of(&gastos, &casa, "2026-03", now_de("2026-03")).expect("los cargos se calculan");
    assert_eq!(despues.len(), 1);
}

#[test]
fn el_id_del_cargo_es_determinista() {
    let primero = Uuid::from_u128(20);
    let segundo = Uuid::from_u128(21);
    let mut libro = libro_de_la_casa();
    anadir_gasto(
        &mut libro, 10, primero, "Alquiler", 50000, "monthly", "2026-01",
    );
    anadir_gasto(&mut libro, 11, segundo, "Luz", 8230, "monthly", "2026-01");
    let (casa, gastos) = plegar(&libro);

    let una =
        charges_of(&gastos, &casa, "2026-03", now_de("2026-03")).expect("los cargos se calculan");
    let otra =
        charges_of(&gastos, &casa, "2026-03", now_de("2026-03")).expect("los cargos se calculan");

    // Dos llamadas, los mismos cargos.
    assert_eq!(una, otra);
    // El id es "<expenseId>:<YYYY-MM>".
    assert_eq!(
        una[0].charge_id,
        "00000000-0000-0000-0000-000000000014:2026-03"
    );
    assert_eq!(
        una[1].charge_id,
        "00000000-0000-0000-0000-000000000015:2026-03"
    );
    // Y los cargos salen ordenados por `charge_id`.
    let ids: Vec<&str> = una.iter().map(|cargo| cargo.charge_id.as_str()).collect();
    let mut ordenados = ids.clone();
    ordenados.sort();
    assert_eq!(ids, ordenados);
}

#[test]
fn las_partes_del_cargo_suman_el_importe() {
    let expense_id = Uuid::from_u128(20);
    let mut libro = libro_de_la_casa();
    anadir_gasto(
        &mut libro, 10, expense_id, "Luz", 8230, "monthly", "2026-01",
    );
    cambiar_porcentajes(&mut libro, 11);
    let (casa, gastos) = plegar(&libro);

    let cargos =
        charges_of(&gastos, &casa, "2026-03", now_de("2026-03")).expect("los cargos se calculan");
    let cargo = &cargos[0];

    // Ana al 50 %, Bea al 25 % y Carlos al 25 % de 82,30 €: 4115, 2058 y 2057.
    assert_eq!(cargo.shares.len(), 3);
    assert_eq!(cargo.shares[0].person_id, ana());
    assert_eq!(cargo.shares[0].amount_cents, 4115);
    assert_eq!(cargo.shares[1].person_id, bea());
    assert_eq!(cargo.shares[1].amount_cents, 2058);
    assert_eq!(cargo.shares[2].person_id, carlos());
    assert_eq!(cargo.shares[2].amount_cents, 2057);
    // Y las partes suman exactamente el importe del gasto.
    assert_eq!(
        cargo
            .shares
            .iter()
            .map(|parte| parte.amount_cents)
            .sum::<i64>(),
        8230
    );
    // El peso queda congelado en la parte.
    assert_eq!(cargo.shares[0].weight, 50);
    assert_eq!(cargo.shares[1].weight, 25);
    assert_eq!(cargo.shares[2].weight, 25);
}

#[test]
fn un_gasto_sin_participantes_no_da_cargos() {
    let expense_id = Uuid::from_u128(20);
    let mut libro = libro_de_la_casa();
    anadir_gasto(
        &mut libro, 10, expense_id, "Alquiler", 50000, "monthly", "2026-01",
    );
    // Nadie participa.
    for (lamport, persona) in [(11, ana()), (12, bea()), (13, carlos())] {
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

    let cargos =
        charges_of(&gastos, &casa, "2026-03", now_de("2026-03")).expect("los cargos se calculan");

    assert!(cargos.is_empty());
}
