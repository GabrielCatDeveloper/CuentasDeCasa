//! Las pruebas de los comandos de los gastos.
//!
//! Las pruebas usan el almacén **en memoria** (`MemoryStore`): no tocan disco.

use cdc_crypto::device_key::ClaveAparato;
use cdc_domain::event::BookId;
use cdc_store::memory::MemoryStore;
use cdc_store::Store;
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

/// El libro de una casa, por su id.
fn libro_de(house_id: &str) -> BookId {
    BookId::casa(Uuid::parse_str(house_id).expect("el id de la casa es un UUID"))
}

/// Un gasto de prueba: la luz, con el importe **tal como se teclea**.
fn gasto_de_luz() -> NuevoGasto {
    NuevoGasto {
        expense_id: None,
        category: "fixed".to_string(),
        name: "Luz".to_string(),
        importe: "82,30".to_string(),
        frequency: "monthly".to_string(),
        start_period: PERIODO.to_string(),
        allocations: None,
        responsibles: None,
        estimate_min: None,
        estimate_max: None,
        split: None,
    }
}

#[test]
fn crear_un_gasto_lo_devuelve_con_el_importe_calculado() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    con_contexto(&mut almacen, &sesion, |ctx| {
        let casa = houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa");

        let gasto =
            expenses::crear_gasto(ctx, &casa.house_id, &gasto_de_luz()).expect("se crea el gasto");

        // El importe **entra como texto** y **sale como `Importe`**: el texto
        // tecleado "82,30" son 8230 céntimos.
        assert_eq!(gasto.amount.cents, 8230, "el importe está en céntimos");
        assert_eq!(gasto.amount.text, "82,30 €", "el importe lleva su texto");

        // Y el resto del gasto, tal como se escribió.
        assert_eq!(gasto.name, "Luz");
        assert_eq!(gasto.category, "fixed");
        assert_eq!(gasto.frequency, "monthly");
        assert_eq!(gasto.start_period, PERIODO);
        assert!(gasto.active, "un gasto nuevo está activo");
        assert_eq!(gasto.split, "shares");
        assert!(gasto.allocations.is_empty(), "en F1 no hay reparto propio");
    });
}

#[test]
fn un_importe_que_no_se_puede_parsear_da_validation() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    con_contexto(&mut almacen, &sesion, |ctx| {
        let casa = houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa");

        // Un texto que no es un importe.
        let mut gasto = gasto_de_luz();
        gasto.importe = "ochenta euros".to_string();
        let error =
            expenses::crear_gasto(ctx, &casa.house_id, &gasto).expect_err("el importe no vale");
        assert_eq!(error.code, "validation");
        assert_eq!(
            error.campos.expect("el error señala el campo")[0].campo,
            "amount"
        );

        // Un importe que pasa del tope (el tope son 1.000.000,00 €).
        let mut gasto = gasto_de_luz();
        gasto.importe = "1000000,01".to_string();
        let error =
            expenses::crear_gasto(ctx, &casa.house_id, &gasto).expect_err("el importe no vale");
        assert_eq!(error.code, "validation");
        assert_eq!(
            error.campos.expect("el error señala el campo")[0].campo,
            "amount"
        );

        // Un importe negativo.
        let mut gasto = gasto_de_luz();
        gasto.importe = "-12,00".to_string();
        let error =
            expenses::crear_gasto(ctx, &casa.house_id, &gasto).expect_err("el importe no vale");
        assert_eq!(error.code, "validation");
    });
}

#[test]
fn un_nombre_de_gasto_vacío_no_entra() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    let casa = con_contexto(&mut almacen, &sesion, |ctx| {
        let casa = houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa");

        let mut gasto = gasto_de_luz();
        gasto.name = String::new();
        let error =
            expenses::crear_gasto(ctx, &casa.house_id, &gasto).expect_err("el nombre no vale");
        assert_eq!(error.code, "invalid_name");
        assert_eq!(
            error.campos.expect("el error señala el campo")[0].campo,
            "name"
        );

        casa
    });

    // Y nada se ha escrito: no hay ningún `expense_created`.
    let eventos = almacen
        .load_events(&libro_de(&casa.house_id))
        .expect("se leen los eventos");
    assert!(
        !eventos
            .iter()
            .any(|evento| evento.kind == "expense_created"),
        "con un nombre que no vale no se escribe nada"
    );
}

#[test]
fn un_responsable_que_no_es_miembro_no_entra() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    let casa = con_contexto(&mut almacen, &sesion, |ctx| {
        let casa = houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa");
        let ana = members::añadir_miembro(ctx, &casa.house_id, "Ana").expect("se añade Ana");

        // Un responsable que no es de la casa.
        let mut gasto = gasto_de_luz();
        gasto.responsibles = Some(vec![(Uuid::new_v4().to_string(), None)]);
        let error = expenses::crear_gasto(ctx, &casa.house_id, &gasto)
            .expect_err("ese responsable no es miembro");
        assert_eq!(error.code, "responsible_not_member");
        assert_eq!(
            error.campos.expect("el error señala el campo")[0].campo,
            "responsibles"
        );

        // Y una parte del reparto por pesos que no es de la casa.
        let mut gasto = gasto_de_luz();
        gasto.allocations = Some(vec![(Uuid::new_v4().to_string(), 1)]);
        let error = expenses::crear_gasto(ctx, &casa.house_id, &gasto)
            .expect_err("esa persona no es miembro");
        assert_eq!(error.code, "allocation_not_member");
        assert_eq!(
            error.campos.expect("el error señala el campo")[0].campo,
            "allocations"
        );

        // Con un responsable que sí es miembro, el gasto entra.
        let mut gasto = gasto_de_luz();
        gasto.responsibles = Some(vec![(ana.person_id.clone(), None)]);
        expenses::crear_gasto(ctx, &casa.house_id, &gasto).expect("se crea el gasto");

        casa
    });

    // Y solo se ha escrito el gasto (nada de responsables que no valen).
    let eventos = almacen
        .load_events(&libro_de(&casa.house_id))
        .expect("se leen los eventos");
    let creados: Vec<_> = eventos
        .iter()
        .filter(|evento| evento.kind == "expense_created")
        .collect();
    assert_eq!(creados.len(), 1, "solo entra el gasto que vale");
}

#[test]
fn el_responsable_nace_pendiente() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    con_contexto(&mut almacen, &sesion, |ctx| {
        let casa = houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa");
        let ana = members::añadir_miembro(ctx, &casa.house_id, "Ana").expect("se añade Ana");

        let mut gasto = gasto_de_luz();
        gasto.responsibles = Some(vec![(ana.person_id.clone(), Some("Ana".to_string()))]);
        let gasto = expenses::crear_gasto(ctx, &casa.house_id, &gasto).expect("se crea el gasto");

        assert_eq!(gasto.responsibles.len(), 1);
        assert_eq!(gasto.responsibles[0].person_id, ana.person_id);
        assert_eq!(gasto.responsibles[0].name.as_deref(), Some("Ana"));
        // El `status` lo pone el gasto al crearse: `pending`.
        assert_eq!(gasto.responsibles[0].status, "pending");
    });
}

#[test]
fn el_modo_de_responsables_lo_deriva_el_plegado() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    con_contexto(&mut almacen, &sesion, |ctx| {
        let casa = houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa");
        let ana = members::añadir_miembro(ctx, &casa.house_id, "Ana").expect("se añade Ana");

        // Sin responsables: el modo es "all".
        let gasto =
            expenses::crear_gasto(ctx, &casa.house_id, &gasto_de_luz()).expect("se crea el gasto");
        assert_eq!(gasto.responsible_mode, "all", "sin responsables, todos");
        assert!(gasto.responsibles.is_empty());

        // Con responsables: el modo es "chosen". Lo deriva el plegado: el
        // `NuevoGasto` no lo lleva.
        let mut gasto = gasto_de_luz();
        gasto.responsibles = Some(vec![(ana.person_id.clone(), None)]);
        let gasto = expenses::crear_gasto(ctx, &casa.house_id, &gasto).expect("se crea el gasto");
        assert_eq!(
            gasto.responsible_mode, "chosen",
            "con responsables, los elegidos"
        );
    });
}

#[test]
fn un_gasto_dejado_sigue_en_el_catalogo() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    let casa = con_contexto(&mut almacen, &sesion, |ctx| {
        let casa = houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa");
        members::añadir_miembro(ctx, &casa.house_id, "Ana").expect("se añade Ana");

        let creado =
            expenses::crear_gasto(ctx, &casa.house_id, &gasto_de_luz()).expect("se crea el gasto");

        // Con el gasto activo, el mes tiene un cargo.
        let cargos =
            charges::listar_cargos(ctx, &casa.house_id, PERIODO).expect("se listan los cargos");
        assert_eq!(cargos.len(), 1, "el gasto da un cargo en el mes");

        // Se deja de prever.
        let dejado = expenses::dejar_gasto(ctx, &casa.house_id, &creado.expense_id)
            .expect("se deja el gasto");
        assert!(!dejado.active, "el gasto queda inactivo");

        // Y ya no da cargos.
        let cargos =
            charges::listar_cargos(ctx, &casa.house_id, PERIODO).expect("se listan los cargos");
        assert!(cargos.is_empty(), "un gasto dejado ya no da cargos");

        // Pero **sigue en el catálogo**: sale con el filtro de inactivos.
        let inactivos = expenses::listar_gastos(ctx, &casa.house_id, None, Some(false))
            .expect("se listan los gastos");
        assert_eq!(inactivos.len(), 1, "el gasto sigue en el catálogo");
        assert_eq!(inactivos[0].expense_id, creado.expense_id);

        // Y no sale con el filtro de activos.
        let activos =
            expenses::listar_gastos(ctx, &casa.house_id, None, Some(true)).expect("se listan");
        assert!(
            activos.is_empty(),
            "un gasto dejado no sale con el filtro de activos"
        );

        // Y sigue en `obtener_gasto`, con su historial.
        let gasto = expenses::obtener_gasto(ctx, &casa.house_id, &creado.expense_id)
            .expect("el gasto sigue ahí");
        assert!(!gasto.active);

        casa
    });

    // Se escribe un `expense_updated` con `active: false`.
    let eventos = almacen
        .load_events(&libro_de(&casa.house_id))
        .expect("se leen los eventos");
    let ultimo = eventos.last().expect("hay eventos");
    assert_eq!(ultimo.kind, "expense_updated");
    assert_eq!(ultimo.data["active"], false);
}

#[test]
fn un_gasto_borrado_sale_del_catalogo() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    let casa = con_contexto(&mut almacen, &sesion, |ctx| {
        let casa = houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa");
        let creado =
            expenses::crear_gasto(ctx, &casa.house_id, &gasto_de_luz()).expect("se crea el gasto");

        // Se saca del catálogo.
        expenses::quitar_gasto(ctx, &casa.house_id, &creado.expense_id).expect("se quita el gasto");

        // Ya no se puede obtener.
        let error = expenses::obtener_gasto(ctx, &casa.house_id, &creado.expense_id)
            .expect_err("el gasto ya no está");
        assert_eq!(error.code, "expense_not_found");

        // Y no sale en la lista.
        let gastos = expenses::listar_gastos(ctx, &casa.house_id, None, None).expect("se listan");
        assert!(gastos.is_empty(), "el gasto sale del catálogo");

        // Y quitarlo otra vez no vale: ya no está.
        let error = expenses::quitar_gasto(ctx, &casa.house_id, &creado.expense_id)
            .expect_err("el gasto ya no está");
        assert_eq!(error.code, "expense_not_found");

        casa
    });

    // Se escribe un `expense_deleted`.
    let eventos = almacen
        .load_events(&libro_de(&casa.house_id))
        .expect("se leen los eventos");
    let ultimo = eventos.last().expect("hay eventos");
    assert_eq!(ultimo.kind, "expense_deleted");
}

#[test]
fn cambiar_el_reparto_de_un_gasto_da_not_assigned() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    let casa = con_contexto(&mut almacen, &sesion, |ctx| {
        let casa = houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa");
        let ana = members::añadir_miembro(ctx, &casa.house_id, "Ana").expect("se añade Ana");
        let creado =
            expenses::crear_gasto(ctx, &casa.house_id, &gasto_de_luz()).expect("se crea el gasto");

        // En F1 el reparto por pesos no existe: siempre `not_assigned`.
        let error = expenses::cambiar_reparto_gasto(
            ctx,
            &casa.house_id,
            &creado.expense_id,
            vec![(ana.person_id.clone(), 1)],
        )
        .expect_err("en F1 no hay gastos asignados");
        assert_eq!(error.code, "not_assigned");

        // Y un gasto que no está: `expense_not_found`.
        let error = expenses::cambiar_reparto_gasto(
            ctx,
            &casa.house_id,
            &Uuid::new_v4().to_string(),
            vec![(ana.person_id.clone(), 1)],
        )
        .expect_err("ese gasto no está");
        assert_eq!(error.code, "expense_not_found");

        casa
    });

    // Y **nada escrito**: no hay ningún `allocations_updated`.
    let eventos = almacen
        .load_events(&libro_de(&casa.house_id))
        .expect("se leen los eventos");
    assert!(
        !eventos
            .iter()
            .any(|evento| evento.kind == "allocations_updated"),
        "cambiar el reparto no escribe nada en F1"
    );
    assert_eq!(
        eventos.len(),
        3,
        "solo escriben la casa, la persona y el gasto"
    );
}

#[test]
fn listar_gastos_filtra_por_tipo_y_por_activo() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    con_contexto(&mut almacen, &sesion, |ctx| {
        let casa = houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa");

        // Un gasto fijo y uno variable.
        let luz =
            expenses::crear_gasto(ctx, &casa.house_id, &gasto_de_luz()).expect("se crea la luz");
        let mut netflix = gasto_de_luz();
        netflix.name = "Netflix".to_string();
        netflix.category = "variable".to_string();
        netflix.importe = "12,99".to_string();
        let netflix =
            expenses::crear_gasto(ctx, &casa.house_id, &netflix).expect("se crea Netflix");

        // Sin filtro: los dos.
        let todos = expenses::listar_gastos(ctx, &casa.house_id, None, None).expect("se listan");
        assert_eq!(todos.len(), 2, "sin filtro sale todo");

        // Por categoría: solo el de esa categoría.
        let fijos = expenses::listar_gastos(ctx, &casa.house_id, Some("fixed".to_string()), None)
            .expect("se listan");
        assert_eq!(fijos.len(), 1, "solo los fijos");
        assert_eq!(fijos[0].expense_id, luz.expense_id);
        let variables =
            expenses::listar_gastos(ctx, &casa.house_id, Some("variable".to_string()), None)
                .expect("se listan");
        assert_eq!(variables.len(), 1, "solo los variables");
        assert_eq!(variables[0].expense_id, netflix.expense_id);

        // Por activo: los dos están activos.
        let activos =
            expenses::listar_gastos(ctx, &casa.house_id, None, Some(true)).expect("se listan");
        assert_eq!(activos.len(), 2, "los dos están activos");
        let inactivos =
            expenses::listar_gastos(ctx, &casa.house_id, None, Some(false)).expect("se listan");
        assert!(inactivos.is_empty(), "no hay gastos inactivos");

        // Se deja de prever el fijo: sale del filtro de activos y entra en el
        // de inactivos.
        expenses::dejar_gasto(ctx, &casa.house_id, &luz.expense_id).expect("se deja la luz");
        let activos =
            expenses::listar_gastos(ctx, &casa.house_id, None, Some(true)).expect("se listan");
        assert_eq!(activos.len(), 1, "solo queda el variable");
        let inactivos =
            expenses::listar_gastos(ctx, &casa.house_id, None, Some(false)).expect("se listan");
        assert_eq!(inactivos.len(), 1, "el dejado sale con los inactivos");
        assert_eq!(inactivos[0].expense_id, luz.expense_id);

        // Una casa que no está: `not_found`.
        let error = expenses::listar_gastos(ctx, &Uuid::new_v4().to_string(), None, None)
            .expect_err("esa casa no está");
        assert_eq!(error.code, "not_found");
    });
}

#[test]
fn actualizar_un_gasto_lo_cambia() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    con_contexto(&mut almacen, &sesion, |ctx| {
        let casa = houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa");
        let creado =
            expenses::crear_gasto(ctx, &casa.house_id, &gasto_de_luz()).expect("se crea el gasto");

        // Un gasto que no está: `expense_not_found`.
        let error = expenses::actualizar_gasto(
            ctx,
            &casa.house_id,
            &Uuid::new_v4().to_string(),
            &gasto_de_luz(),
        )
        .expect_err("ese gasto no está");
        assert_eq!(error.code, "expense_not_found");

        // Se cambia el nombre y el importe.
        let mut gasto = gasto_de_luz();
        gasto.name = "Luz de la casa".to_string();
        gasto.importe = "90,00".to_string();
        let cambiado = expenses::actualizar_gasto(ctx, &casa.house_id, &creado.expense_id, &gasto)
            .expect("se cambia el gasto");
        assert_eq!(cambiado.name, "Luz de la casa");
        assert_eq!(cambiado.amount.cents, 9000);
        assert_eq!(cambiado.expense_id, creado.expense_id);

        // Y el gasto del catálogo ya está cambiado.
        let gasto = expenses::obtener_gasto(ctx, &casa.house_id, &creado.expense_id)
            .expect("se lee el gasto");
        assert_eq!(gasto.name, "Luz de la casa");
        assert_eq!(gasto.amount.cents, 9000);
    });
}
