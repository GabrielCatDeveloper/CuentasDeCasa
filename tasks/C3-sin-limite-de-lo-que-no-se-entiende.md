---
id: C3
titulo: Núcleo local: lo que no se entiende se guarda sin límite (fuera los 1.000 mensajes y los 20 MiB, el buzón confirma siempre) y compat.status cuenta los cambios por ver (pendingChanges)
estado: pendiente
quien: flash
depende: C2
intentos: 0
reintentos: 3
criterio: make check && grep -qF 'pendingChanges' core/src/local/client.ts && ! grep -qF 'LIMITE_MENSAJES' core/src/local/foreign.ts && ! grep -qF 'LIMITE_BYTES' core/src/local/foreign.ts && ! grep -rqF 'foreignPasaDelLimite' core/src && ! grep -rqF 'foreignFull' core/src && grep -qF 'sin limite se guarda todo lo que no se entiende' core/tests/local_descartar_test.ts && grep -qF 'el buzon guarda y confirma aunque haya mucho guardado' core/tests/local_descartar_test.ts && grep -qF 'los cambios por ver suman eventos nuevos y mensajes guardados' core/tests/local_descartar_test.ts && make test
---

# C3 · Lo que no se entiende se guarda sin límite

## Objetivo

Lo decide el principal (16/12/2026), y cambia una parte de C2: **no hay límite** de lo que se
guarda sin entender. Nada se borra ni se deja en la popdata por ocupar mucho. Solo se descarta lo
que la app, **comprobado que está al día**, sigue sin entender (eso ya lo hace
`descartaLoQueNoEsDelFuturo`, y se queda como está). En su lugar, la app avisará de cuántos cambios
hay por ver (C4); aquí el núcleo da el número.

## Contexto

- `core/src/local/foreign.ts`: `LIMITE_MENSAJES`, `LIMITE_BYTES`, `recortaForeign` y
  `foreignPasaDelLimite` (C1 y C2).
- `core/src/local/mailbox.ts` (`guardaElDesconocido`, hacia la línea 305): si se pasa del límite y
  no hay «al día», devuelve `false` y el mensaje se queda en la popdata.
- `core/src/local/sync.ts` (hacia la línea 225) y `client.ts` (`foreignFull`, hacia la línea 3674)
  usan lo mismo.
- Tests: `core/tests/local_descartar_test.ts` y `core/tests/local_mensajes_desconocidos_test.ts`.

## Ficheros

`core/src/local/foreign.ts`, `core/src/local/mailbox.ts`, `core/src/local/sync.ts`,
`core/src/local/client.ts`, `core/README.md`, `core/tests/local_descartar_test.ts` (y
`core/tests/local_mensajes_desconocidos_test.ts` si un test suyo comprueba el recorte).

## Contrato

- **Fuera** de `foreign.ts`: `LIMITE_MENSAJES`, `LIMITE_BYTES` y `foreignPasaDelLimite`.
- `recortaForeign(store, now?)` **se queda** con la misma firma (la usan el buzón, el canal y la
  relectura), pero solo hace esto: si hay un «al día» válido (`alDiaValido`), llama a
  `descartaLoQueNoEsDelFuturo`; si no, nada. Ya no mira tamaños ni números.
- `CompatStatus` (en `client.ts`):
  - **fuera** `foreignFull`;
  - **nuevo** `pendingChanges: number` = `newerEvents + storedMessages + unknownBooks`. Son los
    cambios que esta versión no puede enseñar.

## Requisitos

1. Quitar los límites (Contrato). En `foreign.ts`, el comentario de cabecera dice que no hay
   límite y por qué: «solo se descarta lo que, comprobado que la app está al día, sigue sin
   entenderse; lo demás puede ser de una versión más nueva».
2. `mailbox.ts`, `guardaElDesconocido`: se quita la comprobación del límite. Guarda y, si guardar
   va bien, el mensaje se confirma (`ack`). **Si guardar falla, sigue sin confirmarse** (como en C2).
3. `sync.ts`: igual, sin límite; la cola de reintentos de C2 se queda.
4. `client.ts`: `compat.status()` sin `foreignFull` y con `pendingChanges`.
5. **Este brief te deja cambiar estos tests que ya existen** (y solo estos): el de
   `local_descartar_test.ts` llamado `sin comprobar que esta al dia no se borra nada aunque pase del
   limite`, que pasa a llamarse `sin limite se guarda todo lo que no se entiende` (1.005 mensajes que
   no se entienden: siguen los 1.005 después de `recortaForeign`); el llamado
   `el buzon lleno deja el mensaje en la popdata`, que pasa a llamarse
   `el buzon guarda y confirma aunque haya mucho guardado` (con 1.005 guardados y sin «al día», un
   mensaje nuevo que no se entiende **se guarda y recibe `ack`**); y en
   `local_mensajes_desconocidos_test.ts`, lo que compruebe el recorte por número o por bytes (ya no
   se recorta: compruébalo al revés). Los demás tests no se tocan.
6. La app usa `foreignFull` en `app/src/pantallas/casas.tsx` y `cuenta.tsx`: **no las toques** (lo
   hace C4). Para que `make check` pase, déjalas compilando con el mínimo cambio: donde lean
   `foreignFull`, pon `false` con un comentario `// C4: el aviso de los cambios por ver`.
7. `core/README.md`: donde hable de los límites de lo guardado (1.000 mensajes, 20 MiB, «lleno»),
   cámbialo por esto: no hay límite, solo se descarta lo que la app al día sigue sin entender, y
   `pendingChanges` cuenta lo que hay por ver.

## Verificación

En `core/tests/local_descartar_test.ts`, además de los dos renombrados:

- `los cambios por ver suman eventos nuevos y mensajes guardados`: un libro con 2 eventos de un tipo
  desconocido y 3 mensajes guardados sin entender, y ningún libro desconocido: `pendingChanges` es
  5. Con un libro de tipo desconocido más: 6.

El test `al dia y sin entenderlo se descarta` tiene que seguir pasando tal cual.

## Fuera de alcance

- El aviso en la app y sus textos (C4).
- Cambiar `descartaLoQueNoEsDelFuturo` o el «al día».

## Informe

Qué tests has cambiado (con su nombre antes y después) y por qué.

## Revisión (MiniMax‑M3)

- [ ] No queda ningún límite que borre o deje sin confirmar por tamaño o por número.
- [ ] Si guardar falla, el buzón sigue sin confirmar.
- [ ] `pendingChanges` suma bien las tres cosas.
- [ ] Solo se han cambiado los tests que dice el requisito 5.
