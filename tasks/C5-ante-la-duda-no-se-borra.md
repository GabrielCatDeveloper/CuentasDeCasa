---
id: C5
titulo: Épica · Ante la duda, no se borra - leer version.json sin caché y sin dar nada por supuesto, las contradicciones quitan el «al día», dos lecturas separadas para confirmarlo y lo descartado se aparta 90 días en vez de borrarse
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
5. El «al día» caduca a los 7 días mirando el reloj, pero **si el reloj va hacia atrás** (`now`
   menor que `at`), sigue valiendo.

## Lo que tiene que pasar

### 1. Leer `version.json` sin dar nada por supuesto (app)

- `fetch("/version.json?t=<ahora>", { cache: "no-store" })`, con un comentario: el service worker
  (UI5) **no** puede guardar `version.json` en caché.
- Solo vale si `version` es un texto con forma `N.N.N` y `proto` es un **entero ≥ 1**. Si falta
  cualquiera de los dos o no tiene esa forma: **no se hace nada** (ni confirmar ni quitar).
- **Coherencia con esta app** (si no se cumple, no se confirma nada):
  - si la `version` publicada es **mayor** que `VERSION_APP` o el `proto` publicado es **mayor** que
    `CORE_PROTOCOL`: `clearUpToDate` (como hoy, más el `proto`);
  - si la `version` publicada es **menor** que `VERSION_APP` o el `proto` publicado es **menor** que
    `CORE_PROTOCOL`: lo publicado es más viejo que la propia app (una caché o una publicación a
    medias). **No se confirma** (tampoco se quita lo que había).
  - solo si **coinciden** las dos (`version` igual a `VERSION_APP` y `proto` igual a
    `CORE_PROTOCOL`), se llama a `confirmUpToDate`.

### 2. Las contradicciones quitan el «al día» (núcleo)

`alDiaValido` (o una función nueva que lo envuelva y use el almacén) devuelve `false`, y
`compat.status().upToDate` es `null`, si **cualquiera** de estas se cumple:

- algún dispositivo guardado (`loadDeviceState` de cualquier libro) tiene `proto > CORE_PROTOCOL`;
- algún libro tiene un `book_requires` con `proto > CORE_PROTOCOL`;
- el reloj va hacia atrás: `now < at` de la confirmación.

Todo lo que mira si está al día (buzón, canal, descartar, `status`) usa esta misma función.

### 3. Dos lecturas separadas para confirmar (núcleo)

- `confirmUpToDate` ya no confirma a la primera: la primera lectura buena guarda un **candidato**
  (`{ version, proto, coreProto, at }`). La confirmación llega con **otra lectura buena con la misma
  `version` y el mismo `proto`, al menos 1 hora después** de la primera.
- Si entre las dos llega un `clearUpToDate` o una lectura distinta, el candidato se borra y se
  empieza de nuevo.
- `compat.status().upToDate` solo da la confirmación, nunca el candidato.

### 4. Descartar es apartar (núcleo, almacén)

- Nuevo en el `Store` (en memoria y en IndexedDB, **sube la versión del esquema** con el test de la
  migración desde la anterior): `saveSetAside(mensajes)`, `loadSetAside()`, `removeSetAside(ids)`.
  Cada mensaje apartado lleva `setAsideAt`.
- `descartaLosQueNoEntiende` **no borra**: mueve a apartados (primero guarda en apartados y
  **después** quita de los guardados; si se corta en medio, el mensaje está en los dos sitios, nunca
  en ninguno).
- **Al arrancar una versión nueva** (`arrancaUnaVez`), también se releen los apartados: lo que ahora
  se entiende se procesa y se quita de apartados (como los guardados, C2.4).
- **Borrar de verdad** un apartado solo pasa si se cumplen las dos: lleva **90 días** apartado **y**
  en ese momento hay un «al día» válido (punto 2 y 3). Se hace al arrancar, nunca en otro momento.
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
- `el reloj hacia atras quita el al dia`
- `una sola lectura no confirma`
- `dos lecturas iguales separadas una hora confirman`: la segunda a los 59 minutos no confirma; a
  los 60, sí.
- `una lectura distinta entre medias vuelve a empezar`
- `descartar aparta y no borra`: con «al día» válido, 3 que no se entienden quedan en apartados y no
  en los guardados.
- `lo apartado se recupera al actualizar`: un apartado que la versión nueva entiende se procesa.
- `lo apartado solo se borra a los 90 dias y al dia`: a los 89 días no; a los 90 sin «al día» no; a
  los 90 con «al día», sí, y `purged` es 1.
- `los apartados van en la copia de seguridad`
- `una copia sin apartados se sigue importando`

En la app (el test de `sesion` o `app/e2e/versiones.spec.ts`): `version.json` sin `proto`, sin
`version`, con una versión menor que la app y con un `proto` menor no confirman nada; uno igual sí
(como candidato); el `fetch` lleva `cache: "no-store"`.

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
