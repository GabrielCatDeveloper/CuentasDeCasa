//! Los comandos de las personas de una casa.
//!
//! Los cinco de `docs/uml/F1/backend.md` §3.2 (filas 7 a 11): listar las
//! personas, añadir una, actualizar una, cambiar su participación y quitarla.
//!
//! **En F1–F3 nadie lee los roles** (D-C): `role`, `is_treasurer` y `surplus`
//! no dan errores de permisos. No hay `forbidden`, ni `last_admin`, ni
//! `not_treasurer`.

use cdc_domain::house::validar_nombre;
use uuid::Uuid;

use crate::commands::{
    campo, cargar, escribir, existe, libro_de_la_casa, miembro_que_cruze, Contexto,
};
use crate::errors::{
    inesperado, invalid_name, member_not_found, not_found, validation, ErrorDeDominio,
};
use crate::tipos::Miembro;

/// Cuántas veces se pide un id hasta dar con uno que no esté quemado.
///
/// Los ids son al azar: diez intentos bastan de sobra.
const INTENTOS_DE_ID: usize = 10;

/// Las personas de una casa.
///
/// Errores: `not_found`.
pub fn listar_miembros(ctx: &mut Contexto, house_id: &str) -> Result<Vec<Miembro>, ErrorDeDominio> {
    let libro = libro_de_la_casa(house_id).ok_or_else(not_found)?;

    let (estado, _) = cargar(ctx, &libro)?;
    if !existe(&estado) {
        return Err(not_found());
    }

    // Las personas van en el orden de su id (el mismo en todos los aparatos).
    Ok(estado.miembros.values().map(miembro_que_cruze).collect())
}

/// Añade una persona virtual (por nombre).
///
/// Escribe `member_added` con el `person_id` **nuevo** (nunca reutilizado),
/// el `role: "admin"`, el `name`, y las dos claves públicas **vacías**.
///
/// Al añadir, los porcentajes de la casa **vuelven a `null`**.
///
/// Errores: `validation`, `invalid_name`.
pub fn añadir_miembro(
    ctx: &mut Contexto,
    house_id: &str,
    name: &str,
) -> Result<Miembro, ErrorDeDominio> {
    // La casa: su lista de errores no tiene `not_found`, así que una casa que
    // no está es un dato que no vale.
    let libro = libro_de_la_casa(house_id).ok_or_else(casa_que_no_existe)?;

    let (estado, eventos) = cargar(ctx, &libro)?;
    if !existe(&estado) {
        return Err(casa_que_no_existe());
    }

    // El nombre va de 1 a 60 caracteres (D-W).
    if let Some(motivo) = validar_nombre(name) {
        return Err(invalid_name(vec![campo("name", &motivo)]));
    }

    // El id es **nuevo** y no está entre los quemados: un id quemado no se
    // vuelve a dar.
    let person_id = id_nuevo(ctx)?;
    let datos = serde_json::json!({
        "personId": person_id.to_string(),
        "role": "admin",
        "name": name,
        "signingPublicKey": "",
        "encryptionPublicKey": "",
    });
    escribir(ctx, &libro, "member_added", datos, &eventos)?;

    // El id queda quemado: no se vuelve a dar.
    ctx.store
        .burn_ids(vec![person_id], "persona de la casa")
        .map_err(|_| inesperado())?;

    let (estado, _) = cargar(ctx, &libro)?;
    let miembro = estado
        .miembros
        .get(&person_id)
        .ok_or_else(|| inesperado())?;
    Ok(miembro_que_cruze(miembro))
}

/// Cambia su nombre, si participa.
///
/// **En F1 no cambia nada**: valida y devuelve el `Miembro` tal como está,
/// **sin escribir**. Su `kind` no está decidido (duda F1-D26).
///
/// Errores: `member_not_found`, `validation`, `invalid_name`.
pub fn actualizar_miembro(
    ctx: &mut Contexto,
    house_id: &str,
    person_id: &str,
    name: &str,
) -> Result<Miembro, ErrorDeDominio> {
    let libro = libro_de_la_casa(house_id).ok_or_else(persona_que_no_esta)?;

    let (estado, _) = cargar(ctx, &libro)?;
    let id = Uuid::parse_str(person_id).ok();
    let miembro = match id.and_then(|id| estado.miembros.get(&id)) {
        Some(miembro) => miembro,
        None => return Err(persona_que_no_esta()),
    };

    // El nombre va de 1 a 60 caracteres (D-W). En F1 se valida y no se cambia.
    if let Some(motivo) = validar_nombre(name) {
        return Err(invalid_name(vec![campo("name", &motivo)]));
    }

    Ok(miembro_que_cruze(miembro))
}

/// Cambia si una persona participa en el reparto.
///
/// Escribe `member_participation_changed`.
///
/// Errores: `member_not_found`, `validation`.
pub fn cambiar_participacion(
    ctx: &mut Contexto,
    house_id: &str,
    person_id: &str,
    participates: bool,
) -> Result<Miembro, ErrorDeDominio> {
    let libro = libro_de_la_casa(house_id).ok_or_else(persona_que_no_esta)?;

    let (estado, eventos) = cargar(ctx, &libro)?;
    let id = Uuid::parse_str(person_id).ok();
    let id = match id {
        Some(id) if existe(&estado) && estado.miembros.contains_key(&id) => id,
        _ => return Err(persona_que_no_esta()),
    };

    let datos = serde_json::json!({
        "personId": id.to_string(),
        "participates": participates,
    });
    escribir(ctx, &libro, "member_participation_changed", datos, &eventos)?;

    let (estado, _) = cargar(ctx, &libro)?;
    let miembro = estado.miembros.get(&id).ok_or_else(|| inesperado())?;
    Ok(miembro_que_cruze(miembro))
}

/// Quita a la persona de la casa, **sin borrar su historial ni sus importes**.
///
/// Escribe `member_removed`. Al quitar, los porcentajes de la casa **vuelven a
/// `null`**.
///
/// Errores: `member_not_found`.
pub fn quitar_miembro(
    ctx: &mut Contexto,
    house_id: &str,
    person_id: &str,
) -> Result<(), ErrorDeDominio> {
    let libro = libro_de_la_casa(house_id).ok_or_else(persona_que_no_esta)?;

    let (estado, eventos) = cargar(ctx, &libro)?;
    let id = Uuid::parse_str(person_id).ok();
    let id = match id {
        Some(id) if existe(&estado) && estado.miembros.contains_key(&id) => id,
        _ => return Err(persona_que_no_esta()),
    };

    let datos = serde_json::json!({ "personId": id.to_string() });
    escribir(ctx, &libro, "member_removed", datos, &eventos)?;

    // El id queda quemado: no se vuelve a dar.
    ctx.store
        .burn_ids(vec![id], "persona quitada de la casa")
        .map_err(|_| inesperado())?;

    Ok(())
}

/// Un id de persona **nuevo**: uno que no esté entre los quemados.
///
/// Los ids son al azar: si el que sale está quemado, se pide otro.
fn id_nuevo(ctx: &mut Contexto) -> Result<Uuid, ErrorDeDominio> {
    let quemados = ctx.store.burned_ids().map_err(|_| inesperado())?;

    for _ in 0..INTENTOS_DE_ID {
        let id = Uuid::new_v4();
        if !cdc_domain::ids::esta_quemado(&id, &quemados) {
            return Ok(id);
        }
    }

    Err(inesperado())
}

/// La casa no existe: el `code` de `añadir_miembro` es `validation` (su lista
/// de errores no tiene `not_found`).
fn casa_que_no_existe() -> ErrorDeDominio {
    validation(vec![campo("house_id", "Esa casa no existe")])
}

/// Esa persona no es miembro de la casa.
fn persona_que_no_esta() -> ErrorDeDominio {
    member_not_found()
}
