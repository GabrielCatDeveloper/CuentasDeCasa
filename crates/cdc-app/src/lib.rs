//! La app de Tauri: el esqueleto, los comandos y el arranque.
//!
//! Aquí solo está el **envoltorio**: la lógica de los comandos vive en
//! `cdc-tapi`, que no depende de Tauri.

pub mod comandos;

use tauri::Manager;

/// Arranca la app de Tauri.
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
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
        .setup(|app| {
            // El estado (el almacén abierto y la sesión) lo tiene Tauri.
            app.manage(comandos::abrir_estado(app.handle())?);
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("no se pudo arrancar la app");
}
