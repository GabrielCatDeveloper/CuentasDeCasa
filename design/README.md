# El prototipo (OpenPencil)

`design/ui.fig` es el prototipo de la WebApp. Se genera entero desde `design/build/*.js` con
`make diseno` y se comprueba con `make diseno-lint` (0 errores y 0 avisos). Ábrelo con OpenPencil.

Mientras sea 100 % generado, **la verdad es el generador**: si alguien retoca el `.fig` a mano, se
pasa a ediciones quirúrgicas y se apunta aquí.

## Cómo está hecho

Tres capas, y cada una solo usa la anterior. Nada se copia: todo es **instancia**, así que un
cambio en un componente o en una ventana base llega a todas las pantallas.

1. **Fundamentos** (`10-tokens.js`): variables de color (modo claro y oscuro), espaciado, radios
   y estilos de texto. Ningún color ni tamaño va a mano: siempre `tok(...)` o un estilo.
2. **Componentes compartidos** (`20-componentes.js`, página «01 · Componentes»): conjuntos con
   variantes (botón, campo, fila de lista, distintivo…). Las pantallas solo los usan como
   instancias.
3. **Ventanas base** (`30-ventanas.js`, página «02 · Ventanas»): el armazón de cada tipo de
   pantalla (acceso, app, detalle, formulario, diálogo). Cada una tiene un **hueco**: una
   instancia del componente `Contenido · vacío` (se llama `Contenido` al crearla; al guardar,
   OpenPencil le pone el nombre de su componente, así que se busca por el componente). Una ventana puede ser la
   base de otra: la de detalle lleva dentro una instancia de la de app.
4. **Pantallas** (`40-…`, página «03 · Pantallas»): cada pantalla es una **instancia de su ventana
   base** cuyo hueco se cambia (`swapComponent`) por el componente de su contenido
   (`Contenido · Casas`, página «04 · Contenidos»). OpenPencil no deja meter capas dentro de una
   instancia: el contenido es un componente propio y se intercambia.

## Reglas

- **Nombres de capa `Tipo · Qué es`**: «Botón · Entrar», «Campo · Usuario», «Pantalla · Casas».
  Lo de detrás del punto es el nombre accesible que heredará el frontend.
- **Móvil primero**: 390 × 844. El escritorio llega en una etapa posterior.
- **Radios** en `[0, 2, 4, 6, 8, 12, 16, 20, 24, 32]` o `9999` (píldora); **espaciado** múltiplo
  de 4 (lo exige el lint).
- **Contraste AA**: texto 4,5:1 (3:1 si es grande), componentes y bordes 3:1. Área pulsable de
  44 × 44.
- **Nada se distingue solo por color**: pagado, pendiente o parcial llevan icono y texto.
- **Los estados se dibujan**: vacío, cargando, error, deshabilitado y foco.
- **Los textos son los del brief, letra por letra.** Los de error que vienen del servidor se
  copian de `../Server` (son los que verá la persona).
- Dinero como lo formatea el núcleo: `1.234,56 €`.

## Lo que hay

- `build/00-lib.js`: primitivas (`frame`, `text`, `rect`, `stack`, `row`, `icon`, `focusRing`…),
  de la librería de gordifit. `focusRing` usa `tok('focus/ring-outer')` y `'focus/ring-inner'`.
- `build/build.sh` y `build/lint.sh`: los usa `make`. El lint también corre
  `build/estructura.js`, que comprueba que cada pantalla es una instancia de una ventana base con
  su hueco cambiado y que ninguna pantalla es un marco suelto.
- `flujos.json`: los recorridos pantalla a pantalla (los decide el principal).
  `make diseno-vistas` exporta una miniatura y una imagen grande de cada pantalla
  (`vistas/miniaturas/`, `vistas/pantallas/`) y escribe [`FLUJO.md`](FLUJO.md) (se ve en GitHub)
  y `flujo.html` (ábrelo en el navegador y avanza con las flechas).
- `DECISIONES.md`: las decisiones de diseño, con fecha y porqué.
