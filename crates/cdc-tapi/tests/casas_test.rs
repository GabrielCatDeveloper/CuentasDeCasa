//! Las pruebas de los comandos de la casa.
//!
//! Las pruebas usan el almacén **en memoria** (`MemoryStore`): no tocan disco.

use cdc_calc::fold_house::plegar_house;
use cdc_crypto::device_key::ClaveAparato;
use cdc_domain::book::Book;
use cdc_domain::event::BookId;
use cdc_domain::house::Casa as CasaDelDominio;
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
fn crear_una_casa_la_devuelve_con_la_epoca_uno() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    let casa = con_contexto(&mut almacen, &sesion, |ctx| {
        houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa")
    });

    // La casa tiene su id y su nombre.
    assert!(
        Uuid::parse_str(&casa.house_id).is_ok(),
        "el id de la casa es un UUID"
    );
    assert_eq!(casa.name, "Casa de Ana");

    // El libro de la casa es "house:<houseId>".
    let libro = libro_de(&casa.house_id);
    assert_eq!(libro.0, format!("house:{}", casa.house_id));

    // Se escribe **un** `house_created`, con la época 1 y las claves vacías.
    let eventos = almacen.load_events(&libro).expect("se leen los eventos");
    assert_eq!(eventos.len(), 1, "se escribe un house_created");
    assert_eq!(eventos[0].kind, "house_created");
    assert_eq!(eventos[0].data["name"], "Casa de Ana");
    assert_eq!(eventos[0].data["epoch"], 1, "la época inicial es la 1");
    assert_eq!(
        eventos[0].data["signingPublicKey"], "",
        "la clave de firma va vacía"
    );
    assert_eq!(
        eventos[0].data["encryptionPublicKey"], "",
        "la clave de cifrado va vacía"
    );

    // El `author` es la persona local y el `device`, su aparato; la firma va
    // vacía en F1 y el `at` es el `now` inyectado.
    assert_eq!(eventos[0].author, sesion.person_id);
    assert_eq!(eventos[0].device, sesion.device_id);
    assert_eq!(eventos[0].at, AHORA, "el `at` es el `now` inyectado");
    assert_eq!(eventos[0].sig, None, "la firma va vacía en F1");
    assert_eq!(eventos[0].seq, 1, "el primer evento del autor es el 1");
    assert_eq!(eventos[0].lamport, 1, "el primer reloj lógico es el 1");

    // La casa **releída** del libro tiene la misma época y el mismo id.
    let estado = estado_de(&almacen, &casa.house_id);
    assert_eq!(estado.epoch, 1, "la casa releída tiene la época 1");
    assert_eq!(estado.house_id.to_string(), casa.house_id);
}

#[test]
fn la_casa_nace_sin_miembros() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    let casa = con_contexto(&mut almacen, &sesion, |ctx| {
        houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa")
    });

    // La casa no tiene ninguna persona.
    let estado = estado_de(&almacen, &casa.house_id);
    assert!(estado.miembros.is_empty(), "la casa nace sin miembros");

    // Y en el libro no hay ningún `member_added`.
    let eventos = almacen
        .load_events(&libro_de(&casa.house_id))
        .expect("se leen los eventos");
    assert!(
        !eventos.iter().any(|evento| evento.kind == "member_added"),
        "crear la casa no escribe ningún member_added"
    );
}

#[test]
fn la_casa_nace_sin_porcentajes() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    let casa = con_contexto(&mut almacen, &sesion, |ctx| {
        houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa")
    });

    // Sin porcentajes: a partes iguales exactas.
    assert_eq!(casa.shares, None, "la casa nace sin porcentajes");
    assert_eq!(estado_de(&almacen, &casa.house_id).shares, None);

    // Con el reparto por partes iguales y sin «cada uno ve solo lo suyo».
    assert_eq!(casa.fixed_split, "shares");
    assert_eq!(casa.variable_split, "shares");
    assert!(!casa.own_only, "la casa nace con own_only apagado");
}

#[test]
fn un_nombre_de_casa_no_válido_no_entra() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    con_contexto(&mut almacen, &sesion, |ctx| {
        // El nombre vacío no vale.
        let error = houses::crear_casa(ctx, "").expect_err("el nombre vacío no vale");
        assert_eq!(error.code, "invalid_name");
        let campos = error.campos.expect("el error señala el campo");
        assert_eq!(campos.len(), 1);
        assert_eq!(campos[0].campo, "name", "el campo señalado es el nombre");

        // Un nombre de más de 60 caracteres tampoco.
        let error = houses::crear_casa(ctx, &"a".repeat(61)).expect_err("el nombre es muy largo");
        assert_eq!(error.code, "invalid_name");
        assert_eq!(
            error.campos.expect("el error señala el campo")[0].campo,
            "name"
        );
    });

    // Y no se ha escrito nada: no hay ni un libro.
    assert!(
        almacen
            .list_books()
            .expect("se listan los libros")
            .is_empty(),
        "con un nombre que no vale no se escribe nada"
    );
}

#[test]
fn listar_casas_da_las_casas_del_dispositivo() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    let (primera, segunda) = con_contexto(&mut almacen, &sesion, |ctx| {
        let primera = houses::crear_casa(ctx, "Casa de Ana").expect("se crea la primera casa");
        let segunda = houses::crear_casa(ctx, "Casa de Bea").expect("se crea la segunda casa");

        let casas = houses::listar_casas(ctx).expect("se listan las casas");
        assert_eq!(casas.len(), 2, "hay dos casas en el dispositivo");
        assert!(
            casas.iter().any(|casa| casa.house_id == primera.house_id),
            "está la primera casa"
        );
        assert!(
            casas.iter().any(|casa| casa.house_id == segunda.house_id),
            "está la segunda casa"
        );

        (primera, segunda)
    });

    assert_ne!(primera.house_id, segunda.house_id, "cada casa tiene su id");
}

#[test]
fn una_casa_que_no_esta_da_not_found() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    con_contexto(&mut almacen, &sesion, |ctx| {
        // Una casa que no está en el almacén.
        let error =
            houses::obtener_casa(ctx, &Uuid::new_v4().to_string()).expect_err("esa casa no está");
        assert_eq!(error.code, "not_found");

        // Y un id que ni siquiera es un id.
        let error = houses::obtener_casa(ctx, "esto-no-es-un-id").expect_err("ese id no vale");
        assert_eq!(error.code, "not_found");

        // Poner los porcentajes de una casa que no está.
        let error = houses::cambiar_porcentajes_casa(ctx, &Uuid::new_v4().to_string(), None)
            .expect_err("esa casa no está");
        assert_eq!(error.code, "not_found");
    });
}

#[test]
fn renombrar_una_casa_cambia_su_nombre() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    let casa = con_contexto(&mut almacen, &sesion, |ctx| {
        let casa = houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa");

        // Una casa que no está.
        let error = houses::renombrar_casa(ctx, &Uuid::new_v4().to_string(), "Otro nombre")
            .expect_err("esa casa no está");
        assert_eq!(error.code, "not_found");

        // Un nombre que no vale.
        let error = houses::renombrar_casa(ctx, &casa.house_id, "").expect_err("el nombre no vale");
        assert_eq!(error.code, "invalid_name");
        assert_eq!(
            error.campos.expect("el error señala el campo")[0].campo,
            "name"
        );
        let error = houses::renombrar_casa(ctx, &casa.house_id, &"a".repeat(61))
            .expect_err("el nombre es muy largo");
        assert_eq!(error.code, "invalid_name");

        // Con un nombre que vale, el nombre cambia.
        let renombrada = houses::renombrar_casa(ctx, &casa.house_id, "Casa de Ana y Bea")
            .expect("se renombra la casa");
        assert_eq!(renombrada.name, "Casa de Ana y Bea");
        assert_eq!(renombrada.house_id, casa.house_id);

        casa
    });

    // Se escribe **un** `house_renamed` y nada más.
    let eventos = almacen
        .load_events(&libro_de(&casa.house_id))
        .expect("se leen los eventos");
    assert_eq!(eventos.len(), 2, "se escribe un house_renamed");
    assert_eq!(eventos[1].kind, "house_renamed");
    assert_eq!(eventos[1].data["name"], "Casa de Ana y Bea");
}

#[test]
fn cambiar_el_reparto_de_la_casa_escribe_un_suceso() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    let casa = con_contexto(&mut almacen, &sesion, |ctx| {
        let casa = houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa");

        // Una casa que no está.
        let error = houses::cambiar_reparto_casa(
            ctx,
            &Uuid::new_v4().to_string(),
            Some("income".to_string()),
            None,
        )
        .expect_err("esa casa no está");
        assert_eq!(error.code, "not_found");

        // Un modo que no es "shares" ni "income".
        let error =
            houses::cambiar_reparto_casa(ctx, &casa.house_id, Some("a partes".to_string()), None)
                .expect_err("ese modo no vale");
        assert_eq!(error.code, "validation");
        assert_eq!(
            error.campos.expect("el error señala el campo")[0].campo,
            "fixed_split",
            "el campo señalado es el del reparto"
        );

        // Con `None` en los dos no hay cambio: **no se escribe nada** y la
        // casa se devuelve como estaba.
        let sin_cambios = houses::cambiar_reparto_casa(ctx, &casa.house_id, None, None)
            .expect("no hay nada que cambiar");
        assert_eq!(sin_cambios.fixed_split, "shares");
        assert_eq!(sin_cambios.variable_split, "shares");
        assert_eq!(
            ctx.store
                .load_events(&libro_de(&casa.house_id))
                .expect("se leen los eventos")
                .len(),
            1,
            "sin cambios no se escribe ningún suceso"
        );

        // Con un modo, se escribe **un** `house_split_changed` con lo que
        // cambió: solo el reparto de los fijos.
        let cambiada =
            houses::cambiar_reparto_casa(ctx, &casa.house_id, Some("income".to_string()), None)
                .expect("se cambia el reparto de los fijos");
        assert_eq!(cambiada.fixed_split, "income");
        assert_eq!(
            cambiada.variable_split, "shares",
            "el reparto de los variables no cambia"
        );

        casa
    });

    // Se escribe **un** `house_split_changed`, y solo con lo que cambió.
    let eventos = almacen
        .load_events(&libro_de(&casa.house_id))
        .expect("se leen los eventos");
    assert_eq!(eventos.len(), 2, "se escribe un house_split_changed");
    assert_eq!(eventos[1].kind, "house_split_changed");
    assert_eq!(eventos[1].data["fixedSplit"], "income");
    assert!(
        eventos[1].data.get("variableSplit").is_none(),
        "el suceso lleva solo lo que cambió"
    );
}

#[test]
fn volver_a_iguales_es_un_cambio_de_shares() {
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
                (ana.person_id.clone(), 60),
                (bea.person_id.clone(), 40),
            ]),
        )
        .expect("se ponen los porcentajes");
        assert_eq!(casa.shares.expect("hay porcentajes").len(), 2);

        // Volver a partes iguales es un `house_shares_changed` con `shares: null`.
        let casa = houses::cambiar_porcentajes_casa(ctx, &casa.house_id, None)
            .expect("se vuelve a partes iguales");
        assert_eq!(casa.shares, None, "vuelve a partes iguales");

        casa
    });

    let eventos = almacen
        .load_events(&libro_de(&casa.house_id))
        .expect("se leen los eventos");
    let ultimo = eventos.last().expect("hay eventos");
    assert_eq!(ultimo.kind, "house_shares_changed");
    assert!(
        ultimo.data["shares"].is_null(),
        "los porcentajes van a null"
    );
}

#[test]
fn los_porcentajes_suman_100_entre_los_que_participan() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    con_contexto(&mut almacen, &sesion, |ctx| {
        let casa = houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa");
        let ana = members::añadir_miembro(ctx, &casa.house_id, "Ana").expect("se añade Ana");
        let bea = members::añadir_miembro(ctx, &casa.house_id, "Bea").expect("se añade Bea");

        // Bea deja de participar: su porcentaje no cuenta.
        members::cambiar_participacion(ctx, &casa.house_id, &bea.person_id, false)
            .expect("Bea deja de participar");

        // Los que participan suman 100 (Ana), así que la lista vale.
        let casa = houses::cambiar_porcentajes_casa(
            ctx,
            &casa.house_id,
            Some(vec![
                (ana.person_id.clone(), 100),
                (bea.person_id.clone(), 20),
            ]),
        )
        .expect("los porcentajes valen");

        // La lista se guarda **tal cual**: sin repartir la diferencia.
        let shares = casa.shares.expect("hay porcentajes");
        assert_eq!(shares.len(), 2);
        assert_eq!(shares[0].person_id, ana.person_id);
        assert_eq!(shares[0].percent, 100);
        assert_eq!(shares[1].person_id, bea.person_id);
        assert_eq!(shares[1].percent, 20);
    });
}

#[test]
fn un_porcentaje_que_no_suma_100_da_validation() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    let casa = con_contexto(&mut almacen, &sesion, |ctx| {
        let casa = houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa");
        let ana = members::añadir_miembro(ctx, &casa.house_id, "Ana").expect("se añade Ana");
        let bea = members::añadir_miembro(ctx, &casa.house_id, "Bea").expect("se añade Bea");

        // Los dos participan: 100 + 20 no son 100.
        let error = houses::cambiar_porcentajes_casa(
            ctx,
            &casa.house_id,
            Some(vec![
                (ana.person_id.clone(), 100),
                (bea.person_id.clone(), 20),
            ]),
        )
        .expect_err("los porcentajes no suman 100");
        assert_eq!(error.code, "validation");
        assert_eq!(
            error.campos.expect("el error señala el campo")[0].campo,
            "shares"
        );

        // Un porcentaje que no es un entero entre 0 y 100 tampoco.
        let error = houses::cambiar_porcentajes_casa(
            ctx,
            &casa.house_id,
            Some(vec![(ana.person_id.clone(), 120)]),
        )
        .expect_err("el porcentaje no vale");
        assert_eq!(error.code, "validation");

        casa
    });

    // Y nada se ha escrito: los porcentajes siguen sin estar.
    let casa = con_contexto(&mut almacen, &sesion, |ctx| {
        houses::obtener_casa(ctx, &casa.house_id).expect("se lee la casa")
    });
    assert_eq!(casa.shares, None, "no se escriben porcentajes que no valen");
}

#[test]
fn un_porcentaje_que_no_es_miembro_da_allocation_not_member() {
    let mut almacen = almacen();
    let sesion = Session::nueva(AHORA);

    let casa = con_contexto(&mut almacen, &sesion, |ctx| {
        let casa = houses::crear_casa(ctx, "Casa de Ana").expect("se crea la casa");
        let ana = members::añadir_miembro(ctx, &casa.house_id, "Ana").expect("se añade Ana");

        // Una persona que no es de la casa.
        let fuera = Uuid::new_v4().to_string();
        let error = houses::cambiar_porcentajes_casa(
            ctx,
            &casa.house_id,
            Some(vec![(ana.person_id.clone(), 100), (fuera.clone(), 0)]),
        )
        .expect_err("esa persona no es de la casa");
        assert_eq!(error.code, "allocation_not_member");

        // El error señala **la fila** que no vale: el `campo` lleva el nombre
        // del campo (la fila), nunca el valor (el id de la persona).
        let campos = error.campos.expect("el error señala la fila");
        assert_eq!(campos.len(), 1);
        assert_eq!(
            campos[0].campo, "shares[1]",
            "la fila señalada es la que no vale"
        );
        assert!(
            !campos[0].campo.contains(&fuera),
            "el campo señalado no lleva el id de la persona"
        );

        casa
    });

    // Y nada se ha escrito.
    let casa = con_contexto(&mut almacen, &sesion, |ctx| {
        houses::obtener_casa(ctx, &casa.house_id).expect("se lee la casa")
    });
    assert_eq!(casa.shares, None, "no se escriben porcentajes que no valen");
}
