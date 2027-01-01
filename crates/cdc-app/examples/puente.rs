//! El puente: el backend de verdad, para las pruebas de extremo a extremo.
//!
//! La app de Tauri habla con su backend por el **IPC de Tauri**. En el
//! navegador (que es donde corren las pruebas de extremo a extremo) no hay
//! IPC: este programa **es** el backend, y hace **exactamente lo mismo** que
//! la app: los mismos comandos (`cdc_app::con_comandos`), por el mismo camino
//! (`tauri::test::get_ipc_response`), con el mismo almacén en disco.
//!
//! Habla por la entrada y la salida estándar, **una línea JSON por mensaje**:
//!
//! - lo que llega: `{"perfil": "p1", "comando": "crear_casa", "args": {...}}`;
//! - lo que sale: `{"ok": true, "valor": ...}` o `{"ok": false, "error": {...}}`.
//!
//! Cada **perfil** es un almacén vacío en su propia carpeta: así una prueba no
//! ve lo que hizo otra. El perfil lo elige quien llama (el servidor de las
//! pruebas), por lo que el mismo puente atiende a varias a la vez.

use std::collections::HashMap;
use std::io::{BufRead, BufWriter, Write};
use std::path::PathBuf;

use cdc_app::comandos::EstadoApp;
use cdc_tapi::boot::arrancar;
use cdc_tapi::session::Session;
use serde_json::{json, Value};
use tauri::ipc::{CallbackFn, InvokeBody};
use tauri::test::{
    get_ipc_response, mock_builder, mock_context, noop_assets, MockRuntime, INVOKE_KEY,
};
use tauri::webview::InvokeRequest;
use tauri::WebviewWindow;

/// La variable de entorno que dice dónde están los almacenes de los perfiles.
const DIRECTORIO: &str = "CDC_PUENTE_DIR";

/// El nombre del fichero del almacén de un perfil.
const ALMACEN: &str = "almacen.sqlite";

/// Un perfil: su almacén (vacío) y la app que lo sirve.
///
/// La app es la de Tauri, con los **mismos** comandos y el mismo estado; el
/// webview es el que usa `tauri::test` para mandar las peticiones.
struct Perfil {
    webview: WebviewWindow<MockRuntime>,
}

/// El puente: los perfiles abiertos y dónde están sus almacenes.
struct Puente {
    directorio: PathBuf,
    perfiles: HashMap<String, Perfil>,
}

impl Puente {
    /// Un puente nuevo: los perfiles se abren cuando llegan.
    fn nuevo(directorio: PathBuf) -> Puente {
        Puente {
            directorio,
            perfiles: HashMap::new(),
        }
    }

    /// Ejecuta un comando y devuelve su respuesta (en JSON).
    fn ejecutar(&mut self, peticion: &Value) -> Value {
        let perfil = peticion
            .get("perfil")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();
        let comando = peticion
            .get("comando")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();
        let args = peticion.get("args").cloned().unwrap_or_else(|| json!({}));

        if !self.perfiles.contains_key(&perfil) {
            if let Err(error) = self.abrir_perfil(&perfil) {
                return json!({ "ok": false, "error": error });
            }
        }

        let webview = &self
            .perfiles
            .get(&perfil)
            .expect("el perfil está abierto")
            .webview;

        // La petición es **la misma** que la que manda la app: el comando, sus
        // argumentos y la clave de invocación.
        let peticion_ipc = InvokeRequest {
            cmd: comando,
            callback: CallbackFn(0),
            error: CallbackFn(1),
            url: "tauri://localhost".parse().expect("la url local es válida"),
            body: InvokeBody::Json(args),
            headers: Default::default(),
            invoke_key: INVOKE_KEY.to_string(),
        };

        match get_ipc_response(webview, peticion_ipc) {
            Ok(cuerpo) => {
                let valor = cuerpo.deserialize::<Value>().unwrap_or(Value::Null);
                json!({ "ok": true, "valor": valor })
            }
            Err(error) => json!({ "ok": false, "error": error_de_domino(&error) }),
        }
    }

    /// Abre el almacén de un perfil (vacío) y levanta la app que lo sirve.
    fn abrir_perfil(&mut self, perfil: &str) -> Result<(), Value> {
        let carpeta = self.directorio.join(nombre_de_carpeta(perfil));
        std::fs::create_dir_all(&carpeta).map_err(|_| fallo("no se pudo crear la carpeta"))?;

        // El almacén es el de verdad: el mismo `SqliteStore` que la app.
        let store = arrancar(&carpeta.join(ALMACEN)).map_err(
            |error| json!({ "code": error.code, "message": error.message, "campos": error.campos }),
        )?;

        let estado = EstadoApp {
            store: std::sync::Mutex::new(store),
            session: Session::nueva(ahora()),
        };

        let app = cdc_app::con_comandos(mock_builder())
            .manage(estado)
            .build(mock_context(noop_assets()))
            .map_err(|_| fallo("no se pudo levantar la app"))?;

        let webview = tauri::WebviewWindowBuilder::new(&app, "main", Default::default())
            .build()
            .map_err(|_| fallo("no se pudo abrir la ventana"))?;

        self.perfiles.insert(perfil.to_string(), Perfil { webview });
        Ok(())
    }
}

/// El error de un comando, tal como lo ve la interfaz: su `code`, su `message`
/// y sus campos.
///
/// Un fallo que no es del dominio (un argumento que no se entiende) se
/// devuelve con el `code` de la maquinaria y su mensaje.
fn error_de_domino(error: &Value) -> Value {
    match error {
        Value::Object(campos) if campos.contains_key("code") => error.clone(),
        otro => json!({
            "code": "unexpected",
            "message": otro.as_str().unwrap_or("Algo ha fallado. Vuelve a intentarlo."),
        }),
    }
}

/// Un fallo del puente (no del dominio).
fn fallo(mensaje: &str) -> Value {
    json!({ "code": "unexpected", "message": mensaje })
}

/// El nombre de la carpeta de un perfil: solo letras, números y guiones.
fn nombre_de_carpeta(perfil: &str) -> String {
    let limpio: String = perfil
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' || c == '_' {
                c
            } else {
                '_'
            }
        })
        .collect();
    if limpio.is_empty() {
        "perfil".to_string()
    } else {
        limpio
    }
}

/// El instante actual, en milisegundos desde 1970 (UTC).
///
/// El dominio **no** lee el reloj: lo inyecta el comando.
fn ahora() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|desde_epoch| desde_epoch.as_millis() as i64)
        .unwrap_or(0)
}

/// La carpeta donde están los almacenes de los perfiles.
fn directorio() -> PathBuf {
    match std::env::var(DIRECTORIO) {
        Ok(carpeta) => PathBuf::from(carpeta),
        Err(_) => std::env::temp_dir().join("cdc-puente"),
    }
}

fn main() {
    let mut puente = Puente::nuevo(directorio());
    let entrada = std::io::stdin();
    let salida = std::io::stdout();
    let mut escritor = BufWriter::new(salida.lock());

    for linea in entrada.lock().lines() {
        let linea = match linea {
            Ok(linea) => linea,
            Err(_) => break,
        };
        if linea.trim().is_empty() {
            continue;
        }

        let respuesta = match serde_json::from_str::<Value>(&linea) {
            Ok(peticion) => puente.ejecutar(&peticion),
            Err(_) => json!({ "ok": false, "error": fallo("la petición no se entiende") }),
        };

        if writeln!(escritor, "{}", respuesta).is_err() {
            break;
        }
        if escritor.flush().is_err() {
            break;
        }
    }
}
