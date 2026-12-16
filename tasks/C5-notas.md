# Notas de C5 · Ante la duda, no se borra

Son decisiones que **la épica no fija** y que he tenido que tomar para poder escribir los briefs. No
son textos visibles ni cambios de la API: son cosas que el principal tiene que saber (o confirmar).

## 1 · Cómo se cuenta `purged` (el contador de los borrados de verdad)

**Lo que dice la épica**: «`compat.status()`: `discarded` cuenta los apartados que hay (no los
borrados); nuevo `purged` con los borrados de verdad».

**Lo que no dice**: cómo se sabe cuántos se han borrado de verdad. El `Store` no tiene un contador de
purgados (y **C5.1** no lo añade).

**Lo que he decidido** (en **C5.5**): `purged` se **calcula**:

```
purged = max(0, descartadosDeSiempre - apartadosQueHay)
```

- `descartadosDeSiempre` es el contador acumulado del `Store` (`loadDiscardedCount()`), que **C5.4** sigue
  subiendo cada vez que se aparta algo.
- `apartadosQueHay` es lo que hay ahora en apartados (`loadSetAside().length`).
- La diferencia son los que ya se han borrado de verdad (90 días y con el «al día» confirmado).

**Si el principal prefiere** un contador propio en el `Store` (un `addPurged` / `loadPurgedCount`, con su
subida de versión del esquema), hay que decirlo: eso tocaría **C5.1** (el almacén) y **C5.5** (el
contador).

## 2 · `discarded` cambia de significado

Hoy `discarded` es el **contador acumulado** de lo que se ha descartado (el `Store` lo guarda y **no** baja
nunca). Con **C5.5**, `discarded` pasa a ser **los apartados que hay ahora** (un número que **baja**
cuando algo se borra de verdad).

- Ojo: eso significa que el **contador acumulado** del `Store` (`loadDiscardedCount()`) **sigue** existiendo
  (lo usa `purged`), pero **la app** ya no lo ve con ese nombre.
- **La app no lo usa hoy**: `app/src/pantallas/cuenta.tsx` y `casas.tsx` no leen `discarded` (leen
  `pendingChanges`). Así que **no** hay ningún texto visible que haya que cambiar. Pero si en algún
  momento se enseñaba, el texto («N descartados») ya no valdría igual.
- **El `discarded` del `Store`** (`addDiscarded` / `loadDiscardedCount`) **no** se borra: lo que se aparta
  **sigue** sumando al contador (para que `purged` se pueda calcular).

## 3 · La confirmación guardada (`StoredUpToDate.at`) pasa a ser hora del **servidor**

**Lo que dice la épica**: la hora del servidor es «la única hora que usa esta épica», y la confirmación
guarda la hora del servidor de la lectura que confirmó.

**Lo que no dice**: qué pasa con las confirmaciones **guardadas antes** (con la hora del **dispositivo** en
el `at`).

**Lo que he decidido** (en **C5.3**): **no** se migran. Una confirmación vieja (con la `at` del
dispositivo) **sigue valiendo** (mientras su `coreProto` sea el de ahora), pero:
- su `at` **no** es una hora de servidor (y por eso **no** sirve para el `setAsideAt` de los apartados ni
  para la cuenta de los 90 días),
- y como la app **siempre** vuelve a leer el `version.json` al abrir la sesión (que es lo que hace
  **C5.6**), la confirmación se **renueva** con la hora del servidor en la primera lectura buena.

**Aviso**: en el dispositivo que ya tenga una confirmación vieja, la **primera** lectura buena **no**
confirma (es un candidato) y la **segunda** (una hora de servidor después) sí. Hasta entonces, el
dispositivo **no** puede apartar nada (no hay hora de servidor fiable). Es lo que quiere la épica
(«ante la duda, no se borra»), pero **que lo sepa el principal**.

## 4 · El `at` del candidato y el `setAsideAt` de los apartados

Los dos son **horas de servidor** (nunca del dispositivo). Los campos que ya existían (`ForeignMessage.at`
y `StoredUpToDate.at`) **no** cambian de significado (siguen siendo la hora del **dispositivo** de cuando
llegó el mensaje): los nuevos (`StoredUpToDateCandidate.serverAt` y `StoredSetAside.setAsideAt`) son los
**únicos** que llevan hora del servidor.

Esto quiere decir que hay **dos** clocks en el mismo tipo (`StoredUpToDate`): su `at` es ahora la hora del
**servidor** de la lectura que confirmó (antes era la del dispositivo). Es el mismo campo con otro
significado, y por eso **no** hay migración: una confirmación vieja tiene la hora del dispositivo en el
`at` (ver el punto 3).

## 5 · El `?t=` al azar del `version.json` y los e2e

La URL del `version.json` pasa a ser `/version.json?t=<número al azar>` (para que la caché no la sirva, y
con un número al azar y **no** la hora, porque la hora puede estar mal).

- Eso **rompe** los `page.route("**/version.json", …)` de los e2e: el patrón tiene que casar con la URL
  **entera**. Hay que cambiarlo a **`"**/version.json*"`** en los **tres** sitios de
  `app/e2e/versiones.spec.ts` y en los **dos** de `app/e2e/alcance.spec.ts`.
- Está avisado en el brief de **C5.6**.

## 6 · Los libros que solo tienen estados de dispositivos

`store.listBooks()` (el modelo que hay) devuelve los libros con **eventos** o con **claves**: **no** los que
solo tienen estados de dispositivos. Un libro así **no** tiene eventos (ni `book_requires`) que mirar, así
que **no** se pierde ninguna contradicción por no mirarlo. No he añadido un método nuevo al `Store` para
esto (sería otro cambio de la interfaz).

## 7 · Lo que la épica deja fuera y no he tocado

- El **service worker** (de **UI5**): fuera de alcance. Lo que **C5.6** hace es poner el `cache:
  "no-store"` y el `?t=` al azar, con el comentario que explica que el service worker **no** puede
  guardar el `version.json` en caché.
- Los **textos visibles**: esta épica **no** añade ninguno (no hay ninguna pantalla nueva ni ningún aviso
  nuevo). `pendingChanges` **no** cuenta los apartados (lo dice la épica: «`pendingChanges` (C3) no cuenta
  los apartados»).
- Los **libros de ejemplo congelados** (`core/tests/congelados/v0.1`): esta épica **no** cambia cómo se
  pliega ningún libro (el `book_requires` y los resúmenes se leen igual), así que los congelados **no**
  cambian. El criterio de las subtareas del núcleo (`make test`) los comprueba.
