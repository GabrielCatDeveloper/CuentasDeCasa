---
id: F3
titulo: Prototipo: las pantallas, agrupadas por recorrido y en orden en «03 · Pantallas»
estado: hecha
quien: flash
depende: F2
intentos: 0
reintentos: 3
criterio: make diseno && make diseno-lint && test -f design/opendesign/pantallas/ && openpencil eval design/opendesign/figma/ --code "const p = figma.root.children.find(p => p.name.startsWith('03')); const s = p.children.filter(n => n.type === 'SECTION').map(n => n.name); for (const t of ['1 · Registro','2 · Entrar','6 · Añadir a alguien']) if (!s.includes(t)) throw new Error('falta ' + t + ': ' + s.join(' | '));" >/dev/null
---

# Pantallas agrupadas por recorrido

## Objetivo

La persona responsable (06/12/2026): «no están agrupadas por flujos». En `03 · Pantallas` las
pantallas están todas sueltas. Desde ahora salen **en secciones, una por recorrido** de
`design/opendesign/recorridos.json` y en su orden («1 · Registro», «2 · Entrar», «3 · Cambiar la contraseña»…),
cada una con sus pantallas de izquierda a derecha en el orden de los pasos y, debajo de cada
pantalla, el texto del paso.

Lee `.opencode/skills/cdc-ejecutar/SKILL.md` y `.opencode/skills/cdc-prototipo/SKILL.md`.

## Contexto

- `build.sh` ya mete al principio del generador `const FLUJOS = [...]`: la lista `flujos` de
  `design/opendesign/recorridos.json` (cada uno con `titulo`, `tarea?`, `descripcion?` y `pasos: { pantalla,
  accion }[]`). No leas el JSON de otra forma.
- Las pantallas se crean con `pantalla(...)` (`30-ventanas.js`) en `40-…`, `41-…`; `99-main.js`
  llama a todo.
- `estructura.js` exige que cada `Pantalla · …` sea instancia de su ventana con el hueco cambiado:
  una copia con `clone()` lo sigue siendo.

## Ficheros

`design/opendesign/pantallas/` (nuevo), `design/opendesign/scripts/regenerar-pantallas.py`, `design/opendesign/figma/`, `ESTADO.md`.

## Contrato

```js
/**
 * Coloca las pantallas de `page` en una sección por recorrido de FLUJOS, en su orden. Devuelve
 * { secciones: number, sinRecorrido: string[] } (los nombres de las pantallas que no salen en
 * ningún recorrido).
 */
function ordenarPorRecorridos(page);
```

## Requisitos

1. Una `SECTION` por recorrido, llamada **exactamente** como su `titulo`, una debajo de otra (200 de
   separación), en el orden de `FLUJOS`.
2. Dentro, un paso por columna (390 de ancho, 80 entre columnas): la pantalla arriba y, 24 por
   debajo, un texto `Texto · Paso` con `«n. » + accion` (n desde 1), estilo de texto de cuerpo
   pequeño y `tok('text/secondary')`, 390 de ancho, con salto de línea.
3. La primera vez que sale una pantalla se **mueve** la original; las siguientes (en el mismo
   recorrido o en otro) son un `clone()` con el mismo nombre.
4. Un paso cuya pantalla aún no existe (recorridos con `tarea`) se salta sin error; un recorrido sin
   ninguna pantalla no crea sección.
5. Las pantallas que no salen en ningún recorrido van a una última sección «Sin recorrido».
6. `99-main.js` llama a `ordenarPorRecorridos` al final, después de crear todas las pantallas.

## Verificación

El criterio; y `make diseno-vistas` sigue funcionando (las copias tienen el mismo nombre que su
original).

## Fuera de alcance

Las pantallas mismas, `flujos.json`, `vistas.py`, `estructura.js`, `build.sh`, `lint.sh`.

## Informe

Ficheros tocados, las secciones que salen y la salida de `make diseno` y `make diseno-lint`.

## Revisión (MiniMax‑M3)

- [ ] Una sección por recorrido con su título exacto y en orden; pantallas en el orden de los pasos.
- [ ] El texto de cada paso debajo de su pantalla, con su número.
- [ ] Las repetidas son copias; las que faltan se saltan; «Sin recorrido» al final.
- [ ] `FLUJOS` se usa tal cual; nada de JSON leído a mano.
