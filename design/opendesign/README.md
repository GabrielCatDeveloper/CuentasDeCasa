# Cuentas de Casa en OpenDesign

Esta carpeta es la **puente** entre el prototipo de OpenPencil (`design/ui.fig`) y
[OpenDesign](https://open-design.ai) (OpenCode Design). OpenDesign es, a partir de ahora, donde se
diseña y se revisa la app; aquí queda el material para que ambos sistemas hablen el mismo idioma.

## Qué hay aquí

| Fichero | Para qué |
|---|---|
| `DESIGN.md` | El contrato de marca. Es lo que lee el agente de OpenDesign antes de dibujar: tema, paleta (claro y oscuro), tipografía, espaciado, radios, vocabulario de componentes, estados, accesibilidad y qué no hacer. |
| `tokens.css` | Los tokens, **los mismos nombres y valores que la app** (`app/src/estilos/tokens.css`). Un artefacto generado por OpenDesign se copia tal cual al frontend. |
| `components.html` | Los componentes de referencia (botón, campo, distintivos, fila, interruptor, estados vacío/cargando/error) en claro y oscuro. |
| `manifest.json` | El manifiesto del paquete de design system para OpenDesign. |
| `ejemplos/` | La primera pantalla regenerada por OpenDesign (`este-mes.html`) y la comparación con la original de OpenPencil. |

## Dónde está en OpenDesign

- **Design system**: `user:cuentas-de-casa` (152 → 153 en el catálogo).
- **Proyecto**: `cuentas-de-casa-cff0` — http://127.0.0.1:7456/projects/cuentas-de-casa-cff0
  - `figma/` — el `ui.fig` importado: `tree.json` (2.805 nodos), `tokens.json`, `thumbnail.png`,
    `DESIGN-context.md`.
  - `pantallas/` — las 101 capturas del prototipo actual (referencia visual).
  - `catalogo.html` — la rejilla con las 101 pantallas.
  - `DECISIONES.md`, `README-diseno.md`, `tokens.css` — las decisiones y los tokens.
  - `este-mes.html` — la pantalla regenerada por OpenDesign con el design system.

## El flujo a partir de ahora

1. **Diseñar** en OpenDesign: el agente usa `user:cuentas-de-casa` (el `DESIGN.md` de arriba) y
   el `figma/` + `pantallas/` como referencia del estado actual.
2. **Revisar** en el chat de OpenDesign: comentarios sobre el artefacto y revisiones.
3. **Volcar al código**: el HTML generado usa los mismos tokens, así que sus clases se traducen
   directamente a `app/src/estilos/componentes.css`.

Si cambia el diseño, se actualiza **aquí** (`DESIGN.md` y `tokens.css`) y se vuelve a subir el
paquete al design system de OpenDesign; el `design/build/*.js` de OpenPencil sigue siendo el
generador del `.fig` mientras el prototipo siga siendo la fuente.

## Los dos scripts

### `regenerar-pantallas.py` — regenerar las 101 pantallas en OpenDesign

Recorre los flujos de `design/flujos.json`, agrupa las pantallas de tres en tres y pide una
generación por grupo (un run de OpenDesign por grupo, **secuencial**: el daemon no admite dos runs
a la vez porque stagea las skills en un directorio compartido).

```sh
python3 design/opendesign/regenerar-pantallas.py --dry-run      # ver los 40 grupos
python3 design/opendesign/regenerar-pantallas.py                 # lanzarlo
python3 design/opendesign/regenerar-pantallas.py --limite 2      # solo dos grupos
```

Es idempotente: si la pantalla ya tiene su HTML en el proyecto, se salta. El avance está en
`design/opendesign/regenerar.log` (ignorado por git).

### `volcar-a-react.py` — pasar el diseño al frontend

Por cada pantalla, llama a la CLI de OpenCode en el repo (que tiene el MCP de OpenDesign
configurado) y le pide que ajuste el componente React que la implementa, siguiendo
`.opencode/skills/cdc-frontend/SKILL.md`. Trabaja en la rama `od/regeneracion` y deja un commit
por pantalla, para poder revisarla una a una.

```sh
python3 design/opendesign/volcar-a-react.py --dry-run
python3 design/opendesign/volcar-a-react.py --pantalla este-mes   # solo una
python3 design/opendesign/volcar-a-react.py                        # todas
```

Se salta las pantallas que OpenDesign todavía no ha generado.


## Notas

- `DECISIONES.md` **manda** sobre cualquier criterio del agente: va dentro del proyecto y se le
  pide que lo lea antes de generar.
- Nada se distingue solo por color, el dinero va como `1.234,56 €`, el ancho es 390 px y los
  cuatro estados se dibujan. Si una pantalla generada se salta una de esas reglas, es un fallo del
  diseño, no del agente.
