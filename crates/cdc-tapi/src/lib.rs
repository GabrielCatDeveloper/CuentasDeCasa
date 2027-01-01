//! La capa de comandos: lo que **todos** los comandos necesitan.
//!
//! Aquí vive lo que no es de un comando en concreto: el error que cruza la
//! interfaz ([`errors`]), los tipos que cruzan ([`tipos`]), la sesión
//! ([`session`]) y el arranque ([`boot`]).
//!
//! Los veintidós comandos de F1 llegan en las tareas siguientes: aquí solo
//! está la base.

pub mod boot;
pub mod commands;
pub mod errors;
pub mod session;
pub mod tipos;
