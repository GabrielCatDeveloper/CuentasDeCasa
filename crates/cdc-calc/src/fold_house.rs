//! El plegado de la casa: del libro de eventos al estado de la casa.
//!
//! La casa y sus personas **se derivan del libro**: el plegado es una
//! **función pura** que recibe los eventos (ya ordenados) y devuelve el
//! estado. No lee el reloj, no lee el almacén y no depende del orden de
//! llegada.

use std::collections::BTreeMap;

use cdc_domain::book::{Book, Plegado, Rechazado};
use cdc_domain::event::Event;
use cdc_domain::house::{Casa, Miembro, ModoExcedente, ModoReparto, Porcentaje, Rol};
use uuid::Uuid;

/// El prefijo del libro de una casa (el de `cdc-domain::event`).
const PREFIJO_CASA: &str = "house:";

/// Plega el libro de una casa y devuelve su estado.
///
/// Función **pura**: no lee el reloj, no lee el almacén y no depende del orden
/// de llegada. Plegar el mismo libro dos veces da el mismo estado.
///
/// Los eventos que no valen **no cuentan**: se quedan en el libro y se apuntan
/// en `rechazados` con su motivo.
pub fn plegar_house(libro: &Book) -> Plegado<Casa> {
    let id_casa = id_de_la_casa(libro);
    let plegado: Plegado<Estado> =
        libro.plegar(|estado: &mut Estado, evento: &Event| aplicar(estado, evento, id_casa));

    Plegado {
        estado: plegado.estado.casa,
        rechazados: plegado.rechazados,
    }
}

/// Lo que se pliega: la casa y si ya se creó (una casa no se crea dos veces).
struct Estado {
    casa: Casa,
    creada: bool,
}

impl Default for Estado {
    fn default() -> Estado {
        Estado {
            casa: Casa {
                house_id: Uuid::nil(),
                name: None,
                created_by: None,
                epoch: 0,
                fixed_split: ModoReparto::Reparto,
                variable_split: ModoReparto::Reparto,
                own_only: false,
                shares: None,
                pending_invite_id: None,
                miembros: BTreeMap::new(),
            },
            creada: false,
        }
    }
}

/// Aplica un evento a la casa.
///
/// Los `kind` que no son de la casa (los de los gastos) o que en F1 no tienen
/// efecto (`demotion_scheduled`, `demotion_cancelled` y `member_left`) se
/// aceptan y no cambian nada.
fn aplicar(estado: &mut Estado, evento: &Event, id_casa: Option<Uuid>) -> Result<(), Rechazado> {
    match evento.kind.as_str() {
        "house_created" => house_created(estado, evento, id_casa),
        "house_renamed" => house_renamed(estado, evento),
        "house_split_changed" => house_split_changed(estado, evento),
        "house_shares_changed" => house_shares_changed(estado, evento),
        "member_added" => member_added(estado, evento),
        "member_removed" => member_removed(estado, evento),
        "member_participation_changed" => member_participation_changed(estado, evento),
        "member_role_changed" => member_role_changed(estado, evento),
        "member_treasurer_changed" => member_treasurer_changed(estado, evento),
        "member_surplus_changed" => member_surplus_changed(estado, evento),
        "member_profile" => member_profile(estado, evento),
        _ => Ok(()),
    }
}

/// Crea la casa. La casa nace **sin miembros** y con la **época 1**.
fn house_created(
    estado: &mut Estado,
    evento: &Event,
    id_casa: Option<Uuid>,
) -> Result<(), Rechazado> {
    // Una casa no se crea dos veces: el segundo `house_created` se ignora.
    if estado.creada {
        return Ok(());
    }

    let house_id = match id_casa {
        Some(id) => id,
        None => return Err(mal(evento, "el libro no es el de una casa")),
    };
    let name = match nombre_de(evento)? {
        Some(nombre) => nombre,
        None => return Err(mal(evento, "falta el nombre de la casa")),
    };
    let epoch = match evento.data.get("epoch") {
        None | Some(serde_json::Value::Null) => 1,
        Some(valor) => match valor.as_i64() {
            Some(epoch) => epoch,
            None => return Err(mal(evento, "la época no es un número")),
        },
    };

    estado.casa = Casa {
        house_id,
        name: Some(name),
        created_by: Some(evento.author),
        epoch,
        fixed_split: ModoReparto::Reparto,
        variable_split: ModoReparto::Reparto,
        own_only: false,
        shares: None,
        pending_invite_id: None,
        miembros: BTreeMap::new(),
    };
    estado.creada = true;
    Ok(())
}

/// Cambia el nombre de la casa.
fn house_renamed(estado: &mut Estado, evento: &Event) -> Result<(), Rechazado> {
    let name = match nombre_de(evento)? {
        Some(nombre) => nombre,
        None => return Err(mal(evento, "falta el nombre de la casa")),
    };
    estado.casa.name = Some(name);
    Ok(())
}

/// Cambia el modo de reparto de los fijos y/o el de los variables.
fn house_split_changed(estado: &mut Estado, evento: &Event) -> Result<(), Rechazado> {
    // Los dos modos se leen antes de cambiar nada: si uno no vale, el evento
    // no cuenta entero.
    let fijo = match evento.data.get("fixedSplit") {
        None | Some(serde_json::Value::Null) => None,
        Some(valor) => Some(modo_de_reparto(valor, evento)?),
    };
    let variable = match evento.data.get("variableSplit") {
        None | Some(serde_json::Value::Null) => None,
        Some(valor) => Some(modo_de_reparto(valor, evento)?),
    };

    if let Some(modo) = fijo {
        estado.casa.fixed_split = modo;
    }
    if let Some(modo) = variable {
        estado.casa.variable_split = modo;
    }
    Ok(())
}

/// Cambia los porcentajes de la casa. `null` = volver a partes iguales.
fn house_shares_changed(estado: &mut Estado, evento: &Event) -> Result<(), Rechazado> {
    let shares = match evento.data.get("shares") {
        None => return Err(mal(evento, "faltan los porcentajes de la casa")),
        Some(serde_json::Value::Null) => None,
        Some(valor) => Some(porcentajes_de(valor, evento)?),
    };
    estado.casa.shares = shares;
    Ok(())
}

/// Añade a una persona a la casa.
fn member_added(estado: &mut Estado, evento: &Event) -> Result<(), Rechazado> {
    let person_id = match person_id_de(evento) {
        Some(id) => id,
        None => return Err(mal(evento, "falta el personId de la persona")),
    };
    // Una persona que ya está en la casa no se duplica: el evento se ignora.
    if estado.casa.miembros.contains_key(&person_id) {
        return Ok(());
    }
    let role = match rol_de(evento)? {
        Some(role) => role,
        None => return Err(mal(evento, "falta el rol de la persona")),
    };
    let name = nombre_de(evento)?;

    estado.casa.miembros.insert(
        person_id,
        Miembro {
            person_id,
            name,
            role,
            is_treasurer: false,
            participates: true,
            surplus: ModoExcedente::Compensa,
            joined_at: evento.at,
        },
    );
    // Si entra alguien, los porcentajes vuelven a ser iguales.
    estado.casa.shares = None;
    Ok(())
}

/// Quita a una persona de la casa. No borra nada más: su historial y sus
/// importes se conservan (es el `personId` el que sigue siendo el suyo).
fn member_removed(estado: &mut Estado, evento: &Event) -> Result<(), Rechazado> {
    let person_id = match person_id_de(evento) {
        Some(id) => id,
        None => return Err(mal(evento, "falta el personId de la persona")),
    };
    if estado.casa.miembros.remove(&person_id).is_none() {
        return Err(mal(evento, "esa persona no es miembro de la casa"));
    }
    // Si alguien sale, los porcentajes vuelven a ser iguales.
    estado.casa.shares = None;
    Ok(())
}

/// Cambia si una persona participa en el reparto.
fn member_participation_changed(estado: &mut Estado, evento: &Event) -> Result<(), Rechazado> {
    let person_id = match person_id_de(evento) {
        Some(id) => id,
        None => return Err(mal(evento, "falta el personId de la persona")),
    };
    let participa = match evento
        .data
        .get("participates")
        .and_then(|valor| valor.as_bool())
    {
        Some(valor) => valor,
        None => return Err(mal(evento, "falta si la persona participa")),
    };
    let miembro = match miembro_de(estado, person_id) {
        Some(miembro) => miembro,
        None => return Err(mal(evento, "esa persona no es miembro de la casa")),
    };
    miembro.participates = participa;
    Ok(())
}

/// Cambia el rol de una persona (en F1 nadie lo lee: es de F4).
fn member_role_changed(estado: &mut Estado, evento: &Event) -> Result<(), Rechazado> {
    let person_id = match person_id_de(evento) {
        Some(id) => id,
        None => return Err(mal(evento, "falta el personId de la persona")),
    };
    let role = match rol_de(evento)? {
        Some(role) => role,
        None => return Err(mal(evento, "falta el rol de la persona")),
    };
    let miembro = match miembro_de(estado, person_id) {
        Some(miembro) => miembro,
        None => return Err(mal(evento, "esa persona no es miembro de la casa")),
    };
    miembro.role = role;
    Ok(())
}

/// Cambia quién es el tesorero (en F1 nadie lo lee: es de F4).
fn member_treasurer_changed(estado: &mut Estado, evento: &Event) -> Result<(), Rechazado> {
    let person_id = match person_id_de(evento) {
        Some(id) => id,
        None => return Err(mal(evento, "falta el personId de la persona")),
    };
    let es_tesorero = match evento
        .data
        .get("isTreasurer")
        .and_then(|valor| valor.as_bool())
    {
        Some(valor) => valor,
        None => return Err(mal(evento, "falta si la persona es tesorera")),
    };
    let miembro = match miembro_de(estado, person_id) {
        Some(miembro) => miembro,
        None => return Err(mal(evento, "esa persona no es miembro de la casa")),
    };
    miembro.is_treasurer = es_tesorero;
    Ok(())
}

/// Cambia qué quiere hacer con lo que le sobra (el efecto es de F3).
fn member_surplus_changed(estado: &mut Estado, evento: &Event) -> Result<(), Rechazado> {
    let person_id = match person_id_de(evento) {
        Some(id) => id,
        None => return Err(mal(evento, "falta el personId de la persona")),
    };
    let surplus = match evento.data.get("mode").and_then(|valor| valor.as_str()) {
        Some("carry") => ModoExcedente::Compensa,
        Some("refund") => ModoExcedente::Devuelve,
        Some(_) => {
            return Err(mal(
                evento,
                "el modo de excedente tiene que ser \"carry\" o \"refund\"",
            ))
        }
        None => return Err(mal(evento, "falta el modo de excedente")),
    };
    let miembro = match miembro_de(estado, person_id) {
        Some(miembro) => miembro,
        None => return Err(mal(evento, "esa persona no es miembro de la casa")),
    };
    miembro.surplus = surplus;
    Ok(())
}

/// Cada persona **firma su nombre**: cambia el nombre del `author` del evento
/// (nadie pone el nombre de otro) y no cambia su `person_id`.
fn member_profile(estado: &mut Estado, evento: &Event) -> Result<(), Rechazado> {
    let name = match nombre_de(evento)? {
        Some(nombre) => nombre,
        None => return Err(mal(evento, "falta el nombre")),
    };
    let miembro = match miembro_de(estado, evento.author) {
        Some(miembro) => miembro,
        None => return Err(mal(evento, "esa persona no es miembro de la casa")),
    };
    miembro.name = Some(name);
    Ok(())
}

/// El miembro de la casa, si está.
fn miembro_de(estado: &mut Estado, person_id: Uuid) -> Option<&mut Miembro> {
    estado.casa.miembros.get_mut(&person_id)
}

/// El `personId` del `data`.
fn person_id_de(evento: &Event) -> Option<Uuid> {
    evento
        .data
        .get("personId")
        .and_then(|valor| valor.as_str())
        .and_then(|texto| Uuid::parse_str(texto).ok())
}

/// El nombre del `data`.
///
/// `None` si no está; error si está y no es un texto.
fn nombre_de(evento: &Event) -> Result<Option<String>, Rechazado> {
    match evento.data.get("name") {
        None | Some(serde_json::Value::Null) => Ok(None),
        Some(valor) => match valor.as_str() {
            Some(texto) => Ok(Some(texto.to_string())),
            None => Err(mal(evento, "el nombre no es un texto")),
        },
    }
}

/// El rol del `data`: "admin", "editor" o "member".
fn rol_de(evento: &Event) -> Result<Option<Rol>, Rechazado> {
    match evento.data.get("role") {
        None | Some(serde_json::Value::Null) => Ok(None),
        Some(valor) => match valor.as_str() {
            Some("admin") => Ok(Some(Rol::Admin)),
            Some("editor") => Ok(Some(Rol::Editor)),
            Some("member") => Ok(Some(Rol::Miembro)),
            Some(_) => Err(mal(
                evento,
                "el rol tiene que ser \"admin\", \"editor\" o \"member\"",
            )),
            None => Err(mal(evento, "el rol no es un texto")),
        },
    }
}

/// El modo de reparto del `data`: "shares" o "income".
fn modo_de_reparto(valor: &serde_json::Value, evento: &Event) -> Result<ModoReparto, Rechazado> {
    match valor.as_str() {
        Some("shares") => Ok(ModoReparto::Reparto),
        Some("income") => Ok(ModoReparto::Ingreso),
        _ => Err(mal(
            evento,
            "el modo de reparto tiene que ser \"shares\" o \"income\"",
        )),
    }
}

/// Los porcentajes del `data`: una lista de `{personId, percent}`.
fn porcentajes_de(valor: &serde_json::Value, evento: &Event) -> Result<Vec<Porcentaje>, Rechazado> {
    let filas = match valor.as_array() {
        Some(filas) => filas,
        None => return Err(mal(evento, "los porcentajes de la casa no son una lista")),
    };

    let mut shares = Vec::with_capacity(filas.len());
    for fila in filas {
        let person_id = match fila
            .get("personId")
            .and_then(|valor| valor.as_str())
            .and_then(|texto| Uuid::parse_str(texto).ok())
        {
            Some(id) => id,
            None => return Err(mal(evento, "un porcentaje no tiene su personId")),
        };
        let percent = match fila.get("percent").and_then(|valor| valor.as_i64()) {
            Some(percent) => percent,
            None => return Err(mal(evento, "un porcentaje no es un número entero")),
        };
        shares.push(Porcentaje { person_id, percent });
    }
    Ok(shares)
}

/// El id de la casa, del nombre de su libro ("house:<houseId>").
fn id_de_la_casa(libro: &Book) -> Option<Uuid> {
    let sufijo = libro.id.0.strip_prefix(PREFIJO_CASA)?;
    Uuid::parse_str(sufijo).ok()
}

/// El motivo por el que un evento no vale.
fn mal(evento: &Event, motivo: &str) -> Rechazado {
    Rechazado::DatosInvalidos {
        kind: evento.kind.clone(),
        motivo: motivo.to_string(),
    }
}
