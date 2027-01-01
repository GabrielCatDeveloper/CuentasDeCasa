//! El almacén de las pruebas: en memoria, sin disco.
//!
//! Los eventos se guardan **cifrados**, igual que en el almacén de verdad:
//! las dos implementaciones se comportan igual.
//!
//! Un libro **necesita su clave** para guardar eventos (igual que en el
//! almacén de verdad): el contenido del libro va cifrado con ella. Por eso el
//! almacén necesita la **clave del aparato**: es la que abre el sobre de cada
//! libro.

use std::collections::BTreeMap;

use cdc_crypto::device_key::ClaveAparato;
use cdc_crypto::libro::ClaveLibro;
use cdc_domain::event::{BookId, Event};
use uuid::Uuid;

use crate::books;
use crate::events;
use crate::meta;
use crate::schema::{self, VersionDelAlmacen, SCHEMA_VERSION};
use crate::{BookInfo, ErrorDeAlmacen, Meta, Store};

/// Un libro guardado: su tipo, su época y su clave cifrada.
#[derive(Debug, Clone, PartialEq, Eq)]
struct Libro {
    tipo: String,
    epoch: u32,
    clave: Vec<u8>,
}

/// El almacén de las pruebas: en memoria, sin disco.
pub struct MemoryStore {
    meta: Meta,
    libros: BTreeMap<BookId, Libro>,
    eventos: BTreeMap<BookId, Vec<u8>>,
    quemados: BTreeMap<Uuid, String>,
    user_version: u32,
    /// La clave del aparato: la que abre los sobres de los libros.
    aparato: ClaveAparato,
}

impl MemoryStore {
    /// Un almacén vacío, con la `Meta` de un aparato nuevo.
    ///
    /// La **clave del aparato** es la que abre el sobre de cada libro: sin
    /// ella el contenido de los libros no se puede cifrar ni descifrar.
    pub fn nuevo(aparato: &ClaveAparato) -> Self {
        MemoryStore {
            meta: meta::meta_vacia(),
            libros: BTreeMap::new(),
            eventos: BTreeMap::new(),
            quemados: BTreeMap::new(),
            user_version: SCHEMA_VERSION,
            aparato: aparato.clone(),
        }
    }

    /// Un almacén con el `user_version` que se le pasa (para probar el
    /// «más nuevo se rechaza»).
    pub fn con_version(user_version: u32, aparato: &ClaveAparato) -> Self {
        MemoryStore {
            user_version,
            ..MemoryStore::nuevo(aparato)
        }
    }

    /// Un almacén más nuevo que la app **no se usa**: no se abre ni se
    /// escribe (requisito de seguridad F1-R9).
    fn comprobar(&self) -> Result<(), ErrorDeAlmacen> {
        match schema::comprobar_version(self.user_version) {
            VersionDelAlmacen::MasNueva(_) => Err(ErrorDeAlmacen::storage(
                "el almacén es más nuevo que esta versión",
            )),
            VersionDelAlmacen::Abrible(_) => Ok(()),
        }
    }

    /// La **clave del libro**, abierta con la clave del aparato.
    ///
    /// `None` si el libro no tiene clave guardada.
    fn clave_del_libro(&self, book_id: &BookId) -> Result<Option<ClaveLibro>, ErrorDeAlmacen> {
        let libro = match self.libros.get(book_id) {
            Some(libro) => libro,
            None => return Ok(None),
        };

        let clave = books::abrir_sobre(&self.aparato, book_id, libro.epoch, &libro.clave)
            .map_err(|motivo| ErrorDeAlmacen::storage(&motivo))?;
        Ok(Some(clave))
    }
}

impl Store for MemoryStore {
    fn meta(&self) -> Result<Meta, ErrorDeAlmacen> {
        self.comprobar()?;
        Ok(self.meta.clone())
    }

    fn set_meta(&mut self, meta: &Meta) -> Result<(), ErrorDeAlmacen> {
        self.comprobar()?;
        self.meta = meta.clone();
        Ok(())
    }

    fn list_books(&self) -> Result<Vec<BookInfo>, ErrorDeAlmacen> {
        self.comprobar()?;
        Ok(self
            .libros
            .iter()
            .map(|(book_id, libro)| BookInfo {
                book_id: book_id.clone(),
                tipo: libro.tipo.clone(),
                epoch: libro.epoch,
            })
            .collect())
    }

    fn save_book_key(
        &mut self,
        book_id: &BookId,
        epoch: u32,
        clave_cifrada: &[u8],
    ) -> Result<(), ErrorDeAlmacen> {
        self.comprobar()?;

        // Un prefijo que no se conoce se guarda con el tipo vacío: una
        // versión antigua no se rompe con lo que no entiende.
        let tipo = books::tipo_de_libro(book_id).unwrap_or("").to_string();

        let actual = self.libros.get(book_id).cloned();

        let libro_actual = match actual {
            None => {
                // El libro no tiene clave: se guarda la que viene.
                self.libros.insert(
                    book_id.clone(),
                    Libro {
                        tipo,
                        epoch,
                        clave: clave_cifrada.to_vec(),
                    },
                );
                return Ok(());
            }
            Some(libro) => libro,
        };

        // La misma clave otra vez: no se toca nada.
        if libro_actual.epoch == epoch && libro_actual.clave == clave_cifrada {
            return Ok(());
        }

        // La clave del libro ha cambiado (época nueva o clave nueva): el
        // contenido guardado se **vuelve a cifrar con la clave nueva**, para
        // que siga abriendo.
        let clave_vieja = books::abrir_sobre(
            &self.aparato,
            book_id,
            libro_actual.epoch,
            &libro_actual.clave,
        )
        .map_err(|motivo| ErrorDeAlmacen::storage(&motivo))?;
        let clave_nueva = books::abrir_sobre(&self.aparato, book_id, epoch, clave_cifrada)
            .map_err(|motivo| ErrorDeAlmacen::storage(&motivo))?;

        let contenido = match self.eventos.get(book_id) {
            None => None,
            Some(blob) => {
                let claro = events::descifrar(&clave_vieja, book_id, blob)
                    .map_err(|motivo| ErrorDeAlmacen::storage(&motivo))?;
                Some(
                    events::cifrar(&clave_nueva, book_id, &claro)
                        .map_err(|motivo| ErrorDeAlmacen::storage(&motivo))?,
                )
            }
        };

        self.libros.insert(
            book_id.clone(),
            Libro {
                tipo,
                epoch,
                clave: clave_cifrada.to_vec(),
            },
        );

        if let Some(contenido) = contenido {
            self.eventos.insert(book_id.clone(), contenido);
        }

        Ok(())
    }

    fn load_book_key(&self, book_id: &BookId) -> Result<Option<Vec<u8>>, ErrorDeAlmacen> {
        self.comprobar()?;
        Ok(self.libros.get(book_id).map(|libro| libro.clave.clone()))
    }

    fn load_events(&self, book_id: &BookId) -> Result<Vec<Event>, ErrorDeAlmacen> {
        self.comprobar()?;

        let clave = match self.clave_del_libro(book_id)? {
            Some(clave) => clave,
            None => return Ok(Vec::new()),
        };
        let blob = match self.eventos.get(book_id) {
            Some(blob) => blob,
            None => return Ok(Vec::new()),
        };

        let claro = events::descifrar(&clave, book_id, blob)
            .map_err(|motivo| ErrorDeAlmacen::storage(&motivo))?;
        let eventos =
            events::deserializar(&claro).map_err(|motivo| ErrorDeAlmacen::storage(&motivo))?;
        Ok(events::en_orden(book_id, eventos))
    }

    fn crear_book(&mut self, book_id: &BookId, epoch: u32) -> Result<(), ErrorDeAlmacen> {
        self.comprobar()?;

        // Un libro que ya tiene clave se queda como está.
        if self.libros.contains_key(book_id) {
            return Ok(());
        }

        let sobre = books::sobre_de_libro_nuevo(&self.aparato, book_id, epoch)
            .map_err(|motivo| ErrorDeAlmacen::inesperado(&motivo))?;
        self.save_book_key(book_id, epoch, &sobre)
    }

    fn append_events(
        &mut self,
        book_id: &BookId,
        eventos: Vec<Event>,
    ) -> Result<(), ErrorDeAlmacen> {
        self.comprobar()?;

        let clave = self
            .clave_del_libro(book_id)?
            .ok_or_else(|| ErrorDeAlmacen::inesperado("el libro no tiene clave"))?;

        // Los eventos que ya había, más los nuevos.
        let mut todos = self.load_events(book_id)?;
        todos.extend(eventos);

        // Si algo falla, no se guarda ninguno: aquí solo se toca el almacén
        // cuando todo está listo.
        let blob = events::serializar(&todos).map_err(|motivo| ErrorDeAlmacen::storage(&motivo))?;
        let cifrado = events::cifrar(&clave, book_id, &blob)
            .map_err(|motivo| ErrorDeAlmacen::storage(&motivo))?;

        self.eventos.insert(book_id.clone(), cifrado);
        Ok(())
    }

    fn burned_ids(&self) -> Result<Vec<Uuid>, ErrorDeAlmacen> {
        self.comprobar()?;
        Ok(self.quemados.keys().copied().collect())
    }

    fn burn_ids(&mut self, ids: Vec<Uuid>, motivo: &str) -> Result<(), ErrorDeAlmacen> {
        self.comprobar()?;
        for id in ids {
            // Un id quemado no se vuelve a dar: si ya estaba, se queda su
            // motivo.
            self.quemados
                .entry(id)
                .or_insert_with(|| motivo.to_string());
        }
        Ok(())
    }
}
