//! La fila de `meta`: lo del aparato.
//!
//! La **versión del esquema no está aquí**: es el `PRAGMA user_version` del
//! propio SQLite (`schema`).

use cdc_domain::ids::nuevo_id;

use crate::Meta;

/// La fila de `meta`: la del aparato.
///
/// La persona y el aparato son **nuevos**; el desfase con el reloj del
/// servidor y la confirmación de «estoy al día» **nacen vacíos** (son de F4).
pub fn meta_vacia() -> Meta {
    Meta {
        person_id: nuevo_id(),
        device_id: nuevo_id(),
        clock_offset: None,
        up_to_date: None,
    }
}
