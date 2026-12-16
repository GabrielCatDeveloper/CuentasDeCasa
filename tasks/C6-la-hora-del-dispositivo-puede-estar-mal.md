---
id: C6
titulo: Épica · La hora del dispositivo puede estar mal - una hora fiable (la del servidor), el aviso de hora mal puesta, los eventos nuevos con la hora buena, el mes de cada aportación guardado y ninguna regla de plazos que una hora mala adelante
estado: pendiente
quien: m3
depende: C5
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas C6
---

# Épica C6 · La hora del dispositivo puede estar mal

Lo decide el principal (16/12/2026): **hay gente con problemas en la BIOS** (la pila gastada) y su
ordenador arranca con la fecha mal: el año 2000, el 2010 o años en el futuro. También hay móviles
con la hora cambiada a mano. **Una hora mala no puede descuadrar las cuentas, ni saltarse un plazo,
ni romper la app.**

**Lee `tasks/L-diseno.md` (el orden de los eventos es `(lamport, author, id)`, no la hora: eso ya
está bien) y el apartado «Crecer sin rehacer» de `tasks/E-diseno.md` (las reglas 1, 2 y 6: un campo
nuevo opcional, sí; cambiar lo que significa uno que existe, no).**

## Lo que hay hoy (y una hora mala rompe)

1. **El mes de una aportación** sale de `createdAt`, la hora del dispositivo que la crea
   (`balances.ts`, `quota.ts`, `refunds.ts`: `periodOf(new Date(aportacion.createdAt))`). Con el
   reloj en el año 2000, la aportación cae en enero de 2000 y **la cuota del mes no cuadra**.
2. **El mes en curso** (`charges.ts`, `client.ts`: `periodOf(new Date(reloj()))`) también sale del
   reloj del dispositivo.
3. **Reglas con plazos** que miran el `at` de los eventos o el reloj (hay que repasarlas todas):
   - la baja de admin a las 24 h (`house.ts`, `DEMOTION_HORAS`);
   - rotar la clave de la casa a los 30 días (`needsRotation`);
   - las invitaciones que caducan a los 7 días (`join.ts`);
   - los dispositivos que cuentan 60 días (`devices.ts`).
   Un dispositivo con la hora **adelantada** puede firmar un evento que dice que ya han pasado las
   24 h; uno con la hora **atrasada**, una invitación que no caduca nunca.
4. Los eventos nuevos llevan en `at` la hora del dispositivo, sea cual sea.

## Lo que tiene que pasar

### 1. Una hora fiable (núcleo)

- Nuevo `core/src/local/clock.ts` con `createTrustedClock(store, deviceNow)`:
  - **la referencia es la hora del servidor**: la cabecera `Date` de las respuestas de popdata y de
    `version.json`. Ojo: popdata está en otro origen, y el navegador solo deja leer `Date` si
    el servidor manda `Access-Control-Expose-Headers: Date` (lo pondrá el principal en el servidor
    de popdata). Si no se puede leer, se usa solo la de `version.json` (mismo origen), sin fallar. Cada vez que llega una, se guarda en el `Store` el **desfase**
    (`serverAt - deviceNow()`) y la hora del servidor (`saveClockOffset` / `loadClockOffset`, en
    memoria y en IndexedDB, subiendo la versión del esquema con el test de la migración);
  - `now()` = `deviceNow() + desfase` si hay desfase guardado;
  - **sin desfase todavía** (nunca ha hablado con el servidor): `now()` = la hora del dispositivo,
    pero **nunca menor** que la última hora buena que se sabe (la mayor entre la última del
    servidor guardada y el `at` más alto de los eventos de los libros que tiene) ni que
    `BUILD_TIME` (la fecha en que se construyó la app, que Vite pone como constante);
  - `isSuspect()`: `true` si el desfase pasa de **5 minutos**, o si sin desfase la hora del
    dispositivo es menor que `BUILD_TIME` o mayor que `BUILD_TIME` + 5 años.
- **Todo** lo que hoy usa `Date.now()` o `reloj()` en `core/src/local` para escribir eventos o decidir
  el mes en curso pasa a usar `now()`. El reloj del dispositivo solo se pasa a `createTrustedClock`.
- Los **otros dispositivos** no sirven de referencia (también pueden tener la hora mal).

### 2. El mes de cada aportación, guardado (núcleo)

- Al crear una aportación (y cualquier evento cuyo mes cuente para las cuentas: repásalos), el
  evento lleva un campo nuevo **opcional** `period` (`"AAAA-MM"`), el mes con la hora fiable.
- Al plegar: si el evento trae `period`, se usa ese; si no (los eventos viejos), `createdAt` como
  hasta ahora. Es un campo nuevo opcional (regla 1 y 2): una versión vieja lo ignora y sigue
  plegando igual que antes.
- Un `period` que no tiene la forma `AAAA-MM` se ignora (como si no estuviera).

### 3. Los plazos que una hora mala no adelanta (núcleo)

Principio: **ante la duda, se espera más, nunca menos.** Repasa todas las reglas con plazos (la
lista de arriba y las que encuentres con `grep -rn "at\b\|Date.now\|reloj()" core/src/local`) y, en
el informe de la primera subtarea, deja la lista con lo que hace cada una. Para cada una:

- **la hora de un evento no puede ser menor que la de los que lo preceden**: al plegar, la hora que
  cuenta de un evento es el máximo entre su `at` y la hora que cuenta del evento anterior en el orden
  `(lamport, author, id)`. Así una hora atrasada no hace que algo parezca más viejo;
- **un plazo que se cumple** (las 24 h de la baja de admin) necesita, además de que las horas lo
  digan, que lo confirme **un evento de otra persona** o una lectura del servidor posterior: con una
  sola hora adelantada no basta. Si no hay forma de confirmarlo, el plazo **no** se da por cumplido;
- **un plazo que caduca** (la invitación de 7 días) se mira con la hora fiable de quien la recibe,
  y si su hora es sospechosa (`isSuspect`), la invitación **no** caduca por eso;
- **rotar la clave a los 30 días**: con la hora sospechosa no se rota (se rotará cuando sea fiable).

### 4. El aviso (app)

- Si `isSuspect()` es `true`, un aviso fijo de tipo `info` en «Mis casas» (como los de C1.9), con
  estas claves y textos literales:
  - `reloj.mal`:
    - es: «La fecha o la hora de este dispositivo no son correctas. CuentasDeCasa usa la hora buena, pero conviene arreglarla en los ajustes del sistema.»
    - ca: «La data o l'hora d'aquest dispositiu no són correctes. CuentasDeCasa fa servir l'hora bona, però convé arreglar-la a la configuració del sistema.»
    - en: «This device's date or time is wrong. CuentasDeCasa uses the right time, but you should fix it in your system settings.»
- Las fechas que la app propone en los formularios (la de un gasto, el mes) salen de la hora
  fiable, no de `new Date()`.
- La app pasa al cliente la hora del servidor de la respuesta de `version.json` (cabecera `Date`).

## Tests (nombres literales)

En `core/tests/local_reloj_test.ts`:

- `con el reloj en el año 2000 la aportacion cae en el mes bueno`: el dispositivo dice 1 de enero de
  2000, el servidor dijo 16 de diciembre de 2026: la aportación lleva `period` `2026-12` y la cuota
  de diciembre de 2026 cuadra.
- `una aportacion vieja sin period sigue plegando igual`: los libros congelados de `v0.1` pliegan
  igual que antes (el test de los congelados tiene que seguir pasando sin cambios).
- `un period mal formado se ignora`
- `sin servidor la hora nunca baja de la ultima buena`
- `una hora atrasada no hace un evento mas viejo que el anterior`
- `una hora adelantada no adelanta la baja de admin`: un evento firmado con la hora 2 días
  adelantada no aplica la baja si nadie más lo confirma.
- `con la hora sospechosa no caduca una invitacion`
- `con la hora sospechosa no se rota la clave`
- `isSuspect con 5 minutos de desfase o con una fecha imposible`: 4 min 59 s no; 5 min 1 s sí;
  año 2000 sin desfase sí; `BUILD_TIME` + 6 años sí.

En la app: un e2e en `app/e2e/versiones.spec.ts` llamado `reloj mal: sale el aviso y la fecha
propuesta es la buena` (Playwright puede fijar la hora del navegador con `page.clock`).

## Cómo partir

1. El almacén: el desfase (en memoria y en IndexedDB, con la migración).
2. `clock.ts` con sus tests (sin tocar aún quien lo usa).
3. Usar `now()` en todo `core/src/local` (escribir eventos y el mes en curso). En el informe, la
   lista de las reglas con plazos (punto 3).
4. El `period` de las aportaciones (y de los eventos que lo necesiten) y su test.
5. Los plazos que una hora mala no adelanta (punto 3) con sus tests.
6. La app: la hora del servidor de `version.json` al cliente, las fechas de los formularios y el
   aviso, con los textos y el e2e.
7. Documentación: un apartado «La hora» en `core/README.md`.

## Fuera de alcance

- Cambiar el orden de los eventos (ya es por `lamport`, no por la hora).
- Corregir eventos viejos que ya se firmaron con una hora mala.
