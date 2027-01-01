//! El evento: la forma de un suceso y el registro de tipos.
//!
//! Un suceso **no se reescribe nunca**: el estado sale de plegar el libro de
//! eventos (decisión D2). El formato del evento es el de
//! `docs/mapa/dominio.md` §3.2 y no cambia.

use uuid::Uuid;

/// El prefijo del libro de una casa.
const PREFIJO_CASA: &str = "house:";
/// El prefijo del libro propio de una persona.
const PREFIJO_MI: &str = "me:";
/// El prefijo del libro de una pareja.
const PREFIJO_PAREJA: &str = "pair:";

/// El nombre del libro: una cadena opaca con prefijo. NO es un enum.
///
/// Los tres prefijos (`house:`, `me:` y `pair:`) están registrados desde F1,
/// aunque el libro propio y el de pareja todavía no tengan nada dentro. Un
/// prefijo que no sea uno de los tres es de una versión más nueva: se guarda
/// y no se pliega.
#[derive(
    Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Hash, serde::Serialize, serde::Deserialize,
)]
pub struct BookId(pub String);

impl BookId {
    /// El libro de una casa: "house:<houseId>".
    pub fn casa(house_id: Uuid) -> BookId {
        BookId(format!("{}{}", PREFIJO_CASA, house_id))
    }

    /// El libro de la cuenta personal: "me:<personId>".
    pub fn me(person_id: Uuid) -> BookId {
        BookId(format!("{}{}", PREFIJO_MI, person_id))
    }

    /// El libro de una pareja: "pair:<a>:<b>".
    pub fn pair(a: Uuid, b: Uuid) -> BookId {
        BookId(format!("{}{}:{}", PREFIJO_PAREJA, a, b))
    }

    /// `true` si el prefijo es uno de los tres registrados ("house:", "me:", "pair:").
    pub fn prefijo_conocido(&self) -> bool {
        self.0.starts_with(PREFIJO_CASA)
            || self.0.starts_with(PREFIJO_MI)
            || self.0.starts_with(PREFIJO_PAREJA)
    }
}

/// Un suceso del libro.
///
/// Los once campos son los del formato (`docs/mapa/dominio.md` §3.2). El `data`
/// es un `serde_json::Value` opaco: este módulo no sabe qué hay dentro; lo
/// leen los módulos de `house` y de `expense` con la forma exacta del mapa.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct Event {
    /// Versión del formato del evento. Siempre `1`.
    pub v: u8,
    /// Id del evento (UUID v4). Único.
    pub id: Uuid,
    /// Nombre del libro.
    pub book: BookId,
    /// `personId` de quien lo escribió. Es también el «quién» de las entidades.
    pub author: Uuid,
    /// `deviceId` del dispositivo que lo escribió.
    pub device: Uuid,
    /// Orden del autor en este dispositivo y en este libro: 1, 2, 3… Sin huecos.
    pub seq: u32,
    /// Reloj lógico: uno más que el mayor visto por el autor en ese libro.
    pub lamport: u64,
    /// Cuándo lo escribió el autor (ms desde 1970).
    pub at: i64,
    /// Qué pasó: el nombre del `kind`.
    pub kind: String,
    /// Los datos del suceso. Un campo desconocido se ignora.
    pub data: serde_json::Value,
    /// La firma va vacía en F1 (la firma es de F4). El campo existe desde F1.
    pub sig: Option<String>,
}

/// Los `kind` que F1 declara. Los nueve "sin escritor" también están: el
/// registro es una lista y el plegado no rompe con un `kind` que nadie escribe.
#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub enum EventKind {
    HouseCreated,
    HouseRenamed,
    HouseSplitChanged,
    HouseSharesChanged,
    MemberAdded,
    MemberRemoved,
    MemberLeft,
    MemberRoleChanged,
    MemberTreasurerChanged,
    MemberParticipationChanged,
    MemberSurplusChanged,
    MemberProfile,
    DemotionScheduled,
    DemotionCancelled,
    ExpenseCreated,
    ExpenseUpdated,
    ExpenseDeleted,
    AllocationsUpdated,
    /// Del libro `me:`. Lo declara F1; lo usa F9.
    SettingsChanged,
}

/// El registro de tipos de F1: los diecinueve `kind` que esta versión conoce.
///
/// El **nombre** de cada `kind` está en `nombre()` (una sola vez); esta lista
/// es la que dice qué `kind` existen, y de aquí sale el `kind` de cada nombre.
const REGISTRO: [EventKind; 19] = [
    EventKind::HouseCreated,
    EventKind::HouseRenamed,
    EventKind::HouseSplitChanged,
    EventKind::HouseSharesChanged,
    EventKind::MemberAdded,
    EventKind::MemberRemoved,
    EventKind::MemberLeft,
    EventKind::MemberRoleChanged,
    EventKind::MemberTreasurerChanged,
    EventKind::MemberParticipationChanged,
    EventKind::MemberSurplusChanged,
    EventKind::MemberProfile,
    EventKind::DemotionScheduled,
    EventKind::DemotionCancelled,
    EventKind::ExpenseCreated,
    EventKind::ExpenseUpdated,
    EventKind::ExpenseDeleted,
    EventKind::AllocationsUpdated,
    EventKind::SettingsChanged,
];

impl EventKind {
    /// El nombre del `kind`, tal y como va en el evento ("house_created", …).
    pub fn nombre(&self) -> &'static str {
        match self {
            EventKind::HouseCreated => "house_created",
            EventKind::HouseRenamed => "house_renamed",
            EventKind::HouseSplitChanged => "house_split_changed",
            EventKind::HouseSharesChanged => "house_shares_changed",
            EventKind::MemberAdded => "member_added",
            EventKind::MemberRemoved => "member_removed",
            EventKind::MemberLeft => "member_left",
            EventKind::MemberRoleChanged => "member_role_changed",
            EventKind::MemberTreasurerChanged => "member_treasurer_changed",
            EventKind::MemberParticipationChanged => "member_participation_changed",
            EventKind::MemberSurplusChanged => "member_surplus_changed",
            EventKind::MemberProfile => "member_profile",
            EventKind::DemotionScheduled => "demotion_scheduled",
            EventKind::DemotionCancelled => "demotion_cancelled",
            EventKind::ExpenseCreated => "expense_created",
            EventKind::ExpenseUpdated => "expense_updated",
            EventKind::ExpenseDeleted => "expense_deleted",
            EventKind::AllocationsUpdated => "allocations_updated",
            EventKind::SettingsChanged => "settings_changed",
        }
    }

    /// El `kind` por su nombre. `None` si el nombre no está en el registro.
    pub fn por_nombre(nombre: &str) -> Option<EventKind> {
        REGISTRO
            .iter()
            .copied()
            .find(|kind| kind.nombre() == nombre)
    }

    /// `true` si este `kind` va en el libro `house:`.
    pub fn es_de_casa(&self) -> bool {
        !matches!(self, EventKind::SettingsChanged)
    }

    /// `true` si este `kind` va en el libro `me:`.
    pub fn es_de_mi(&self) -> bool {
        matches!(self, EventKind::SettingsChanged)
    }
}
