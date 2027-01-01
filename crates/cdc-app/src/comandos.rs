//! Los comandos de Tauri: cada uno envuelve un comando de `cdc-tapi`.
//!
//! La envoltura **no decide nada**: solo pasa los datos y devuelve el
//! `Result` tal cual (el `Ok` con el dato, o el `Err` con el
//! `ErrorDeDominio`).
//!
//! El `#[tauri::command]` va aquí, en `cdc-app`: el crate `cdc-tapi` **no**
//! depende de Tauri (los comandos son funciones normales; la envoltura las
//! expone).

use std::sync::Mutex;

use cdc_tapi::commands::expenses::NuevoGasto;
use cdc_tapi::commands::{charges, expenses, houses, members, Contexto};
use cdc_tapi::errors::ErrorDeDominio;
use cdc_tapi::session::Session;
use cdc_tapi::tipos::{AccionDisponible, Cargo, Casa, Gasto, Miembro, RepartoDelMes};
use tauri::Manager;

/// El estado de la app (el almacén abierto y la sesión).
///
/// Lo tiene Tauri: `tauri::State<EstadoApp>`.
pub struct EstadoApp {
    /// El almacén, con su cerrojo: los comandos **escriben** en él y
    /// `tauri::State` solo deja leer (no tiene `DerefMut`).
    pub store: Mutex<cdc_store::sqlite::SqliteStore>,
    pub session: Session,
}

/// Una fila de porcentajes: `{personId, percent}`.
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PorcentajeDeEntrada {
    person_id: String,
    percent: i64,
}

/// Un reparto por pesos: `{personId, weight}`.
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RepartoDeEntrada {
    person_id: String,
    weight: i64,
}

/// Un responsable: `{personId, name?}`.
///
/// El `status` lo pone el **gasto** al crearse (`pending`): no entra.
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResponsableDeEntrada {
    person_id: String,
    name: Option<String>,
}

/// El gasto que entra: los campos del gasto **que se escriben**.
///
/// El importe entra **como texto tecleado**: lo parsea `cdc-domain::money`.
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GastoDeEntrada {
    expense_id: Option<String>,
    category: String,
    name: String,
    importe: String,
    frequency: String,
    start_period: String,
    allocations: Option<Vec<RepartoDeEntrada>>,
    responsibles: Option<Vec<ResponsableDeEntrada>>,
    estimate_min: Option<String>,
    estimate_max: Option<String>,
    split: Option<String>,
}

impl GastoDeEntrada {
    /// El gasto que espera `cdc-tapi`.
    fn nuevo_gasto(&self) -> NuevoGasto {
        NuevoGasto {
            expense_id: self.expense_id.clone(),
            category: self.category.clone(),
            name: self.name.clone(),
            importe: self.importe.clone(),
            frequency: self.frequency.clone(),
            start_period: self.start_period.clone(),
            allocations: self.allocations.as_ref().map(|filas| {
                filas
                    .iter()
                    .map(|fila| (fila.person_id.clone(), fila.weight))
                    .collect()
            }),
            responsibles: self.responsibles.as_ref().map(|filas| {
                filas
                    .iter()
                    .map(|fila| (fila.person_id.clone(), fila.name.clone()))
                    .collect()
            }),
            estimate_min: self.estimate_min.clone(),
            estimate_max: self.estimate_max.clone(),
            split: self.split.clone(),
        }
    }
}

/// Abre el almacén de la app y prepara el estado.
///
/// El almacén va en la **carpeta de datos de la app**: nunca junto al
/// ejecutable (requisito de seguridad F1-R6).
pub(crate) fn abrir_estado(
    app: &tauri::AppHandle,
) -> Result<EstadoApp, Box<dyn std::error::Error>> {
    let carpeta = app.path().app_data_dir()?;
    std::fs::create_dir_all(&carpeta)?;

    let store = cdc_tapi::boot::arrancar(&carpeta.join("almacen.sqlite")).map_err(
        |error| -> Box<dyn std::error::Error> { Box::new(std::io::Error::other(error.message)) },
    )?;

    Ok(EstadoApp {
        store: Mutex::new(store),
        session: Session::nueva(ahora()),
    })
}

/// El instante actual, en milisegundos desde 1970 (UTC).
///
/// El dominio **no lee el reloj**: el `now` lo inyecta el comando.
fn ahora() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|desde_epoch| desde_epoch.as_millis() as i64)
        .unwrap_or(0)
}

/// Ejecuta un comando de `cdc-tapi` con el contexto de la app.
///
/// El contexto lleva el almacén, la sesión y el instante.
fn con_contexto<T>(
    estado: &EstadoApp,
    comando: impl FnOnce(&mut Contexto<'_>) -> Result<T, ErrorDeDominio>,
) -> Result<T, ErrorDeDominio> {
    let mut store = estado
        .store
        .lock()
        .unwrap_or_else(|error| error.into_inner());

    let mut ctx = Contexto {
        store: &mut *store,
        session: estado.session.clone(),
        now: ahora(),
    };

    comando(&mut ctx)
}

/// Crea la casa y su libro.
#[tauri::command(rename_all = "snake_case")]
pub fn crear_casa(
    estado: tauri::State<'_, EstadoApp>,
    name: String,
) -> Result<Casa, ErrorDeDominio> {
    con_contexto(&estado, |ctx| houses::crear_casa(ctx, &name))
}

/// Las casas de este dispositivo.
#[tauri::command(rename_all = "snake_case")]
pub fn listar_casas(estado: tauri::State<'_, EstadoApp>) -> Result<Vec<Casa>, ErrorDeDominio> {
    con_contexto(&estado, houses::listar_casas)
}

/// Una casa.
#[tauri::command(rename_all = "snake_case")]
pub fn obtener_casa(
    estado: tauri::State<'_, EstadoApp>,
    house_id: String,
) -> Result<Casa, ErrorDeDominio> {
    con_contexto(&estado, |ctx| houses::obtener_casa(ctx, &house_id))
}

/// Cambia el nombre de la casa.
#[tauri::command(rename_all = "snake_case")]
pub fn renombrar_casa(
    estado: tauri::State<'_, EstadoApp>,
    house_id: String,
    name: String,
) -> Result<Casa, ErrorDeDominio> {
    con_contexto(&estado, |ctx| houses::renombrar_casa(ctx, &house_id, &name))
}

/// Cambia el modo de reparto de los gastos fijos y de los variables.
#[tauri::command(rename_all = "snake_case")]
pub fn cambiar_reparto_casa(
    estado: tauri::State<'_, EstadoApp>,
    house_id: String,
    fixed_split: Option<String>,
    variable_split: Option<String>,
) -> Result<Casa, ErrorDeDominio> {
    con_contexto(&estado, |ctx| {
        houses::cambiar_reparto_casa(ctx, &house_id, fixed_split, variable_split)
    })
}

/// Pone los porcentajes de la casa (o los quita: a partes iguales).
#[tauri::command(rename_all = "snake_case")]
pub fn cambiar_porcentajes_casa(
    estado: tauri::State<'_, EstadoApp>,
    house_id: String,
    shares: Option<Vec<PorcentajeDeEntrada>>,
) -> Result<Casa, ErrorDeDominio> {
    let shares = shares.map(|filas| {
        filas
            .into_iter()
            .map(|fila| (fila.person_id, fila.percent))
            .collect()
    });

    con_contexto(&estado, |ctx| {
        houses::cambiar_porcentajes_casa(ctx, &house_id, shares)
    })
}

/// Las personas de una casa.
#[tauri::command(rename_all = "snake_case")]
pub fn listar_miembros(
    estado: tauri::State<'_, EstadoApp>,
    house_id: String,
) -> Result<Vec<Miembro>, ErrorDeDominio> {
    con_contexto(&estado, |ctx| members::listar_miembros(ctx, &house_id))
}

/// Añade una persona a la casa.
#[tauri::command(rename_all = "snake_case")]
pub fn añadir_miembro(
    estado: tauri::State<'_, EstadoApp>,
    house_id: String,
    name: String,
) -> Result<Miembro, ErrorDeDominio> {
    con_contexto(&estado, |ctx| {
        members::añadir_miembro(ctx, &house_id, &name)
    })
}

/// Cambia el nombre de una persona.
#[tauri::command(rename_all = "snake_case")]
pub fn actualizar_miembro(
    estado: tauri::State<'_, EstadoApp>,
    house_id: String,
    person_id: String,
    name: String,
) -> Result<Miembro, ErrorDeDominio> {
    con_contexto(&estado, |ctx| {
        members::actualizar_miembro(ctx, &house_id, &person_id, &name)
    })
}

/// Cambia si una persona participa en el reparto.
#[tauri::command(rename_all = "snake_case")]
pub fn cambiar_participacion(
    estado: tauri::State<'_, EstadoApp>,
    house_id: String,
    person_id: String,
    participates: bool,
) -> Result<Miembro, ErrorDeDominio> {
    con_contexto(&estado, |ctx| {
        members::cambiar_participacion(ctx, &house_id, &person_id, participates)
    })
}

/// Quita a la persona de la casa (su historial no se borra).
#[tauri::command(rename_all = "snake_case")]
pub fn quitar_miembro(
    estado: tauri::State<'_, EstadoApp>,
    house_id: String,
    person_id: String,
) -> Result<(), ErrorDeDominio> {
    con_contexto(&estado, |ctx| {
        members::quitar_miembro(ctx, &house_id, &person_id)
    })
}

/// Los gastos de una casa.
#[tauri::command(rename_all = "snake_case")]
pub fn listar_gastos(
    estado: tauri::State<'_, EstadoApp>,
    house_id: String,
    categoria: Option<String>,
    activo: Option<bool>,
) -> Result<Vec<Gasto>, ErrorDeDominio> {
    con_contexto(&estado, |ctx| {
        expenses::listar_gastos(ctx, &house_id, categoria, activo)
    })
}

/// Un gasto.
#[tauri::command(rename_all = "snake_case")]
pub fn obtener_gasto(
    estado: tauri::State<'_, EstadoApp>,
    house_id: String,
    expense_id: String,
) -> Result<Gasto, ErrorDeDominio> {
    con_contexto(&estado, |ctx| {
        expenses::obtener_gasto(ctx, &house_id, &expense_id)
    })
}

/// Crea un gasto.
#[tauri::command(rename_all = "snake_case")]
pub fn crear_gasto(
    estado: tauri::State<'_, EstadoApp>,
    house_id: String,
    gasto: GastoDeEntrada,
) -> Result<Gasto, ErrorDeDominio> {
    let gasto = gasto.nuevo_gasto();

    con_contexto(&estado, |ctx| expenses::crear_gasto(ctx, &house_id, &gasto))
}

/// Cambia un gasto.
#[tauri::command(rename_all = "snake_case")]
pub fn actualizar_gasto(
    estado: tauri::State<'_, EstadoApp>,
    house_id: String,
    expense_id: String,
    gasto: GastoDeEntrada,
) -> Result<Gasto, ErrorDeDominio> {
    let gasto = gasto.nuevo_gasto();

    con_contexto(&estado, |ctx| {
        expenses::actualizar_gasto(ctx, &house_id, &expense_id, &gasto)
    })
}

/// Cambia el reparto por pesos de un gasto.
#[tauri::command(rename_all = "snake_case")]
pub fn cambiar_reparto_gasto(
    estado: tauri::State<'_, EstadoApp>,
    house_id: String,
    expense_id: String,
    allocations: Vec<RepartoDeEntrada>,
) -> Result<Gasto, ErrorDeDominio> {
    let allocations = allocations
        .into_iter()
        .map(|fila| (fila.person_id, fila.weight))
        .collect();

    con_contexto(&estado, |ctx| {
        expenses::cambiar_reparto_gasto(ctx, &house_id, &expense_id, allocations)
    })
}

/// Deja de prever el gasto.
#[tauri::command(rename_all = "snake_case")]
pub fn dejar_gasto(
    estado: tauri::State<'_, EstadoApp>,
    house_id: String,
    expense_id: String,
) -> Result<Gasto, ErrorDeDominio> {
    con_contexto(&estado, |ctx| {
        expenses::dejar_gasto(ctx, &house_id, &expense_id)
    })
}

/// Saca el gasto del catálogo.
#[tauri::command(rename_all = "snake_case")]
pub fn quitar_gasto(
    estado: tauri::State<'_, EstadoApp>,
    house_id: String,
    expense_id: String,
) -> Result<(), ErrorDeDominio> {
    con_contexto(&estado, |ctx| {
        expenses::quitar_gasto(ctx, &house_id, &expense_id)
    })
}

/// Los cargos de un mes.
#[tauri::command(rename_all = "snake_case")]
pub fn listar_cargos(
    estado: tauri::State<'_, EstadoApp>,
    house_id: String,
    period: String,
) -> Result<Vec<Cargo>, ErrorDeDominio> {
    con_contexto(&estado, |ctx| {
        charges::listar_cargos(ctx, &house_id, &period)
    })
}

/// Un cargo.
#[tauri::command(rename_all = "snake_case")]
pub fn obtener_cargo(
    estado: tauri::State<'_, EstadoApp>,
    house_id: String,
    charge_id: String,
) -> Result<Cargo, ErrorDeDominio> {
    con_contexto(&estado, |ctx| {
        charges::obtener_cargo(ctx, &house_id, &charge_id)
    })
}

/// Lo que le toca a cada persona en un mes.
#[tauri::command(rename_all = "snake_case")]
pub fn reparto_del_mes(
    estado: tauri::State<'_, EstadoApp>,
    house_id: String,
    period: String,
) -> Result<RepartoDelMes, ErrorDeDominio> {
    con_contexto(&estado, |ctx| {
        charges::reparto_del_mes(ctx, &house_id, &period)
    })
}

/// Qué se puede hacer con una cosa de la casa y qué no.
#[tauri::command(rename_all = "snake_case")]
pub fn acciones_disponibles(
    estado: tauri::State<'_, EstadoApp>,
    house_id: String,
    objeto: String,
    accion: String,
) -> Result<Vec<AccionDisponible>, ErrorDeDominio> {
    con_contexto(&estado, |ctx| {
        charges::acciones_disponibles(ctx, &house_id, &objeto, &accion)
    })
}
