---
id: UI6
titulo: Épica · Sincronizar sin el servidor - dos dispositivos en la misma red local (o en Tailscale) se conectan por WebRTC con la oferta y la respuesta en un QR
estado: pendiente
quien: m3
depende: UI5
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas UI6
---

# Épica UI6 · Sincronizar sin el servidor

**Lee `tasks/UI-diseno.md` antes de partir.** Decisión de la persona responsable (11/12/2026): que
dos dispositivos se puedan sincronizar **sin popdata**, en la misma red o por Tailscale.

## Cómo funciona

- Un navegador no puede abrir un servidor, así que la señalización va **en QR**: el dispositivo A
  enseña su **oferta** WebRTC en un QR; B la lee y enseña su **respuesta** en otro QR; A la lee y se
  abre el canal. Sin servidores ICE (ni STUN): solo los candidatos de la red local.
- Lo que va en el QR: la descripción SDP con sus candidatos (esperar a que acabe de reunirlos),
  comprimida (`CompressionStream("deflate-raw")`) y en base64url, con un prefijo de versión `cdc1:`.
  Si no cabe en un QR (más de 2.000 caracteres), se quitan los candidatos repetidos y, si aún no
  cabe, el error de abajo. Lógica pura con tests en `app/src/red/qr-sdp.ts`.
- Con el canal abierto, se usa el **mismo** `PeerChannel` de WebRTC y el mismo motor de
  sincronización de UI4: solo cambia cómo se hace la señalización. Se sincroniza lo que los dos
  dispositivos tienen en común (sus casas compartidas o, si son de la misma persona, todo).
- Leer el QR: lo de UI4 (`BarcodeDetector` o pegar el código).
- **Tailscale**: los navegadores esconden las IP locales tras nombres `.local` (mDNS), que no
  funcionan por Tailscale. Que funcione por Tailscale **se prueba**; si no es posible sin cambiar
  nada del navegador, se apunta en las notas de la épica, y el texto de abajo sigue igual.

## Primero, el prototipo

Las pantallas nuevas van antes en el prototipo, en `design/build/66-sincronizar-sin-servidor.js`
(como las de `62-invitaciones.js`; `cdc-prototipo`), y en un recorrido nuevo de `flujos.json`
«20 · Sincronizar sin internet». Se entra desde «Tu cuenta», con una fila `Sincronizar sin internet`.
Los textos, **letra por letra** (también para `es.ts`):

1. **Sincronizar sin internet** — `Para cuando no hay conexión: los dos dispositivos tienen que estar en la misma red (la misma wifi) o en Tailscale.`
   Botones `Enseñar mi código` y `Leer su código`.
2. **Tu código** — el QR, y `Léelo con el otro dispositivo. Después, lee el código que te enseñe.`
   Botón `Leer su respuesta`.
3. **Leer el código** — la cámara, y `Apunta al código del otro dispositivo.` Botón `Pegar el código`
   (abre un campo `Código` y el botón `Usar este código`).
4. **Su respuesta** — el QR, y `Ahora léelo con el primer dispositivo.`
5. **Sincronizando** — `Sincronizando…` (con `role="status"`).
6. **Sincronizado** — título `Listo`, `Ya tenéis lo mismo en los dos dispositivos.` Botón `Volver`.
7. Errores (un `Aviso` en la pantalla donde pase):
   - `Ese código no es de CuentasDeCasa.`
   - `No se ha podido conectar. Comprobad que estáis en la misma red y volved a intentarlo.`
   - `Hay demasiados datos de red para un código. Probad conectados a una sola red.`

## Cómo se comprueba

- `qr-sdp.ts` con sus tests (comprimir y descomprimir, el prefijo, lo que no cabe, un código que no
  es nuestro).
- `app/e2e/sin-servidor.spec.ts`: dos contextos del navegador **sin** popdata; el código de A se
  pasa a B con «Pegar el código» (no hay cámara), la respuesta igual, y se comprueba que lo que
  apunta A (una casa nueva compartida) aparece en B. `revisar` en cada pantalla.

## Cómo partir

1. El prototipo (pantallas y recorrido; criterio `make diseno && make diseno-lint` y
   `vistas.py --estricto UI6` si aplica, como en las épicas D), con `modelo: m4` y la pasada
   de `cdc-ux` en su informe.
2. `qr-sdp.ts` con tests. 3. La señalización por QR sobre el `PeerChannel` de UI4.
4. Las pantallas y `sin-servidor.spec.ts`. 5. `app/README.md` al día.
