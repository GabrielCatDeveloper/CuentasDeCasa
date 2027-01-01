//! El manifiesto de Tauri: **qué** comandos de la app quedan expuestos.
//!
//! Por defecto, Tauri deja que la interfaz llame a **todos** los comandos
//! registrados (requisito de seguridad F1-R6). Con el manifiesto de la app
//! (`AppManifest::commands`) se declaran **uno a uno** los veintidós de F1:
//! los que no están en la lista, la interfaz no los puede llamar.

fn main() {
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&[
            // Los 22 comandos de F1, con su nombre literal.
            "crear_casa",
            "listar_casas",
            "obtener_casa",
            "renombrar_casa",
            "cambiar_reparto_casa",
            "cambiar_porcentajes_casa",
            "listar_miembros",
            "añadir_miembro",
            "actualizar_miembro",
            "cambiar_participacion",
            "quitar_miembro",
            "listar_gastos",
            "obtener_gasto",
            "crear_gasto",
            "actualizar_gasto",
            "cambiar_reparto_gasto",
            "dejar_gasto",
            "quitar_gasto",
            "listar_cargos",
            "obtener_cargo",
            "reparto_del_mes",
            "acciones_disponibles",
        ]),
    ))
    .expect("no se pudo generar el manifiesto de Tauri");
}
