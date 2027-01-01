//! La sesión: el estado de la app (el periodo en curso, el idioma y la
//! persona local).
//!
//! El **periodo** lo pasa la interfaz (regla 5 del contrato: las consultas
//! que dependen del mes **reciben el periodo como parámetro**) y el **ahora**
//! lo inyecta el comando: el dominio no lee el reloj.

use cdc_domain::period;
use uuid::Uuid;

/// El idioma por defecto de una sesión nueva: el castellano.
const IDIOMA_POR_DEFECTO: &str = "es";

/// El estado de la app: el periodo en curso, el idioma y la persona.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Session {
    /// El mes en curso, "YYYY-MM". Lo elige la interfaz (regla 5 del contrato:
    /// las consultas que dependen del mes **reciben el periodo como
    /// parámetro**).
    pub periodo: String,
    /// El idioma activo: "es" | "ca" | "en".
    pub idioma: String,
    /// La persona de este dispositivo: el `author` de sus eventos.
    pub person_id: Uuid,
    /// El aparato de este dispositivo: el `device` de sus eventos.
    pub device_id: Uuid,
}

impl Session {
    /// La sesión de un aparato nuevo: el periodo es el mes del `now`
    /// inyectado, el idioma es "es", y los dos ids son **nuevos**.
    pub fn nueva(now: i64) -> Session {
        Session {
            periodo: period::texto_periodo(period::periodo_de(now)),
            idioma: IDIOMA_POR_DEFECTO.to_string(),
            person_id: Uuid::new_v4(),
            device_id: Uuid::new_v4(),
        }
    }

    /// El `author` de los eventos de esta sesión.
    pub fn author(&self) -> Uuid {
        self.person_id
    }
}
