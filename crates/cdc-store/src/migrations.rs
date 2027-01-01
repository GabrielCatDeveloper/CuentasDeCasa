//! Las migraciones: el mecanismo.
//!
//! En F1 **solo hay la versión 1**, así que la lista de migraciones está
//! **vacía**: no hay versión anterior a la 1. Lo que sí existe es el
//! **mecanismo**: `aplicar_migraciones` va migración por migración, cada una
//! **en su propia transacción** (la transacción la hace quien llama, que es el
//! almacén), y si una falla, **el `user_version` no avanza**.

/// Una migración: de una versión a otra.
pub struct Migracion {
    pub desde: u32,
    pub hasta: u32,
    /// Aplica la migración. Si devuelve `Err`, **no se cambia nada**.
    pub aplicar: fn(&mut dyn std::any::Any) -> Result<(), String>,
}

/// Las migraciones, **en orden**. En F1 solo hay la versión 1: **la lista
/// está vacía**.
pub fn migraciones() -> &'static [Migracion] {
    &[]
}

/// Aplica las migraciones que falten, **en orden**.
///
/// Las migraciones van **una por versión del esquema**: solo se aplica la
/// que va desde la versión en la que está el almacén. Una migración que no
/// encaja en la versión actual **no se aplica**.
///
/// Si una migración falla, **no se cambia nada**: el `user_version` no avanza.
///
/// La transacción de cada migración es de quien llama (`aplicar`): una
/// migración, una transacción. Si `aplicar` devuelve `Err`, la transacción se
/// deshace y el `user_version` se queda donde estaba.
pub fn aplicar_migraciones(
    user_version: &mut u32,
    migraciones: &[Migracion],
    aplicar: &mut dyn FnMut(&Migracion) -> Result<(), String>,
) -> Result<(), String> {
    loop {
        // La migración que va desde la versión en la que está el almacén: las
        // migraciones van en orden, una por versión del esquema.
        let siguiente = migraciones.iter().find(|migracion| {
            migracion.desde == *user_version && migracion.hasta > migracion.desde
        });

        let migracion = match siguiente {
            Some(migracion) => migracion,
            // No queda ninguna migración que encaje: el almacén está al día.
            None => return Ok(()),
        };

        // Si la migración falla, se sale aquí: el `user_version` no avanza.
        aplicar(migracion)?;

        *user_version = migracion.hasta;
    }
}
