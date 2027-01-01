//! El script que genera el almacén congelado de la versión 1.
//!
//! Se ejecuta con `cargo run -p cdc-fixtures --bin generar` y escribe el
//! almacén en `crates/cdc-fixtures/fixtures/v1.0.0.almacen`.
//!
//! El fichero que se guarda en el repositorio es **el resultado** de este
//! script: si el formato del almacén cambia, el script se cambia y el almacén
//! **se vuelve a generar**.

fn main() {
    let ruta = cdc_fixtures::ruta();
    cdc_fixtures::generar::generar(&ruta).expect("el almacén congelado se genera");
    println!("el almacén congelado está en {}", ruta.display());
}
