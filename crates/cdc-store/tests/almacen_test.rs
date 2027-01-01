//! Las pruebas del almacén: los eventos, las claves, los libros y los ids
//! quemados.
//!
//! Las mismas comprobaciones se hacen contra las **dos** implementaciones: la
//! de memoria (que no toca disco) y la de SQLite (en un fichero temporal).

use std::path::{Path, PathBuf};

use cdc_crypto::device_key::ClaveAparato;
use cdc_crypto::libro::ClaveLibro;
use cdc_domain::event::{BookId, Event};
use cdc_store::books::{libro_de_tipo, tipo_de_libro};
use cdc_store::burned_ids::esta_quemado;
use cdc_store::memory::MemoryStore;
use cdc_store::sqlite::SqliteStore;
use cdc_store::Store;
use rusqlite::{params, Connection};
use uuid::Uuid;

/// Una ruta temporal con un id único (el fichero se borra al acabar).
fn ruta_temporal() -> PathBuf {
    let id = Uuid::new_v4();
    std::env::temp_dir().join(format!("cdc-store-almacen-{}.db", id))
}

/// El libro de la casa de ejemplo.
fn libro() -> BookId {
    BookId::casa(Uuid::from_u128(7))
}

/// Un evento de ejemplo, con su reloj lógico y su autor.
fn evento(lamport: u64, kind: &str, autor: u128) -> Event {
    Event {
        v: 1,
        id: Uuid::new_v4(),
        book: libro(),
        author: Uuid::from_u128(autor),
        device: Uuid::from_u128(2),
        seq: lamport as u32,
        lamport,
        at: 0,
        kind: kind.to_string(),
        data: serde_json::json!({ "name": "alquiler-secreto" }),
        sig: None,
    }
}

/// La clave del aparato de las pruebas: la que abre los sobres de los libros.
fn aparato() -> ClaveAparato {
    ClaveAparato::derivar(b"clave-del-sistema-de-prueba", b"cuentasdecasa")
}

/// La clave cifrada de un libro: la cifra `cdc-crypto` con la clave del
/// aparato.
fn clave_cifrada(libro: &BookId, epoch: u32) -> Vec<u8> {
    let clave = ClaveLibro::nueva();
    clave
        .cifrar(&aparato(), &libro.0, epoch)
        .expect("la clave del libro se cifra")
}

/// `true` si los bytes buscados están en el fichero.
fn contiene(haystack: &[u8], needle: &[u8]) -> bool {
    haystack.windows(needle.len()).any(|trozo| trozo == needle)
}

/// La misma comprobación contra las dos implementaciones del almacén.
///
/// La de memoria no tiene fichero (recibe `None`); la de SQLite, sí.
fn contra_las_dos<F: Fn(&mut dyn Store, Option<&Path>)>(prueba: F) {
    let mut memoria = MemoryStore::nuevo(&aparato());
    prueba(&mut memoria, None);

    let ruta = ruta_temporal();
    let mut sqlite = SqliteStore::abrir(&ruta, &aparato()).expect("el almacén de SQLite se abre");
    prueba(&mut sqlite, Some(&ruta));

    let _ = std::fs::remove_file(&ruta);
}

#[test]
fn un_almacen_nuevo_tiene_meta() {
    contra_las_dos(|almacen, _| {
        let meta = almacen.meta().expect("el almacén tiene meta");

        // La persona y el aparato son nuevos.
        assert_ne!(meta.person_id, Uuid::nil());
        assert_ne!(meta.device_id, Uuid::nil());
        assert_ne!(meta.person_id, meta.device_id);

        // El desfase con el reloj del servidor y la confirmación de «al día»
        // nacen vacíos: son de F4.
        assert_eq!(meta.clock_offset, None);
        assert_eq!(meta.up_to_date, None);

        // La meta se puede cambiar.
        let mut cambiada = meta.clone();
        cambiada.person_id = Uuid::from_u128(100);
        almacen.set_meta(&cambiada).expect("se cambia la meta");
        assert_eq!(
            almacen.meta().expect("se lee la meta").person_id,
            Uuid::from_u128(100),
            "la meta cambiada se queda"
        );

        // Los apartados son de F4: en F1 no hay ninguno.
        assert!(
            almacen
                .apartados()
                .expect("se leen los apartados")
                .is_empty(),
            "en F1 no hay apartados"
        );
    });
}

#[test]
fn los_eventos_se_guardan_y_vuelven() {
    contra_las_dos(|almacen, ruta| {
        let libro = libro();
        almacen
            .save_book_key(&libro, 1, &clave_cifrada(&libro, 1))
            .expect("se guarda la clave del libro");

        let primero = evento(1, "house_created", 1);
        let segundo = evento(2, "expense_created", 1);
        almacen
            .append_events(&libro, vec![primero.clone(), segundo.clone()])
            .expect("se guardan los eventos");

        let guardados = almacen.load_events(&libro).expect("se leen los eventos");
        assert_eq!(guardados.len(), 2, "vuelven los dos eventos");
        assert!(guardados.contains(&primero), "vuelve el primero");
        assert!(guardados.contains(&segundo), "vuelve el segundo");

        // El contenido del libro no está en claro en el fichero: va cifrado
        // con la clave del libro.
        if let Some(ruta) = ruta {
            let contenido = std::fs::read(ruta).expect("se lee el fichero del almacén");
            assert!(
                !contiene(&contenido, b"alquiler-secreto"),
                "el nombre del gasto no está en claro en el fichero"
            );
            assert!(
                !contiene(&contenido, b"house_created"),
                "el tipo del suceso no está en claro en el fichero"
            );
        }
    });
}

#[test]
fn con_solo_el_fichero_no_se_puede_leer_el_libro() {
    // El contenido del libro va cifrado con la **clave del libro**, que solo
    // se abre con la clave del aparato: con el solo fichero del almacén no se
    // puede leer (requisito de seguridad F1-R1).
    let libro = libro();

    let ruta = ruta_temporal();
    {
        let mut almacen = SqliteStore::abrir(&ruta, &aparato()).expect("el almacén se abre");
        almacen
            .save_book_key(&libro, 1, &clave_cifrada(&libro, 1))
            .expect("se guarda la clave del libro");
        almacen
            .append_events(&libro, vec![evento(1, "house_created", 1)])
            .expect("se guarda el evento");
    }

    // Con **otra** clave del aparato el libro no abre.
    let otro = ClaveAparato::derivar(b"otra-clave-del-sistema", b"cuentasdecasa");
    let almacen = SqliteStore::abrir(&ruta, &otro).expect("el almacén se abre");
    assert!(
        almacen.load_events(&libro).is_err(),
        "con otra clave del aparato el libro no abre"
    );

    // Y el sobre del libro tampoco abre con otra clave del aparato: sin la
    // clave del aparato no hay clave de libro.
    let conn = Connection::open(&ruta).expect("se abre el fichero del almacén");
    let sobre: Vec<u8> = conn
        .query_row(
            "SELECT clave FROM libros WHERE book_id = ?1",
            params![libro.0],
            |fila| fila.get(0),
        )
        .expect("se lee el sobre del libro");
    assert!(
        ClaveLibro::descifrar(&otro, &libro.0, 1, &sobre).is_none(),
        "el sobre del libro no abre con otra clave del aparato"
    );

    let _ = std::fs::remove_file(&ruta);
}

#[test]
fn la_clave_del_libro_se_usa_para_cifrar_el_contenido() {
    contra_las_dos(|almacen, _| {
        let libro = libro();
        let primera = clave_cifrada(&libro, 1);
        almacen
            .save_book_key(&libro, 1, &primera)
            .expect("se guarda la clave del libro");

        let primero = evento(1, "house_created", 1);
        almacen
            .append_events(&libro, vec![primero.clone()])
            .expect("se guarda el evento");

        // La clave del libro cambia (época nueva): el contenido se vuelve a
        // cifrar con la clave nueva, así que el libro sigue abriendo.
        let segunda = clave_cifrada(&libro, 2);
        almacen
            .save_book_key(&libro, 2, &segunda)
            .expect("se guarda la clave nueva");

        assert_eq!(
            almacen.load_book_key(&libro).expect("se lee la clave"),
            Some(segunda.clone()),
            "la clave nueva es la que está guardada"
        );

        let guardados = almacen
            .load_events(&libro)
            .expect("el libro sigue abriendo");
        assert_eq!(guardados, vec![primero.clone()], "el contenido sigue ahí");

        // El libro dice su época nueva.
        let libros = almacen.list_books().expect("se listan los libros");
        assert_eq!(libros.len(), 1, "el libro está en la lista");
        assert_eq!(libros[0].epoch, 2, "el libro está en la época 2");

        // Guardar la misma clave otra vez no cambia nada: el libro sigue
        // abriendo.
        almacen
            .save_book_key(&libro, 2, &segunda)
            .expect("se guarda la misma clave otra vez");
        let guardados = almacen
            .load_events(&libro)
            .expect("el libro sigue abriendo");
        assert_eq!(guardados, vec![primero], "el contenido sigue ahí");
    });
}

#[test]
fn los_eventos_vuelven_en_el_orden_total() {
    contra_las_dos(|almacen, _| {
        let libro = libro();
        almacen
            .save_book_key(&libro, 1, &clave_cifrada(&libro, 1))
            .expect("se guarda la clave del libro");

        // Dos eventos con el mismo reloj lógico: el orden total los decide el
        // autor. Y uno con un reloj lógico mayor, que va el último.
        let primero = evento(1, "house_created", 1);
        let segundo = evento(1, "house_created", 2);
        let tercero = evento(2, "expense_created", 1);
        almacen
            .append_events(
                &libro,
                vec![tercero.clone(), segundo.clone(), primero.clone()],
            )
            .expect("se guardan los eventos");

        let guardados = almacen.load_events(&libro).expect("se leen los eventos");
        assert_eq!(
            guardados,
            vec![primero, segundo, tercero],
            "los eventos vuelven en el orden total"
        );
    });
}

#[test]
fn anadir_eventos_no_borra_los_que_habia() {
    contra_las_dos(|almacen, _| {
        let libro = libro();
        almacen
            .save_book_key(&libro, 1, &clave_cifrada(&libro, 1))
            .expect("se guarda la clave del libro");

        let primero = evento(1, "house_created", 1);
        let segundo = evento(2, "expense_created", 1);
        almacen
            .append_events(&libro, vec![primero.clone()])
            .expect("se guarda el primero");
        almacen
            .append_events(&libro, vec![segundo.clone()])
            .expect("se guarda el segundo");

        let guardados = almacen.load_events(&libro).expect("se leen los eventos");
        assert_eq!(guardados.len(), 2, "los dos eventos siguen ahí");
        assert!(guardados.contains(&primero), "el primero sigue ahí");
        assert!(guardados.contains(&segundo), "el segundo está");
    });
}

#[test]
fn una_transaccion_no_guarda_nada_si_falla() {
    contra_las_dos(|almacen, _| {
        let libro = libro();
        almacen
            .save_book_key(&libro, 1, &clave_cifrada(&libro, 1))
            .expect("se guarda la clave del libro");

        let primero = evento(1, "house_created", 1);
        almacen
            .append_events(&libro, vec![primero.clone()])
            .expect("se guarda el primero");

        // Un evento de una versión que no se entiende: no se puede serializar.
        let malo = Event {
            v: 2,
            ..evento(3, "expense_updated", 1)
        };
        let segundo = evento(2, "expense_created", 1);

        // El segundo y el malo van en la misma llamada: no se guarda ninguno.
        let resultado = almacen.append_events(&libro, vec![segundo.clone(), malo]);
        assert!(
            resultado.is_err(),
            "el evento que no se puede guardar avisa"
        );

        let guardados = almacen.load_events(&libro).expect("se leen los eventos");
        assert_eq!(guardados.len(), 1, "no se ha guardado ninguno de los dos");
        assert_eq!(guardados[0], primero, "el que ya estaba sigue ahí");
    });
}

#[test]
fn un_id_quemado_no_se_vuelve_a_dar() {
    contra_las_dos(|almacen, _| {
        let quemado = Uuid::new_v4();
        let otro = Uuid::new_v4();

        let quemados = almacen.burned_ids().expect("se leen los quemados");
        assert!(
            !esta_quemado(&quemado, &quemados),
            "nadie está quemado todavía"
        );

        almacen
            .burn_ids(vec![quemado], "gasto borrado")
            .expect("se quema el id");

        let quemados = almacen.burned_ids().expect("se leen los quemados");
        assert!(
            quemados.contains(&quemado),
            "el id quemado sale de la lista"
        );
        assert!(
            esta_quemado(&quemado, &quemados),
            "el id quemado no se vuelve a dar"
        );
        assert!(
            !esta_quemado(&otro, &quemados),
            "el otro id no está quemado"
        );

        // Quemar el mismo id otra vez no lo duplica.
        almacen
            .burn_ids(vec![quemado], "otra vez")
            .expect("se quema otra vez");
        let quemados = almacen.burned_ids().expect("se leen los quemados");
        assert_eq!(quemados.len(), 1, "el id quemado no se repite");
    });
}

#[test]
fn la_clave_del_libro_se_guarda_y_vuelve() {
    contra_las_dos(|almacen, _| {
        let libro = libro();

        // Un libro sin clave no tiene ninguna.
        assert_eq!(
            almacen.load_book_key(&libro).expect("se lee la clave"),
            None
        );

        // La clave se guarda cifrada y vuelve tal cual (los bytes, tal cual:
        // el cifrado lo hace `cdc-crypto`).
        let clave = clave_cifrada(&libro, 1);
        almacen
            .save_book_key(&libro, 1, &clave)
            .expect("se guarda la clave del libro");
        assert_eq!(
            almacen.load_book_key(&libro).expect("se lee la clave"),
            Some(clave),
            "la clave cifrada vuelve tal cual"
        );

        // La clave es de un libro, no de otro.
        let otro = BookId::casa(Uuid::from_u128(8));
        assert_eq!(almacen.load_book_key(&otro).expect("se lee la clave"), None);
    });
}

#[test]
fn los_libros_saben_su_tipo_y_su_epoca() {
    contra_las_dos(|almacen, _| {
        let casa = BookId::casa(Uuid::from_u128(7));
        let mio = BookId::me(Uuid::from_u128(1));
        let pareja = BookId::pair(Uuid::from_u128(2), Uuid::from_u128(3));

        almacen
            .save_book_key(&casa, 1, &clave_cifrada(&casa, 1))
            .expect("se guarda la clave de la casa");
        almacen
            .save_book_key(&mio, 1, &clave_cifrada(&mio, 1))
            .expect("se guarda la clave del libro propio");
        almacen
            .save_book_key(&pareja, 2, &clave_cifrada(&pareja, 2))
            .expect("se guarda la clave del libro de la pareja");

        let libros = almacen.list_books().expect("se listan los libros");
        assert_eq!(libros.len(), 3, "los tres libros están");

        let info = |id: &BookId| {
            libros
                .iter()
                .find(|libro| &libro.book_id == id)
                .expect("el libro está en la lista")
        };

        assert_eq!(info(&casa).tipo, "house", "la casa es de tipo house");
        assert_eq!(info(&casa).epoch, 1, "la casa está en la época 1");
        assert_eq!(info(&mio).tipo, "me", "el libro propio es de tipo me");
        assert_eq!(
            info(&pareja).tipo,
            "pair",
            "el de la pareja es de tipo pair"
        );
        assert_eq!(info(&pareja).epoch, 2, "el de la pareja está en la época 2");

        // El tipo de un libro y el libro de un tipo son el mismo camino.
        assert_eq!(
            libro_de_tipo("house", &Uuid::from_u128(7).to_string()),
            Some(casa.clone())
        );
        assert_eq!(
            libro_de_tipo("me", &Uuid::from_u128(1).to_string()),
            Some(mio.clone())
        );
        assert_eq!(
            libro_de_tipo("pair", "a:b"),
            Some(BookId("pair:a:b".to_string()))
        );
        assert_eq!(
            libro_de_tipo("otro", "x"),
            None,
            "un tipo que no existe no da libro"
        );
        assert_eq!(tipo_de_libro(&BookId("otro:x".to_string())), None);
    });
}
