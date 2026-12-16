---
id: C4
titulo: App: el aviso «Tienes N cambios por ver» con el botón de actualizar, en lugar del aviso de lleno
estado: pendiente
quien: flash
depende: C3
intentos: 0
reintentos: 3
criterio: make app-check && ! grep -rqF 'foreignFull' app/src && ! grep -rqF 'compat.lleno' app/src && grep -qF '"compat.porVer.one"' app/src/i18n/es.ts && grep -qF '"compat.porVer.other"' app/src/i18n/ca.ts && grep -qF '"compat.porVer.other"' app/src/i18n/en.ts && grep -qF 'cambios por ver' app/e2e/versiones.spec.ts && make app-e2e
---

# C4 · El aviso de los cambios por ver

## Objetivo

Ya no hay límite (C3): en vez de «ya no caben», la app dice **cuántos cambios hay por ver** y pide
actualizar. Lo decide el principal (16/12/2026).

## Contexto

- `core`: `client.compat.status()` da `pendingChanges` (C3) y ya no da `foreignFull`.
- `app/src/pantallas/casas.tsx` (hacia las líneas 204 y 270) y `app/src/pantallas/cuenta.tsx` (hacia
  la línea 79): enseñan `compat.lleno` o `actualizar.aviso`. C3 dejó ahí un `false` con el
  comentario `// C4: el aviso de los cambios por ver`.
- El botón «Actualizar la app» de C1.9 ya existe: úsalo igual.
- `app/e2e/versiones.spec.ts`: los e2e de versiones de C1.

## Ficheros

`app/src/pantallas/casas.tsx`, `app/src/pantallas/cuenta.tsx`, `app/src/i18n/es.ts`,
`app/src/i18n/ca.ts`, `app/src/i18n/en.ts`, `app/e2e/versiones.spec.ts`.

## Contrato (textos literales)

Fuera la clave `compat.lleno` de los tres idiomas. Nuevas (plural como `casas.personas.one/other`):

- es: `compat.porVer.one` = «Tienes 1 cambio por ver. Es de una versión más nueva de la app: actualízala para verlo.»
- es: `compat.porVer.other` = «Tienes {n} cambios por ver. Son de una versión más nueva de la app: actualízala para verlos.»
- ca: `compat.porVer.one` = «Tens 1 canvi per veure. És d'una versió més nova de l'app: actualitza-la per veure'l.»
- ca: `compat.porVer.other` = «Tens {n} canvis per veure. Són d'una versió més nova de l'app: actualitza-la per veure'ls.»
- en: `compat.porVer.one` = «You have 1 change to see. It's from a newer version of the app: update it to see it.»
- en: `compat.porVer.other` = «You have {n} changes to see. They're from a newer version of the app: update it to see them.»

## Requisitos

1. Donde salía `compat.lleno` o `actualizar.aviso` por `foreignFull`: si `pendingChanges > 0`, sale
   `compat.porVer` con `{n}` = `pendingChanges`, en el mismo `Aviso` de tipo `info` y con el botón
   «Actualizar la app». Si `pendingChanges` es 0 pero `newerVersion` es `true` (solo hay libros que
   piden actualizar), se queda `actualizar.aviso` como hasta ahora.
2. Quitar los `false` con el comentario `// C4:` que dejó C3.
3. Lo que se lee de `compat` sigue sin romper la pantalla si falla (como hoy).

## Verificación

En `app/e2e/versiones.spec.ts`, un test nuevo llamado `cambios por ver: sale cuántos hay y el botón
de actualizar`: con 3 mensajes guardados sin entender (como prepara los suyos ese fichero), en «Mis
casas» sale «Tienes 3 cambios por ver» y el botón «Actualizar la app»; con 1, «Tienes 1 cambio por
ver».

## Fuera de alcance

El núcleo (C3).

## Informe

Las pantallas donde sale el aviso.

## Revisión (MiniMax‑M3)

- [ ] Los textos son los del contrato, letra por letra, en los tres idiomas.
- [ ] El singular y el plural salen bien.
- [ ] No queda `foreignFull` ni `compat.lleno` en `app/src`.
