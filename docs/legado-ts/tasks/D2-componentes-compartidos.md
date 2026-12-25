---
id: D2
titulo: Prototipo: componentes compartidos con sus variantes y estados
estado: hecha
quien: flash
depende: D1
intentos: 0
reintentos: 3
criterio: make diseno && make diseno-lint && test -f design/opendesign/components.html && for c in 'Botón' 'Campo' 'Campo de importe' 'Selector' 'Interruptor' 'Distintivo de estado' 'Distintivo de rol' 'Avatar' 'Fila de lista' 'Tarjeta' 'Tarjeta de importe' 'Barra superior' 'Barra de pestañas' 'Aviso' 'Estado vacío' 'Esqueleto' 'Contenido · vacío'; do openpencil find design/opendesign/figma/ --page '01 · Componentes' --name "$c" | grep -q "Found" || { echo "falta $c"; exit 1; }; done
---

# Componentes compartidos

## Objetivo

Los componentes que comparten todas las pantallas, en la página `01 · Componentes`, como
**conjuntos con variantes** (`figma.combineAsVariants`). Las ventanas y las pantallas solo los
usarán como instancias. Lee `design/opendesign/README.md` antes de empezar.

## Contexto

- Fundamentos (D1): `tok(...)` y los estilos de texto. Primitivas en `00-lib.js`.
- Referencia de cómo se hacen conjuntos con variantes:
  `/home/gabriel/Proyectos/GabrielCatDev/gordifit/design/opendesign/pantallas/` (no copies sus
  componentes: son de otra app).

## Ficheros

`design/opendesign/components.html` (nuevo), `design/opendesign/scripts/regenerar-pantallas.py` (llamar a
`buildComponents(paginaComponentes)`), `design/opendesign/figma/`.

## Contrato

```js
function buildComponents(page); // crea todos en `page` y devuelve un mapa nombre → componente o conjunto
const COMP = {};                // ese mapa, para que las ventanas y pantallas usen COMP['Botón'] etc.
function variante(nombreConjunto, props); // el componente del conjunto con esas propiedades, p. ej. variante('Botón', { Tipo: 'Primario', Estado: 'Normal' })
```

| Componente | Variantes (propiedad = valores) | Notas |
|---|---|---|
| `Botón` | Tipo = Primario, Secundario, Peligro, Fantasma · Estado = Normal, Foco, Deshabilitado, Cargando | 44 de alto; texto «Botón»; el foco con `focusRing` |
| `Campo` | Estado = Vacío, Lleno, Foco, Error, Deshabilitado | Etiqueta encima, ayuda o error debajo («Este campo es obligatorio») con icono |
| `Campo de importe` | Estado = Vacío, Lleno, Error | «0,00 €» a la derecha; teclado numérico (anotación) |
| `Selector` | Estado = Cerrado, Abierto | Segmentado de 2–4 opciones (p. ej. «Fijo · Variable · Asignado») |
| `Interruptor` | Valor = Sí, No | Cambia de forma y lleva escrito «Sí»/«No» |
| `Distintivo de estado` | Estado = Pagado, Parcial, Pendiente | Icono + texto + `paid`/`partial`/`pending` sobre su `*/soft` |
| `Distintivo de rol` | Rol = Admin, Editor, Miembro, Tesorero | |
| `Avatar` | Tamaño = 32, 40 | Iniciales sobre `accent/soft` |
| `Fila de lista` | Tipo = Simple, Con importe, Con distintivo, Con interruptor | 56 de alto mínimo; avatar o icono a la izquierda, chevron opcional |
| `Tarjeta` | — | `bg/surface`, `radius/md`, borde `border/subtle` |
| `Tarjeta de importe` | Tono = Neutro, A favor, Debe | Etiqueta + `Importe/Grande` («1.234,56 €») + texto de apoyo |
| `Barra superior` | Tipo = Principal, Con volver | Principal: nombre de la casa con chevron para cambiarla; Con volver: flecha y título |
| `Barra de pestañas` | Activa = Inicio, Gastos, Pagos, Cuenta | Icono + texto en cada pestaña |
| `Aviso` | Tipo = Información, Éxito, Error | Icono + texto; el de error con el mensaje del servidor |
| `Estado vacío` | — | Icono, título, texto y un botón |
| `Esqueleto` | Tipo = Fila, Tarjeta | Para «cargando» |
| `Contenido · vacío` | — | El hueco de las ventanas base: 390 de ancho, `bg/base`, con el texto «Contenido» centrado en `text/secondary` |

## Requisitos

1. Cada componente con nombre de capa `Tipo · Qué es` en sus capas internas (p. ej.
   «Texto · Etiqueta», «Icono · Volver»).
2. Todo con `tok(...)` y estilos; radios y espaciados de los fundamentos (el lint lo exige).
3. Área pulsable de 44 × 44 en botones, filas, pestañas e interruptores.
4. Ningún estado se distingue solo por color.
5. Una lámina en la página que muestre cada conjunto con todas sus variantes, con su nombre encima.

## Fuera de alcance

- Ventanas base y pantallas (D3, D4…).

## Informe

Ficheros tocados, la lista de componentes con sus variantes, y la salida de `make diseno` y
`make diseno-lint`.

## Revisión (MiniMax‑M3)

- [ ] Están todos los componentes de la tabla, con esas variantes y nombres.
- [ ] Son conjuntos de variantes de verdad, no marcos sueltos.
- [ ] Nada solo por color; 44 × 44 donde toca; foco dibujado en el botón.
- [ ] `COMP` y `variante()` existen para que las ventanas usen instancias.
- [ ] El lint da 0 errores y 0 avisos.
