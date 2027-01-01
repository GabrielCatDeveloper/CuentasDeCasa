//! El libro: los eventos en orden y el estado que sale de plegarlos.
//!
//! El estado **se deriva, no se guarda** (decisión D2): el almacén guarda el
//! libro de eventos y el estado sale de plegarlo. Por eso el plegado es la
//! única puerta de entrada del estado.

use crate::event::{BookId, Event, EventKind};

/// Un libro: una lista de eventos en orden.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Book {
    /// El nombre del libro.
    pub id: BookId,
    /// Los eventos, en el orden en que se escribieron.
    pub events: Vec<Event>,
}

/// `Default` a mano: el `BookId` no es `Default` a propósito (un libro sin
/// nombre no es un libro), pero el `Book` sí lo es.
impl Default for Book {
    fn default() -> Book {
        Book {
            id: BookId(String::new()),
            events: Vec::new(),
        }
    }
}

/// Lo que el plegado hace con un evento que no vale: se guarda y no cuenta.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Rechazado {
    /// El `kind` no está en el registro de tipos.
    KindDesconocido { kind: String },
    /// El `data` no tiene la forma que el `kind` pide.
    DatosInvalidos { kind: String, motivo: String },
    /// El `period` del evento no tiene la forma "YYYY-MM".
    PeriodoInvalido { kind: String },
}

/// El resultado de plegar un libro.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Plegado<T> {
    /// El estado derivado.
    pub estado: T,
    /// Los eventos que **no** contaron, con su motivo. Se guardan para depurar.
    pub rechazados: Vec<Rechazado>,
}

impl Book {
    /// Un libro nuevo, vacío.
    pub fn nuevo(id: BookId) -> Book {
        Book {
            id,
            events: Vec::new(),
        }
    }

    /// Añade un evento **al final** (el orden de escritura).
    pub fn anadir(&mut self, evento: Event) {
        self.events.push(evento);
    }

    /// Los eventos **en el orden total**: `(lamport, author, id)`.
    ///
    /// Primero el reloj lógico, luego el autor y luego el id (por sus bytes):
    /// así todos los dispositivos ordenan igual y el plegado no depende del
    /// orden de llegada.
    pub fn en_orden(&self) -> Vec<&Event> {
        let mut eventos: Vec<&Event> = self.events.iter().collect();
        eventos.sort_by(|a, b| {
            a.lamport
                .cmp(&b.lamport)
                .then_with(|| a.author.cmp(&b.author))
                .then_with(|| a.id.cmp(&b.id))
        });
        eventos
    }

    /// Pliega el libro con la función que se le pasa.
    ///
    /// La función recibe un evento y devuelve `Ok(())` si lo aplicó, o `Err`
    /// con el motivo si no valía. El plegado **no entra en pánico** nunca: un
    /// evento que no vale se apunta en `rechazados` y el plegado sigue con los
    /// demás.
    pub fn plegar<T, F>(&self, aplicar: F) -> Plegado<T>
    where
        F: Fn(&mut T, &Event) -> Result<(), Rechazado>,
        T: Default,
    {
        let mut estado = T::default();
        let mut rechazados = Vec::new();

        for evento in self.en_orden() {
            // Un `kind` que no está en el registro no cuenta: se guarda y no se
            // aplica (es de una versión más nueva).
            if EventKind::por_nombre(&evento.kind).is_none() {
                rechazados.push(Rechazado::KindDesconocido {
                    kind: evento.kind.clone(),
                });
                continue;
            }
            // Si el `data` no tiene la forma que su `kind` pide, lo rechaza el
            // módulo que lo pliega; el plegado sigue con los demás.
            if let Err(motivo) = aplicar(&mut estado, evento) {
                rechazados.push(motivo);
            }
        }

        Plegado { estado, rechazados }
    }
}
