//! Los comandos de los gastos.
//!
//! Los siete de `docs/uml/F1/backend.md` §3.2 (filas 12 a 18): listar los
//! gastos, obtener uno, crear uno, cambiarlo, cambiar su reparto por pesos,
//! dejar de preverlo y sacarlo del catálogo.
//!
//! **El importe entra como texto y sale como `Importe`** (duda **F1-D30**):
//! la interfaz manda **el texto tecleado** y el parseo lo hace
//! `cdc_domain::money`. Aquí ningún importe entra en céntimos.
//!
//! **El reparto por pesos no existe en F1** (D-L): `cambiar_reparto_gasto`
//! siempre devuelve `not_assigned` y no escribe nada.

use cdc_calc::fold_expenses::{plegar_expenses, CatalogoGastos};
use cdc_domain::book::Book;
use cdc_domain::event::{BookId, Event};
use cdc_domain::expense::{
    validar_allocations, validar_categoria, validar_frecuencia, validar_importe, validar_nombre,
    validar_periodo, validar_rango, validar_responsables, Allocation, Categoria, ErrorDeGasto,
    EstadoResponsable, FrecuenciaGasto, Gasto as GastoDelDominio, ModoRepartoGasto,
    ModoResponsable, Responsable as ResponsableDelDominio,
};
use cdc_domain::house::Casa as CasaDelDominio;
use cdc_domain::money;
use uuid::Uuid;

use crate::commands::{campo, escribir, existe, libro_de_la_casa, Contexto};
use crate::errors::{
    allocation_not_member, expense_not_found, inesperado, invalid_name, not_assigned, not_found,
    responsible_not_member, validation, ErrorDeDominio,
};
use crate::tipos::{Gasto, RepartoItem, Responsable};

/// Los campos del gasto **que se escriben**.
///
/// El importe entra como **el texto tecleado**: lo parsea `money`.
/// **No** lleva `responsible_mode`: lo deriva el plegado.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct NuevoGasto {
    /// El id del gasto. `None` en `crear_gasto` (lo genera el comando);
    /// en `actualizar_gasto` es el del gasto que se cambia.
    pub expense_id: Option<String>,
    /// La categoría: "fixed" | "variable".
    pub category: String,
    /// El nombre del gasto. Solo tiene que **no estar vacío**.
    pub name: String,
    /// El importe, **como texto tecleado**.
    pub importe: String,
    /// La frecuencia: "monthly" | "bimonthly" | "quarterly" | "semiannual" |
    /// "yearly" | "once".
    pub frequency: String,
    /// El mes en el que empieza: "YYYY-MM".
    pub start_period: String,
    /// El reparto por pesos. En F1 va **vacío**.
    pub allocations: Option<Vec<(String, i64)>>,
    /// Los responsables: el `person_id` y su nombre opcional.
    pub responsibles: Option<Vec<(String, Option<String>)>>,
    /// El rango orientativo, **como texto tecleado**.
    pub estimate_min: Option<String>,
    pub estimate_max: Option<String>,
    /// El modo de reparto del gasto. En F1 solo "shares".
    pub split: Option<String>,
}

/// La casa y el catálogo de gastos, plegados del libro, con sus eventos.
///
/// El plegado es **puro** (`cdc-calc`): los eventos que no valen no cuentan.
/// El **reloj no se lee aquí**: el `now` lo inyecta el comando.
pub(crate) fn estado_del_libro(
    ctx: &mut Contexto,
    libro: &BookId,
) -> Result<(CasaDelDominio, CatalogoGastos, Vec<Event>), ErrorDeDominio> {
    let eventos = ctx.store.load_events(libro).map_err(|_| inesperado())?;

    let mut plegado = Book::nuevo(libro.clone());
    for evento in &eventos {
        plegado.anadir(evento.clone());
    }

    Ok((
        cdc_calc::fold_house::plegar_house(&plegado).estado,
        plegar_expenses(&plegado).estado,
        eventos,
    ))
}

/// Los gastos de una casa, con filtro por tipo y por activo.
///
/// Errores: `not_found`.
pub fn listar_gastos(
    ctx: &mut Contexto,
    house_id: &str,
    categoria: Option<String>,
    activo: Option<bool>,
) -> Result<Vec<Gasto>, ErrorDeDominio> {
    let libro = libro_de_la_casa(house_id).ok_or_else(not_found)?;

    let (casa, catalogo, _) = estado_del_libro(ctx, &libro)?;
    if !existe(&casa) {
        return Err(not_found());
    }

    let mut gastos = Vec::new();
    for con_reparto in catalogo.gastos.values() {
        let gasto = &con_reparto.gasto;

        // El filtro por tipo: la categoría del gasto.
        if let Some(categoria) = &categoria {
            if categoria_que_cruza(gasto.category) != categoria {
                continue;
            }
        }
        // El filtro por activo: un gasto dejado no sale con el filtro de
        // activos, y uno activo no sale con el de inactivos.
        if let Some(activo) = activo {
            if gasto.active != activo {
                continue;
            }
        }

        gastos.push(gasto_que_cruza(gasto));
    }

    Ok(gastos)
}

/// Un gasto.
///
/// Errores: `expense_not_found`.
pub fn obtener_gasto(
    ctx: &mut Contexto,
    house_id: &str,
    expense_id: &str,
) -> Result<Gasto, ErrorDeDominio> {
    let libro = libro_de_la_casa(house_id).ok_or_else(expense_not_found)?;

    let (_, catalogo, _) = estado_del_libro(ctx, &libro)?;
    let gasto = gasto_de(&catalogo, expense_id).ok_or_else(expense_not_found)?;

    Ok(gasto_que_cruza(gasto))
}

/// Crea un gasto.
///
/// Escribe `expense_created` **con `allocations`** aunque F1 no lo use.
///
/// Errores: `validation`, `allocation_not_member`, `responsible_not_member`,
/// `invalid_name`.
pub fn crear_gasto(
    ctx: &mut Contexto,
    house_id: &str,
    gasto: &NuevoGasto,
) -> Result<Gasto, ErrorDeDominio> {
    // La casa: su lista de errores no tiene `not_found`, así que una casa que
    // no está es un dato que no vale.
    let libro = libro_de_la_casa(house_id).ok_or_else(casa_que_no_existe)?;

    let (casa, _, eventos) = estado_del_libro(ctx, &libro)?;
    if !existe(&casa) {
        return Err(casa_que_no_existe());
    }

    // La validación va **antes** de escribir nada: si el gasto no vale, no se
    // escribe nada.
    let valores = validar(gasto, &casa)?;

    // El id lo genera el comando: el gasto es nuevo. El `expense_id` que
    // trae el `NuevoGasto` no se mira (en `crear_gasto` vale `None`).
    let expense_id = Uuid::new_v4();

    let datos = serde_json::json!({
        "expenseId": expense_id.to_string(),
        "category": gasto.category,
        "name": gasto.name,
        "amountCents": valores.amount_cents,
        "frequency": gasto.frequency,
        "startPeriod": gasto.start_period,
        "active": true,
        "split": valores.split.clone().unwrap_or_else(|| SPLIT_DE_F1.to_string()),
        "allocations": filas_de_allocations(&valores.allocations),
        "responsibles": filas_de_responsables(&valores.responsibles),
        "estimateMinCents": valores.estimate_min_cents,
        "estimateMaxCents": valores.estimate_max_cents,
    });
    escribir(ctx, &libro, "expense_created", datos, &eventos)?;

    // El gasto **releído** del catálogo.
    let (_, catalogo, _) = estado_del_libro(ctx, &libro)?;
    let gasto = catalogo.gastos.get(&expense_id).ok_or_else(inesperado)?;
    Ok(gasto_que_cruza(&gasto.gasto))
}

/// Lo cambia.
///
/// Escribe `expense_updated` con **los opcionales que cambian**.
///
/// Errores: `expense_not_found`, `validation`, `allocation_not_member`,
/// `responsible_not_member`, `invalid_name`.
pub fn actualizar_gasto(
    ctx: &mut Contexto,
    house_id: &str,
    expense_id: &str,
    gasto: &NuevoGasto,
) -> Result<Gasto, ErrorDeDominio> {
    let libro = libro_de_la_casa(house_id).ok_or_else(expense_not_found)?;

    let (casa, catalogo, eventos) = estado_del_libro(ctx, &libro)?;

    // El gasto tiene que estar en el catálogo. El gasto que se cambia es el
    // del `expense_id` del comando (el del `NuevoGasto` es el mismo).
    let id = Uuid::parse_str(expense_id).ok();
    let id = match id {
        Some(id) if catalogo.gastos.contains_key(&id) => id,
        _ => return Err(expense_not_found()),
    };

    // Las mismas validaciones que al crear.
    let valores = validar(gasto, &casa)?;

    // El suceso lleva los campos que **se escriben** y **los opcionales que
    // vienen**: los que no vienen se quedan como estaban.
    let mut datos = serde_json::Map::new();
    datos.insert("expenseId".to_string(), serde_json::json!(id.to_string()));
    datos.insert("category".to_string(), serde_json::json!(gasto.category));
    datos.insert("name".to_string(), serde_json::json!(gasto.name));
    datos.insert(
        "amountCents".to_string(),
        serde_json::json!(valores.amount_cents),
    );
    datos.insert("frequency".to_string(), serde_json::json!(gasto.frequency));
    datos.insert(
        "startPeriod".to_string(),
        serde_json::json!(gasto.start_period),
    );
    if let Some(split) = &valores.split {
        datos.insert("split".to_string(), serde_json::json!(split));
    }
    if gasto.allocations.is_some() {
        datos.insert(
            "allocations".to_string(),
            serde_json::json!(filas_de_allocations(&valores.allocations)),
        );
    }
    if gasto.responsibles.is_some() {
        datos.insert(
            "responsibles".to_string(),
            serde_json::json!(filas_de_responsables(&valores.responsibles)),
        );
    }
    // El rango: los dos o ninguno (la regla del dominio lo dice).
    if gasto.estimate_min.is_some() {
        datos.insert(
            "estimateMinCents".to_string(),
            serde_json::json!(valores.estimate_min_cents),
        );
        datos.insert(
            "estimateMaxCents".to_string(),
            serde_json::json!(valores.estimate_max_cents),
        );
    }

    escribir(
        ctx,
        &libro,
        "expense_updated",
        serde_json::Value::Object(datos),
        &eventos,
    )?;

    // El gasto **releído** del catálogo: ya cambiado.
    let (_, catalogo, _) = estado_del_libro(ctx, &libro)?;
    let gasto = catalogo.gastos.get(&id).ok_or_else(inesperado)?;
    Ok(gasto_que_cruza(&gasto.gasto))
}

/// Cambia el reparto por pesos de un gasto.
///
/// En F1 **siempre** devuelve `not_assigned` (no hay gastos `assigned`) y **no
/// escribe nada**.
///
/// Errores: `expense_not_found`, `not_assigned`, `allocation_not_member`,
/// `validation`.
pub fn cambiar_reparto_gasto(
    ctx: &mut Contexto,
    house_id: &str,
    expense_id: &str,
    allocations: Vec<(String, i64)>,
) -> Result<Gasto, ErrorDeDominio> {
    let libro = libro_de_la_casa(house_id).ok_or_else(expense_not_found)?;

    let (_, catalogo, _) = estado_del_libro(ctx, &libro)?;

    // El gasto tiene que estar en el catálogo.
    let id = Uuid::parse_str(expense_id).ok();
    if !matches!(id, Some(id) if catalogo.gastos.contains_key(&id)) {
        return Err(expense_not_found());
    }

    // En F1 el reparto por pesos **no existe** (D-L): las filas no se miran y
    // no se escribe nada.
    let _ = allocations;

    Err(not_assigned())
}

/// Deja de preverlo: `expense_updated` con `active: false`.
///
/// Errores: `expense_not_found`.
pub fn dejar_gasto(
    ctx: &mut Contexto,
    house_id: &str,
    expense_id: &str,
) -> Result<Gasto, ErrorDeDominio> {
    let libro = libro_de_la_casa(house_id).ok_or_else(expense_not_found)?;

    let (_, catalogo, eventos) = estado_del_libro(ctx, &libro)?;

    // El gasto tiene que estar en el catálogo.
    let id = Uuid::parse_str(expense_id).ok();
    let id = match id {
        Some(id) if catalogo.gastos.contains_key(&id) => id,
        _ => return Err(expense_not_found()),
    };

    // El gasto **queda inactivo, con su historial**.
    let datos = serde_json::json!({ "expenseId": id.to_string(), "active": false });
    escribir(ctx, &libro, "expense_updated", datos, &eventos)?;

    // El gasto **releído** del catálogo: ya inactivo.
    let (_, catalogo, _) = estado_del_libro(ctx, &libro)?;
    let gasto = catalogo.gastos.get(&id).ok_or_else(inesperado)?;
    Ok(gasto_que_cruza(&gasto.gasto))
}

/// Lo saca del catálogo: `expense_deleted`.
///
/// Errores: `expense_not_found`.
pub fn quitar_gasto(
    ctx: &mut Contexto,
    house_id: &str,
    expense_id: &str,
) -> Result<(), ErrorDeDominio> {
    let libro = libro_de_la_casa(house_id).ok_or_else(expense_not_found)?;

    let (_, catalogo, eventos) = estado_del_libro(ctx, &libro)?;

    // El gasto tiene que estar en el catálogo.
    let id = Uuid::parse_str(expense_id).ok();
    let id = match id {
        Some(id) if catalogo.gastos.contains_key(&id) => id,
        _ => return Err(expense_not_found()),
    };

    let datos = serde_json::json!({ "expenseId": id.to_string() });
    escribir(ctx, &libro, "expense_deleted", datos, &eventos)?;

    Ok(())
}

/// El gasto del catálogo con ese id.
fn gasto_de<'a>(catalogo: &'a CatalogoGastos, expense_id: &str) -> Option<&'a GastoDelDominio> {
    let id = Uuid::parse_str(expense_id).ok()?;
    catalogo
        .gastos
        .get(&id)
        .map(|con_reparto| &con_reparto.gasto)
}

/// Los valores de un gasto, ya validados y ya parseados.
struct Valores {
    /// El importe, en céntimos.
    amount_cents: i64,
    /// El rango orientativo, en céntimos.
    estimate_min_cents: Option<i64>,
    estimate_max_cents: Option<i64>,
    /// El reparto por pesos.
    allocations: Vec<Allocation>,
    /// Los responsables.
    responsibles: Vec<ResponsableDelDominio>,
    /// El modo de reparto, si viene.
    split: Option<String>,
}

/// El modo de reparto del gasto en F1: solo "shares".
const SPLIT_DE_F1: &str = "shares";

/// Valida un gasto **antes** de escribirlo.
///
/// Devuelve sus valores ya parseados (el importe y el rango, en céntimos).
/// Si algo no vale, **no se escribe nada**.
fn validar(gasto: &NuevoGasto, casa: &CasaDelDominio) -> Result<Valores, ErrorDeDominio> {
    // El nombre no puede estar vacío.
    if let Some(error) = validar_nombre(&gasto.name) {
        return Err(error_de_gasto(&error));
    }
    // La categoría: "fixed" o "variable".
    if let Some(error) = validar_categoria(&gasto.category) {
        return Err(error_de_gasto(&error));
    }
    // La frecuencia: una de las seis.
    if let Some(error) = validar_frecuencia(&gasto.frequency) {
        return Err(error_de_gasto(&error));
    }
    // El mes de inicio: un "YYYY-MM" válido.
    if let Some(error) = validar_periodo(&gasto.start_period) {
        return Err(error_de_gasto(&error));
    }

    // El importe: el texto tecleado lo parsea `money`. Un texto que **no se
    // entiende** vale como un importe que no vale (el dominio lo rechaza con su
    // texto); `money` nunca devuelve un importe negativo.
    let amount_cents = money::parsear(&gasto.importe)
        .map(|cents| cents.0)
        .unwrap_or(-1);
    if let Some(error) = validar_importe(amount_cents) {
        return Err(error_de_gasto(&error));
    }

    // Los responsables: tienen que ser **miembros** de la casa.
    let responsibles = responsibles_del_dominio(gasto.responsibles.as_deref().unwrap_or(&[]));
    let miembros: Vec<Uuid> = casa.miembros.keys().copied().collect();
    if let Some(error) = validar_responsables(&responsibles, &miembros) {
        return Err(error_de_gasto(&error));
    }

    // El reparto por pesos: sus filas tienen que ser de **miembros** de la casa.
    let allocations = allocations_del_dominio(gasto.allocations.as_deref().unwrap_or(&[]));
    if let Some(error) = validar_allocations(&allocations, &miembros) {
        return Err(error_de_gasto(&error));
    }

    // El rango orientativo: los dos o ninguno, y `min ≤ max`.
    let estimate_min_cents = centos_del_rango(gasto.estimate_min.as_deref(), i64::MAX);
    let estimate_max_cents = centos_del_rango(gasto.estimate_max.as_deref(), i64::MIN);
    if let Some(error) = validar_rango(estimate_min_cents, estimate_max_cents) {
        return Err(error_de_gasto(&error));
    }

    // El modo de reparto: en F1 solo "shares".
    let split = match &gasto.split {
        None => None,
        Some(split) if split == SPLIT_DE_F1 => Some(split.clone()),
        Some(_) => {
            return Err(validation(vec![campo(
                "split",
                "El modo de reparto tiene que ser \"shares\"",
            )]))
        }
    };

    Ok(Valores {
        amount_cents,
        estimate_min_cents,
        estimate_max_cents,
        allocations,
        responsibles,
        split,
    })
}

/// Los céntimos de un texto del rango.
///
/// Un texto que **no se entiende** no vale: se devuelve el valor que hace que
/// el rango **no cuadre** (`i64::MAX` o `i64::MIN`), y el dominio lo rechaza
/// con su texto.
fn centos_del_rango(texto: Option<&str>, si_no_se_entiende: i64) -> Option<i64> {
    texto.map(|texto| {
        money::parsear(texto)
            .map(|cents| cents.0)
            .unwrap_or(si_no_se_entiende)
    })
}

/// Los responsables, con su `person_id` y su nombre.
///
/// El `status` lo pone el **gasto** al crearse: `pending`.
fn responsibles_del_dominio(filas: &[(String, Option<String>)]) -> Vec<ResponsableDelDominio> {
    filas
        .iter()
        .map(|(person_id, nombre)| ResponsableDelDominio {
            person_id: id_de_persona(person_id),
            name: nombre.clone(),
            status: EstadoResponsable::Pendiente,
        })
        .collect()
}

/// El reparto por pesos, con su `person_id` y su peso.
fn allocations_del_dominio(filas: &[(String, i64)]) -> Vec<Allocation> {
    filas
        .iter()
        .map(|(person_id, peso)| Allocation {
            person_id: id_de_persona(person_id),
            weight: *peso,
        })
        .collect()
}

/// El id de una persona.
///
/// Un id que **no es un id** no es de nadie: se devuelve el id nulo, que no es
/// miembro de ninguna casa (los miembros de una casa tienen ids nuevos).
fn id_de_persona(person_id: &str) -> Uuid {
    Uuid::parse_str(person_id).unwrap_or(Uuid::nil())
}

/// El error de una regla del dominio, con el `code` que le toca.
fn error_de_gasto(error: &ErrorDeGasto) -> ErrorDeDominio {
    let campos = vec![campo(&error.campo, &error.mensaje)];
    match error.code {
        "invalid_name" => invalid_name(campos),
        "allocation_not_member" => allocation_not_member(campos),
        "responsible_not_member" => responsible_not_member(campos),
        _ => validation(campos),
    }
}

/// Las filas del reparto por pesos, tal como van en el evento.
fn filas_de_allocations(allocations: &[Allocation]) -> Vec<serde_json::Value> {
    allocations
        .iter()
        .map(|allocation| {
            serde_json::json!({
                "personId": allocation.person_id.to_string(),
                "weight": allocation.weight,
            })
        })
        .collect()
}

/// Las filas de los responsables, tal como van en el evento.
fn filas_de_responsables(responsibles: &[ResponsableDelDominio]) -> Vec<serde_json::Value> {
    responsibles
        .iter()
        .map(|responsable| {
            serde_json::json!({
                "personId": responsable.person_id.to_string(),
                "name": responsable.name,
                "status": estado_que_cruza(responsable.status),
            })
        })
        .collect()
}

/// El gasto del dominio, tal como cruza la interfaz.
fn gasto_que_cruza(gasto: &GastoDelDominio) -> Gasto {
    Gasto {
        expense_id: gasto.expense_id.to_string(),
        name: gasto.name.clone().unwrap_or_default(),
        category: categoria_que_cruza(gasto.category).to_string(),
        amount: money::importe(gasto.amount_cents),
        frequency: frecuencia_que_cruza(gasto.frequency).to_string(),
        start_period: gasto.start_period.clone(),
        active: gasto.active,
        split: split_que_cruza(gasto.split).to_string(),
        allocations: gasto
            .allocations
            .iter()
            .map(|allocation| RepartoItem {
                person_id: allocation.person_id.to_string(),
                weight: allocation.weight,
            })
            .collect(),
        responsible_mode: modo_responsable_que_cruza(gasto.responsible_mode).to_string(),
        responsibles: gasto
            .responsibles
            .iter()
            .map(|responsable| Responsable {
                person_id: responsable.person_id.to_string(),
                name: responsable.name.clone(),
                status: estado_que_cruza(responsable.status).to_string(),
            })
            .collect(),
        estimate_min: gasto.estimate_min_cents.map(money::importe),
        estimate_max: gasto.estimate_max_cents.map(money::importe),
    }
}

/// La categoría, tal como cruza la interfaz.
fn categoria_que_cruza(categoria: Categoria) -> &'static str {
    match categoria {
        Categoria::Fijo => "fixed",
        Categoria::Variable => "variable",
        Categoria::Asignado => "assigned",
    }
}

/// La frecuencia, tal como cruza la interfaz.
fn frecuencia_que_cruza(frecuencia: FrecuenciaGasto) -> &'static str {
    match frecuencia {
        FrecuenciaGasto::Mensual => "monthly",
        FrecuenciaGasto::Bimensual => "bimonthly",
        FrecuenciaGasto::Trimestral => "quarterly",
        FrecuenciaGasto::Semestral => "semiannual",
        FrecuenciaGasto::Anual => "yearly",
        FrecuenciaGasto::UnaVez => "once",
    }
}

/// El modo de reparto del gasto, tal como cruza la interfaz.
fn split_que_cruza(split: ModoRepartoGasto) -> &'static str {
    match split {
        ModoRepartoGasto::Reparto => "shares",
        ModoRepartoGasto::Ingreso => "income",
    }
}

/// Quién responde del gasto, tal como cruza la interfaz.
fn modo_responsable_que_cruza(modo: ModoResponsable) -> &'static str {
    match modo {
        ModoResponsable::Todos => "all",
        ModoResponsable::Elegidos => "chosen",
    }
}

/// El estado de un responsable, tal como cruza la interfaz.
fn estado_que_cruza(estado: EstadoResponsable) -> &'static str {
    match estado {
        EstadoResponsable::Pendiente => "pending",
        EstadoResponsable::Aceptado => "accepted",
        EstadoResponsable::Rechazado => "rejected",
    }
}

/// La casa no existe: el `code` de `crear_gasto` es `validation` (su lista de
/// errores no tiene `not_found`).
fn casa_que_no_existe() -> ErrorDeDominio {
    validation(vec![campo("house_id", "Esa casa no existe")])
}
