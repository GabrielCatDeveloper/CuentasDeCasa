//! Los comandos de la casa.
//!
//! Los seis de `docs/uml/F1/backend.md` §3.2 (filas 1 a 6): crear la casa,
//! listarla, obtenerla, renombrarla, cambiar el modo de reparto y poner los
//! porcentajes.
//!
//! **La casa nace sin miembros**: `crear_casa` no escribe ningún `member_added`.
//! Nace con la **época 1**, con los porcentajes a `null` (a partes iguales
//! exactas) y con `own_only` a `false`.

use cdc_domain::event::BookId;
use cdc_domain::house::{
    modo_de_reparto, validar_nombre, validar_porcentajes, Porcentaje as PorcentajeDelDominio,
};
use cdc_store::books::es_libro_de_casa;
use uuid::Uuid;

use crate::commands::{
    campo, cargar, casa_que_cruza, escribir, existe, libro_de_la_casa, Contexto,
};
use crate::errors::{
    allocation_not_member, inesperado, invalid_name, not_found, validation, ErrorDeDominio,
};
use crate::tipos::Casa;

/// La época de la clave de casa de una casa nueva: la **1**.
const EPOCA_INICIAL: u32 = 1;

/// Crea la casa y su libro.
///
/// Escribe `house_created`. La casa **nace sin miembros**, con la **época 1**
/// y los porcentajes a `null`.
///
/// Errores: `validation`, `invalid_name`.
pub fn crear_casa(ctx: &mut Contexto, name: &str) -> Result<Casa, ErrorDeDominio> {
    // El nombre va de 1 a 60 caracteres (D-W).
    if let Some(motivo) = validar_nombre(name) {
        return Err(invalid_name(vec![campo("name", &motivo)]));
    }

    // La casa y su libro.
    let house_id = Uuid::new_v4();
    let libro = BookId::casa(house_id);
    ctx.store
        .crear_book(&libro, EPOCA_INICIAL)
        .map_err(|_| inesperado())?;

    // El suceso: con la época 1 y las dos claves públicas vacías (D-O).
    let datos = serde_json::json!({
        "name": name,
        "epoch": EPOCA_INICIAL,
        "signingPublicKey": "",
        "encryptionPublicKey": "",
    });
    escribir(ctx, &libro, "house_created", datos, &[])?;

    // La casa **releída** del libro: el mismo id y la misma época.
    let (estado, _) = cargar(ctx, &libro)?;
    Ok(casa_que_cruza(&estado))
}

/// Las casas de este dispositivo.
///
/// Errores: ninguno.
pub fn listar_casas(ctx: &mut Contexto) -> Result<Vec<Casa>, ErrorDeDominio> {
    let libros = ctx.store.list_books().map_err(|_| inesperado())?;

    let mut casas = Vec::new();
    for info in libros {
        // Solo los libros de una casa: los de una persona y los de una pareja
        // no son casas.
        if !es_libro_de_casa(&info.book_id) {
            continue;
        }

        let (estado, _) = cargar(ctx, &info.book_id)?;
        // Un libro sin `house_created` todavía no es una casa.
        if !existe(&estado) {
            continue;
        }

        casas.push(casa_que_cruza(&estado));
    }

    Ok(casas)
}

/// Una casa.
///
/// Errores: `not_found`.
pub fn obtener_casa(ctx: &mut Contexto, house_id: &str) -> Result<Casa, ErrorDeDominio> {
    let libro = libro_de_la_casa(house_id).ok_or_else(not_found)?;

    let (estado, _) = cargar(ctx, &libro)?;
    if !existe(&estado) {
        return Err(not_found());
    }

    Ok(casa_que_cruza(&estado))
}

/// Cambia el nombre.
///
/// Escribe `house_renamed`.
///
/// Errores: `not_found`, `validation`, `invalid_name`.
pub fn renombrar_casa(
    ctx: &mut Contexto,
    house_id: &str,
    name: &str,
) -> Result<Casa, ErrorDeDominio> {
    let libro = libro_de_la_casa(house_id).ok_or_else(not_found)?;

    let (estado, eventos) = cargar(ctx, &libro)?;
    if !existe(&estado) {
        return Err(not_found());
    }

    // El nombre va de 1 a 60 caracteres (D-W).
    if let Some(motivo) = validar_nombre(name) {
        return Err(invalid_name(vec![campo("name", &motivo)]));
    }

    escribir(
        ctx,
        &libro,
        "house_renamed",
        serde_json::json!({ "name": name }),
        &eventos,
    )?;

    let (estado, _) = cargar(ctx, &libro)?;
    Ok(casa_que_cruza(&estado))
}

/// Cambia el modo de reparto de los gastos fijos y de los variables.
///
/// Escribe `house_split_changed`.
///
/// Errores: `not_found`, `validation`.
pub fn cambiar_reparto_casa(
    ctx: &mut Contexto,
    house_id: &str,
    fixed_split: Option<String>,
    variable_split: Option<String>,
) -> Result<Casa, ErrorDeDominio> {
    let libro = libro_de_la_casa(house_id).ok_or_else(not_found)?;

    let (estado, eventos) = cargar(ctx, &libro)?;
    if !existe(&estado) {
        return Err(not_found());
    }

    // Los dos modos se validan **antes** de escribir nada.
    let mut campos = Vec::new();
    if let Some(modo) = &fixed_split {
        if modo_de_reparto(modo).is_none() {
            campos.push(campo(
                "fixed_split",
                "El modo de reparto tiene que ser \"shares\" o \"income\"",
            ));
        }
    }
    if let Some(modo) = &variable_split {
        if modo_de_reparto(modo).is_none() {
            campos.push(campo(
                "variable_split",
                "El modo de reparto tiene que ser \"shares\" o \"income\"",
            ));
        }
    }
    if !campos.is_empty() {
        return Err(validation(campos));
    }

    // Sin cambios no hay suceso: la casa se devuelve como estaba.
    if fixed_split.is_none() && variable_split.is_none() {
        return Ok(casa_que_cruza(&estado));
    }

    // El suceso lleva **solo** los modos que cambian.
    let mut datos = serde_json::Map::new();
    if let Some(modo) = &fixed_split {
        datos.insert("fixedSplit".to_string(), serde_json::json!(modo));
    }
    if let Some(modo) = &variable_split {
        datos.insert("variableSplit".to_string(), serde_json::json!(modo));
    }

    escribir(
        ctx,
        &libro,
        "house_split_changed",
        serde_json::Value::Object(datos),
        &eventos,
    )?;

    let (estado, _) = cargar(ctx, &libro)?;
    Ok(casa_que_cruza(&estado))
}

/// Pone los porcentajes de la casa (o los quita: a partes iguales).
///
/// Escribe `house_shares_changed` con `shares: null | [{person_id, percent}]`.
///
/// Errores: `not_found`, `validation`, `allocation_not_member`.
pub fn cambiar_porcentajes_casa(
    ctx: &mut Contexto,
    house_id: &str,
    shares: Option<Vec<(String, i64)>>,
) -> Result<Casa, ErrorDeDominio> {
    let libro = libro_de_la_casa(house_id).ok_or_else(not_found)?;

    let (estado, eventos) = cargar(ctx, &libro)?;
    if !existe(&estado) {
        return Err(not_found());
    }

    let datos = match shares {
        // Volver a partes iguales es un cambio de `shares` (con `shares: null`),
        // no un suceso aparte.
        None => serde_json::json!({ "shares": null }),
        Some(filas) => {
            // Cada fila es una **persona de la casa**: si no lo es, no vale.
            let mut shares_del_dominio = Vec::with_capacity(filas.len());
            for (indice, (person_id, percent)) in filas.iter().enumerate() {
                let id = match Uuid::parse_str(person_id) {
                    Ok(id) => id,
                    // Un id que no es un id no es de nadie: tampoco es miembro.
                    Err(_) => return Err(fila_que_no_es_miembro(indice)),
                };
                if !estado.miembros.contains_key(&id) {
                    return Err(fila_que_no_es_miembro(indice));
                }
                shares_del_dominio.push(PorcentajeDelDominio {
                    person_id: id,
                    percent: *percent,
                });
            }

            // Los porcentajes valen si cada uno es un entero entre 0 y 100 y
            // **suman 100 entre los que participan** (los que no participan no
            // cuentan).
            let participantes: Vec<Uuid> = estado
                .miembros
                .values()
                .filter(|miembro| miembro.participates)
                .map(|miembro| miembro.person_id)
                .collect();
            if let Some(motivo) = validar_porcentajes(&shares_del_dominio, &participantes) {
                return Err(validation(vec![campo("shares", &motivo)]));
            }

            // La lista se guarda **tal cual**: no se reparte la diferencia.
            let filas: Vec<serde_json::Value> = shares_del_dominio
                .iter()
                .map(|share| {
                    serde_json::json!({
                        "personId": share.person_id.to_string(),
                        "percent": share.percent,
                    })
                })
                .collect();
            serde_json::json!({ "shares": filas })
        }
    };

    escribir(ctx, &libro, "house_shares_changed", datos, &eventos)?;

    let (estado, _) = cargar(ctx, &libro)?;
    Ok(casa_que_cruza(&estado))
}

/// La fila de los porcentajes que no vale: la persona **no es miembro** de la
/// casa.
///
/// El error señala **la fila**: el `campo` lleva el **nombre** del campo
/// (`shares[<número de la fila>]`, contando desde 0), nunca su valor (el id
/// de la persona).
fn fila_que_no_es_miembro(indice: usize) -> ErrorDeDominio {
    allocation_not_member(vec![campo(
        &format!("shares[{}]", indice),
        "Esta persona no es miembro de la casa",
    )])
}
