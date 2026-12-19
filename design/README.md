# Diseño · CuentasDeCasa

**El diseño vive en OpenDesign.** Decisión del principal (19/12/2026).

Este directorio tiene **todo** el diseño, versionado con git:

```
design/opendesign/
├── README.md          el mapa: qué es cada cosa y cómo se trabaja con ella
├── DESIGN.md          el contrato de marca (lo que lee el agente antes de dibujar)
├── tokens.css         los tokens: los mismos nombres y valores que los de la app
├── components.html    los componentes de referencia (botón, campo, distintivo…)
├── manifest.json      el manifiesto del paquete de design system para OpenDesign
├── DECISIONES.md      las decisiones de diseño, con fecha y por qué
├── recorridos.json    los 21 recorridos de la app, pantalla a pantalla
├── indice.html        el índice navegable: todas las pantallas, con miniatura y enlace
├── pantallas/         los artefactos: un HTML por pantalla, con sus estados
├── figma/             la importación del diseño: árbol de nodos, tokens, contexto
├── referencia/        las capturas del prototipo (la referencia visual)
├── ejemplos/          una pantalla regenerada y su comparación con el original
├── scripts/           las herramientas (generar, sincronizar, comprobar, volcar a React)
└── logs/              los registros de las ejecuciones (no se versionan)
```

## Lo que se movió aquí

| Antes | Ahora |
|---|---|
| `design/ui.fig` (el binario de Figma) | `design/opendesign/figma/` (importado: árbol, tokens, contexto) |
| `design/build/*.js` (el generador del prototipo) | `design/opendesign/DESIGN.md` + `tokens.css` + `components.html` |
| `design/vistas/` (las capturas) | `design/opendesign/referencia/` |
| `design/flujos.json` | `design/opendesign/recorridos.json` |
| `design/DECISIONES.md` | `design/opendesign/DECISIONES.md` |
| `design/FLUJO.md`, `design/flujo.html` | `design/opendesign/indice.html` (navegable y con las miniaturas) |

La versión vieja (el `.fig` y su generador) está en el historial de git: `git log --diff-filter=D --
design/` la enseña.

## El flujo

1. **El diseño** se hace en OpenDesign (proyecto `cuentas-de-casa-cff0`, design system
   `user:cuentas-de-casa`). Cada pantalla es un artefacto `<slug>.html` con sus estados.
2. **Se exporta al repositorio**: `bash design/opendesign/scripts/sincronizar.sh`.
3. **Se adapta al backend**: el componente React de `app/src/pantallas/` habla con `core/` por
   `useSesion()` y el `LocalClient`. Nada de `fetch` directo, nada de lógica de dinero en la
   interfaz.
4. **Se comprueba**: `python3 design/opendesign/scripts/verificar-react.py` (que la interfaz use la
   capa compartida) y `make check && make app-check && make app-test`.

El repositorio es la fuente de verdad; el volumen del contenedor es la instancia viva, y se
sincroniza con el paso 2.

## Lo que sigue igual

- **El núcleo** (`core/`): no se toca. La interfaz le habla, no lo reescribe.
- **Los tokens**: los de `app/src/estilos/tokens.css`, con los mismos nombres.
- **El generador de OpenPencil**: está en el historial de git. Si alguna vez hay que rehacer el
  prototipo antiguo, se recupera con `git checkout <commit> -- design/build design/ui.fig`.
