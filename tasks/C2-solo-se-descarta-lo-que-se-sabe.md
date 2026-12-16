---
id: C2
titulo: Épica · Solo se descarta lo que no se entiende cuando se sabe que la app está al día - la comprobación de «al día», los límites que no borran, guardar sin perder y releer sin perder
estado: pendiente
quien: m3
depende: C1
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas C2
---

# Épica C2 · Solo se descarta lo que se sabe que no es de una versión más nueva

**Lee de `tasks/E-diseno.md` el apartado «Crecer sin rehacer», sobre todo la regla 5b.** Lo
decide el principal (16/12/2026): **un dato que la app no entiende solo se descarta si se ha
comprobado que la app está actualizada y aun así no lo entiende.** Mientras no se sepa, puede ser
de una versión más nueva, y borrarlo lo perdería para siempre.

C1 ya guarda lo que no se entiende (`core/src/local/foreign.ts`, `mailbox.ts`, `sync.ts`,
`client.ts`). Esta épica cierra los cuatro sitios por donde todavía se puede perder.

## Lo que hay hoy (y está mal)

1. `recortaForeign` (`core/src/local/foreign.ts`) **borra los más antiguos** cuando hay más de 1.000
   mensajes o pasan de 20 MiB, sin saber si la app está al día.
2. `sync.ts` **descarta** lo que no entiende si no hay almacén, y lo **pierde** si guardar falla
   (`guardaElDesconocido` traga el error).
3. `arrancaUnaVez` (`client.ts`) **borra** de los guardados lo que ahora se entiende **antes** de
   procesarlo (`rereadForeign` lo quita y después se vuelve a guardar si no se pudo). Un corte entre
   las dos cosas lo pierde.
4. La app (`app/src/sesion.tsx`) lee `version.json` solo para la «Actualización necesaria»: no
   recuerda en ningún sitio si la app está al día.

## Lo que tiene que pasar

### 1. Saber si la app está al día

- `version.json` ya trae `{ version, proto, required, note }`. La app está **al día** cuando lo ha
  leído bien y:
  - su `version` **no es mayor** que la de la app (`VERSION_APP`, con `versionMayor`), y
  - su `proto` **no es mayor** que `CORE_PROTOCOL`.
- Cuando se cumple, la app llama a `client.compat.confirmUpToDate({ version, proto })`. El núcleo lo
  guarda en el `Store` (nuevo `saveUpToDate` / `loadUpToDate`, en memoria y en IndexedDB) **junto
  con el `CORE_PROTOCOL` de esta versión y la hora**.
- Ese «al día» solo vale **para esta versión**: si el `CORE_PROTOCOL` guardado no es el de ahora (se
  ha actualizado la app), no vale y hay que volver a comprobarlo.
- Caduca a los **7 días**: pasado ese tiempo sin volver a comprobarlo, ya no se sabe.
- **Sin conexión, con un error o con un `version.json` que no se entiende, no se confirma nada.**
  Tampoco se borra lo que ya estaba confirmado: simplemente no se renueva.
- Si `version.json` dice que **hay una versión mayor**, se borra la confirmación (ya no está al
  día).

### 2. Descartar solo lo que se sabe

- Nueva función en `foreign.ts`: `descartaLoQueNoEsDelFuturo(store, entiende)`.
  - Solo hace algo si hay un «al día» válido (punto 1).
  - Descarta los mensajes guardados que **esta versión, al día, sigue sin entender** (`entiende`
    devuelve `false`). Ya no pueden ser de una versión más nueva: no valen.
  - Cuenta cuántos descarta (`discarded` en `client.compat.status()`, acumulado en el `Store`).
- Se llama **después** de `confirmUpToDate` y al arrancar (si ya hay un «al día» válido).
- `recortaForeign` cambia:
  - **sin un «al día» válido no borra nunca nada**, pase lo que pase con los límites;
  - con un «al día» válido, antes de recortar se llama a `descartaLoQueNoEsDelFuturo`, y en la
    práctica no queda nada que recortar.
- Nuevo en `client.compat.status()`: `foreignFull: boolean` (los guardados pasan del límite y no se
  puede borrar nada) y `upToDate: { version, proto, at } | null`.

### 3. El buzón y el canal directo, sin perder

- **El buzón** (`mailbox.ts`, `collect`): si los guardados pasan del límite y **no** hay un «al día»
  válido, un mensaje que no se entiende **no se guarda ni se confirma**: se queda en la popdata
  para la próxima recogida (cuando la app se actualice o quede sitio). Nada se borra.
- **Guardar falla:** en el buzón, si `saveForeign` lanza, **no** se hace `ack` (se queda en la
  popdata). En el canal directo (`sync.ts`), el mensaje pasa a una cola en memoria y se reintenta al
  siguiente mensaje que llegue o al cerrar; si sigue fallando, cuenta en
  `client.compat.status().foreignSaveErrors`.
- **Sin almacén** (`store === undefined` en `createSyncEngine`): solo pasa en tests. Se deja como
  está, pero con un comentario que lo diga; la app siempre pasa el almacén (compruébalo con un
  `grep` en `app/src`).

### 4. Releer sin perder

- `rereadForeign` ya **no** borra lo que se entiende. Devuelve los mensajes y quien llama
  (`arrancaUnaVez`) llama a `store.removeForeign([id])` **después** de procesar cada uno con éxito.
- Si procesarlo falla, el mensaje **sigue guardado** (no hay que volver a guardarlo).

### 5. La app

- `app/src/sesion.tsx`: en la consulta de `version.json`, si está al día, llama a
  `client.compat.confirmUpToDate`; si hay una versión mayor, a `client.compat.clearUpToDate()`.
- Si `foreignFull` es `true`, sale el aviso fijo que ya existe de «hay una versión más nueva» (C1.9)
  con este texto, igual en ca y en en con la clave nueva `compat.lleno`:
  - es: «Hay datos que esta versión no entiende y ya no caben. Actualiza la app para no perderlos.»
  - ca: «Hi ha dades que aquesta versió no entén i ja no hi caben. Actualitza l'app per no perdre-les.»
  - en: «There is data this version can't read and there's no more room for it. Update the app so you don't lose it.»

## Tests (nombres literales)

En `core/tests/local_descartar_test.ts`:

- `sin comprobar que esta al dia no se borra nada aunque pase del limite`: 1.005 mensajes que no se
  entienden; `recortaForeign` no borra ninguno; `foreignFull` es `true`.
- `al dia y sin entenderlo se descarta`: con `confirmUpToDate` (mismo `CORE_PROTOCOL`), 3 mensajes
  que no se entienden y 1 que sí; quedan 0 guardados que no se entienden y `discarded` es 3.
- `el al dia de otra version no vale`: se guarda un «al día» con `CORE_PROTOCOL - 1`; no se descarta
  nada.
- `el al dia caduca a los 7 dias`: con el reloj 7 días y 1 minuto después, no se descarta nada.
- `una version mayor publicada quita el al dia`: `clearUpToDate` y no se descarta nada.
- `el buzon lleno deja el mensaje en la popdata`: con el límite pasado y sin «al día», el mensaje que
  no se entiende no recibe `ack` y no se guarda.
- `si guardar falla el buzon no confirma`: un `Store` cuyo `saveForeign` lanza; no hay `ack`.
- `el canal directo reintenta lo que no pudo guardar`: el primer `saveForeign` lanza y el segundo
  no; al final el mensaje está guardado.
- `releer no borra lo que no se pudo procesar`: un mensaje que se entiende pero cuyo proceso lanza
  sigue guardado después de `arrancaUnaVez`.
- `los eventos que no se entienden no se descartan nunca`: con «al día» válido, un evento de un tipo
  desconocido en un libro sigue en el libro (`newerEvents` lo cuenta).

En la app, un test de `sesion` (o el e2e que ya mira `version.json`): con `version.json` igual a la
app, se llama a `confirmUpToDate`; con uno mayor, a `clearUpToDate`; sin red, a ninguno.

## Cómo partir

1. `Store`: `saveUpToDate` / `loadUpToDate` / `clearUpToDate` y el contador de descartados, en
   memoria y en IndexedDB (sube la versión del esquema; test de la migración desde la anterior).
2. `foreign.ts` y `client.compat` (`confirmUpToDate`, `clearUpToDate`, `status` con lo nuevo) con
   sus tests.
3. El buzón y el canal directo sin perder (punto 3) con sus tests.
4. Releer sin perder (punto 4) con su test.
5. La app (punto 5), los textos en es/ca/en y su test.
6. Documentación: la regla 5b en `core/README.md` y en el apartado «Versiones» de
   `tasks/L-diseno.md`.

## Fuera de alcance

- Las fotos (no hay todavía). Cuando lleguen, siguen esta misma regla.
- Avisar a la otra persona de que su mensaje se descartó.
