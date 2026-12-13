---
name: cdc-frontend
description: Cómo se construye la interfaz de la WebApp de CuentasDeCasa sobre el núcleo - la interfaz solo llama a core/, estados de cada pantalla (cargando, vacío, error, listo), errores del servidor en su campo, formularios, dinero y fechas, nombres y tokens del prototipo, y qué revisar. Léela en cualquier tarea de frontend (Etapa 4 de la WebApp) o que conecte pantallas con el núcleo.
---

# El frontend

**Lo que manda ahora es `tasks/UI-diseno.md`** (la app es local: habla con el `LocalClient` del
núcleo, no con un servidor; donde esta skill dice «servidor» o `createClient`, léelo como el núcleo
local y `useSesion()`). Lo demás de aquí sigue valiendo. El prototipo validado (`design/ui.fig`, `design/vistas/`) es
el plano: pantallas, textos, componentes y estados salen de él.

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
- Los textos, letra por letra del prototipo; los errores, del servidor. Ninguno inventado.

## Diseño

- Colores, espacios, radios y tipografía: los tokens de `design/build/10-tokens.js`, como
  variables CSS con el mismo nombre (`--bg-base`, `--text-secondary`); modo claro y oscuro.
- Componentes con el mismo nombre y las mismas variantes que en el prototipo (`Botón` Tipo/Estado).
- El nombre de capa `Tipo · Qué es` da el nombre accesible del elemento.
- Accesibilidad: `cdc-accesibilidad` (obligatoria, no un extra).

## Seguridad

Nunca pintar HTML de datos (`innerHTML` y similares); nada de tokens en la URL ni en logs
(`cdc-seguridad`).

## Revisor

Cada pantalla: los cuatro estados, textos literales, sin `fetch` directo, errores en su campo,
navegable con teclado y con foco visible; compárala con su imagen de `design/vistas/pantallas/`.
