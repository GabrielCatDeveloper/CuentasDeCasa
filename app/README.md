# CuentasDeCasa · la interfaz (`app/`)

El frontend definitivo (Etapa 4). Vite + React + TypeScript, sobre el **núcleo local** (`../core`):
la app no habla con ningún servidor de cuentas; los datos viven en el dispositivo (IndexedDB).

```sh
make app-instalar   # dependencias (una vez)
make app-dev        # http://localhost:5173
make app-check      # tipos (los de la app y los del núcleo, tal como lo usa)
make app-build      # app/dist
```

## Cómo está hecho

- `src/sesion.tsx`: el estado del dispositivo (sin cuenta, bloqueado, recién creada, abierta), la
  cuenta y el `LocalClient` del núcleo.
- `src/almacen/indexeddb.ts`: el `Store` del núcleo sobre IndexedDB (se comporta igual que el
  `MemoryStore`), y lo que el núcleo no guarda: qué casas conoce el dispositivo y el nombre para
  saludar antes de desbloquear.
- `src/ui/`: los componentes y las ventanas del prototipo (`design/build/20-componentes.js` y
  `30-ventanas.js`). Las pantallas solo usan esto.
- `src/estilos/tokens.css`: los fundamentos del prototipo (`10-tokens.js`), claro y oscuro.
- `src/pantallas/`: una por pantalla del prototipo.
- `src/rutas.tsx`: rutas por el hash (`#/casa/<id>/miembros`): la app es estática.

## Idiomas

Castellano (la referencia), catalán e inglés, en `src/i18n/`. El de la página es el del navegador
hasta que se elige otro en «Tu cuenta». **Ningún texto va escrito en una pantalla**: todo sale de
`t("clave")`. Las claves las manda `es.ts`; a un idioma que le falte una, no compila. Los importes y
los plurales van con `Intl` del idioma; los errores del núcleo se traducen por su `code`.

## Accesibilidad (WCAG 2.2 AA)

- Todo campo con su `<label>`; los errores, unidos al campo (`aria-describedby`) y con texto, no
  solo color.
- Al cambiar de pantalla, el foco va al título (`<h1>`); el primer tabulador ofrece «Saltar al
  contenido».
- Foco visible de dos colores; zonas pulsables de 44 px; contraste AA en claro y oscuro (los colores
  del prototipo).
- Los avisos que llegan solos (copiado, cargando) se anuncian con `role="status"`.
- Se respetan «reducir movimiento» y el alto contraste del sistema.

Se comprobó con axe-core (WCAG 2.2 AA) en un recorrido entero (crear la cuenta → casa → miembros →
editar la casa → añadir a alguien → tu cuenta → bloquear y volver a entrar) en los tres idiomas y
en claro y oscuro: 0 fallos.

## Lo legal

Los textos (privacidad, aviso legal y términos, en es, ca y en) salen de `../legal/borradores` y se
leen dentro de la app («Tu cuenta» → «Legal», y desde el registro). Los derechos del RGPD se ejercen
en la propia app: **descargar mis datos** y **borrar todo de este dispositivo**. El registro no deja
crear la cuenta con menos de 14 años. `public/licencias.txt` (las licencias de terceros) se genera
en cada build. Qué ley pide qué, y qué falta: [`../legal/README.md`](../legal/README.md).

## Lo que falta (depende del núcleo)

- **Sincronizar**: la app trabaja en un dispositivo solo (popdata sin red). Juntar la cuenta con
  popdata es de L7.
- Gastos, pagos, el mes, saldos y la cuenta personal: las pantallas del prototipo D6–D9, cuando el
  núcleo local las tenga (L5, L6).
- Entrar con el archivo de recuperación, el contacto de confianza y las invitaciones con código.
- En local, el miembro que crea la casa no guarda su nombre en el libro (la app pone el de la
  cuenta para ti, pero los demás no lo verían).
- La cuenta pide la **edad** (el núcleo la necesita) aunque el registro del prototipo no la tiene.
