//! Las pruebas de los comandos de las personas de una casa.
//!
//! Las pruebas usan el almacén **en memoria** (`MemoryStore`): no tocan disco.

use cdc_calc::fold_house::plegar_house;
use cdc_crypto::device_key::ClaveAparato;
use cdc_domain::book::Book;
use cdc_domain::event::BookId;
use cdc_domain::house::{pesos_de_la_casa, Casa as CasaDelDominio};
use cdc_store::memory::MemoryStore;
use cdc_store::Store;
use cdc_tapi::commands::{houses, members, Contexto};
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

/// El estado de la casa, plegado de su libro (lo que leen los comandos).
fn estado_de(almacen: &dyn Store, house_id: &str) -> CasaDelDominio {
    let libro = libro_de(house_id);
    let mut plegado = Book::nuevo(libro.clone());
    for evento in almacen.load_events(&libro).expect("se leen los eventos") {
        plegado.anadir(evento);
    }
    plegar_house(&plegado).estado
}

#[test]
fn añadir_una_persona_le_da_un_id_nuevo() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    let casa = con_contexto(&mut almacen, &sesion, |ctx| {
        let casa = houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa");
        let primera = members::añadir_miembro(ctx, &casa.house_id, "Ana").expect("se añade Ana");
        let segunda = members::añadir_miembro(ctx, &casa.house_id, "Bea").expect("se añade Bea");
        let tercera =
            members::añadir_miembro(ctx, &casa.house_id, "Carlos").expect("se añade Carlos");

        // Cada alta tiene su id, y son distintos.
        assert_ne!(
            primera.person_id, segunda.person_id,
            "cada alta tiene su id"
        );
        assert_ne!(
            segunda.person_id, tercera.person_id,
            "cada alta tiene su id"
        );
        assert!(Uuid::parse_str(&primera.person_id).is_ok());

        // La persona devuelta: con su nombre, de admin, participando y sin
        // tesorería.
        assert_eq!(primera.name, "Ana");
        assert_eq!(primera.role, "admin");
        assert!(primera.participates, "la persona nueva participa");
        assert!(!primera.is_treasurer, "la persona nueva no es tesorera");
        assert_eq!(
            primera.joined_at, "2026-01-01T00:00:00.000Z",
            "el joined_at es el `at` del evento, en ISO 8601 UTC"
        );

        // Y la casa ya tiene a las tres personas.
        let miembros =
            members::listar_miembros(ctx, &casa.house_id).expect("se listan las personas");
        assert_eq!(miembros.len(), 3, "la casa tiene tres personas");

        casa
    });

    // Se escribe **un** `member_added` por alta, con el rol y las claves vacías.
    let eventos = almacen
        .load_events(&libro_de(&casa.house_id))
        .expect("se leen los eventos");
    let añadidos: Vec<_> = eventos
        .iter()
        .filter(|evento| evento.kind == "member_added")
        .collect();
    assert_eq!(añadidos.len(), 3, "se escribe un member_added por alta");
    assert_eq!(añadidos[0].data["role"], "admin");
    assert_eq!(añadidos[0].data["name"], "Ana");
    assert!(!añadidos[0].data["personId"]
        .as_str()
        .expect("el personId es un texto")
        .is_empty());
    assert_eq!(
        añadidos[0].data["signingPublicKey"], "",
        "la clave de firma va vacía"
    );
    assert_eq!(
        añadidos[0].data["encryptionPublicKey"], "",
        "la clave de cifrado va vacía"
    );
}

#[test]
fn listar_miembros_da_not_found_si_la_casa_no_esta() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    con_contexto(&mut almacen, &sesion, |ctx| {
        // Una casa que no está.
        let error = members::listar_miembros(ctx, &Uuid::new_v4().to_string())
            .expect_err("esa casa no está");
        assert_eq!(error.code, "not_found");

        // Y un id que ni siquiera es un id.
        let error = members::listar_miembros(ctx, "esto-no-es-un-id").expect_err("ese id no vale");
        assert_eq!(error.code, "not_found");
    });
}

#[test]
fn un_id_quemado_no_se_vuelve_a_dar() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    // Un id quemado a mano: el comando no puede darlo.
    let quemado = Uuid::from_u128(0x1234_5678_9abc_def0_1234_5678_9abc_def0);
    almacen
        .burn_ids(vec![quemado], "id de prueba")
        .expect("se quema el id");

    let persona = con_contexto(&mut almacen, &sesion, |ctx| {
        let casa = houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa");
        members::añadir_miembro(ctx, &casa.house_id, "Ana").expect("se añade Ana")
    });

    // El id quemado no es el de la persona nueva.
    assert_ne!(
        persona.person_id,
        quemado.to_string(),
        "un id quemado no se vuelve a dar"
    );

    // Y el id que se da queda quemado: tampoco se vuelve a dar.
    let quemados = almacen.burned_ids().expect("se leen los quemados");
    let id = Uuid::parse_str(&persona.person_id).expect("el id es un UUID");
    assert!(
        quemados.contains(&id),
        "el id que se da ya no se vuelve a dar"
    );
    assert!(quemados.contains(&quemado), "el id quemado sigue quemado");
}

#[test]
fn un_nombre_de_mas_de_60_no_entra() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    let casa = con_contexto(&mut almacen, &sesion, |ctx| {
        let casa = houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa");

        // Un nombre de más de 60 caracteres no vale.
        let error = members::añadir_miembro(ctx, &casa.house_id, &"a".repeat(61))
            .expect_err("el nombre es muy largo");
        assert_eq!(error.code, "invalid_name");
        assert_eq!(
            error.campos.expect("el error señala el campo")[0].campo,
            "name"
        );

        // Y un nombre vacío tampoco.
        let error =
            members::añadir_miembro(ctx, &casa.house_id, "").expect_err("el nombre vacío no vale");
        assert_eq!(error.code, "invalid_name");

        casa
    });

    // Y nada se ha escrito: no hay ningún `member_added`.
    let eventos = almacen
        .load_events(&libro_de(&casa.house_id))
        .expect("se leen los eventos");
    assert!(
        !eventos.iter().any(|evento| evento.kind == "member_added"),
        "con un nombre que no vale no se escribe nada"
    );
}

#[test]
fn actualizar_miembro_no_cambia_nada_en_f1() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    let casa = con_contexto(&mut almacen, &sesion, |ctx| {
        let casa = houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa");
        let persona = members::añadir_miembro(ctx, &casa.house_id, "Ana").expect("se añade Ana");

        // Una persona que no está en la casa.
        let error = members::actualizar_miembro(
            ctx,
            &casa.house_id,
            &Uuid::new_v4().to_string(),
            "Ana Bea",
        )
        .expect_err("esa persona no está");
        assert_eq!(error.code, "member_not_found");

        // Un nombre que no vale.
        let error = members::actualizar_miembro(ctx, &casa.house_id, &persona.person_id, "")
            .expect_err("el nombre no vale");
        assert_eq!(error.code, "invalid_name");
        let error =
            members::actualizar_miembro(ctx, &casa.house_id, &persona.person_id, &"a".repeat(61))
                .expect_err("el nombre es muy largo");
        assert_eq!(error.code, "invalid_name");

        // Con un nombre que vale, en F1 **no cambia nada**: se devuelve la
        // persona tal como está.
        let resultado =
            members::actualizar_miembro(ctx, &casa.house_id, &persona.person_id, "Ana Bea")
                .expect("se actualiza la persona");
        assert_eq!(resultado.person_id, persona.person_id);
        assert_eq!(resultado.name, "Ana", "en F1 el nombre no cambia");
        assert_eq!(resultado.role, "admin");
        assert!(resultado.participates);

        casa
    });

    // Y no se ha escrito ningún evento: solo hay los dos de antes.
    let eventos = almacen
        .load_events(&libro_de(&casa.house_id))
        .expect("se leen los eventos");
    assert_eq!(eventos.len(), 2, "actualizar no escribe nada en F1");
    assert!(!eventos.iter().any(|evento| evento.kind == "member_profile"));

    // La persona sigue en la casa con su nombre.
    let miembros = con_contexto(&mut almacen, &sesion, |ctx| {
        members::listar_miembros(ctx, &casa.house_id).expect("se listan las personas")
    });
    assert_eq!(miembros.len(), 1);
    assert_eq!(miembros[0].name, "Ana");
}

#[test]
fn cambiar_la_participacion_saca_del_reparto() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    let (casa, ana, bea) = con_contexto(&mut almacen, &sesion, |ctx| {
        let casa = houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa");
        let ana = members::añadir_miembro(ctx, &casa.house_id, "Ana").expect("se añade Ana");
        let bea = members::añadir_miembro(ctx, &casa.house_id, "Bea").expect("se añade Bea");

        // Una persona que no está en la casa.
        let error =
            members::cambiar_participacion(ctx, &casa.house_id, &Uuid::new_v4().to_string(), false)
                .expect_err("esa persona no está");
        assert_eq!(error.code, "member_not_found");

        // Bea deja de participar.
        let resultado = members::cambiar_participacion(ctx, &casa.house_id, &bea.person_id, false)
            .expect("Bea deja de participar");
        assert!(!resultado.participates, "la persona ya no participa");

        (casa, ana, bea)
    });

    // Se escribe un `member_participation_changed`.
    let eventos = almacen
        .load_events(&libro_de(&casa.house_id))
        .expect("se leen los eventos");
    let ultimo = eventos.last().expect("hay eventos");
    assert_eq!(ultimo.kind, "member_participation_changed");
    assert_eq!(ultimo.data["personId"], bea.person_id);
    assert_eq!(ultimo.data["participates"], false);

    // Y la persona **sale del reparto**: los pesos de la casa ya no la cuentan.
    let estado = estado_de(&almacen, &casa.house_id);
    let pesos = pesos_de_la_casa(&estado);
    assert!(
        !pesos
            .iter()
            .any(|peso| peso.person_id.to_string() == bea.person_id),
        "la persona que deja de participar sale del reparto"
    );
    assert!(
        pesos
            .iter()
            .any(|peso| peso.person_id.to_string() == ana.person_id),
        "la que sigue participa sigue en el reparto"
    );
}

#[test]
fn quitar_a_una_persona_conserva_sus_importes() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    let (casa, ana) = con_contexto(&mut almacen, &sesion, |ctx| {
        let casa = houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa");
        let ana = members::añadir_miembro(ctx, &casa.house_id, "Ana").expect("se añade Ana");

        // Una persona que no está en la casa.
        let error = members::quitar_miembro(ctx, &casa.house_id, &Uuid::new_v4().to_string())
            .expect_err("esa persona no está");
        assert_eq!(error.code, "member_not_found");

        // Se quita a la persona.
        members::quitar_miembro(ctx, &casa.house_id, &ana.person_id).expect("se quita a Ana");

        // Ya no está en la casa.
        let miembros =
            members::listar_miembros(ctx, &casa.house_id).expect("se listan las personas");
        assert!(miembros.is_empty(), "la persona ya no está en la casa");

        // Y su id no se reutiliza: una alta posterior da otro id.
        let bea = members::añadir_miembro(ctx, &casa.house_id, "Bea").expect("se añade Bea");
        assert_ne!(bea.person_id, ana.person_id, "el id no se reutiliza");

        (casa, ana)
    });

    // Su historial **se conserva**: su `member_added` sigue en el libro.
    let eventos = almacen
        .load_events(&libro_de(&casa.house_id))
        .expect("se leen los eventos");
    assert!(
        eventos.iter().any(|evento| {
            evento.kind == "member_added" && evento.data["personId"] == ana.person_id
        }),
        "el historial de la persona se conserva"
    );
    assert!(
        eventos.iter().any(|evento| evento.kind == "member_removed"),
        "se escribe un member_removed"
    );
}

#[test]
fn los_porcentajes_vuelven_a_iguales_al_entrar_y_al_salir() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    let casa = con_contexto(&mut almacen, &sesion, |ctx| {
        let casa = houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa");
        let ana = members::añadir_miembro(ctx, &casa.house_id, "Ana").expect("se añade Ana");
        let bea = members::añadir_miembro(ctx, &casa.house_id, "Bea").expect("se añade Bea");

        // Con porcentajes.
        let casa = houses::cambiar_porcentajes_casa(
            ctx,
            &casa.house_id,
            Some(vec![
                (ana.person_id.clone(), 50),
                (bea.person_id.clone(), 50),
            ]),
        )
        .expect("se ponen los porcentajes");
        assert!(casa.shares.is_some(), "la casa tiene porcentajes");

        // Al entrar alguien, los porcentajes vuelven a partes iguales.
        let carlos =
            members::añadir_miembro(ctx, &casa.house_id, "Carlos").expect("se añade Carlos");
        let casa = houses::obtener_casa(ctx, &casa.house_id).expect("se lee la casa");
        assert_eq!(
            casa.shares, None,
            "al entrar alguien vuelven a partes iguales"
        );

        // Se ponen otra vez y, al salir alguien, vuelven a partes iguales.
        houses::cambiar_porcentajes_casa(
            ctx,
            &casa.house_id,
            Some(vec![
                (ana.person_id.clone(), 50),
                (carlos.person_id.clone(), 50),
            ]),
        )
        .expect("se ponen los porcentajes");
        members::quitar_miembro(ctx, &casa.house_id, &carlos.person_id).expect("se quita a Carlos");
        let casa = houses::obtener_casa(ctx, &casa.house_id).expect("se lee la casa");
        assert_eq!(
            casa.shares, None,
            "al salir alguien vuelven a partes iguales"
        );

        casa
    });

    assert!(!casa.house_id.is_empty());
}
