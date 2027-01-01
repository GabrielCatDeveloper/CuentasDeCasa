//! La casa y sus personas: el estado, sus reglas y los pesos del reparto.
//!
//! La casa y sus personas **se derivan del libro**, no se guardan: el plegado
//! (en `cdc-calc`) es el que los deja en su estado actual. Aquí están las
//! **reglas** que se comprueban al escribir: el límite del nombre y el de los
//! porcentajes.

use std::collections::BTreeMap;

use uuid::Uuid;

use crate::split::Peso;

/// El rol de alguien en la casa. En F1 nadie lo lee (D-C).
#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub enum Rol {
    Admin,
    Editor,
    Miembro,
}

/// El modo de reparto de la casa: por partes iguales o por ingresos.
/// `Ingreso` existe en el enum desde F1 (es de D8, después de F4).
#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub enum ModoReparto {
    Reparto,
    Ingreso,
}

impl ModoReparto {
    /// El nombre del modo, tal como cruza la interfaz: "shares" o "income".
    ///
    /// Los dos nombres están **aquí** y en ningún otro sitio: el plegado y los
    /// comandos los citan.
    pub fn nombre(&self) -> &'static str {
        match self {
            ModoReparto::Reparto => "shares",
            ModoReparto::Ingreso => "income",
        }
    }
}

/// El modo de reparto de un texto: el que dice su nombre.
///
/// `None` si el texto no es el nombre de ningún modo.
pub fn modo_de_reparto(texto: &str) -> Option<ModoReparto> {
    [ModoReparto::Reparto, ModoReparto::Ingreso]
        .into_iter()
        .find(|modo| modo.nombre() == texto)
}

/// Qué quiere hacer con lo que le sobra. El efecto es de F3.
#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub enum ModoExcedente {
    Compensa,
    Devuelve,
}

/// Un porcentaje de la casa.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct Porcentaje {
    pub person_id: Uuid,
    pub percent: i64,
}

/// Una persona de la casa, tal y como lo ve el estado plegado.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct Miembro {
    pub person_id: Uuid,
    pub name: Option<String>,
    pub role: Rol,
    pub is_treasurer: bool,
    pub participates: bool,
    pub surplus: ModoExcedente,
    pub joined_at: i64,
}

/// El estado de la casa.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct Casa {
    pub house_id: Uuid,
    pub name: Option<String>,
    pub created_by: Option<Uuid>,
    pub epoch: i64,
    pub fixed_split: ModoReparto,
    pub variable_split: ModoReparto,
    pub own_only: bool,
    /// `None` = a partes iguales exactas (pesos 1).
    pub shares: Option<Vec<Porcentaje>>,
    pub pending_invite_id: Option<Uuid>,
    /// Las personas, por `personId` (en un `BTreeMap`, para que el orden sea
    /// el mismo en todos los dispositivos).
    pub miembros: BTreeMap<Uuid, Miembro>,
}

/// El límite del nombre de la casa y de la persona (D-W): 1 a 60.
///
/// Es el requisito de seguridad **F1-R4**: un nombre con HTML o enorme **no
/// se guarda** (el `code` es `invalid_name`, con `campos` señalando el campo).
pub const LIMITE_NOMBRE: usize = 60;

/// Comprueba el nombre de la casa o de una persona.
///
/// `None` si vale; `Some(motivo)` si no: el motivo es el texto que va en el
/// `DetalleDeCampo` del error `invalid_name`.
pub fn validar_nombre(nombre: &str) -> Option<String> {
    if nombre.is_empty() {
        return Some("El nombre no puede estar vacío".to_string());
    }
    if nombre.chars().count() > LIMITE_NOMBRE {
        return Some(format!(
            "El nombre no puede pasar de {} caracteres",
            LIMITE_NOMBRE
        ));
    }
    None
}

/// Comprueba los porcentajes de la casa.
///
/// `None` si valen; `Some(motivo)` si no: cada porcentaje tiene que ser un
/// entero entre 0 y 100, y los de los que **participan** tienen que sumar 100
/// (los que no participan no cuentan).
///
/// `participantes` son los `personId` de los que participan en el reparto.
pub fn validar_porcentajes(shares: &[Porcentaje], participantes: &[Uuid]) -> Option<String> {
    for share in shares {
        if share.percent < 0 || share.percent > 100 {
            return Some(
                "Cada porcentaje tiene que ser un número entero entre 0 y 100".to_string(),
            );
        }
    }

    // Los que no participan no cuentan: solo suman los de los que participan.
    let suma: i64 = shares
        .iter()
        .filter(|share| participantes.contains(&share.person_id))
        .map(|share| share.percent)
        .sum();
    if suma != 100 {
        return Some("Los porcentajes tienen que sumar 100 entre los que participan".to_string());
    }

    None
}

/// Los pesos con que se reparte un cargo de esta casa.
///
/// - Sin porcentajes (`shares` es `None`): **todos pesan 1** (a partes iguales
///   exactas, al céntimo: no 34 · 33 · 33).
/// - Con porcentajes: cada persona pesa **su porcentaje**; quien no tiene
///   porcentaje, **0**.
///
/// Solo pesan las personas que **participan**. La lista sale **ordenada por
/// `person_id`** (el mismo orden en todos los dispositivos).
pub fn pesos_de_la_casa(casa: &Casa) -> Vec<Peso> {
    casa.miembros
        .values()
        .filter(|miembro| miembro.participates)
        .map(|miembro| Peso {
            person_id: miembro.person_id,
            weight: peso_de(casa, miembro.person_id),
        })
        .collect()
}

/// El peso de una persona: 1 si la casa no tiene porcentajes, el suyo si los
/// tiene, y 0 si no tiene porcentaje.
fn peso_de(casa: &Casa, person_id: Uuid) -> i64 {
    match &casa.shares {
        None => 1,
        Some(shares) => shares
            .iter()
            .find(|share| share.person_id == person_id)
            .map(|share| share.percent)
            .unwrap_or(0),
    }
}
