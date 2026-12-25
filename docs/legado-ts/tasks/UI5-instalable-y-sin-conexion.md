---
id: UI5
titulo: Épica · La app instalable (PWA) y sin conexión - manifiesto, iconos, service worker propio, instalar, actualizar y aviso sin conexión
estado: pendiente
quien: m3
depende: UI4
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas UI5
---

# Épica UI5 · Instalable y sin conexión

**Lee `tasks/UI-diseno.md` antes de partir.** Sin paquetes nuevos: el service worker y su lista de
ficheros se escriben a mano.


**Regla de C5 (16/12/2026):** el service worker **nunca** guarda `version.json` en caché: siempre va
a la red (y si no hay red, falla, y la app no da nada por supuesto). Un test lo comprueba.

## Lo que hay que hacer

1. **Iconos**: PNG de 192 y 512 px, y uno `maskable` de 512 px (el dibujo dentro del 80 % central),
   sacados de `app/public/favicon.svg` con un script `app/scripts/iconos.mjs` que lo pinta con
   Playwright (`page.setContent` + `screenshot`) en el contenedor de Playwright del `Makefile`. Los
   PNG se guardan en `app/public/iconos/` y van al repositorio (el script se corre una vez, a mano).
   También `apple-touch-icon` (180 px).
2. **Manifiesto** `app/public/manifest.webmanifest`: `name` y `short_name` `CuentasDeCasa`,
   `start_url` y `scope` `/`, `display` `standalone`, `lang` `es`, los colores de `index.html`
   (`#F7F8F7`) y los iconos. En `index.html`, el `<link rel="manifest">` y el `apple-touch-icon`.
3. **Service worker** `app/public/sw.js`: guarda en caché, al instalarse, todo lo de `dist` (la
   lista la escribe en el build un plugin pequeño en `app/vite.config.ts` como
   `dist/precache.json`, con un hash de versión); responde primero de la caché (la app es estática);
   nunca guarda nada que no sea de la propia app (ni popdata ni nada de fuera). Se registra en
   `main.tsx` solo en producción. Una versión nueva **no** se activa sola: se avisa.
4. **Avisos** (con `role="status"`, en la `Ventana`, discretos, como un `Aviso` info), con estos
   textos en `es.ts`:
   - `pwa.nuevaVersion`: `Hay una versión nueva de la app.` con el botón `pwa.actualizar`:
     `Actualizar` (activa el nuevo service worker y recarga).
   - `pwa.sinConexion`: `Sin conexión. Lo que hagas se guarda en este dispositivo y se sincroniza al volver.`
     (mientras `navigator.onLine` es `false`).
5. **Instalar**: en «Tu cuenta», si el navegador ofrece instalar (`beforeinstallprompt`), una fila
   con `pwa.instalar`: `Instalar la app` y su detalle `pwa.instalar.detalle`:
   `Se abre como una app más y funciona sin conexión.` Si ya está instalada, no sale.

## Cómo se comprueba

- `app/e2e/pwa.spec.ts`: el manifiesto se sirve y es válido (nombre, iconos que existen), el service
  worker se registra, y con el contexto en `offline` la app vuelve a cargar y enseña
  `pwa.sinConexion`. `revisar` con el aviso a la vista.
- Lo de siempre de `tasks/UI-diseno.md`.

## Cómo partir

1. Iconos y manifiesto. 2. El service worker y el plugin de la lista. 3. Los avisos y «Instalar la
app», con `pwa.spec.ts`. 4. `app/README.md` al día.
