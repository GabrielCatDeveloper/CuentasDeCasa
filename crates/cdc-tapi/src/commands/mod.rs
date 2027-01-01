//! Los comandos de F1: un módulo por recurso.
//!
//! Los comandos son **funciones normales**, sin `#[tauri::command]`: el crate
//! `cdc-tapi` no depende de Tauri (la app los envuelve, en la tarea de
//! `cdc-app`).
//!
//! Un comando de escritura hace los **nueve pasos** del UML
//! (`docs/uml/F1/backend.md` §3.6): reloj → casa → estado → validación → evento
//! → `seq` y `lamport` → escritura → estado nuevo → respuesta. **Si la
//! validación falla, no se escribe nada.**

pub mod charges;
pub mod expenses;
pub mod houses;
pub mod members;

use cdc_calc::fold_house::plegar_house;
use cdc_domain::book::Book;
use cdc_domain::error::DetalleDeCampo;
use cdc_domain::event::{BookId, Event};
use cdc_domain::house::{
    Casa as CasaDelDominio, Miembro as MiembroDelDominio, Porcentaje as PorcentajeDelDominio, Rol,
};
use cdc_store::Store;
use uuid::Uuid;

use crate::errors::{self, ErrorDeDominio};
use crate::session::Session;
use crate::tipos::{Casa, Miembro, Porcentaje};

/// El contexto que tienen los comandos: el almacén, la sesión y el `now`.
///
/// El `now` **lo inyecta** el que llama (la app): el dominio no lee el reloj.
pub struct Contexto<'a> {
    pub store: &'a mut dyn Store,
    pub session: Session,
    pub now: i64,
}

/// Un campo señalado por un error: lleva el **nombre** del campo, nunca su
/// valor.
pub(crate) fn campo(nombre: &str, mensaje: &str) -> DetalleDeCampo {
    DetalleDeCampo {
        campo: nombre.to_string(),
        mensaje: mensaje.to_string(),
    }
}

/// El libro de una casa, por su id.
///
/// `None` si el id no es un UUID: entonces **no hay** esa casa.
pub(crate) fn libro_de_la_casa(house_id: &str) -> Option<BookId> {
    Uuid::parse_str(house_id).ok().map(BookId::casa)
}

/// El estado de la casa y los eventos de su libro.
///
/// El estado sale de **plegar** el libro (`cdc-calc`): el dominio no lee el
/// reloj ni el almacén.
pub(crate) fn cargar(
    ctx: &mut Contexto,
    libro: &BookId,
) -> Result<(CasaDelDominio, Vec<Event>), ErrorDeDominio> {
    let eventos = ctx
        .store
        .load_events(libro)
        .map_err(|_| errors::inesperado())?;

    let mut plegado = Book::nuevo(libro.clone());
    for evento in &eventos {
        plegado.anadir(evento.clone());
    }

    Ok((plegar_house(&plegado).estado, eventos))
}

/// `true` si la casa está creada (si no, el libro no tiene su `house_created`).
pub(crate) fn existe(estado: &CasaDelDominio) -> bool {
    estado.name.is_some()
}

/// Escribe un evento en el libro.
///
/// Le da su `seq` (el del autor en ese libro), su `lamport` (el mayor + 1), su
/// `at` (el `now` inyectado) y su `sig` **vacía** (la firma es de F4).
pub(crate) fn escribir(
    ctx: &mut Contexto,
    libro: &BookId,
    kind: &str,
    datos: serde_json::Value,
    eventos: &[Event],
) -> Result<(), ErrorDeDominio> {
    let (seq, lamport) = reloj_logico(eventos, ctx.session.person_id, ctx.session.device_id);

    let evento = Event {
        v: 1,
        id: Uuid::new_v4(),
        book: libro.clone(),
        author: ctx.session.person_id,
        device: ctx.session.device_id,
        seq,
        lamport,
        at: ctx.now,
        kind: kind.to_string(),
        data: datos,
        sig: None,
    };

    ctx.store
        .append_events(libro, vec![evento])
        .map_err(|_| errors::inesperado())
}

/// El `seq` del autor en ese libro y el `lamport` (el mayor + 1).
///
/// El `seq` es el orden del autor **en este dispositivo y en este libro**: 1,
/// 2, 3… sin huecos.
fn reloj_logico(eventos: &[Event], autor: Uuid, aparato: Uuid) -> (u32, u64) {
    let seq = eventos
        .iter()
        .filter(|evento| evento.author == autor && evento.device == aparato)
        .count() as u32
        + 1;
    let lamport = eventos
        .iter()
        .map(|evento| evento.lamport)
        .max()
        .unwrap_or(0)
        + 1;

    (seq, lamport)
}

/// La casa del dominio, tal como cruza la interfaz.
pub(crate) fn casa_que_cruza(casa: &CasaDelDominio) -> Casa {
    Casa {
        house_id: casa.house_id.to_string(),
        name: casa.name.clone().unwrap_or_default(),
        fixed_split: casa.fixed_split.nombre().to_string(),
        variable_split: casa.variable_split.nombre().to_string(),
        shares: casa
            .shares
            .as_ref()
            .map(|shares| shares.iter().map(porcentaje_que_cruza).collect()),
        own_only: casa.own_only,
    }
}

/// Un porcentaje, tal como cruza la interfaz.
fn porcentaje_que_cruza(porcentaje: &PorcentajeDelDominio) -> Porcentaje {
    Porcentaje {
        person_id: porcentaje.person_id.to_string(),
        percent: porcentaje.percent,
    }
}

/// Una persona de la casa, tal como cruza la interfaz.
pub(crate) fn miembro_que_cruze(miembro: &MiembroDelDominio) -> Miembro {
    Miembro {
        person_id: miembro.person_id.to_string(),
        name: miembro.name.clone().unwrap_or_default(),
        role: rol_que_cruze(miembro.role).to_string(),
        participates: miembro.participates,
        is_treasurer: miembro.is_treasurer,
        joined_at: cdc_domain::period::instante_iso(miembro.joined_at),
    }
}

/// El rol de una persona, tal como cruza la interfaz.
fn rol_que_cruze(rol: Rol) -> &'static str {
    match rol {
        Rol::Admin => "admin",
        Rol::Editor => "editor",
        Rol::Miembro => "member",
    }
}
