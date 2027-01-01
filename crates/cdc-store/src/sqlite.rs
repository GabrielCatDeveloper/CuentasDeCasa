//! El almacén de verdad: un SQLite en el disco del aparato.
//!
//! Las **tres reglas** del almacén (una es el requisito de seguridad F1-R9):
//!
//! 1. Un almacén **más nuevo se rechaza sin escribir**: nunca se degrada a la
//!    baja.
//! 2. Las migraciones van **en orden**, una por versión del esquema.
//! 3. Si una migración **falla**, **no se cambia nada**: el `user_version` no
//!    avanza y el almacén queda como estaba.
//!
//! Un libro **necesita su clave** para guardar eventos: el contenido del
//! libro va cifrado con ella, así que `append_events` avisa si el libro no
//! tiene la clave guardada (`save_book_key` la guarda).
//!
//! El almacén necesita la **clave del aparato**: es la que abre el sobre de
//! cada libro (la columna `clave` de la tabla `libros`). Con el solo fichero
//! del almacén no se puede leer el contenido de ningún libro (requisito de
//! seguridad F1-R1).

use std::path::Path;

use cdc_crypto::device_key::ClaveAparato;
use cdc_crypto::libro::ClaveLibro;
use cdc_domain::event::{BookId, Event};
use rusqlite::{params, Connection, OptionalExtension};
use uuid::Uuid;

use crate::books;
use crate::events;
use crate::meta;
use crate::migrations;
use crate::schema::{self, VersionDelAlmacen, SCHEMA_VERSION};
use crate::{BookInfo, ErrorDeAlmacen, Meta, Store};

/// El almacén de verdad: un SQLite en el disco del aparato.
pub struct SqliteStore {
    conn: Connection,
    /// La clave del aparato: la que abre los sobres de los libros.
    aparato: ClaveAparato,
}

impl SqliteStore {
    /// Abre (o crea) el almacén en la ruta dada.
    ///
    /// **Comprueba la versión ANTES de escribir nada**: si el `user_version` es
    /// más nuevo que `SCHEMA_VERSION`, **devuelve `Err` y no escribe nada**
    /// (el `mtime` del fichero no cambia).
    ///
    /// Si la versión es más vieja, aplica las migraciones **en orden**.
    ///
    /// La **clave del aparato** es la que abre el sobre de cada libro: sin
    /// ella el contenido de los libros no se puede cifrar ni descifrar.
    pub fn abrir(ruta: &Path, aparato: &ClaveAparato) -> Result<Self, ErrorDeAlmacen> {
        let mut conn = Connection::open(ruta)
            .map_err(|_| ErrorDeAlmacen::storage("no se pudo abrir el almacén"))?;

        let user_version = leer_user_version(&conn)?;

        match schema::comprobar_version(user_version) {
            // Un almacén más nuevo **no se abre ni se modifica**: no se
            // escribe ni una tabla.
            VersionDelAlmacen::MasNueva(_) => Err(ErrorDeAlmacen::storage(
                "el almacén es más nuevo que esta versión",
            )),
            VersionDelAlmacen::Abrible(version) => {
                if version == 0 {
                    // Un almacén nuevo: se crea el esquema de la versión 1.
                    if tiene_la_tabla_meta(&conn)? {
                        return Err(ErrorDeAlmacen::storage(
                            "el almacén no tiene la versión de esta app",
                        ));
                    }
                    crear(&conn)?;
                } else {
                    // Un almacén existente: se migra si hace falta. Un almacén
                    // de la versión de la app **no se toca**.
                    let mut version = version;
                    migrar(&mut conn, &mut version)?;
                    if version != SCHEMA_VERSION {
                        return Err(ErrorDeAlmacen::storage(
                            "el almacén no tiene la versión de esta app",
                        ));
                    }
                }

                Ok(SqliteStore {
                    conn,
                    aparato: aparato.clone(),
                })
            }
        }
    }

    /// La fila de un libro: su época y su clave cifrada.
    ///
    /// `None` si el libro no está o no tiene clave.
    fn fila_del_libro(&self, book_id: &BookId) -> Result<Option<(u32, Vec<u8>)>, ErrorDeAlmacen> {
        let fila = self
            .conn
            .query_row(
                "SELECT epoch, clave FROM libros WHERE book_id = ?1",
                params![book_id.0],
                |fila| {
                    Ok((
                        fila.get::<_, i64>(0)? as u32,
                        fila.get::<_, Option<Vec<u8>>>(1)?,
                    ))
                },
            )
            .optional()
            .map_err(|_| error_de_lectura())?;

        Ok(fila.and_then(|(epoch, clave)| clave.map(|clave| (epoch, clave))))
    }

    /// La **clave del libro**, abierta con la clave del aparato.
    ///
    /// `None` si el libro no tiene clave guardada.
    fn clave_del_libro(&self, book_id: &BookId) -> Result<Option<ClaveLibro>, ErrorDeAlmacen> {
        match self.fila_del_libro(book_id)? {
            None => Ok(None),
            Some((epoch, sobre)) => {
                let clave = books::abrir_sobre(&self.aparato, book_id, epoch, &sobre)
                    .map_err(|motivo| ErrorDeAlmacen::storage(&motivo))?;
                Ok(Some(clave))
            }
        }
    }

    /// El `blob` cifrado de un libro, tal como está en la tabla `eventos`.
    ///
    /// `None` si el libro no tiene eventos guardados.
    fn blob_del_libro(&self, book_id: &BookId) -> Result<Option<Vec<u8>>, ErrorDeAlmacen> {
        self.conn
            .query_row(
                "SELECT eventos FROM eventos WHERE book_id = ?1",
                params![book_id.0],
                |fila| fila.get::<_, Vec<u8>>(0),
            )
            .optional()
            .map_err(|_| error_de_lectura())
    }
}

impl Store for SqliteStore {
    fn meta(&self) -> Result<Meta, ErrorDeAlmacen> {
        let mut consulta = self
            .conn
            .prepare("SELECT person_id, device_id, clock_offset, up_to_date FROM meta LIMIT 1")
            .map_err(|_| error_de_lectura())?;
        let mut filas = consulta.query([]).map_err(|_| error_de_lectura())?;
        let fila = filas
            .next()
            .map_err(|_| error_de_lectura())?
            .ok_or_else(|| ErrorDeAlmacen::inesperado("el almacén no tiene la fila de meta"))?;

        let person_id = Uuid::parse_str(&fila.get::<_, String>(0).map_err(|_| error_de_lectura())?)
            .map_err(|_| ErrorDeAlmacen::inesperado("el almacén no tiene una persona válida"))?;
        let device_id = Uuid::parse_str(&fila.get::<_, String>(1).map_err(|_| error_de_lectura())?)
            .map_err(|_| ErrorDeAlmacen::inesperado("el almacén no tiene un aparato válido"))?;
        let clock_offset = fila
            .get::<_, Option<i64>>(2)
            .map_err(|_| error_de_lectura())?;
        let up_to_date = fila
            .get::<_, Option<i64>>(3)
            .map_err(|_| error_de_lectura())?;

        Ok(Meta {
            person_id,
            device_id,
            clock_offset,
            up_to_date,
        })
    }

    fn set_meta(&mut self, meta: &Meta) -> Result<(), ErrorDeAlmacen> {
        let tx = self.conn.transaction().map_err(|_| error_de_escritura())?;

        // La tabla `meta` tiene **una fila**: se cambia entera.
        tx.execute("DELETE FROM meta", [])
            .map_err(|_| error_de_escritura())?;
        tx.execute(
            "INSERT INTO meta (person_id, device_id, clock_offset, up_to_date) VALUES (?1, ?2, ?3, ?4)",
            params![
                meta.person_id.to_string(),
                meta.device_id.to_string(),
                meta.clock_offset,
                meta.up_to_date
            ],
        )
        .map_err(|_| error_de_escritura())?;

        tx.commit().map_err(|_| error_de_escritura())
    }

    fn list_books(&self) -> Result<Vec<BookInfo>, ErrorDeAlmacen> {
        let mut consulta = self
            .conn
            .prepare("SELECT book_id, tipo, epoch FROM libros ORDER BY book_id")
            .map_err(|_| error_de_lectura())?;

        let filas = consulta
            .query_map([], |fila| {
                Ok(BookInfo {
                    book_id: BookId(fila.get::<_, String>(0)?),
                    tipo: fila.get::<_, String>(1)?,
                    epoch: fila.get::<_, i64>(2)? as u32,
                })
            })
            .map_err(|_| error_de_lectura())?;

        filas
            .collect::<Result<Vec<BookInfo>, _>>()
            .map_err(|_| error_de_lectura())
    }

    fn save_book_key(
        &mut self,
        book_id: &BookId,
        epoch: u32,
        clave_cifrada: &[u8],
    ) -> Result<(), ErrorDeAlmacen> {
        // Un prefijo que no se conoce se guarda con el tipo vacío: una
        // versión antigua no se rompe con lo que no entiende.
        let tipo = books::tipo_de_libro(book_id).unwrap_or("");

        let actual = self.fila_del_libro(book_id)?;

        let (epoch_actual, sobre_actual) = match actual {
            None => {
                // El libro no tiene clave: se guarda la que viene.
                self.conn
                    .execute(
                        "INSERT INTO libros (book_id, tipo, epoch, clave) VALUES (?1, ?2, ?3, ?4)",
                        params![book_id.0, tipo, epoch as i64, clave_cifrada.to_vec()],
                    )
                    .map_err(|_| error_de_escritura())?;
                return Ok(());
            }
            Some(fila) => fila,
        };

        // La misma clave otra vez: no se toca nada.
        if epoch_actual == epoch && sobre_actual == clave_cifrada {
            return Ok(());
        }

        // La clave del libro ha cambiado (época nueva o clave nueva): el
        // contenido guardado se **vuelve a cifrar con la clave nueva**, para
        // que siga abriendo. El sobre y el contenido van en la misma
        // transacción: o se cambian los dos, o no se cambia nada.
        let clave_vieja = books::abrir_sobre(&self.aparato, book_id, epoch_actual, &sobre_actual)
            .map_err(|motivo| ErrorDeAlmacen::storage(&motivo))?;
        let clave_nueva = books::abrir_sobre(&self.aparato, book_id, epoch, clave_cifrada)
            .map_err(|motivo| ErrorDeAlmacen::storage(&motivo))?;

        let contenido = match self.blob_del_libro(book_id)? {
            None => None,
            Some(blob) => {
                let claro = events::descifrar(&clave_vieja, book_id, &blob)
                    .map_err(|motivo| ErrorDeAlmacen::storage(&motivo))?;
                Some(
                    events::cifrar(&clave_nueva, book_id, &claro)
                        .map_err(|motivo| ErrorDeAlmacen::storage(&motivo))?,
                )
            }
        };

        let tx = self.conn.transaction().map_err(|_| error_de_escritura())?;

        tx.execute(
            "UPDATE libros SET tipo = ?2, epoch = ?3, clave = ?4 WHERE book_id = ?1",
            params![book_id.0, tipo, epoch as i64, clave_cifrada.to_vec()],
        )
        .map_err(|_| error_de_escritura())?;

        if let Some(contenido) = contenido {
            tx.execute(
                "UPDATE eventos SET eventos = ?2 WHERE book_id = ?1",
                params![book_id.0, contenido],
            )
            .map_err(|_| error_de_escritura())?;
        }

        tx.commit().map_err(|_| error_de_escritura())
    }

    fn load_book_key(&self, book_id: &BookId) -> Result<Option<Vec<u8>>, ErrorDeAlmacen> {
        let clave = self
            .conn
            .query_row(
                "SELECT clave FROM libros WHERE book_id = ?1",
                params![book_id.0],
                |fila| fila.get::<_, Option<Vec<u8>>>(0),
            )
            .optional()
            .map_err(|_| error_de_lectura())?;

        Ok(clave.flatten())
    }

    fn load_events(&self, book_id: &BookId) -> Result<Vec<Event>, ErrorDeAlmacen> {
        // Un libro sin clave no tiene eventos.
        let clave = match self.clave_del_libro(book_id)? {
            Some(clave) => clave,
            None => return Ok(Vec::new()),
        };

        let blob = match self.blob_del_libro(book_id)? {
            Some(blob) => blob,
            None => return Ok(Vec::new()),
        };

        let claro = events::descifrar(&clave, book_id, &blob)
            .map_err(|motivo| ErrorDeAlmacen::storage(&motivo))?;
        let eventos =
            events::deserializar(&claro).map_err(|motivo| ErrorDeAlmacen::storage(&motivo))?;

        Ok(events::en_orden(book_id, eventos))
    }

    fn crear_book(&mut self, book_id: &BookId, epoch: u32) -> Result<(), ErrorDeAlmacen> {
        // Un libro que ya tiene clave se queda como está.
        if self.fila_del_libro(book_id)?.is_some() {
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
        let clave = self
            .clave_del_libro(book_id)?
            .ok_or_else(|| ErrorDeAlmacen::inesperado("el libro no tiene clave"))?;

        // Los eventos que ya había, más los nuevos.
        let mut todos = self.load_events(book_id)?;
        todos.extend(eventos);

        // Si algo falla, no se guarda ninguno: la escritura va en una
        // transacción y solo se llega a ella cuando todo está listo.
        let blob = events::serializar(&todos).map_err(|motivo| ErrorDeAlmacen::storage(&motivo))?;
        let lamport_max = todos.iter().map(|evento| evento.lamport).max().unwrap_or(0);
        let cifrado = events::cifrar(&clave, book_id, &blob)
            .map_err(|motivo| ErrorDeAlmacen::storage(&motivo))?;

        let tx = self.conn.transaction().map_err(|_| error_de_escritura())?;
        tx.execute(
            "INSERT INTO eventos (book_id, eventos, lamport_max) VALUES (?1, ?2, ?3) \
             ON CONFLICT(book_id) DO UPDATE SET eventos = ?2, lamport_max = ?3",
            params![book_id.0, cifrado, lamport_max as i64],
        )
        .map_err(|_| error_de_escritura())?;

        tx.commit().map_err(|_| error_de_escritura())
    }

    fn burned_ids(&self) -> Result<Vec<Uuid>, ErrorDeAlmacen> {
        let mut consulta = self
            .conn
            .prepare("SELECT id FROM ids_quemados ORDER BY id")
            .map_err(|_| error_de_lectura())?;
        let filas = consulta
            .query_map([], |fila| fila.get::<_, String>(0))
            .map_err(|_| error_de_lectura())?;

        let mut ids = Vec::new();
        for fila in filas {
            let id = fila.map_err(|_| error_de_lectura())?;
            ids.push(Uuid::parse_str(&id).map_err(|_| {
                ErrorDeAlmacen::inesperado("el almacén tiene un id que no se entiende")
            })?);
        }

        Ok(ids)
    }

    fn burn_ids(&mut self, ids: Vec<Uuid>, motivo: &str) -> Result<(), ErrorDeAlmacen> {
        let tx = self.conn.transaction().map_err(|_| error_de_escritura())?;

        for id in ids {
            // Un id quemado no se vuelve a dar: si ya estaba, se queda su
            // motivo.
            tx.execute(
                "INSERT INTO ids_quemados (id, motivo) VALUES (?1, ?2) ON CONFLICT(id) DO NOTHING",
                params![id.to_string(), motivo],
            )
            .map_err(|_| error_de_escritura())?;
        }

        tx.commit().map_err(|_| error_de_escritura())
    }
}

/// El `user_version` del almacén (la versión del esquema).
fn leer_user_version(conn: &Connection) -> Result<u32, ErrorDeAlmacen> {
    let valor: i64 = conn
        .pragma_query_value(None, "user_version", |fila| fila.get(0))
        .map_err(|_| ErrorDeAlmacen::storage("no se pudo leer la versión del almacén"))?;

    Ok(valor.max(0) as u32)
}

/// `true` si el almacén ya tiene la tabla `meta` (es decir: no es nuevo).
fn tiene_la_tabla_meta(conn: &Connection) -> Result<bool, ErrorDeAlmacen> {
    let tablas: i64 = conn
        .query_row(
            "SELECT count(*) FROM sqlite_master WHERE type = 'table' AND name = 'meta'",
            [],
            |fila| fila.get(0),
        )
        .map_err(|_| error_de_lectura())?;

    Ok(tablas > 0)
}

/// Crea el almacén nuevo: las cuatro tablas, el `user_version` y la fila de
/// `meta`. Todo en una transacción: o se crea entero, o no se crea nada.
fn crear(conn: &Connection) -> Result<(), ErrorDeAlmacen> {
    conn.execute_batch("BEGIN")
        .map_err(|_| ErrorDeAlmacen::storage("no se pudo empezar la creación del almacén"))?;

    let resultado = (|| -> Result<(), ErrorDeAlmacen> {
        conn.execute_batch(schema::ESQUEMA_V1)
            .map_err(|_| ErrorDeAlmacen::storage("no se pudo crear el esquema del almacén"))?;
        conn.pragma_update(None, "user_version", SCHEMA_VERSION as i64)
            .map_err(|_| ErrorDeAlmacen::storage("no se pudo guardar la versión del almacén"))?;

        let meta = meta::meta_vacia();
        conn.execute(
            "INSERT INTO meta (person_id, device_id, clock_offset, up_to_date) VALUES (?1, ?2, ?3, ?4)",
            params![
                meta.person_id.to_string(),
                meta.device_id.to_string(),
                meta.clock_offset,
                meta.up_to_date
            ],
        )
        .map_err(|_| ErrorDeAlmacen::storage("no se pudo guardar la meta del almacén"))?;

        Ok(())
    })();

    match resultado {
        Ok(()) => {
            conn.execute_batch("COMMIT")
                .map_err(|_| ErrorDeAlmacen::storage("no se pudo confirmar el almacén"))?;
            Ok(())
        }
        Err(error) => {
            let _ = conn.execute_batch("ROLLBACK");
            Err(error)
        }
    }
}

/// Aplica las migraciones que falten, **en orden**. Cada una, en su propia
/// transacción: si una falla, **no se cambia nada**.
fn migrar(conn: &mut Connection, version: &mut u32) -> Result<(), ErrorDeAlmacen> {
    migrations::aplicar_migraciones(version, migrations::migraciones(), &mut |migracion| {
        conn.execute_batch("BEGIN")
            .map_err(|_| "no se pudo empezar la migración".to_string())?;

        let contexto: &mut dyn std::any::Any = &mut *conn;
        match (migracion.aplicar)(contexto) {
            Ok(()) => {
                if conn
                    .pragma_update(None, "user_version", migracion.hasta as i64)
                    .is_err()
                {
                    let _ = conn.execute_batch("ROLLBACK");
                    return Err("no se pudo guardar la versión del almacén".to_string());
                }
                conn.execute_batch("COMMIT")
                    .map_err(|_| "no se pudo confirmar la migración".to_string())
            }
            Err(motivo) => {
                let _ = conn.execute_batch("ROLLBACK");
                Err(motivo)
            }
        }
    })
    .map_err(|_| ErrorDeAlmacen::storage("no se pudo migrar el almacén"))
}

/// Un error al leer del almacén.
fn error_de_lectura() -> ErrorDeAlmacen {
    ErrorDeAlmacen::storage("no se pudo leer el almacén")
}

/// Un error al escribir en el almacén.
fn error_de_escritura() -> ErrorDeAlmacen {
    ErrorDeAlmacen::storage("no se pudo escribir en el almacén")
}
