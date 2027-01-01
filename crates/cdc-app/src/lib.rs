//! La app de Tauri: el esqueleto, los comandos y el arranque.
//!
//! Aquí solo está el **envoltorio**: la lógica de los comandos vive en
//! `cdc-tapi`, que no depende de Tauri.

pub mod comandos;

use tauri::Manager;

/// El armazón de la app con **sus** comandos.
///
/// Lo usan `run` (la app de verdad) y el puente de las pruebas de extremo a
/// extremo (`examples/puente.rs`): la lista de comandos está **aquí**, en un
/// solo sitio, y los dos caminos son el mismo.
pub fn con_comandos<R: tauri::Runtime>(builder: tauri::Builder<R>) -> tauri::Builder<R> {
    builder.invoke_handler(tauri::generate_handler![
        comandos::crear_casa,
        comandos::listar_casas,
        comandos::obtener_casa,
        comandos::renombrar_casa,
        comandos::cambiar_reparto_casa,
        comandos::cambiar_porcentajes_casa,
        comandos::listar_miembros,
        comandos::añadir_miembro,
        comandos::actualizar_miembro,
        comandos::cambiar_participacion,
        comandos::quitar_miembro,
        comandos::listar_gastos,
        comandos::obtener_gasto,
        comandos::crear_gasto,
        comandos::actualizar_gasto,
        comandos::cambiar_reparto_gasto,
        comandos::dejar_gasto,
        comandos::quitar_gasto,
        comandos::listar_cargos,
        comandos::obtener_cargo,
        comandos::reparto_del_mes,
        comandos::acciones_disponibles,
    ])
}

/// Arranca la app de Tauri.
pub fn run() {
    con_comandos(tauri::Builder::default())
        .setup(|app| {
            // El estado (el almacén abierto y la sesión) lo tiene Tauri.
            app.manage(comandos::abrir_estado(app.handle())?);
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("no se pudo arrancar la app");
}
