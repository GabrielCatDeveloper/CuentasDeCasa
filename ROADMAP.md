# Roadmap de la WebApp de CuentasDeCasa

La WebApp se hace en dos partes, por decisión de la persona responsable (05/12/2026):

1. **El núcleo (`core/`)**: TypeScript puro, sin DOM ni framework. Todas las funciones de la
   aplicación (sesión, sincronización, errores, formatos de dinero y de periodos), **probadas en los
   dispositivos** (y contra popdata-server, el único servidor). Es lo primero, y sirve igual para el
   prototipo y para el frontend definitivo.
2. **La interfaz**: primero un **prototipo** para validar la idea, y una vez validado el **frontend
   definitivo**, con su estética. Las dos solo llaman a funciones del núcleo.

El **servidor de Deno** (el repositorio hermano `../Server`) nunca se ha desplegado: al acabar L7
deja de usarse y lo archiva el principal. El único servidor que queda es **popdata-server**
(señalización WebRTC y un buzón cifrado que no sabe nada de nadie).

## Reglas

1. **El núcleo no sabe nada de la interfaz**: ni DOM, ni `localStorage` directo, ni framework. Lo que
   depende del entorno (dónde se guarda el token, `fetch`) se le inyecta.
2. **Una función por petición**, con los nombres de campo del servidor y sus tipos. Los tipos salen
   del código del servidor (sus funciones `*Out` y sus esquemas).
3. **Toda respuesta no 2xx es un `ApiError`** con `status`, `code`, `message` y `details` del
   servidor; un fallo de red también (`status: 0`, `code: "network"`). Los textos de error que se
   enseñan son los del servidor.
4. **Dinero en céntimos enteros** en todo el núcleo; solo se convierte a texto al enseñarlo.
5. **Cada función tiene su test contra el servidor real** (`make test` levanta uno limpio).
6. En el servidor, las rutas que ya existen **solo cambian añadiendo** (regla 19 del servidor): el
   núcleo puede ignorar campos nuevos.

---

## Etapa 1 — Núcleo de lo que ya hay en el servidor

- [ ] **W1** — Base: `createClient`, `ApiError`, el almacén del token, dinero y periodos, y los
      helpers de los tests.
- [ ] **W2** — Cuenta: registro, login, perfil, contraseña, cerrar sesiones y recuperar la cuenta
      (contacto de confianza y archivo de recuperación).
- [ ] **W3** — Casas y miembros: roles, tesorero, bajas de admin a 24 h, salir de una casa.
- [ ] **W4** — Gastos: catálogo y reparto asignado.

## Etapa 2 — Núcleo de lo que va llegando al servidor

> Las **épicas** (N5–N9, D7–D10; `quien: m3`) las parte M3 en subtareas para Flash
> (`tasks/<ÉPICA>.<n>-…`). Donde la épica y esta lista no coincidan, manda la épica.

Cada una depende de su etapa en el servidor.

- [ ] **N5** (épica) — Cargos por periodo (Etapa 5 del servidor).
- [ ] **N6** (épica) — Aportaciones al bote, pagos de gastos y compras para la casa (Etapa 6).
- [ ] **N7** (épica) — Cuenta personal y deudas privadas (Etapa 6b).
- [ ] **N8** (épica) — Saldos: qué está pagado y qué pendiente (Etapa 7), y el escenario completo.
- [ ] **N10** (épica) — Lo previsto y lo pagado, cuota, devoluciones, responsables y reservas (E12–E14).
- [ ] **N9** (épica) — Historial, avisos por Telegram, precio sugerido e invitaciones con código (Etapas 9–10).
- [ ] **N11** — Leer el archivo de recuperación y comprobar la contraseña repetida (para D11).
- ~~**N12**~~ (descartada el 09/12/2026: lo hace **L5**, en local) (épica) — Plan de pagos y precios por temporada de los gastos variables (E15 del
      servidor).
- ~~**N13**~~ (descartada el 09/12/2026: lo hace **L7**) — Quitar los avisos por Telegram del núcleo (E16 del servidor: Telegram solo sirve
      para dar invitaciones de la beta).

## Etapa 3 — Prototipo en OpenPencil (en paralelo con el núcleo)

Decisión de la persona responsable (05/12/2026; **el diseño pasa a OpenDesign el 19/12/2026**): el
prototipo se hizo en **OpenPencil**, con **componentes que se comparten** y **ventanas que son la base
de otras**; ahora vive en **OpenDesign** (`design/opendesign/`), con su design system, sus tokens y
sus componentes de referencia. Se genera con `make diseno` y `make diseno-repaso`; cómo está hecho,
en `design/opendesign/README.md`.

- [ ] **D1** — Fundamentos: colores en claro y oscuro, espaciado, radios y textos.
- [ ] **D2** — Componentes compartidos con sus variantes y estados.
- [ ] **D3** — Ventanas base con hueco de contenido (acceso, app, detalle ← app, formulario ←
      detalle, diálogo).
- [ ] **D4** — Pantallas de la cuenta.
- [ ] **D5** — Pantallas de casas y miembros.
- [ ] **F2** — La tarjeta del acceso mide siempre lo mismo (06/12/2026: «las pantallas bailan»).
- [ ] **F3** — Las pantallas, agrupadas por recorrido en «03 · Pantallas».
- [ ] **D6** (épica) — Recorridos 7, 8 y 10: me añaden a una casa, añadir un gasto (fijo, variable con
      margen, puntual) con responsables que lo aceptan, y cambiar un gasto.
- [ ] **D7** (épica) — Recorrido 9: el mes, marcar como pagado (de dónde ha salido el dinero), no
      pagar este mes y las reservas del bote.
- [ ] **D8** (épica) — Recorridos 11 y 13: la cuota del mes, lo que sobra, saldos y devoluciones.
- [ ] **D9** (épica) — Pantallas de la cuenta personal.
- [ ] **D10** (épica) — Pantallas de historial, avisos por Telegram e invitaciones con código.
- [ ] **D11** (épica) — Las ideas de la revisión del prototipo (08/12/2026): repetir y ver la
      contraseña, el botón «+», recuperar eligiendo el archivo, lo que queda por poner en el bote, el
      plan de pagos, los precios por temporada, la nota de las deudas y la página «05 · Descartado»
      (los avisos por Telegram salen del prototipo: de momento no se desarrollan).
- [ ] Escritorio (después del móvil).

## Etapa 3b — La app vive en los dispositivos (09/12/2026)

> Decisión de la persona responsable: los datos viven en los dispositivos y se sincronizan entre
> ellos. El único servidor es **popdata-server** (repositorio `WebRTC-PopData-Server`): señalización
> WebRTC y un buzón cifrado que no sabe nada de nadie. **De golpe** y **empezando de cero**; **una
> clave por persona**. El servidor de Deno nunca se ha desplegado: al acabar L7 deja de usarse. Diseño: `tasks/L-diseno.md`.

**Etapa hecha** (12/12/2026): el núcleo local está completo (los libros, la sincronización, el dinero
de la casa, lo previsto y lo pagado, la cuenta personal y la copia de seguridad) y el cliente HTTP y
el servidor de Deno quedan **fuera**. De esta etapa no queda nada: lo que sigue es la interfaz (etapa
4).

- [x] **D12** (épica) — El prototipo con la cuenta en el dispositivo: sin usuario, archivo para entrar
      en otro dispositivo, código de persona, recuperar con un contacto y esperar a que te acepten.
- [x] **L1** (épica) — Base: identidad, cifrado, eventos y libros, almacén y cliente de popdata-server.
- [x] **L2** (épica) — Sincronización y acceso: libros, claves y épocas, buzón y canal directo,
      dispositivos, cuenta, archivo, contacto de confianza y entrar en una casa.
- [x] **L3** (épica) — Casas, miembros y gastos en local.
- [x] **L4** (épica) — El dinero de la casa en local: cargos, aportaciones, pagos, compras y saldos.
- [x] **L5** (épica) — Lo previsto y lo pagado, plan de pagos y temporadas en local.
- [x] **L6** (épica) — La cuenta personal en local (libro propio y libros de pareja).
- [x] **L7** (épica) — Cierre: fuera el cliente HTTP y el servidor de Deno, punta a punta con tres
      dispositivos, copia de seguridad.
- [ ] **L8** (épica) — Los tickets: los productos de una compra y los nombres que cada persona pone
      a lo que dice el ticket (en su libro personal). Para UI7.

## Etapa 4 — Frontend definitivo

Decisión de la persona responsable (11/12/2026): se empieza ya, en paralelo con el núcleo, y es
**multiidioma** (castellano, catalán, inglés) y **accesible** (WCAG 2.2 AA). En `app/` (su README).

Desde el 13/12/2026 las hace **el bucle**, una épica detrás de otra (UI2 → UI3 → UI4 → UI5 → UI6 →
L8 → UI7, en `tasks/`), con la guía `tasks/UI-diseno.md`. Flash pone los textos solo en castellano
(del prototipo o de la épica); el catalán y el inglés los traduce el principal por tandas
(`make app-textos` dice qué falta). Cada pantalla pasa por `make app-e2e` (axe, 3 idiomas, claro y
oscuro).

- [x] **UI1** — Base: Vite + React + TS sobre el núcleo local, almacén en IndexedDB, componentes y
      ventanas del prototipo, idiomas y accesibilidad; acceso (crear la cuenta, el archivo,
      entrar, bloquear), casas, miembros, editar la casa, añadir a alguien y tu cuenta.
- [ ] **UI2** — Gastos (D6) y el mes (D7), cuando L5 esté, con el reparto de cada gasto (equitativo o por porcentajes) y la pantalla «Porcentajes» (la cuenta ya está en `app/src/reparto/porcentajes.ts`).
- [ ] **UI3** — Saldos, cuota y devoluciones (D8), y la cuenta personal (D9, con L6).
- [ ] **UI4** — Entrar con el archivo, contacto de confianza, invitaciones; sincronizar (con L7).
- [ ] **UI5** — Instalable (PWA) y sin conexión.
- [ ] **UI6** (próximo, decisión de la persona responsable del 11/12/2026) — Sincronizar **sin el servidor**: en la misma red local o por Tailscale (los
      dispositivos se conectan directamente, sin popdata para encontrarse). **Los términos de uso ya
      lo prometen** con un `[[PENDIENTE`: no se publican hasta que esto esté. Si algún día solo se
      sincroniza así, el responsable no guardaría ningún dato (cambia la privacidad).
- [ ] **UI7** (al final, decisión de la persona responsable del 13/12/2026) — **Escanear tickets**,
      todo en el dispositivo (la foto no sale de él):
      - Leer el ticket con un OCR local en el navegador (Tesseract.js; si falla mucho con el papel
        térmico, PaddleOCR con ONNX). Se descarga solo la primera vez que alguien pulsa «Leer ticket».
      - También **tickets en PDF** (los digitales): con pdf.js se saca el texto directamente, sin
        OCR y sin errores de lectura; si el PDF es una foto escaneada (sin texto), se pasa la página
        a imagen y va por el OCR. Lo mismo para una foto o un PDF: después todo sigue igual.
      - Sacar con reglas (sin IA) la tienda, la fecha, el total y **cada producto con su precio**
        (cantidades «2 x 0,95», descuentos en negativo). Lo que no cuadre con el total se avisa.
      - **Ticket mixto:** cada producto se pone en una casa (o en «Lo mío», la cuenta personal, o
        «Fuera»). Al guardar, cada casa recibe **una compra** con la suma de sus productos y solo sus
        productos: ninguna casa ve lo que se puso en otra.
      - **Nombres acortados:** la persona puede decir qué es cada producto («LECHE ENT 1L» → «Leche
        entera 1 L»). Se recuerda **en su libro personal** (cifrado, en todos sus dispositivos, nunca
        en las casas), por tienda y texto del ticket, junto con la última casa elegida. Al volver a
        escanearlo sale el nombre que puso y esa casa ya propuesta; se puede cambiar.
      - Todo se revisa antes de guardar. Hace falta en el núcleo: los productos en la compra y el
        diccionario en el libro personal (una task de núcleo antes de la pantalla).

Lo que falta para que el núcleo local se vea en un dispositivo (el núcleo ya está: esto es **todo** lo
que hay que escribir en la interfaz):

- [x] El **Store de IndexedDB** (hecho en UI1, `app/src/almacen/indexeddb.ts`): el almacén del dispositivo en el navegador (la interfaz `Store` del
      núcleo, guardando en IndexedDB en vez de en memoria).
- [ ] El **PeerChannel de WebRTC**: el canal directo entre dos dispositivos (la oferta, la respuesta
      y los candidatos).
- [ ] El **QR** del código de persona: para que a alguien lo puedan añadir a una casa sin copiar el
      código a mano.
- [ ] Sincronizar **sin internet** escaneando un **QR** entre dos dispositivos: la **oferta** y la
      **respuesta** de WebRTC viajan en el QR.
