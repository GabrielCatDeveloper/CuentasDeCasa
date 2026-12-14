---
name: cdc-prototipo
description: Cómo se hace el prototipo de la WebApp de CuentasDeCasa en OpenPencil - capas (fundamentos, componentes, ventanas base, pantallas), tok(), COMP y variante(), VENTANA y pantalla(), cambiar el hueco con swapComponent, el lint, el criterio con openpencil find, las vistas y cómo comprobar que se ve bien. Léela en cualquier tarea D* o de pantallas.
---

# El prototipo en OpenPencil

Lee `design/README.md` (manda sobre esto) y `design/DECISIONES.md`. La UX de cada pantalla (qué
se ve primero, una acción principal, los cuatro estados, confirmar y deshacer) está en `cdc-ux`.

**El oficio visual** está en las `taste-*`. Carga solo las que toquen:
- al componer o cambiar una pantalla: `taste-hierarchy-principles` y `taste-spatial-rhythm`;
- al tocar los tokens de color o de texto: `taste-color-systems` o `taste-type-systems`;
- al acabar, para pulir componentes y estados: `taste-craft-signals`;
- antes de entregar, mirando las PNG de lo que cambias: `taste-visual-audit`. Sus observaciones van al
  Informe.

Si chocan con `design/README.md`, `cdc-ux` o los tokens del proyecto, **mandan los del proyecto**.
Las `taste-*` dan criterio, no un estilo nuevo.

Antes de entregar, haz la pasada de `cdc-ux` mirando las imágenes.

## Cómo se genera

- `design/build/*.js` son scripts con la API de plugins de Figma. `build/build.sh` concatena los
  `[0-9][0-9]-*.js` en orden (`00-lib.js`, `10-tokens.js`, `20-componentes.js`, `30-ventanas.js`,
  `4x-*.js`, `99-main.js`) y los corre con `openpencil eval` sobre `design/ui.fig`.
- **Cuida la cuota**: haz todos los cambios de un paso y genera **una vez**, no tras cada
  edición. Las vistas (`make diseno-vistas`) se generan **al final**, y las PNG se miran solo de
  las pantallas que tocas.
- `make diseno` lo genera **entero** cada vez; `make diseno-lint` exige 0 errores y 0 avisos y
  corre `build/estructura.js`. No toques `build.sh`, `lint.sh`, `estructura.js`, `vistas.py` ni
  `flujos.json`.
- `99-main.js` llama a todo en orden: si añades un fichero de pantallas, añade su llamada allí.

## Las capas (cada una solo usa la anterior)

1. **Fundamentos**: colores con `tok('bg/base')`, `tok('text/secondary')`… y estilos de texto.
   Nunca un hex ni un tamaño de letra a mano.
2. **Componentes** (`COMP`, `variante('Botón', { Tipo: 'Primario', Estado: 'Normal' })`): en las
   pantallas solo se usan **instancias** (`variante(...).createInstance()`). Si falta uno, se añade
   al conjunto en `20-componentes.js`, no se dibuja en la pantalla.
3. **Ventanas** (`VENTANA['Ventana · Detalle']`): el armazón, con un hueco (instancia de
   `Contenido · vacío`).
4. **Pantallas**: `pantalla(page, 'Ventana · Detalle', 'Cargo', contenido, { 'Título': 'Luz' })`,
   donde `contenido` es el componente «Contenido · Cargo» que crea tu fichero. El contenido es **un componente propio** («Contenido · Cargo», página «04 · Contenidos»),
   hecho de instancias, que se cambia por el hueco con `swapComponent`. OpenPencil no deja meter
   capas dentro de una instancia: por eso el contenido es un componente.

## Textos dentro de instancias

Para cambiar el texto de una instancia (el «Botón» de un botón), busca su nodo de texto dentro de
la instancia (`inst.findOne(n => n.type === 'TEXT' && n.name === ...)`) y cambia `characters`
tras cargar la fuente (`await figma.loadFontAsync(nodo.fontName)`). Mira cómo lo hacen las
pantallas que ya existen (`design/build/4x-*.js`) y haz lo mismo.

## Reglas que mira el lint (o el revisor)

- Nombres `Tipo · Qué es` («Botón · Guardar», «Pantalla · Cargo»): lo de detrás del punto es el
  nombre accesible.
- 390 × 844; espaciado múltiplo de 4; radios en `[0, 2, 4, 6, 8, 12, 16, 20, 24, 32, 9999]`.
- Auto layout (`stack`, `row` de `00-lib.js`) en vez de posiciones a mano: así nada se solapa
  cuando cambia un texto.
- Textos letra por letra (`cdc-textos`), dinero `1.234,56 €`.
- Accesibilidad: `cdc-accesibilidad`.

## El criterio y las vistas

- Cada pantalla se comprueba con
  `openpencil find design/ui.fig --page '03 · Pantallas' --name "Pantalla · <nombre>" --type INSTANCE | grep -q "Found"`
  (si no hay, imprime «No nodes found.»).
- `python3 design/build/vistas.py` (o `make diseno-vistas`) exporta miniaturas y pantallas a
  `design/vistas/` y escribe `FLUJO.md`/`flujo.html` con los recorridos de `flujos.json`.
  `--estricto` falla si un recorrido nombra una pantalla que no existe; los recorridos con
  `"tarea": "D7"` solo se exigen con `--estricto D7`.
- **Mira tus pantallas** antes de entregar: abre `design/vistas/pantallas/<Pantalla>.png` (puedes
  leer la imagen). Texto cortado, solapado, fuera del marco o un hueco sin cambiar («Contenido»
  en gris) es trabajo sin acabar.
