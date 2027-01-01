//! La prueba del **grafo de dependencias**: el grafo de la fase no se invierte.
//!
//! Lee los `Cargo.toml` de los crates del espacio de trabajo y **falla** si
//! alguno depende de un crate que no puede (la tabla de abajo). Es la regla
//! de las pruebas del mapa (`docs/mapa/arquitectura.md` §6): un crate de una
//! fase posterior no se importa desde uno anterior.
//!
//! Las dependencias de **desarrollo** (las de las pruebas) no invierten el
//! grafo: solo pueden ser un crate que ya depende de este (el círculo de las
//! pruebas, que Cargo permite), y lo demás no.

use std::collections::BTreeSet;
use std::path::{Path, PathBuf};

/// El raíz del espacio de trabajo (el `Cargo.toml` de arriba).
fn raiz() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .and_then(Path::parent)
        .expect("el crate está en el espacio de trabajo")
        .to_path_buf()
}

/// Los crates del espacio de trabajo: los `members` del `Cargo.toml` de arriba.
fn crates() -> Vec<String> {
    let texto = std::fs::read_to_string(raiz().join("Cargo.toml")).expect("se lee el Cargo.toml");
    let inicio = texto
        .find("members")
        .expect("el espacio de trabajo tiene miembros");
    let lista = &texto[inicio..];
    let corchete = lista.find('[').expect("la lista de miembros está");
    let fin = lista[corchete..]
        .find(']')
        .expect("la lista de miembros está");
    lista[corchete + 1..corchete + fin]
        .lines()
        .map(|linea| linea.trim().trim_matches(',').trim_matches('"'))
        .filter(|linea| !linea.is_empty())
        .map(|linea| {
            linea
                .rsplit('/')
                .next()
                .expect("el miembro es una carpeta")
                .to_string()
        })
        .collect()
}

/// Las dependencias de un crate: las de producción y las de desarrollo.
///
/// Cada dependencia de camino (`path = "../cdc-X"`) es una dependencia de un
/// crate del espacio de trabajo.
fn dependencias(carpeta: &Path) -> (Vec<String>, Vec<String>) {
    let texto = std::fs::read_to_string(carpeta.join("Cargo.toml"))
        .expect("se lee el Cargo.toml del crate");
    let mut seccion = String::new();
    let mut produccion = Vec::new();
    let mut desarrollo = Vec::new();

    for linea in texto.lines() {
        let limpia = linea.trim();
        if limpia.starts_with('[') && limpia.ends_with(']') {
            seccion = limpia.trim_matches(['[', ']']).to_string();
            continue;
        }
        let Some(crate_) = valor_de_ruta(limpia) else {
            continue;
        };
        match seccion.as_str() {
            "dependencies" | "build-dependencies" => produccion.push(crate_),
            "dev-dependencies" => desarrollo.push(crate_),
            _ => {}
        }
    }

    (produccion, desarrollo)
}

/// El crate de una dependencia de camino: el último trozo de `path = "..."`.
fn valor_de_ruta(linea: &str) -> Option<String> {
    let mut resto = linea;
    while let Some(posicion) = resto.find("path") {
        let despues = &resto[posicion + "path".len()..];
        resto = despues;
        let Some(tras_igual) = despues.trim_start().strip_prefix('=') else {
            continue;
        };
        let Some(valor) = tras_igual.trim().strip_prefix('"') else {
            continue;
        };
        let Some(fin) = valor.find('"') else {
            continue;
        };
        let camino = &valor[..fin];
        return camino
            .rsplit('/')
            .next()
            .filter(|nombre| !nombre.is_empty())
            .map(|nombre| nombre.to_string());
    }
    None
}

/// Lo que cada crate **puede** depender.
///
/// `cdc-tapi` y `cdc-app` pueden usar todos los crates menos la app misma
/// (los que existen en la fase); los demás, solo los de su tabla.
fn permitidos(crate_: &str, crates: &BTreeSet<String>) -> Option<BTreeSet<String>> {
    let de = |nombres: &[&str]| -> BTreeSet<String> {
        nombres.iter().map(|nombre| nombre.to_string()).collect()
    };
    match crate_ {
        "cdc-domain" => Some(de(&[])),
        "cdc-calc" => Some(de(&["cdc-domain"])),
        "cdc-crypto" => Some(de(&["cdc-domain"])),
        "cdc-store" => Some(de(&["cdc-domain", "cdc-crypto"])),
        "cdc-sync" => Some(de(&["cdc-domain", "cdc-crypto", "cdc-store"])),
        "cdc-tapi" | "cdc-app" => Some(
            crates
                .iter()
                .filter(|nombre| nombre.as_str() != "cdc-app")
                .cloned()
                .collect(),
        ),
        "cdc-fixtures" => Some(de(&["cdc-domain", "cdc-calc", "cdc-store", "cdc-crypto"])),
        _ => None,
    }
}

/// La prueba: el grafo de dependencias de la fase, tal como está.
#[test]
fn el_grafo_de_dependencias_no_se_invierte() {
    let crates = crates();
    let conjunto: BTreeSet<String> = crates.iter().cloned().collect();
    let mut fallos: Vec<String> = Vec::new();

    for nombre in &crates {
        let carpeta = raiz().join("crates").join(nombre);
        let Some(permitidos) = permitidos(nombre, &conjunto) else {
            fallos.push(format!(
                "{nombre}: el crate no está en la tabla de la prueba (su tabla hay que decidirla)"
            ));
            continue;
        };

        let (produccion, desarrollo) = dependencias(&carpeta);

        for dependencia in produccion {
            if !permitidos.contains(&dependencia) {
                fallos.push(format!(
                    "{nombre} depende de {dependencia} y no puede: el grafo está invertido"
                ));
            }
        }

        // Las de desarrollo: o están permitidas, o el crate del que se
        // depende ya depende de este (el círculo de las pruebas).
        for dependencia in desarrollo {
            if permitidos.contains(&dependencia) {
                continue;
            }
            let carpeta_de = raiz().join("crates").join(&dependencia);
            let (produccion_de_dependencia, _) = dependencias(&carpeta_de);
            if produccion_de_dependencia.iter().any(|otro| otro == nombre) {
                continue;
            }
            fallos.push(format!(
                "{nombre} (desarrollo) depende de {dependencia} y no puede: el grafo está invertido"
            ));
        }
    }

    assert!(
        fallos.is_empty(),
        "el grafo de dependencias está invertido:\n{}",
        fallos.join("\n")
    );
}
