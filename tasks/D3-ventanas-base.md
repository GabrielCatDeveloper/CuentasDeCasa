---
id: D3
titulo: Prototipo: ventanas base con hueco de contenido, unas sobre otras
estado: hecha
quien: flash
depende: D2
intentos: 3
reintentos: 3
criterio: make diseno && make diseno-lint && make diseno-vistas && test -f design/opendesign/components.html && for v in 'Ventana · Acceso' 'Ventana · App' 'Ventana · Detalle' 'Ventana · Formulario' 'Diálogo · Confirmar'; do openpencil find design/opendesign/figma/ --page '02 · Ventanas' --name "$v" --type COMPONENT | grep -q "Found" || { echo "falta $v"; exit 1; }; done
---

# Ventanas base

## Objetivo

Las ventanas que son la base de las pantallas (decisión de la persona responsable: «ventanas que
sean la base de otras»), en la página `02 · Ventanas`. Cada una es un **componente** con un
**hueco de contenido**, y unas se construyen sobre otras, así que un cambio en la base llega a
todas. Lee `design/opendesign/README.md` (sección «Cómo está hecho»).

## Contexto

- `COMP` y `variante()` (D2). El hueco es una instancia de `COMP['Contenido · vacío']` llamada
  `Contenido`.
- OpenPencil **no deja meter capas dentro de una instancia**: por eso el contenido de cada
  pantalla será un componente propio que se intercambia en el hueco (`swapComponent`). Probado:
  el intercambio funciona también con el hueco dentro de una ventana anidada, y los cambios de la
  base se propagan.
- `make diseno-lint` corre `design/opendesign/scripts/verificar-react.py`, que exige un único hueco en cada ventana.

## Ficheros

`design/opendesign/components.html` (nuevo), `design/opendesign/scripts/regenerar-pantallas.py`, `design/opendesign/figma/`.

## Contrato

```js
function buildVentanas(page);   // crea las ventanas en `page`; devuelve el mapa nombre → componente
const VENTANA = {};             // ese mapa
/**
 * Una pantalla: instancia de VENTANA[ventana] en `page`, llamada `Pantalla · ${nombre}`, con el
 * hueco cambiado por `contenido` (un componente «Contenido · …») y los textos de la ventana
 * cambiados según `textos` (p. ej. { 'Título': 'Gastos' }). Devuelve la instancia.
 */
function pantalla(page, ventana, nombre, contenido, textos);
```

| Ventana | Se construye con | Qué lleva |
|---|---|---|
| `Ventana · Acceso` | — | 390 × 844, `bg/base`; logotipo de texto «CuentasDeCasa» arriba; el hueco en una `Tarjeta` centrada |
| `Ventana · App` | — | 390 × 844; `Barra superior` (Principal) arriba, el hueco en medio (crece), `Barra de pestañas` abajo |
| `Ventana · Detalle` | **una instancia de `Ventana · App`** | La misma ventana con la barra superior cambiada a «Con volver» (con su título) |
| `Ventana · Formulario` | **una instancia de `Ventana · Detalle`** | Además, una barra de acciones fija abajo, sobre las pestañas: `Botón` Secundario «Cancelar» y Primario «Guardar» |
| `Diálogo · Confirmar` | — | Velo `bg/base` al 60 % sobre la pantalla, una `Tarjeta` con título, texto, el hueco, y `Botón` Fantasma «Cancelar» + Peligro «Confirmar» |

## Requisitos

1. Cada ventana tiene **exactamente un** hueco (en las derivadas, el de la ventana de la que
   salen: no se añade otro).
2. `Ventana · Detalle` y `Ventana · Formulario` llevan dentro una **instancia** de su base, no una
   copia: cambiar la barra de pestañas de `Ventana · App` tiene que verse en las tres.
3. En la página, una pantalla de muestra de cada ventana creada con `pantalla(...)` y un contenido
   de ejemplo `Contenido · Muestra` (en `04 · Contenidos`), para ver que el hueco se cambia.
   Llámalas `Pantalla · Muestra de <ventana>` y ponlas en `03 · Pantallas`.
4. Todo con instancias de los componentes de D2; nada redibujado.

## Fuera de alcance

- Las pantallas de verdad (D4–D6).

## Informe

Ficheros tocados, qué ventana sale de cuál, y la salida de `make diseno` y `make diseno-lint`.

## Revisión (MiniMax‑M3)

- [ ] Las cinco ventanas existen como componentes, con un solo hueco cada una.
- [ ] Detalle sale de una instancia de App, y Formulario de una de Detalle (no copias).
- [ ] `pantalla(...)` crea instancias con el hueco cambiado; la comprobación de estructura pasa.
- [ ] Las barras y botones son instancias de los componentes de D2.
