//! Las pruebas de los comandos de los cargos y del reparto del mes.
//!
//! Las pruebas usan el almacén **en memoria** (`MemoryStore`): no tocan disco.

use cdc_crypto::device_key::ClaveAparato;
use cdc_store::memory::MemoryStore;
use cdc_tapi::commands::expenses::NuevoGasto;
use cdc_tapi::commands::{charges, expenses, houses, members, Contexto};
use cdc_tapi::session::Session;
use uuid::Uuid;

/// La clave del aparato de las pruebas: la que abre los sobres de los libros.
fn aparato() -> ClaveAparato {
    ClaveAparato::derivar(b"clave-del-sistema-de-prueba", b"cuentasdecasa")
}

/// El almacén de las pruebas: en memoria, sin disco.
fn almacen() -> MemoryStore {
    MemoryStore::nuevo(&aparato())
}

/// El instante de las pruebas: el 1 de enero de 2026 (en milisegundos).
const AHORA: i64 = 1_767_225_600_000;

/// El mes de las pruebas: "2026-01".
const PERIODO: &str = "2026-01";

/// El contexto de los comandos, con la sesión de las pruebas.
fn con_contexto<F, R>(almacen: &mut MemoryStore, sesion: &Session, f: F) -> R
where
    F: FnOnce(&mut Contexto) -> R,
{
    let mut ctx = Contexto {
        store: almacen,
        session: sesion.clone(),
        now: AHORA,
    };
    f(&mut ctx)
}

/// Un gasto del catálogo del prototipo, con el importe **tal como se teclea**.
fn gasto(nombre: &str, categoria: &str, importe: &str) -> NuevoGasto {
    NuevoGasto {
        expense_id: None,
        category: categoria.to_string(),
        name: nombre.to_string(),
        importe: importe.to_string(),
        frequency: "monthly".to_string(),
        start_period: PERIODO.to_string(),
        allocations: None,
        responsibles: None,
        estimate_min: None,
        estimate_max: None,
        split: None,
    }
}

/// La casa de las pruebas: tres personas con los porcentajes 50/25/25 y el
/// catálogo del prototipo (la luz, el IBI y Netflix).
///
/// Devuelve el id de la casa y el de sus tres personas.
fn casa_del_prototipo(ctx: &mut Contexto) -> (String, Vec<String>) {
    let casa = houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa");
    let ana = members::añadir_miembro(ctx, &casa.house_id, "Ana").expect("se añade Ana");
    let bea = members::añadir_miembro(ctx, &casa.house_id, "Bea").expect("se añade Bea");
    let carlos = members::añadir_miembro(ctx, &casa.house_id, "Carlos").expect("se añade Carlos");

    // Los porcentajes de la casa: 50/25/25.
    houses::cambiar_porcentajes_casa(
        ctx,
        &casa.house_id,
        Some(vec![
            (ana.person_id.clone(), 50),
            (bea.person_id.clone(), 25),
            (carlos.person_id.clone(), 25),
        ]),
    )
    .expect("se ponen los porcentajes");

    // El catálogo del prototipo.
    expenses::crear_gasto(ctx, &casa.house_id, &gasto("Luz", "fixed", "82,30"))
        .expect("se crea la luz");
    expenses::crear_gasto(ctx, &casa.house_id, &gasto("IBI", "fixed", "50,00"))
        .expect("se crea el IBI");
    expenses::crear_gasto(ctx, &casa.house_id, &gasto("Netflix", "variable", "12,99"))
        .expect("se crea Netflix");

    (
        casa.house_id,
        vec![ana.person_id, bea.person_id, carlos.person_id],
    )
}

#[test]
fn un_periodo_invalido_da_validation() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    con_contexto(&mut almacen, &sesion, |ctx| {
        let (house_id, _) = casa_del_prototipo(ctx);

        // Un mes que no existe.
        let error = charges::listar_cargos(ctx, &house_id, "2026-13").expect_err("el mes no vale");
        assert_eq!(error.code, "validation");
        assert_eq!(
            error.campos.expect("el error señala el campo")[0].campo,
            "period"
        );

        // Y un texto que no es un mes.
        let error =
            charges::listar_cargos(ctx, &house_id, "no-es-un-mes").expect_err("el mes no vale");
        assert_eq!(error.code, "validation");
        assert_eq!(
            error.campos.expect("el error señala el campo")[0].campo,
            "period"
        );

        // En el reparto del mes, lo mismo.
        let error =
            charges::reparto_del_mes(ctx, &house_id, "2026-13").expect_err("el mes no vale");
        assert_eq!(error.code, "validation");
        assert_eq!(
            error.campos.expect("el error señala el campo")[0].campo,
            "period"
        );
    });
}

#[test]
fn el_reparto_del_mes_cuadra_con_los_cargos() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    con_contexto(&mut almacen, &sesion, |ctx| {
        let (house_id, _) = casa_del_prototipo(ctx);

        let cargos = charges::listar_cargos(ctx, &house_id, PERIODO).expect("se listan los cargos");
        assert_eq!(cargos.len(), 3, "el mes tiene los tres cargos del catálogo");

        // Los cargos salen en el orden que da `charges_of`: por su id.
        let mut ids: Vec<&str> = cargos
            .iter()
            .map(|cargo| cargo.charge_id.as_str())
            .collect();
        let ordenados = {
            let mut copia = ids.clone();
            copia.sort();
            copia
        };
        assert_eq!(
            ids, ordenados,
            "los cargos salen en el orden que da charges_of"
        );
        ids.clear();

        let reparto = charges::reparto_del_mes(ctx, &house_id, PERIODO).expect("se reparte el mes");
        assert_eq!(reparto.period, PERIODO);
        assert_eq!(
            reparto.personas.len(),
            3,
            "una línea por persona que participa"
        );

        for linea in &reparto.personas {
            // **La suma de los conceptos de una persona es su `total`.**
            let suma: i64 = linea.conceptos.iter().map(|c| c.amount.cents).sum();
            assert_eq!(
                suma, linea.total.cents,
                "los conceptos de {} suman su total",
                linea.name
            );

            // Y cada concepto viene de un cargo del mes.
            assert_eq!(linea.conceptos.len(), 3, "un concepto por cargo del mes");
            for concepto in &linea.conceptos {
                let de_un_cargo = cargos
                    .iter()
                    .any(|cargo| cargo.expense_id.as_deref() == Some(concepto.expense_id.as_str()));
                assert!(de_un_cargo, "el concepto viene de un cargo del mes");
            }
        }
    });
}

#[test]
fn el_total_de_las_personas_es_el_total_de_los_cargos() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    con_contexto(&mut almacen, &sesion, |ctx| {
        let (house_id, _) = casa_del_prototipo(ctx);

        let cargos = charges::listar_cargos(ctx, &house_id, PERIODO).expect("se listan los cargos");
        let reparto = charges::reparto_del_mes(ctx, &house_id, PERIODO).expect("se reparte el mes");

        // Los totales de las personas, con los porcentajes 50/25/25 y el
        // catálogo del prototipo (82,30 + 50,00 + 12,99 = 145,29 €): 7264,
        // 3633 y 3632 céntimos.
        let mut totales: Vec<i64> = reparto.personas.iter().map(|l| l.total.cents).collect();
        totales.sort();
        assert_eq!(
            totales,
            vec![3632, 3633, 7264],
            "los totales son los del catálogo del prototipo"
        );

        // **La suma de los `total` es la suma de los importes de los cargos.**
        let suma_de_las_personas: i64 = reparto.personas.iter().map(|l| l.total.cents).sum();
        let suma_de_los_cargos: i64 = cargos.iter().map(|c| c.amount.cents).sum();
        assert_eq!(suma_de_las_personas, 14529, "la suma de los totales");
        assert_eq!(suma_de_los_cargos, 14529, "la suma de los cargos");
        assert_eq!(suma_de_las_personas, suma_de_los_cargos);

        // Y el total del mes es esa misma suma: la interfaz lo pinta, no lo
        // recalcula.
        let total = reparto.total.expect("el mes tiene cifra");
        assert_eq!(total.cents, 14529, "el total del mes");
        assert_eq!(total.text, "145,29 €", "el total del mes lleva su texto");
    });
}

#[test]
fn sin_participantes_da_no_participants() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    con_contexto(&mut almacen, &sesion, |ctx| {
        // Una casa **sin nadie**: no hay a quién repartir.
        let casa = houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa");

        let error = charges::reparto_del_mes(ctx, &casa.house_id, PERIODO)
            .expect_err("no hay nadie en la casa");
        assert_eq!(error.code, "no_participants");

        // Y una casa con personas que no participan tampoco.
        let ana = members::añadir_miembro(ctx, &casa.house_id, "Ana").expect("se añade Ana");
        members::cambiar_participacion(ctx, &casa.house_id, &ana.person_id, false)
            .expect("Ana deja de participar");
        let error = charges::reparto_del_mes(ctx, &casa.house_id, PERIODO)
            .expect_err("no hay nadie en la casa");
        assert_eq!(error.code, "no_participants");
    });
}

#[test]
fn un_mes_sin_cargos_da_la_lista_vacia() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    con_contexto(&mut almacen, &sesion, |ctx| {
        // Una casa con participantes, pero **sin gastos**.
        let casa = houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa");
        members::añadir_miembro(ctx, &casa.house_id, "Ana").expect("se añade Ana");

        let reparto = charges::reparto_del_mes(ctx, &casa.house_id, PERIODO)
            .expect("el mes sin cargos no es un error");
        assert!(
            reparto.personas.is_empty(),
            "la lista de personas llega vacía"
        );
        assert!(reparto.total.is_none(), "sin cargos no hay cifra");

        // Y un mes anterior al del catálogo tampoco da cargos.
        let (house_id, _) = casa_del_prototipo(ctx);
        let reparto =
            charges::reparto_del_mes(ctx, &house_id, "2025-12").expect("se reparte el mes");
        assert!(
            reparto.personas.is_empty(),
            "la lista de personas llega vacía"
        );
        assert!(reparto.total.is_none(), "sin cargos no hay cifra");

        // Y un mes **posterior** al del `now` tampoco da cargos: los cargos se
        // generan hasta el mes del `now` inyectado.
        let reparto =
            charges::reparto_del_mes(ctx, &house_id, "2026-02").expect("se reparte el mes");
        assert!(
            reparto.personas.is_empty(),
            "la lista de personas llega vacía"
        );
        assert!(reparto.total.is_none(), "sin cargos no hay cifra");
    });
}

#[test]
fn un_cargo_que_no_esta_da_charge_not_found() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    con_contexto(&mut almacen, &sesion, |ctx| {
        let (house_id, _) = casa_del_prototipo(ctx);

        // El id de un cargo que no existe.
        let error =
            charges::obtener_cargo(ctx, &house_id, &format!("{}:{}", Uuid::new_v4(), PERIODO))
                .expect_err("ese cargo no está");
        assert_eq!(error.code, "charge_not_found");

        // Y un id que no es un id de cargo.
        let error = charges::obtener_cargo(ctx, &house_id, "esto-no-es-un-cargo")
            .expect_err("ese cargo no está");
        assert_eq!(error.code, "charge_not_found");

        // Un cargo que sí está: su id es "<expenseId>:<YYYY-MM>".
        let cargos = charges::listar_cargos(ctx, &house_id, PERIODO).expect("se listan los cargos");
        let cargo =
            charges::obtener_cargo(ctx, &house_id, &cargos[0].charge_id).expect("se lee el cargo");
        assert_eq!(cargo.charge_id, cargos[0].charge_id);
        assert_eq!(cargo.period, PERIODO);
        assert_eq!(cargo.amount.cents, cargos[0].amount.cents);
    });
}

#[test]
fn las_acciones_deshabilitadas_dicen_el_motivo() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    con_contexto(&mut almacen, &sesion, |ctx| {
        let (house_id, personas) = casa_del_prototipo(ctx);

        // Un gasto que **no está**: sus acciones están deshabilitadas, con el
        // motivo literal del backend.
        let inexistente = format!("gasto:{}", Uuid::new_v4());
        let acciones = charges::acciones_disponibles(ctx, &house_id, &inexistente, "dejar_gasto")
            .expect("se piden las acciones");
        let dejar = acciones
            .iter()
            .find(|accion| accion.accion == "dejar_gasto")
            .expect("está la acción");
        assert!(!dejar.habilitada, "no se puede dejar un gasto que no está");
        assert_eq!(
            dejar.motivo.as_deref(),
            Some("Gasto no encontrado"),
            "el motivo es el texto del backend, literal"
        );

        // Una persona que **no es miembro** de la casa.
        let desconocida = format!("persona:{}", Uuid::new_v4());
        let acciones =
            charges::acciones_disponibles(ctx, &house_id, &desconocida, "quitar_miembro")
                .expect("se piden las acciones");
        assert!(!acciones[0].habilitada);
        assert_eq!(
            acciones[0].motivo.as_deref(),
            Some("Esa persona no es miembro de la casa"),
            "el motivo es el texto del backend, literal"
        );

        // Las que **sí** se pueden hacer van habilitadas, sin motivo.
        let luz = expenses::listar_gastos(ctx, &house_id, Some("fixed".to_string()), None)
            .expect("se listan los gastos")
            .into_iter()
            .find(|gasto| gasto.name == "Luz")
            .expect("está la luz");
        let acciones = charges::acciones_disponibles(
            ctx,
            &house_id,
            &format!("gasto:{}", luz.expense_id),
            "dejar_gasto",
        )
        .expect("se piden las acciones");
        let dejar = acciones
            .iter()
            .find(|accion| accion.accion == "dejar_gasto")
            .expect("está la acción");
        assert!(dejar.habilitada, "se puede dejar un gasto que está");
        assert!(
            dejar.motivo.is_none(),
            "una acción habilitada no lleva motivo"
        );

        // Y una persona que **sí** es miembro: se puede quitar.
        let acciones = charges::acciones_disponibles(
            ctx,
            &house_id,
            &format!("persona:{}", personas[0]),
            "quitar_miembro",
        )
        .expect("se piden las acciones");
        assert!(acciones[0].habilitada);
        assert!(acciones[0].motivo.is_none());

        // Un objeto y una acción que no valen: `validation`.
        let error = charges::acciones_disponibles(ctx, &house_id, "banana:1", "quitar_miembro")
            .expect_err("ese objeto no vale");
        assert_eq!(error.code, "validation");
        let error = charges::acciones_disponibles(ctx, &house_id, &inexistente, "hacer_cosas")
            .expect_err("esa acción no vale");
        assert_eq!(error.code, "validation");
    });
}
