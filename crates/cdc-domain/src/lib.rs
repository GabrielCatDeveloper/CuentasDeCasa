//! El dominio puro de CuentasDeCasa: el dinero, el periodo, el reparto por
//! pesos, los ids y los códigos de error.
//!
//! `cdc-domain` no depende de nadie: no lee el reloj, no toca el disco y no sabe
//! de HTTP.

pub mod error;
pub mod ids;
pub mod money;
pub mod period;
pub mod split;
