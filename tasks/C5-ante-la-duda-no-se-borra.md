---
id: C5
titulo: Épica · Ante la duda, no se borra - leer version.json sin caché y sin dar nada por supuesto, la hora del servidor y nunca la del dispositivo, las contradicciones quitan el «al día», dos lecturas separadas para confirmarlo y lo descartado se aparta 90 días en vez de borrarse
estado: pendiente
quien: m3
depende: C4
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas C5
---

# Épica C5 · Ante la duda, no se borra

**Lee de `tasks/E-diseno.md` la regla 5b y C2, C3.** Lo decide el principal (16/12/2026): **un
fallo al saber si hay una actualización no puede hacer perder datos.** Saber si la app está al día
depende de la red, de cachés, de lo que se publica y del reloj, y todo eso puede fallar. Así que:

- **ante cualquier duda, la app no está al día** (y no se descarta nada);
- **descartar no es borrar**: lo descartado se aparta, se puede recuperar y solo se borra mucho
  después.

## Lo que hay hoy (y puede fallar)

1. `confirmarElAlDia` (`app/src/sesion.tsx`) hace `fetch("/version.json")` **sin quitar la caché**:
   una copia vieja (del navegador, de un proxy o del service worker que llegará en UI5) dice que no
   hay nada nuevo cuando sí lo hay.
2. Si falta `proto` en `version.json`, lo toma como `0` y **confirma igual**. Si falta `version`,
   también. Tampoco mira si `proto` es mayor que `CORE_PROTOCOL`.
3. **No mira las contradicciones**: otro dispositivo ya ha dicho (en su resumen, `proto`, guardado
   por `mailbox.ts` en el estado del dispositivo) que usa un protocolo más nuevo, o un libro tiene
   un `book_requires` con un `proto` mayor; aun así, la app se da por al día.
4. **Una sola lectura basta** para confirmar, y `descartaLosQueNoEntiende` (`core/src/local/foreign.ts`)
   **borra para siempre** en el momento.
5. Todo lo que cuenta tiempo (los 7 días del «al día») usa **el reloj del dispositivo**, y ese reloj
   puede estar muy mal: hay ordenadores con la pila de la BIOS gastada que arrancan en el año 2000 o
   en otra fecha. **Ningún plazo de esta épica puede depender del reloj del dispositivo.**

## Lo que tiene que pasar

### 1. Leer `version.json` sin dar nada por supuesto (app)

- `fetch("/version.json?t=<número al azar>", { cache: "no-store" })`, con un comentario: el service
  worker (UI5) **no** puede guardar `version.json` en caché. (Al azar, no la hora: la hora puede
  estar mal.)
- **La hora del servidor**: la cabecera `Date` de esa respuesta. Si falta o no se entiende, la
  lectura **no vale** (no se confirma nada). Es la única hora que usa esta épica.
- Solo vale si `version` es un texto con forma `N.N.N` y `proto` es un **entero ≥ 1**. Si falta
  cualquiera de los dos o no tiene esa forma: **no se hace nada** (ni confirmar ni quitar).
- **Coherencia con esta app** (si no se cumple, no se confirma nada):
  - si la `version` publicada es **mayor** que `VERSION_APP` o el `proto` publicado es **mayor** que
    `CORE_PROTOCOL`: `clearUpToDate` (como hoy, más el `proto`);
  - si la `version` publicada es **menor** que `VERSION_APP` o el `proto` publicado es **menor** que
    `CORE_PROTOCOL`: lo publicado es más viejo que la propia app (una caché o una publicación a
    medias). **No se confirma** (tampoco se quita lo que había).
  - solo si **coinciden** las dos (`version` igual a `VERSION_APP` y `proto` igual a
    `CORE_PROTOCOL`), se llama a `confirmUpToDate({ version, proto, serverAt })`, con `serverAt` la
    hora del servidor (cabecera `Date`) en milisegundos.

### 2. Las contradicciones quitan el «al día» (núcleo)

`alDiaValido` (o una función nueva que lo envuelva y use el almacén) devuelve `false`, y
`compat.status().upToDate` es `null`, si **cualquiera** de estas se cumple:

- algún dispositivo guardado (`loadDeviceState` de cualquier libro) tiene `proto > CORE_PROTOCOL`;
- algún libro tiene un `book_requires` con `proto > CORE_PROTOCOL`;
- la hora del servidor va hacia atrás: un `serverAt` menor que el de la lectura anterior (un
  servidor o una caché raros): se borran el candidato y la confirmación.

**Nada de esto mira el reloj del dispositivo.**

Todo lo que mira si está al día (buzón, canal, descartar, `status`) usa esta misma función.

### 3. Dos lecturas separadas para confirmar (núcleo)

- `confirmUpToDate` ya no confirma a la primera: la primera lectura buena guarda un **candidato**
  (`{ version, proto, coreProto, serverAt }`). La confirmación llega con **otra lectura buena con la
  misma `version` y el mismo `proto`, con un `serverAt` al menos 1 hora mayor** que el del candidato
  (horas del servidor, no del dispositivo).
- **Fuera la caducidad de 7 días** con el reloj del dispositivo. En su lugar: **descartar solo pasa
  justo después de una confirmación**, en la misma llamada a `confirmUpToDate` (con la hora del
  servidor de esa lectura). Sin una lectura buena en ese momento, no se descarta nada, por mucho que
  hubiera una confirmación antes.
- Si entre las dos llega un `clearUpToDate` o una lectura distinta, el candidato se borra y se
  empieza de nuevo.
- `compat.status().upToDate` solo da la confirmación, nunca el candidato.

### 4. Descartar es apartar (núcleo, almacén)

- Nuevo en el `Store` (en memoria y en IndexedDB, **sube la versión del esquema** con el test de la
  migración desde la anterior): `saveSetAside(mensajes)`, `loadSetAside()`, `removeSetAside(ids)`.
  Cada mensaje apartado lleva `setAsideAt`: la **hora del servidor** de la lectura que lo apartó
  (nunca la del dispositivo).
- `descartaLosQueNoEntiende` **no borra**: mueve a apartados (primero guarda en apartados y
  **después** quita de los guardados; si se corta en medio, el mensaje está en los dos sitios, nunca
  en ninguno).
- **Al arrancar una versión nueva** (`arrancaUnaVez`), también se releen los apartados: lo que ahora
  se entiende se procesa y se quita de apartados (como los guardados, C2.4).
- **Borrar de verdad** un apartado solo pasa justo después de una confirmación (punto 3) y si la
  **hora del servidor** de esa lectura es al menos **90 días** mayor que su `setAsideAt`. Nunca con
  la hora del dispositivo.
- Los apartados van en la **copia de seguridad** (`exportBackup` / `importBackup`, sin subir
  `BACKUP_VERSION` si el campo es opcional al leer: una copia sin apartados sigue valiendo).
- `compat.status()`: `discarded` cuenta los apartados que hay (no los borrados); nuevo
  `purged` con los borrados de verdad.

### 5. Lo que no cambia

- Los eventos de un libro y los libros de un tipo desconocido **no se apartan ni se borran nunca**.
- `pendingChanges` (C3) no cuenta los apartados.

## Tests (nombres literales)

En `core/tests/local_ante_la_duda_test.ts`:

- `un dispositivo con un protocolo mas nuevo quita el al dia`
- `un book_requires con un protocolo mas nuevo quita el al dia`
- `la hora del servidor hacia atras quita el al dia`
- `una sola lectura no confirma`
- `dos lecturas iguales separadas una hora confirman`: la segunda con un `serverAt` 59 minutos mayor
  no confirma; con 60, sí.
- `el reloj del dispositivo no cuenta`: con el reloj del dispositivo en el año 2000 y en el 2040, el
  resultado de los demás tests es el mismo (el reloj del dispositivo se pasa a propósito mal).
- `sin confirmar en ese momento no se descarta`: hay una confirmación de hace un rato, pero no se
  llama a `confirmUpToDate`: no se aparta nada.
- `una lectura distinta entre medias vuelve a empezar`
- `descartar aparta y no borra`: con «al día» válido, 3 que no se entienden quedan en apartados y no
  en los guardados.
- `lo apartado se recupera al actualizar`: un apartado que la versión nueva entiende se procesa.
- `lo apartado solo se borra a los 90 dias y al dia`: con una confirmación cuyo `serverAt` es 89 días
  mayor, no; con 90, sí, y `purged` es 1; con el reloj del dispositivo 200 días adelantado y sin
  confirmación, no.
- `los apartados van en la copia de seguridad`
- `una copia sin apartados se sigue importando`

En la app (el test de `sesion` o `app/e2e/versiones.spec.ts`): `version.json` sin `proto`, sin
`version`, sin cabecera `Date`, con una versión menor que la app y con un `proto` menor no confirman
nada; uno igual sí (como candidato, con su `serverAt`); el `fetch` lleva `cache: "no-store"`.

## Cómo partir

1. El almacén: apartados y el candidato del «al día» (en memoria y en IndexedDB, con la migración).
2. El núcleo: la función única de «al día» con las contradicciones y el reloj (punto 2).
3. El núcleo: las dos lecturas (punto 3).
4. El núcleo: descartar es apartar, releer los apartados al arrancar y borrar a los 90 días (punto
   4), y la copia de seguridad.
5. La app: leer `version.json` sin caché y sin suponer nada (punto 1).
6. Documentación: la regla 5b en `core/README.md` («ante la duda, no se borra»).

## Fuera de alcance

- El service worker (UI5); allí se apunta que `version.json` va siempre a la red.
