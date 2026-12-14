---
id: C1
titulo: Épica · Preparado para crecer - lo desconocido se guarda y no se pierde (eventos, campos, libros y mensajes de versiones más nuevas), la versión en los resúmenes y los libros de ejemplo congelados
estado: pendiente
quien: m3
depende: UIX
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas C1
---

# Épica C1 · Preparado para crecer

**Lee `tasks/L-diseno.md` y, de `tasks/E-diseno.md`, el apartado «Crecer sin rehacer».** Lo decide
el principal (14/12/2026), a petición de la persona responsable: preparar la lógica para crecer
sin rehacer.

**Por qué va antes de publicar.** La primera versión publicada se quedará instalada en móviles que no
actualizan, y va a recibir datos de las versiones nuevas: Mis gastos, planes, comunidades, fotos,
votaciones. **No puede perderlos ni romperse.** Esto solo se arregla si ya viene en la primera
versión.

**Lo que no es esta épica**: reorganizar el código en «espacios» y «módulos» (eso es L9, más
adelante). Aquí **no cambia ningún formato de datos** ni la API que ya usa la app. Solo se añade.

## 1. Lo que una versión no conoce, se guarda y no cuenta (núcleo)

- **Registro de tipos** (`core/src/local/registry.ts`, nuevo):
  - **Por tipo de libro** (`house`, `me` y `pair`): la lista de los `kind` que conoce esta versión.
    Sale de los reductores que ya hay. Que no quede ninguno fuera: un test compara el registro con
    los `case` de los reductores.
  - `bookType(name)` devuelve `"house" | "me" | "pair" | null`. El `null` es un libro de un tipo que
    esta versión no conoce.
  - `CORE_PROTOCOL = 1`: el nivel de los formatos de datos. Sube cada vez que una versión añade un
    tipo de evento, de libro o de mensaje. El README dice cuándo se sube.
- **Eventos de un `kind` que no está en el registro de su libro**:
  - **no son un rechazo**: no salen en «tus cambios que no han contado» ni en el historial como
    rechazados;
  - se cuentan como **de una versión más nueva**.

  Los `unknown_kind` de cada reductor siguen igual por dentro: lo nuevo es mirarlo **contra el
  registro**, no contra cada reductor.
- **Campos que no se conocen**: se ignoran. **Ninguna validación puede rechazar un evento por traer
  un campo de más en `data`**. Revisa todas (`canEmit*`) y arregla la que lo haga.
- **Libros de un tipo que no se conoce** (`bookType` = `null`):
  - se guardan;
  - se sincronizan (resúmenes y reenvío) como cualquier libro del que se tiene la clave;
  - entran en la copia de seguridad;
  - **no se pliegan**.

  Ningún sitio puede fallar al encontrarse uno: ni la lista de casas, ni los dispositivos, ni el
  historial, ni la copia.
- **Cliente**: `client.compat.status()` devuelve:
  ```ts
  {
    newerEvents: number;     // eventos de tipos que esta versión no conoce (en libros que sí conoce)
    unknownBooks: number;    // libros de tipos que esta versión no conoce
    storedMessages: number;  // mensajes del buzón o del canal guardados sin entender (punto 2)
    olderPeers: { personId: string; name: string; deviceName: string }[]; // punto 3
  }
  ```
  `newerVersion: boolean` es `true` si cualquiera de los tres primeros es mayor que 0.
- **Copia de seguridad**:
  - lleva también los libros de tipos desconocidos y los mensajes guardados (punto 2);
  - al importar una copia con una `v` mayor que la que conoce esta versión:
    - `code`: `backup_newer_version`;
    - mensaje: `Esta copia es de una versión más nueva de la app. Actualiza la app para abrirla.`

## 2. Los mensajes que no se entienden, se guardan (buzón y canal directo)

- Hoy `mailbox.ts` (`collect`) **descarta y confirma** lo que no es un resumen ni un paquete. Con
  eso se perderían los mensajes de las versiones nuevas: fotos, invitaciones a planes, lo que
  venga.
- **Ahora**, lo que no se entiende **se guarda tal cual** en el almacén (`saveForeign`,
  `loadForeign` y `removeForeign`, con `{ id, text, at }`) y **después** se confirma, como los
  paquetes.
- Lo mismo con un mensaje del canal directo (`PeerChannel`) que no se entiende.
- **Al arrancar**, y después de **cambiar de versión**, se vuelven a leer los guardados:
  - lo que ahora se entiende se procesa y se borra;
  - lo demás se queda.
- **Límite**: 1.000 mensajes o 20 MiB. Por encima, se borran los más viejos.
- **`Store`** gana los tres métodos:
  - en `MemoryStore`;
  - en la app, `app/src/almacen/indexeddb.ts`: tabla `extranjeros`, `VERSION` de 2 a 3, con un test
    de que una base de datos de la versión 2 se abre y conserva todo.

## 3. Cada dispositivo dice su versión

- El resumen (`"v2|<libro>|<json>"`) gana dos campos opcionales en su JSON:
  - `app`, la versión de la app (`app/package.json`), que el núcleo recibe al crear el cliente;
  - `proto`, el `CORE_PROTOCOL`.

  Un resumen sin ellos es de una versión anterior a esta: `proto` 0.
- **Por la regla 2**, añadir campos no rompe a nadie. Comprueba que el `parseSummary` actual acepta
  campos de más, con un test.
- `olderPeers`: personas con las que se comparte algún libro y cuyo **último** resumen (de cualquiera
  de sus dispositivos activos) tiene un `proto` menor que el de este. `deviceName` es el nombre de
  ese dispositivo.

## 4. Libros de ejemplo congelados

- `core/tests/congelados/v0.1/` contiene:
  - un libro de casa que use **todos** los `kind` de `house`;
  - uno `me` con todos los suyos;
  - uno `pair` con los suyos.

  Se generan con un script determinista (reloj y aleatorio fijos): `make congelar`. Junto a cada uno,
  el **estado esperado** en JSON (lo que dan los `*Out` del cliente) y un `LEEME.md`: **estos
  ficheros no se cambian nunca**. Cada versión publicada añade su carpeta.
- `core/tests/local_congelados_test.ts`: pliega cada libro de cada carpeta y compara con su estado.
  - **Si una versión nueva da otro estado, el test falla**: se ha roto algo publicado.
  - Además, cada libro con un evento de un `kind` inventado (`"zz_future"`) y con un campo inventado
    en cada evento (`"_futuro": 1`) da **el mismo estado**, y `newerEvents` = 1.

## 5. En la app: el aviso

- **Si `newerVersion`**, un aviso arriba, en las pantallas de casa y de cuenta, que no tapa nada:
  - es: `Hay cambios hechos con una versión más nueva de la app. Actualiza la app para verlos.`
  - ca: `Hi ha canvis fets amb una versió més nova de l'app. Actualitza l'app per veure'ls.`
  - en: `There are changes made with a newer version of the app. Update the app to see them.`

  El botón para actualizar lo pone UI5 (la app instalable). Aquí, solo el texto.
- **En la pantalla de dispositivos y sincronización**, por cada persona de `olderPeers`:
  - es: `{persona} usa una versión antigua de la app: puede que no vea lo último.`
  - ca: `{persona} fa servir una versió antiga de l'app: potser no veu el més recent.`
  - en: `{persona} is using an older version of the app and may not see the latest changes.`

  Si esa pantalla aún no existe (llega con UI4), la nota va a `tasks/C1-notas.md` para UI4, y aquí
  solo el aviso de arriba.
- Un e2e: con un evento de un `kind` inventado metido en el almacén, sale el aviso; sin él, no.

## 6. Documentación

- `tasks/L-diseno.md`: un apartado «Versiones» con las reglas 1 a 8 de «Crecer sin rehacer» (las de
  los datos), resumidas, y enlace a `E-diseno.md`.
- `core/README.md`:
  - el registro;
  - `CORE_PROTOCOL` y cuándo sube;
  - `client.compat`;
  - los libros congelados y cómo se congela una versión nueva (al publicar).
- `ESTADO.md` (`make estado-escribir`).

## Cómo partir

1. El registro de tipos, `bookType` y `CORE_PROTOCOL`, con el test que lo compara con los reductores.
2. Los eventos de versiones nuevas: no son rechazos, se cuentan. Más la auditoría de los campos de
   más en todas las validaciones.
3. Los libros de tipos desconocidos: guardar, sincronizar y copia de seguridad, sin plegar. Más
   `backup_newer_version`.
4. Los mensajes que no se entienden: `Store` (memoria e IndexedDB v3, con su test de la v2), el
   buzón, el canal y volver a leerlos al arrancar.
5. La versión en los resúmenes y `olderPeers`; `client.compat.status()`.
6. Los libros congelados v0.1, `make congelar` y su test.
7. El aviso en la app (es, ca y en) y su e2e.
8. Documentación: L-diseno, core/README y ESTADO.
