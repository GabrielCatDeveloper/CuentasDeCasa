//! El error que cruza la interfaz: el **único** tipo de error que la interfaz
//! ve.
//!
//! El catálogo (los `code` y su texto literal) vive en [`cdc_domain::error`],
//! que es la **fuente única** (`docs/mapa/arquitectura.md` §3.3). Aquí se
//! reexporta **entero**: los textos se escriben en un solo sitio y quien
//! escribe un comando los tiene a mano sin copiarlos.
//!
//! Lo que sí es **de este módulo** es el error de la maquinaria
//! ([`inesperado`]): no es una acción de la persona la que falla, pero
//! algunos comandos lo devuelven.

pub use cdc_domain::error::{
    allocation_not_member, charge_not_found, expense_not_found, invalid_name, member_not_found,
    no_participants, not_assigned, not_found, responsible_not_member, validation, DetalleDeCampo,
    ErrorDeDominio,
};

/// Un fallo de la maquinaria: no es una acción de la persona la que falla.
pub fn inesperado() -> ErrorDeDominio {
    ErrorDeDominio {
        code: "unexpected".to_string(),
        message: "Algo ha fallado. Vuelve a intentarlo.".to_string(),
        campos: None,
    }
}

#[cfg(test)]
mod pruebas {
    use super::*;

    /// El campo señalado: lleva el **nombre** del campo, nunca su valor.
    fn campo(nombre: &str) -> DetalleDeCampo {
        DetalleDeCampo {
            campo: nombre.to_string(),
            mensaje: "El campo no vale".to_string(),
        }
    }

    #[test]
    fn cada_error_del_catalogo_tiene_su_codigo_y_su_texto_literal() {
        // Los diez `code` de F1, con el texto literal del catálogo
        // (`docs/mapa/arquitectura.md` §3.3): el texto es el que la interfaz
        // enseña tal cual.
        assert_eq!(not_found().code, "not_found");
        assert_eq!(not_found().message, "Casa no encontrada");

        assert_eq!(member_not_found().code, "member_not_found");
        assert_eq!(
            member_not_found().message,
            "Esa persona no es miembro de la casa"
        );

        assert_eq!(expense_not_found().code, "expense_not_found");
        assert_eq!(expense_not_found().message, "Gasto no encontrado");

        assert_eq!(charge_not_found().code, "charge_not_found");
        assert_eq!(charge_not_found().message, "Cargo no encontrado");

        assert_eq!(validation(vec![]).code, "validation");
        assert_eq!(validation(vec![]).message, "Datos no válidos");

        assert_eq!(allocation_not_member(vec![]).code, "allocation_not_member");
        assert_eq!(
            allocation_not_member(vec![]).message,
            "En el reparto hay alguien que no es miembro de la casa"
        );

        assert_eq!(
            responsible_not_member(vec![]).code,
            "responsible_not_member"
        );
        assert_eq!(
            responsible_not_member(vec![]).message,
            "Entre los responsables hay alguien que no es miembro de la casa"
        );

        assert_eq!(no_participants().code, "no_participants");
        assert_eq!(
            no_participants().message,
            "No hay nadie en la casa entre quien repartir este cargo"
        );

        assert_eq!(not_assigned().code, "not_assigned");
        assert_eq!(
            not_assigned().message,
            "Solo los gastos asignados tienen reparto propio"
        );

        assert_eq!(invalid_name(vec![]).code, "invalid_name");
        assert_eq!(invalid_name(vec![]).message, "El nombre no vale");
    }

    #[test]
    fn los_errores_de_formulario_llevan_los_campos_y_los_demas_no() {
        // Los cuatro que son de un formulario llevan la lista de campos.
        assert_eq!(
            validation(vec![campo("nombre")]).campos,
            Some(vec![campo("nombre")])
        );
        assert_eq!(
            allocation_not_member(vec![campo("allocations")]).campos,
            Some(vec![campo("allocations")])
        );
        assert_eq!(
            responsible_not_member(vec![campo("responsibles")]).campos,
            Some(vec![campo("responsibles")])
        );
        assert_eq!(
            invalid_name(vec![campo("name")]).campos,
            Some(vec![campo("name")])
        );

        // Los otros seis no son de un formulario: no señalan campos.
        assert!(not_found().campos.is_none());
        assert!(member_not_found().campos.is_none());
        assert!(expense_not_found().campos.is_none());
        assert!(charge_not_found().campos.is_none());
        assert!(no_participants().campos.is_none());
        assert!(not_assigned().campos.is_none());
    }

    #[test]
    fn el_error_inesperado_es_de_la_maquinaria() {
        let error = inesperado();

        assert_eq!(error.code, "unexpected");
        assert_eq!(error.message, "Algo ha fallado. Vuelve a intentarlo.");
        assert!(error.campos.is_none());
    }
}
