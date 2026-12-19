---
name: cdc-prototipo
description: El diseño de la WebApp de CuentasDeCasa vive en OpenDesign - el artefacto de cada pantalla es el plano, con sus capas (fundamentos, componentes, ventanas base, pantallas), los tokens, los cuatro estados y las reglas. Explica cómo se lee, cómo se genera y cómo se exporta a React. Léela en cualquier tarea D*, OD* o de pantallas.
---

# El diseño: OpenDesign

**Decisión del principal (19/12/2026):** el plano de las pantallas es **OpenDesign**, no un fichero
de Figma.

- **La instancia**: proyecto `cuentas-de-casa-cff0` (http://127.0.0.1:7456), design system
  `user:cuentas-de-casa`.
- **La copia versionada**: `design/opendesign/` — `DESIGN.md` (la marca), `tokens.css` (los tokens),
  `components.html` (los componentes de referencia), `pantallas/` (un artefacto por pantalla),
  `figma/` (la importación: árbol de nodos, tokens levantados, contexto) y `referencia/` (las
  capturas del prototipo antiguo, para comparar).
- **El manual**: `design/opendesign/README.md`.

Cada pantalla es un **artefacto `<slug>.html`** con sus cuatro estados, sus tokens y sus textos
literales. El prototipo se recorre en `design/opendesign/indice.html` (o en el `indice.html` del
proyecto de OpenDesign), con los enlaces de una pantalla a otra.

La **UX** de cada pantalla (qué se ve primero, una acción principal, los cuatro estados, confirmar y
deshacer) está en `cdc-ux`. El **oficio visual** está en las `taste-*`. Si chocan con
`design/opendesign/DESIGN.md`, `cdc-ux` o los tokens del proyecto, **mandan los del proyecto**.

## Las capas (cada una solo usa la anterior)

1. **Fundamentos**: los tokens de `design/opendesign/tokens.css` (los mismos nombres y valores que
   los de `app/src/estilos/tokens.css`): color en claro y oscuro, espaciado, radios y estilos de
   texto. Nunca un hex ni un tamaño de letra a mano.
2. **Componentes**: `design/opendesign/components.html` es la referencia (botón, campo, fila de
   lista, distintivo de estado, interruptor, avatar, esqueletos, diálogo). En las pantallas solo se
   usan **instancias**. Si falta uno, se añade a la capa compartida, no se dibuja en la pantalla.
3. **Ventanas base**: `Ventana · Acceso`, `Ventana · App`, `Ventana · Detalle`, `Ventana · Formulario`
   y `Diálogo · Confirmar`. El armazón de cada tipo de pantalla, con su hueco.
4. **Pantallas**: instancias de su ventana base con el hueco cambiado por el contenido de la
   pantalla. Todo es **instancia**: «nada se copia: todo es instancia».

## Cómo se lee una pantalla

Con el MCP `open-design` (el proyecto `cuentas-de-casa-cff0`):

```
get_artifact  (project, entry "<slug>.html")   → el artefacto con sus hermanos
get_file      (project, path "<slug>.html")    → solo el fichero
```

En el repositorio, el mismo fichero está en `design/opendesign/pantallas/<slug>.html`.

## Cómo se genera

- `make diseno` regenera las pantallas por recorridos; `make diseno-repaso` rehace solo las que
  faltan, una por run.
- `make diseno-navegar` rehace el índice y los enlaces entre pantallas.
- `make diseno-sincronizar` saca la instancia viva al repositorio.
- **Cuida la cuota**: los cambios de un paso y se genera **una vez**, no tras cada edición. Las PNG
  de `referencia/` se miran solo de las pantallas que tocas.

## Las reglas (manda el lint o el revisor)

- Nombres `Tipo · Qué es` («Botón · Guardar», «Pantalla · Cargo»): lo de detrás del punto es el
  nombre accesible.
- 390 × 844 (móvil primero); espaciado múltiplo de 4; radios en `[0, 2, 4, 6, 8, 12, 16, 20, 24,
  32, 9999]`.
- Contraste AA: texto 4,5:1 (3:1 si es grande), componentes y bordes 3:1; área pulsable 44 × 44.
- **Nada se distingue solo por color**: pagado, parcial y pendiente llevan icono + texto + color.
- **Los cuatro estados se dibujan**: vacío, cargando, error, deshabilitado, y el foco visible.
- Móvil primero, separación por línea o superficie (nada de sombras como separador).
- Textos letra por letra (`cdc-textos`), dinero `1.234,56 €`.

## Lo que ya no está aquí

El `.fig` y su generador (`design/build/*.js`) están en el **historial de git**: `git log
--diff-filter=D -- design/` los enseña, y se recuperan con `git checkout <commit> -- design/build
design/ui.fig`. Era el generador del prototipo antiguo; ahora el diseño se hace en OpenDesign.
