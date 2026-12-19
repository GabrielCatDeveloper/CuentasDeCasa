---
name: cdc-frontend
description: Cómo se construye la interfaz de la WebApp de CuentasDeCasa sobre el núcleo - la interfaz solo llama a core/, estados de cada pantalla (cargando, vacío, error, listo), errores del servidor en su campo, formularios, dinero y fechas, nombres y tokens del prototipo, y qué revisar. Léela en cualquier tarea de frontend (Etapa 4 de la WebApp) o que conecte pantallas con el núcleo.
---

# El frontend

**Lo que manda ahora es `tasks/UI-diseno.md`** (la app es local: habla con el `LocalClient` del
núcleo, no con un servidor; donde esta skill dice «servidor» o `createClient`, léelo como el núcleo
local y `useSesion()`). Lo demás de aquí sigue valiendo. **El plano es OpenDesign** (proyecto
`cuentas-de-casa-cff0`, design system `user:cuentas-de-casa`): cada pantalla es un artefacto
`<slug>.html` en la raíz del proyecto de OpenDesign, y de ahí salen la estructura, los componentes,
los textos y los estados. El prototipo de OpenPencil (`design/opendesign/figma/`, `design/opendesign/referencia/`) queda como
referencia de detalle y como memoria de cómo se inventó.

**El trabajo, en orden**: el artefacto de OpenDesign es el plano → se **exporta a React** → se
**adapta al backend** (la pantalla habla con `core/` por `useSesion()` y el `LocalClient`) → se
comprueba. Una tarea de interfaz no empieza hasta que su tarea `OD` está hecha (el artefacto
existe); se comprueba con `bash design/opendesign/scripts/artefactos.sh <slug>…`.

## La frontera con el núcleo

- La interfaz **solo** habla con el servidor a través de `core/` (`createClient`). Nada de
  `fetch` en componentes; nada de lógica de dinero, repartos o permisos en la interfaz.
- El `TokenStore` de la interfaz (p. ej. `localStorage`) se pasa a `createClient`; el núcleo hace
  lo demás (un 401 borra el token → la interfaz manda a «Entrar»).
- Si a una pantalla le falta una función del núcleo, es una tarea del núcleo, no un `fetch`.

## Cada pantalla con datos tiene cuatro estados

| Estado | Qué se ve (componentes del prototipo) |
|---|---|
| Cargando | `Esqueleto` (Fila o Tarjeta), no un spinner a pantalla completa |
| Vacío | `Estado vacío` con el texto y el botón del prototipo |
| Error | `Aviso` Error con el `message` del `ApiError` (y reintentar si es `network`) |
| Listo | Los datos |

Los cuatro se implementan siempre, aunque el brief solo enseñe uno.

## Formularios

- Validación del servidor: los `details` del 422 (`{ field, message }`) van **debajo de su
  campo** (`Campo` en Error); lo demás, en un `Aviso` arriba.
- Importes: el campo acepta lo que acepta `parseEuros` («12,5», «1.234,56»); se manda
  `amountCents`. Mientras se envía, el botón en Cargando y deshabilitado (sin doble envío).
- Errores 409 con `code` conocido (`charge_paid`, `member_has_balance`…): el mensaje del
  servidor, tal cual, en el sitio que diga el prototipo (a veces un diálogo).
- 429: el mensaje y, si viene `retryAfter`, deshabilitar el botón ese tiempo.

## Formato y textos

- Dinero con `formatCents`, meses con las funciones del núcleo, fechas como `cdc-textos`.
- Los textos, letra por letra del diseño (el artefacto de OpenDesign); los errores, del servidor.
  Ninguno inventado.

## Diseño

- Colores, espacios, radios y tipografía: los tokens de `app/src/estilos/tokens.css` (los mismos
  que los del design system `user:cuentas-de-casa`, en `design/opendesign/tokens.css`), como
  variables CSS con el mismo nombre (`--bg-base`, `--text-secondary`); modo claro y oscuro.
- Componentes con el mismo nombre y las mismas variantes que en el diseño (`Botón` Tipo/Estado).
- El nombre de capa `Tipo · Qué es` da el nombre accesible del elemento.
- Accesibilidad: `cdc-accesibilidad` (obligatoria, no un extra).

## Seguridad

Nunca pintar HTML de datos (`innerHTML` y similares); nada de tokens en la URL ni en logs
(`cdc-seguridad`).

## Revisor

Cada pantalla: los cuatro estados, textos literales, sin `fetch` directo, errores en su campo,
navegable con teclado y con foco visible; compárala con su artefacto de OpenDesign (y con la
miniatura del prototipo en `design/opendesign/referencia/`, que es la misma referencia).
