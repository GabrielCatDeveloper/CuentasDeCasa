//! Los ids quemados: los que no se pueden volver a dar.
//!
//! Los quemados son una **tabla del almacén**, no un evento.

use uuid::Uuid;

/// Los ids quemados de un estado: los que no se pueden volver a dar.
pub fn esta_quemado(id: &Uuid, quemados: &[Uuid]) -> bool {
    cdc_domain::ids::esta_quemado(id, quemados)
}
