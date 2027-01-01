//! Los códigos de error: el catálogo estable de `docs/mapa/arquitectura.md` §3.3.
//!
//! El `code` no cambia de nombre ni de significado: la interfaz decide por el
//! `code`, nunca por el texto.

/// El error que cruza la interfaz: el código estable, su texto y los campos.
///
/// Es el **único** tipo de error que cruza la interfaz.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct ErrorDeDominio {
    /// El código estable del error. La interfaz lo usa para decidir, no para enseñar.
    pub code: String,
    /// El texto que la interfaz enseña tal cual (en castellano).
    pub message: String,
    /// Los campos a los que se refiere, si el error es de un formulario.
    pub campos: Option<Vec<DetalleDeCampo>>,
}

/// Un campo señalado por un error.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct DetalleDeCampo {
    pub campo: String,
    pub mensaje: String,
}

/// Casa no encontrada.
pub fn not_found() -> ErrorDeDominio {
    ErrorDeDominio {
        code: "not_found".to_string(),
        message: "Casa no encontrada".to_string(),
        campos: None,
    }
}

/// Esa persona no es miembro de la casa.
pub fn member_not_found() -> ErrorDeDominio {
    ErrorDeDominio {
        code: "member_not_found".to_string(),
        message: "Esa persona no es miembro de la casa".to_string(),
        campos: None,
    }
}

/// Gasto no encontrado.
pub fn expense_not_found() -> ErrorDeDominio {
    ErrorDeDominio {
        code: "expense_not_found".to_string(),
        message: "Gasto no encontrado".to_string(),
        campos: None,
    }
}

/// Cargo no encontrado.
pub fn charge_not_found() -> ErrorDeDominio {
    ErrorDeDominio {
        code: "charge_not_found".to_string(),
        message: "Cargo no encontrado".to_string(),
        campos: None,
    }
}

/// Datos no válidos.
pub fn validation(campos: Vec<DetalleDeCampo>) -> ErrorDeDominio {
    ErrorDeDominio {
        code: "validation".to_string(),
        message: "Datos no válidos".to_string(),
        campos: Some(campos),
    }
}

/// En el reparto hay alguien que no es miembro de la casa.
pub fn allocation_not_member(campos: Vec<DetalleDeCampo>) -> ErrorDeDominio {
    ErrorDeDominio {
        code: "allocation_not_member".to_string(),
        message: "En el reparto hay alguien que no es miembro de la casa".to_string(),
        campos: Some(campos),
    }
}

/// Entre los responsables hay alguien que no es miembro de la casa.
pub fn responsible_not_member(campos: Vec<DetalleDeCampo>) -> ErrorDeDominio {
    ErrorDeDominio {
        code: "responsible_not_member".to_string(),
        message: "Entre los responsables hay alguien que no es miembro de la casa".to_string(),
        campos: Some(campos),
    }
}

/// No hay nadie en la casa entre quien repartir este cargo.
pub fn no_participants() -> ErrorDeDominio {
    ErrorDeDominio {
        code: "no_participants".to_string(),
        message: "No hay nadie en la casa entre quien repartir este cargo".to_string(),
        campos: None,
    }
}

/// Solo los gastos asignados tienen reparto propio.
pub fn not_assigned() -> ErrorDeDominio {
    ErrorDeDominio {
        code: "not_assigned".to_string(),
        message: "Solo los gastos asignados tienen reparto propio".to_string(),
        campos: None,
    }
}

/// El nombre no vale.
pub fn invalid_name(campos: Vec<DetalleDeCampo>) -> ErrorDeDominio {
    ErrorDeDominio {
        code: "invalid_name".to_string(),
        message: "El nombre no vale".to_string(),
        campos: Some(campos),
    }
}
