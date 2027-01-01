//! Los permisos de la app y su CSP: la prueba los **lee** de los ficheros.
//!
//! Es el requisito de seguridad **F1-R6** (los permisos de Tauri son
//! **mínimos**) y el **F1-R7** (la CSP está puesta y es restrictiva).

use std::fs;
use std::path::{Path, PathBuf};

use serde_json::Value;

/// Los plugins que la app **no** usa: en F1 no hay ninguno.
const PLUGINS_PROHIBIDOS: [&str; 9] = [
    "shell",
    "process",
    "http",
    "sql",
    "store",
    "os",
    "protocol",
    "notification",
    "clipboard",
];

/// Los veintidós comandos de F1 y el permiso que los concede.
///
/// El permiso de Tauri es el nombre del comando con los guiones bajos
/// cambiados por guiones, y `allow-` delante. **La excepción es
/// `añadir_miembro`**: los identificadores de Tauri solo admiten ASCII, así que
/// su permiso es `allow-anadir-miembro` (el fichero
/// `permissions/anadir-miembro.toml`).
const COMANDOS: [(&str, &str); 22] = [
    ("crear_casa", "allow-crear-casa"),
    ("listar_casas", "allow-listar-casas"),
    ("obtener_casa", "allow-obtener-casa"),
    ("renombrar_casa", "allow-renombrar-casa"),
    ("cambiar_reparto_casa", "allow-cambiar-reparto-casa"),
    ("cambiar_porcentajes_casa", "allow-cambiar-porcentajes-casa"),
    ("listar_miembros", "allow-listar-miembros"),
    ("añadir_miembro", "allow-anadir-miembro"),
    ("actualizar_miembro", "allow-actualizar-miembro"),
    ("cambiar_participacion", "allow-cambiar-participacion"),
    ("quitar_miembro", "allow-quitar-miembro"),
    ("listar_gastos", "allow-listar-gastos"),
    ("obtener_gasto", "allow-obtener-gasto"),
    ("crear_gasto", "allow-crear-gasto"),
    ("actualizar_gasto", "allow-actualizar-gasto"),
    ("cambiar_reparto_gasto", "allow-cambiar-reparto-gasto"),
    ("dejar_gasto", "allow-dejar-gasto"),
    ("quitar_gasto", "allow-quitar-gasto"),
    ("listar_cargos", "allow-listar-cargos"),
    ("obtener_cargo", "allow-obtener-cargo"),
    ("reparto_del_mes", "allow-reparto-del-mes"),
    ("acciones_disponibles", "allow-acciones-disponibles"),
];

/// La carpeta de la app: la de este crate (`CARGO_MANIFEST_DIR`).
fn carpeta() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).to_path_buf()
}

/// El texto de un fichero de la app.
fn leer(ruta: &str) -> String {
    let camino = carpeta().join(ruta);
    fs::read_to_string(&camino).unwrap_or_else(|error| {
        panic!("no se pudo leer {}: {error}", camino.display());
    })
}

/// La configuración de la app, ya leída.
fn configuracion() -> Value {
    serde_json::from_str(&leer("tauri.conf.json")).expect("la configuración de la app se lee")
}

/// La lista de permisos de la capability, ya leída.
fn permisos_de_la_capability() -> Vec<String> {
    let texto = leer("capabilities/default.json");
    let capacidades: Value =
        serde_json::from_str(&texto).expect("las capabilities de la app se leen");

    capacidades["permissions"]
        .as_array()
        .expect("las capabilities tienen su lista de permisos")
        .iter()
        .map(|entrada| {
            entrada
                .as_str()
                .expect("cada permiso de la lista es su identificador")
                .to_string()
        })
        .collect()
}

/// El valor de una directiva de la CSP.
fn directiva(csp: &str, nombre: &str) -> String {
    csp.split(';')
        .map(str::trim)
        .find_map(|parte| {
            let (clave, valor) = parte.split_once(' ')?;
            if clave == nombre {
                Some(valor.trim().to_string())
            } else {
                None
            }
        })
        .unwrap_or_default()
}

#[test]
fn las_capabilities_no_conceden_los_plugins_que_la_app_no_usa() {
    let texto = leer("capabilities/default.json");
    let permisos = permisos_de_la_capability();

    for permiso in &permisos {
        for plugin in PLUGINS_PROHIBIDOS {
            // El plugin es el prefijo del permiso (`shell:allow-open`).
            let prefijo = permiso.split_once(':').map(|(plugin, _)| plugin);
            assert!(
                prefijo != Some(plugin),
                "las capabilities conceden el plugin `{plugin}`: {permiso}"
            );

            // Y el plugin no sale en ninguna otra forma en el fichero.
            assert!(
                !texto.contains(&format!("\"{plugin}:")),
                "las capabilities mencionan el plugin `{plugin}`: {texto}"
            );
        }
    }
}

#[test]
fn las_capabilities_no_conceden_los_permisos_por_defecto_de_tauri() {
    // La lista es **explícita**: `core:default` arrastra `core:webview:default`
    // (con `allow-internal-toggle-devtools`) y 28 permisos de ventana
    // (`docs/mapa/seguridad.md` §6.2).
    for permiso in permisos_de_la_capability() {
        assert!(
            !permiso.ends_with(":default"),
            "las capabilities conceden el permiso por defecto `{permiso}`: la lista tiene que ser explícita"
        );
    }
}

#[test]
fn las_capabilities_conceden_los_veintidos_comandos() {
    let permisos = permisos_de_la_capability();

    for (comando, permiso) in COMANDOS {
        assert!(
            permisos.iter().any(|concedido| concedido == permiso),
            "las capabilities no conceden el permiso `{permiso}` del comando `{comando}`"
        );
    }
}

#[test]
fn la_csp_esta_puesta_y_es_restrictiva() {
    let configuracion = configuracion();

    let csp = configuracion["app"]["security"]["csp"]
        .as_str()
        .expect("la CSP está puesta (si no, no hay CSP)");

    assert!(
        csp.contains("default-src 'self'"),
        "la CSP no tiene `default-src 'self'`: {csp}"
    );

    // El `script-src` sin `data:`, sin `blob:` y sin `unsafe-eval`.
    let scripts = directiva(csp, "script-src");
    assert!(
        !scripts.contains("data:"),
        "el `script-src` de la CSP tiene `data:`: {csp}"
    );
    assert!(
        !scripts.contains("blob:"),
        "el `script-src` de la CSP tiene `blob:`: {csp}"
    );
    assert!(
        !scripts.contains("unsafe-eval"),
        "el `script-src` de la CSP tiene `unsafe-eval`: {csp}"
    );

    // El `connect-src` con lo que necesita el IPC.
    let conexiones = directiva(csp, "connect-src");
    assert!(
        conexiones.contains("ipc:"),
        "el `connect-src` de la CSP no tiene `ipc:`: {csp}"
    );
    assert!(
        conexiones.contains("http://ipc.localhost"),
        "el `connect-src` de la CSP no tiene `http://ipc.localhost`: {csp}"
    );
}

#[test]
fn la_configuracion_no_desactiva_la_proteccion_de_tauri() {
    let texto = leer("tauri.conf.json");

    assert!(
        !texto.contains("dangerousDisableAssetCspModification"),
        "la configuración desactiva la protección de la CSP de Tauri: {texto}"
    );

    // El `appDirectoriesOverride` no puede ser `"./"`: con él, `fs:default`
    // deja escribir junto al ejecutable (una DLL en Windows es ejecución de
    // código).
    let configuracion = configuracion();
    let override_ = &configuracion["app"]["appDirectoriesOverride"];
    if !override_.is_null() {
        if let Some(raiz) = override_.as_str() {
            assert!(
                raiz != "./",
                "el `appDirectoriesOverride` de la configuración es `\"./\"`: {texto}"
            );
        } else {
            for (nombre, ruta) in override_
                .as_object()
                .expect("el override es un texto o un objeto")
            {
                if let Some(raiz) = ruta.as_str() {
                    assert!(
                        raiz != "./",
                        "el `appDirectoriesOverride.{nombre}` de la configuración es `\"./\"`: {texto}"
                    );
                }
            }
        }
    }
}

#[test]
fn el_manifiesto_declara_los_veintidos_comandos() {
    let texto = leer("build.rs");

    for (comando, _) in COMANDOS {
        assert!(
            texto.contains(&format!("\"{comando}\"")),
            "el manifiesto de Tauri no declara el comando `{comando}`"
        );
    }
}
