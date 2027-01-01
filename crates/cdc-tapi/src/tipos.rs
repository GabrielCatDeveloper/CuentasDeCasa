//! Los tipos que **cruzan la interfaz**: los que la interfaz pinta y los que
//! devuelve cada comando.
//!
//! Los nombres son los del contrato (`docs/uml/F0/backend.md` §6) y no
//! cambian: `RepartoDelMes`, `LineaPersona`, `LineaConcepto` y
//! `AccionDisponible`.
//!
//! Las reglas del contrato (regla 3 y regla 4) se cumplen aquí: **todo
//! importe** cruza como [`Importe`] (el número y su texto) y **todo periodo**
//! cruza como `String` con la forma "YYYY-MM".

/// El importe que cruza la interfaz: el número y su texto.
pub use cdc_domain::money::Importe;

/// El modo de reparto de la casa (por partes iguales o por ingresos).
pub use cdc_domain::house::{ModoExcedente, ModoReparto, Rol};

/// La categoría y la frecuencia del gasto.
pub use cdc_domain::expense::{Categoria, EstadoResponsable, FrecuenciaGasto};

/// Un porcentaje de la casa (el que cruza la interfaz).
///
/// El id de la persona cruza como `String` (los ids cruzan como texto), no
/// como el `Uuid` del dominio: el `Porcentaje` del dominio se queda dentro
/// del dominio.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct Porcentaje {
    pub person_id: String,
    pub percent: i64,
}

/// La casa que devuelve la interfaz.
///
/// Los campos que **cruzan** son estos; los que son de F4 (`pending_invite_id`)
/// **no** cruzan en F1.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct Casa {
    pub house_id: String,
    pub name: String,
    pub fixed_split: String,
    pub variable_split: String,
    /// `None` = a partes iguales exactas.
    pub shares: Option<Vec<Porcentaje>>,
    pub own_only: bool,
}

/// Una persona de la casa.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct Miembro {
    pub person_id: String,
    pub name: String,
    pub role: String,
    pub participates: bool,
    pub is_treasurer: bool,
    pub joined_at: String,
}

/// Un reparto por pesos (el campo existe desde F1 aunque F1 no lo use).
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct RepartoItem {
    pub person_id: String,
    pub weight: i64,
}

/// Un responsable del gasto.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct Responsable {
    pub person_id: String,
    pub name: Option<String>,
    pub status: String,
}

/// El gasto que devuelve la interfaz.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct Gasto {
    pub expense_id: String,
    pub name: String,
    pub category: String,
    pub amount: Importe,
    pub frequency: String,
    pub start_period: String,
    pub active: bool,
    pub split: String,
    pub allocations: Vec<RepartoItem>,
    pub responsible_mode: String,
    pub responsibles: Vec<Responsable>,
    pub estimate_min: Option<Importe>,
    pub estimate_max: Option<Importe>,
}

/// Una parte de un cargo.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct ParteCargo {
    pub person_id: String,
    pub weight: i64,
    pub amount: Importe,
}

/// El cargo de un mes.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct Cargo {
    pub charge_id: String,
    pub expense_id: Option<String>,
    pub period: String,
    pub name: String,
    pub category: String,
    pub amount: Importe,
    pub status: String,
    pub shares: Vec<ParteCargo>,
}

/// Lo que le toca a cada persona en un mes, con el desglose por concepto.
///
/// El `total` es el **previsto del mes** (la cifra de las cabeceras de «Casa»
/// y de «Este mes»): **lo calcula el backend** y vale `None` cuando el mes
/// **no tiene cargos** (la lista `personas` llega vacía y la pantalla pinta su
/// estado vacío, sin cifra). La interfaz lo pinta: no lo calcula (F1-R5).
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct RepartoDelMes {
    pub period: String,
    /// El total del mes: la suma de los importes de los cargos del mes.
    pub total: Option<Importe>,
    pub personas: Vec<LineaPersona>,
}

/// Una línea por persona que participa.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct LineaPersona {
    pub person_id: String,
    pub name: String,
    pub total: Importe,
    pub conceptos: Vec<LineaConcepto>,
}

/// El desglose: de qué gasto viene el importe.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct LineaConcepto {
    pub expense_id: String,
    pub name: String,
    pub amount: Importe,
}

/// Qué se puede hacer con una cosa de la casa, y qué no, con el motivo.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct AccionDisponible {
    pub accion: String,
    pub habilitada: bool,
    pub motivo: Option<String>,
}

#[cfg(test)]
mod pruebas {
    use super::*;

    /// La casa de ejemplo: con los porcentajes de sus dos personas.
    fn casa() -> Casa {
        Casa {
            house_id: "casa-1".to_string(),
            name: "Casa".to_string(),
            fixed_split: "equal".to_string(),
            variable_split: "equal".to_string(),
            shares: Some(vec![
                Porcentaje {
                    person_id: "persona-1".to_string(),
                    percent: 50,
                },
                Porcentaje {
                    person_id: "persona-2".to_string(),
                    percent: 50,
                },
            ]),
            own_only: false,
        }
    }

    #[test]
    fn los_ids_de_la_casa_cruzan_como_texto() {
        let json = serde_json::to_value(casa()).expect("la casa se serializa");

        // Los ids cruzan como `String`, no como el `Uuid` del dominio.
        assert_eq!(json["house_id"], "casa-1");
        assert_eq!(json["shares"][0]["person_id"], "persona-1");
        assert_eq!(json["shares"][0]["percent"], 50);
    }

    #[test]
    fn los_importes_cruzan_con_el_numero_y_su_texto() {
        let cargo = Cargo {
            charge_id: "gasto-1:2026-01".to_string(),
            expense_id: Some("gasto-1".to_string()),
            period: "2026-01".to_string(),
            name: "Alquiler".to_string(),
            category: "vivienda".to_string(),
            amount: Importe {
                cents: 1234,
                text: "12,34 €".to_string(),
            },
            status: "planned".to_string(),
            shares: Vec::new(),
        };

        let json = serde_json::to_value(cargo).expect("el cargo se serializa");

        // Todo importe cruza como `Importe`: el número **y** su texto.
        assert_eq!(json["amount"]["cents"], 1234);
        assert_eq!(json["amount"]["text"], "12,34 €");
        // El periodo cruza como `String` "YYYY-MM".
        assert_eq!(json["period"], "2026-01");
    }

    #[test]
    fn el_total_del_mes_es_opcional() {
        // Un mes **sin cargos**: la lista vacía y el total `None`.
        let sin_cargos = RepartoDelMes {
            period: "2026-01".to_string(),
            total: None,
            personas: Vec::new(),
        };

        let json = serde_json::to_value(sin_cargos).expect("el reparto se serializa");
        assert!(json["total"].is_null(), "sin cargos no hay cifra");
        assert!(
            json["personas"]
                .as_array()
                .expect("la lista de personas")
                .is_empty(),
            "sin cargos no hay personas"
        );

        // Un mes **con cargos**: el total llega calculado.
        let con_cargos = RepartoDelMes {
            period: "2026-01".to_string(),
            total: Some(Importe {
                cents: 1234,
                text: "12,34 €".to_string(),
            }),
            personas: Vec::new(),
        };

        let json = serde_json::to_value(con_cargos).expect("el reparto se serializa");
        assert_eq!(json["total"]["cents"], 1234);
        assert_eq!(json["total"]["text"], "12,34 €");
    }
}
