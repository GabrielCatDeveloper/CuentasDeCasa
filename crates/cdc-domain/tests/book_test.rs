//! Las pruebas del libro: el orden total y el plegado.

use cdc_domain::book::{Book, Plegado, Rechazado};
use cdc_domain::event::{BookId, Event};
use cdc_domain::ids::{nuevo_id, PersonId};
use cdc_domain::period::es_periodo_valido;
use uuid::Uuid;

/// Un evento con lo que el test necesita: el reloj lógico, el autor y el `kind`.
fn evento(lamport: u64, author: PersonId, kind: &str) -> Event {
    Event {
        v: 1,
        id: nuevo_id(),
        book: BookId::casa(Uuid::from_u128(9)),
        author,
        device: nuevo_id(),
        seq: lamport as u32,
        lamport,
        at: 0,
        kind: kind.to_string(),
        data: serde_json::json!({}),
        sig: None,
    }
}

/// El estado que se deriva del libro: aquí solo la lista de los sucesos aplicados.
#[derive(Debug, Default, PartialEq, Eq)]
struct Estado {
    kinds: Vec<String>,
}

/// Aplica cualquier evento: vale siempre.
fn aplicar(estado: &mut Estado, evento: &Event) -> Result<(), Rechazado> {
    estado.kinds.push(evento.kind.clone());
    Ok(())
}

/// Aplica solo los eventos cuyo `data` tiene la forma que su `kind` pide.
fn aplicar_estricto(estado: &mut Estado, evento: &Event) -> Result<(), Rechazado> {
    if evento.data.get("name").is_none() {
        return Err(Rechazado::DatosInvalidos {
            kind: evento.kind.clone(),
            motivo: "falta el nombre".to_string(),
        });
    }
    estado.kinds.push(evento.kind.clone());
    Ok(())
}

/// Aplica solo los eventos cuyo `period` tiene la forma "YYYY-MM".
fn aplicar_con_periodo(estado: &mut Estado, evento: &Event) -> Result<(), Rechazado> {
    if let Some(periodo) = evento.data.get("period").and_then(|valor| valor.as_str()) {
        if !es_periodo_valido(periodo) {
            return Err(Rechazado::PeriodoInvalido {
                kind: evento.kind.clone(),
            });
        }
    }
    estado.kinds.push(evento.kind.clone());
    Ok(())
}

#[test]
fn el_orden_total_es_lamport_autor_id() {
    let autor1 = Uuid::from_u128(1);
    let autor2 = Uuid::from_u128(2);

    let mut libro = Book::nuevo(BookId::casa(Uuid::from_u128(9)));
    // Se escriben en desorden: el plegado no puede depender del orden de llegada.
    libro.anadir(evento(2, autor1, "house_created"));
    libro.anadir(evento(1, autor2, "house_renamed"));
    libro.anadir(evento(1, autor1, "member_added"));

    // `anadir` no reordena: el libro guarda el orden de escritura.
    assert_eq!(libro.events[0].lamport, 2);
    assert_eq!(libro.events[1].lamport, 1);
    assert_eq!(libro.events[2].lamport, 1);

    // El orden total: primero el reloj lógico, luego el autor.
    let orden: Vec<(u64, PersonId)> = libro
        .en_orden()
        .iter()
        .map(|evento| (evento.lamport, evento.author))
        .collect();
    assert_eq!(orden, vec![(1, autor1), (1, autor2), (2, autor1)]);

    // A igual reloj y autor, manda el id (comparado por sus bytes).
    let mut libro2 = Book::nuevo(BookId::casa(Uuid::from_u128(9)));
    let mut primero = evento(1, autor1, "house_created");
    let mut segundo = evento(1, autor1, "house_renamed");
    primero.id = Uuid::from_u128(10);
    segundo.id = Uuid::from_u128(20);
    libro2.anadir(segundo);
    libro2.anadir(primero);
    let ids: Vec<Uuid> = libro2.en_orden().iter().map(|evento| evento.id).collect();
    assert_eq!(ids, vec![Uuid::from_u128(10), Uuid::from_u128(20)]);
}

#[test]
fn un_libro_se_plega_siempre_igual() {
    let autor = Uuid::from_u128(1);
    let mut libro = Book::nuevo(BookId::casa(Uuid::from_u128(9)));
    libro.anadir(evento(2, autor, "house_renamed"));
    libro.anadir(evento(1, autor, "house_created"));

    let primera: Plegado<Estado> = libro.plegar(aplicar);
    let segunda: Plegado<Estado> = libro.plegar(aplicar);

    // Plegar el mismo libro dos veces da el mismo estado.
    assert_eq!(primera, segunda);
    // Y aplica en el orden total, no en el de llegada.
    assert_eq!(
        primera.estado.kinds,
        vec!["house_created".to_string(), "house_renamed".to_string()]
    );
    // Todos los eventos valen: no hay ninguno rechazado.
    assert!(primera.rechazados.is_empty());
}

#[test]
fn un_kind_desconocido_no_rompe_el_plegado() {
    let autor = Uuid::from_u128(1);
    let mut libro = Book::nuevo(BookId::casa(Uuid::from_u128(9)));
    libro.anadir(evento(1, autor, "house_created"));
    libro.anadir(evento(2, autor, "inventado"));

    // El plegado no entra en pánico.
    let plegado: Plegado<Estado> = libro.plegar(aplicar);

    // El evento desconocido no cuenta: no está en el estado.
    assert_eq!(plegado.estado.kinds, vec!["house_created".to_string()]);
    // Pero se guarda el motivo, para depurar.
    assert_eq!(
        plegado.rechazados,
        vec![Rechazado::KindDesconocido {
            kind: "inventado".to_string()
        }]
    );
}

#[test]
fn un_evento_mal_formado_no_para_el_plegado() {
    let autor = Uuid::from_u128(1);
    let mut libro = Book::nuevo(BookId::casa(Uuid::from_u128(9)));

    // Un `data` de tipo raro: no es el objeto que el `kind` pide.
    let mut malo = evento(1, autor, "house_created");
    malo.data = serde_json::json!("no es un objeto");
    let mut bueno = evento(2, autor, "house_renamed");
    bueno.data = serde_json::json!({ "name": "La casa" });
    libro.anadir(malo);
    libro.anadir(bueno);

    let plegado: Plegado<Estado> = libro.plegar(aplicar_estricto);

    // El malo se rechaza con su motivo...
    assert_eq!(
        plegado.rechazados,
        vec![Rechazado::DatosInvalidos {
            kind: "house_created".to_string(),
            motivo: "falta el nombre".to_string()
        }]
    );
    // ...y el bueno sí cuenta: el plegado sigue con los demás.
    assert_eq!(plegado.estado.kinds, vec!["house_renamed".to_string()]);
}

#[test]
fn un_evento_con_un_periodo_invalido_no_rompe_el_plegado() {
    let autor = Uuid::from_u128(1);
    let mut libro = Book::nuevo(BookId::casa(Uuid::from_u128(9)));

    let mut malo = evento(1, autor, "expense_created");
    malo.data = serde_json::json!({ "name": "Compra", "period": "2026-13" });
    let mut bueno = evento(2, autor, "house_renamed");
    bueno.data = serde_json::json!({ "name": "La casa" });
    libro.anadir(malo);
    libro.anadir(bueno);

    let plegado: Plegado<Estado> = libro.plegar(aplicar_con_periodo);

    assert_eq!(
        plegado.rechazados,
        vec![Rechazado::PeriodoInvalido {
            kind: "expense_created".to_string()
        }]
    );
    assert_eq!(plegado.estado.kinds, vec!["house_renamed".to_string()]);
}
