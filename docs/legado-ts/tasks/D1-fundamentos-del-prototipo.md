---
id: D1
titulo: Prototipo en OpenPencil: fundamentos (variables de color claro y oscuro, espaciado, radios y textos)
estado: hecha
quien: flash
depende:
intentos: 0
reintentos: 3
criterio: make diseno && make diseno-lint && test -f design/opendesign/tokens.css && test -f design/opendesign/scripts/regenerar-pantallas.py && openpencil variables design/opendesign/figma/ | grep -q 'accent' && grep -q 'function tok(' design/opendesign/tokens.css
---

# Fundamentos del prototipo

## Objetivo

El prototipo de la WebApp se hace en **OpenPencil**, generado desde código (`design/build/*.js` →
`design/opendesign/figma/`). Lee `design/opendesign/README.md` entero antes de empezar: ahí está cómo se construye
(fundamentos → componentes → ventanas base → pantallas) y sus reglas. Esta tarea pone los
**fundamentos**: las variables y estilos que usará todo lo demás.

## Contexto

- `design/opendesign/scripts/regenerar-pantallas.py` ya existe (primitivas de la librería de gordifit). Usa `tok(name)`
  para pintar, y `focusRing` necesita los tokens `focus/ring-outer` y `focus/ring-inner`.
- `make diseno` concatena `design/build/*.js` en orden y lo ejecuta con `openpencil eval`;
  `make diseno-lint` pasa el lint de OpenPencil (0 errores y 0 avisos) y la comprobación de
  estructura (`design/opendesign/scripts/verificar-react.py`).
- Un ejemplo hecho de lo mismo: `/home/gabriel/Proyectos/GabrielCatDev/gordifit/design/build/`
  (`10-tokens.js` y `99-main.js`). **Léelo como referencia, no lo copies a ciegas**: los colores
  y los modos de aquí son otros.

## Ficheros

`design/opendesign/tokens.css`, `design/opendesign/scripts/regenerar-pantallas.py` (nuevos), `design/opendesign/figma/` (generado).

## Contrato

```js
// 10-tokens.js
const TOK = { light: { … }, dark: { … } };  // los colores de la tabla
function buildVariables();    // colección «Color» con los modos «Claro» y «Oscuro»; colección «Espacio» y «Radio»
function buildTextStyles();   // estilos de texto de la tabla
function tok(name);           // un relleno sólido ligado a la variable `name` (lanza si no existe)

// 99-main.js
async function main();        // carga Inter, construye variables y estilos, crea las páginas y la de fundamentos
main() // y devuelve un resumen { pages, variables, textStyles }
```

### Colores (modo claro · modo oscuro)

| Variable | Claro | Oscuro |
|---|---|---|
| `bg/base` | `#F7F8F7` | `#0E1211` |
| `bg/surface` | `#FFFFFF` | `#161B1A` |
| `bg/raised` | `#FFFFFF` | `#1E2523` |
| `bg/inset` | `#EEF1EF` | `#0A0D0C` |
| `border/subtle` | `#DDE3E0` | `#26302D` |
| `border/strong` | `#8A9792` | `#5B6A65` |
| `text/primary` | `#121816` | `#EEF2F0` |
| `text/secondary` | `#4A5652` | `#A9B6B1` |
| `text/on-accent` | `#FFFFFF` | `#0E1211` |
| `accent` | `#0F766E` | `#2DD4BF` |
| `accent/soft` | `#E0F2EF` | `#123430` |
| `paid` | `#15803D` | `#4ADE80` |
| `paid/soft` | `#E3F4E8` | `#14301E` |
| `partial` | `#1D4ED8` | `#60A5FA` |
| `partial/soft` | `#E4ECFB` | `#16263F` |
| `pending` | `#B45309` | `#FBBF24` |
| `pending/soft` | `#FBEFDF` | `#3A2A10` |
| `danger` | `#B91C1C` | `#F87171` |
| `danger/soft` | `#FBE5E5` | `#3B1717` |
| `focus/ring-inner` | `#FFFFFF` | `#0E1211` |
| `focus/ring-outer` | `#0F766E` | `#2DD4BF` |

### Espacio y radio

`space/1`…`space/8` = 4, 8, 12, 16, 20, 24, 32, 40. `radius/sm` 6, `radius/md` 12, `radius/lg` 16,
`radius/pill` 9999.

### Textos (Inter)

| Estilo | Tamaño / interlineado | Peso |
|---|---|---|
| `Título/Pantalla` | 24 / 32 | Bold |
| `Título/Sección` | 18 / 24 | SemiBold |
| `Cuerpo` | 16 / 24 | Regular |
| `Cuerpo/Fuerte` | 16 / 24 | SemiBold |
| `Pequeño` | 14 / 20 | Regular |
| `Etiqueta` | 14 / 20 | Medium |
| `Importe/Grande` | 32 / 40 | Bold |
| `Importe` | 16 / 24 | SemiBold |

## Requisitos

1. Páginas, en este orden: `00 · Fundamentos`, `01 · Componentes`, `02 · Ventanas`,
   `03 · Pantallas`, `04 · Contenidos` (las cuatro últimas, vacías por ahora). La semilla se
   borra.
2. En `00 · Fundamentos`: una muestra de cada color en los dos modos (con su nombre y su
   contraste sobre `bg/surface` escrito al lado), la escala de espacio, los radios y un ejemplo de
   cada estilo de texto. Todo pintado con `tok(...)` y los estilos, nada de colores a mano.
3. Cada color de texto y de estado llega a 4,5:1 sobre `bg/surface` y `bg/base` en su modo, y
   `border/strong` a 3:1. Si uno de la tabla no llega, **no lo cambies**: dilo en el informe.
4. `make diseno-lint` sin errores ni avisos.

## Fuera de alcance

- Componentes, ventanas y pantallas (D2–D4). No toques `00-lib.js` salvo para arreglar un fallo
  real (dilo en el informe).

## Informe

Ficheros tocados, la tabla de contrastes medidos y la salida de `make diseno` y `make diseno-lint`.

## Revisión (MiniMax‑M3)

- [ ] Las variables tienen los valores exactos de la tabla, en los dos modos.
- [ ] Nada se pinta con un color a mano: siempre `tok(...)` o un estilo.
- [ ] Las cinco páginas existen con esos nombres y en ese orden.
- [ ] El lint da 0 errores y 0 avisos.
