---
id: F2
titulo: Prototipo: la tarjeta de la ventana de acceso mide siempre lo mismo
estado: hecha
quien: flash
depende: D5
intentos: 0
reintentos: 3
criterio: make diseno && make diseno-lint && openpencil eval design/opendesign/figma/ --code "const p = figma.root.children.find(p => p.name.startsWith('03')); const alt = ['Entrar','Registro','Recuperar con el archivo','Invitación no válida'].map(n => p.findOne(x => x.name === 'Pantalla · ' + n)).map(s => s.findOne(x => x.name === 'Tarjeta')).map(t => Math.round(t.height) + '@' + Math.round(t.absoluteBoundingBox.y - t.parent.absoluteBoundingBox.y)); if (new Set(alt).size !== 1) throw new Error('tarjetas distintas: ' + alt.join(' '));" >/dev/null
---

# La tarjeta del acceso mide siempre lo mismo

## Objetivo

La persona responsable (06/12/2026): «las pantallas bailan: el tamaño de la ventana tiene que ser
siempre igual». En `Ventana · Acceso` la `Tarjeta` crece o encoge con su contenido («Entrar» es
corta y «Crear una cuenta» larga), así que al pasar de una pantalla a otra todo salta. Desde ahora
la tarjeta **ocupa siempre el mismo sitio**: del logotipo hasta abajo, con sus márgenes, y el
contenido va arriba dentro de ella (si un día no cabe, se corta y se desplaza, como en el móvil).

Lee `.opencode/skills/cdc-ejecutar/SKILL.md` y `.opencode/skills/cdc-prototipo/SKILL.md`.

## Contexto

- `design/opendesign/components.html`: `crearAcceso()` (la ventana, auto layout vertical con el
  logotipo y la `Tarjeta`) y `huecoEnTarjeta(tarjeta)`.
- `pantalla(...)` conserva `layoutSizingVertical` del hueco al cambiarlo por el contenido.

## Ficheros

`design/opendesign/components.html`, `design/opendesign/figma/`, `ESTADO.md` (la nota).

## Requisitos

1. En `crearAcceso()`, la tarjeta llena el alto que queda: `tarjeta.layoutSizingVertical = 'FILL'`,
   con `clipsContent = true`.
2. Dentro de la tarjeta, el hueco va arriba (no centrado en vertical) y llena el ancho; su alto lo
   da el contenido (`HUG`), y lo que sobre de tarjeta queda vacío abajo.
3. Las cuatro pantallas de acceso (`Entrar`, `Registro`, `Recuperar con el archivo`,
   `Invitación no válida`) quedan con la tarjeta del mismo alto y en la misma posición (lo
   comprueba el criterio).
4. Nada más cambia: ni el diálogo, ni las otras ventanas, ni los contenidos.

## Verificación

El criterio y, con `make diseno-vistas`, las imágenes de esas cuatro pantallas: la tarjeta empieza
y acaba en el mismo sitio en todas.

## Fuera de alcance

`Diálogo · Confirmar` (su tarjeta puede seguir midiendo lo que su texto), componentes de D2,
`flujos.json`, `vistas.py`, `estructura.js`, `build.sh`.

## Informe

Ficheros tocados y la salida de `make diseno` y `make diseno-lint`.

## Revisión (MiniMax‑M3)

- [ ] La tarjeta del acceso llena el alto; el contenido va arriba.
- [ ] Las imágenes de las cuatro pantallas de acceso tienen la tarjeta igual (míralas).
- [ ] Nada fuera de `crearAcceso()` / `huecoEnTarjeta()`.
