---
id: UI4
titulo: Épica · Entrar en otro dispositivo con el archivo, la contraseña y el contacto de confianza, las invitaciones con código y con QR, y sincronizar de verdad entre dispositivos (WebRTC y el buzón de popdata)
estado: pendiente
quien: m3
depende: UI3 C6 OD3 OD4 OD12 OD14 OD17 RD
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas UI4
---

# Épica UI4 · Otro dispositivo, invitaciones y sincronizar

**Lee `tasks/UI-diseno.md` y `tasks/L-diseno.md` antes de partir.** Hasta ahora la app trabaja en
un solo dispositivo (`sesion.tsx` crea el cliente con popdata sin red). Esta épica la conecta.

## Qué pantallas

De `design/opendesign/indice.html` (código en `design/opendesign/pantallas/`, `62-invitaciones.js`,
`63-entrar-con-un-codigo.js`, `60-historial.js`):

- **3 · Cambiar la contraseña**: Perfil, Cambiar la contraseña, Guarda tu archivo.
- **4 · Entrar en otro dispositivo con el archivo**: Entrar con el archivo, Archivo no válido,
  Archivo con la contraseña mala, Archivo elegido, Trayendo tus casas.
- **12 · Recuperar la cuenta con un contacto de confianza**: Contacto de confianza, Recuperar con un
  contacto, Ayudar a recuperar.
- **14 · Una invitación que ya no vale** y **17 · Invitar a Carlos con un código**: Invitar con un
  código, Código de invitación, Entrar con un código, Esperando a que te acepten, Código no válido,
  Historial.

## El plano (OpenDesign)

El diseño de estas pantallas vive en **OpenDesign** (proyecto `cuentas-de-casa-cff0`, design system
`user:cuentas-de-casa`):

- **El artefacto es el plano.** Se exporta a React y se adapta al backend: la pantalla habla con
  `core/` por `useSesion()` y el `LocalClient`; **nada de `fetch` directo** y **nada de lógica de
  dinero en la interfaz**.
- **La marca y los tokens** están en `design/opendesign/DESIGN.md` y `design/opendesign/tokens.css`
  (los mismos nombres y valores que los de `app/src/estilos/tokens.css`).
- **El prototipo de OpenPencil** (`design/build/*.js` y `design/opendesign/referencia/*.png`) queda como
  la memoria de cómo se inventó y como referencia de detalle: **el diseño que manda es el de
  OpenDesign**.
- **Esta tarea no empieza hasta que su tarea `OD` está hecha** (el artefacto existe en
  OpenDesign). Se comprueba con `bash design/opendesign/scripts/artefactos.sh <slug>…`.

## La conexión (lo que no es pantalla)

1. **popdata de verdad**: la URL del servidor sale de `import.meta.env.VITE_POPDATA_URL` (en
   desarrollo, `ws://localhost:8190/ws`, el `popdata` de `docker-compose.yml`). Sin ella, la app
   sigue como hoy (sin red), para que `make app-e2e` no dependa de un servidor. El cliente de
   popdata es el del núcleo (`core/src/local/popdata.ts`); la app solo le da el `WebSocket` del
   navegador.
2. **El `PeerChannel` de WebRTC** en `app/src/red/webrtc.ts`: la interfaz `PeerChannel` del núcleo
   (`core/src/local/channel.ts`) sobre un `RTCDataChannel`; la oferta, la respuesta y los candidatos
   viajan por la señalización de popdata. Los servidores ICE: el STUN propio del servidor de popdata
   (puerto 3478/udp, el mismo host que `VITE_POPDATA_URL`). Su lógica que no necesita navegador
   (trocear y juntar mensajes grandes, el orden), con tests `*_test.ts`.
3. **Sincronizar**: el motor del núcleo (`createSyncEngine`, «La sincronización directa» y «El buzón
   y los resúmenes» de `core/README.md`). Al abrir la app y cada vez que vuelve a estar visible, se
   sincroniza; lo que llega se pinta sin recargar. Un aviso discreto con `role="status"` mientras se
   sincroniza (texto en las notas si el prototipo no lo tiene: **no** se inventa).
4. **El QR del código de persona** en «Tu cuenta» y del código de invitación: con el paquete
   `qrcode-generator` (la última 1.x, versión exacta en `package.json`), dibujado como SVG por React
   (sin `innerHTML`), con su texto alternativo (el propio código). Leer un QR con la cámara: con
   `BarcodeDetector` donde exista; donde no, se escribe o se pega el código (como hoy).

## Cómo se comprueba la sincronización

- Los recorridos de esta épica (`app/e2e/dispositivos.spec.ts`, `app/e2e/invitaciones.spec.ts`)
  abren **dos contextos del navegador** (dos dispositivos) contra el `popdata` de
  `docker-compose.yml`, con `make app-e2e E2E_POPDATA=1` (ya existe: levanta `popdata`, construye
  la app con `VITE_POPDATA_URL=ws://popdata:8080/ws` y corre Playwright en la red de compose). Sin
  `E2E_POPDATA`, sin red, como antes. El criterio de las subtareas de red usa los dos.
- Los recorridos de UI2 y UI3 siguen pasando sin red.

## Cómo partir

1. El `PeerChannel` de WebRTC y su lógica pura con tests.
2. popdata y la sincronización en `sesion.tsx`, con el `make app-e2e E2E_POPDATA=1`.
3. Las pantallas, por recorrido (3, 4, 12, 17 y 14), cada una con su recorrido.
4. El QR.
5. La última: `app/README.md` al día (cómo se conecta, qué falta).
