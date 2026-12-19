---
id: F9
titulo: Prototipo: el ojo del campo de contraseña siempre a la derecha y el borde rojo de los campos en error
estado: hecha
quien: flash
depende: D11.3
intentos: 1
reintentos: 3
criterio: make diseno && make diseno-lint && openpencil eval design/opendesign/figma/ --code "const p = figma.root.children.find(p => p.name.startsWith('03')); const err = []; const bb = n => n.absoluteBoundingBox; const campos = p.findAll(n => n.type === 'INSTANCE' && n.mainComponent && n.mainComponent.parent && n.mainComponent.parent.name === 'Campo de contraseña'); if (campos.length < 8) err.push('hay ' + campos.length + ' campos de contraseña (deben ser al menos 8)'); for (const c of campos) { const m = c.findOne(x => x.name === 'Marco · Entrada'); const o = c.findOne(x => x.name.startsWith('Botón · Ver') || x.name.startsWith('Botón · Ocultar')); if (!m || !o) { err.push('un campo de contraseña sin marco o sin ojo'); continue; } const hueco = (bb(m).x + bb(m).width) - (bb(o).x + bb(o).width); if (hueco > 13) err.push('el ojo no está a la derecha en ' + c.name + ' (' + Math.round(hueco) + ' px del borde)'); } const errores = p.findAll(n => n.type === 'INSTANCE' && n.mainComponent && n.mainComponent.name.includes('Estado=Error') && n.findOne(x => x.name === 'Marco · Entrada')); if (!errores.length) err.push('no hay ningún campo en error'); for (const c of errores) { const m = c.findOne(x => x.name === 'Marco · Entrada'); const s = m.strokes && m.strokes[0]; if (!s || !(s.color.r > 0.5 && s.color.g < 0.35 && s.color.b < 0.35)) err.push('el campo en error ' + c.name + ' no tiene el borde rojo'); } const rc = p.findAll(n => n.name === 'Pantalla · Registro con errores' && n.type === 'INSTANCE')[0]; if (!rc) err.push('falta Registro con errores'); else { const vals = rc.findAll(x => x.type === 'TEXT' && x.name === 'Texto · Valor').map(x => x.characters); if (!vals.includes('•••••') || !vals.includes('••••••••')) err.push('Registro con errores: las contraseñas tienen que salir escritas (••••• y ••••••••)'); } if (err.length) throw new Error(err.join(' | '));" >/dev/null
---

# El ojo siempre a la derecha y el borde rojo de los campos en error

## Objetivo

Al mirar las vistas de D11.2 quedan dos fallos:

1. **El ojo se va a la izquierda cuando el campo está vacío**: en `Registro`, `Registro con errores`
   y `Cambiar la contraseña` el botón del ojo sale pegado a la izquierda del marco. En
   `crearCampoDeContrasena` (`design/opendesign/components.html`), con `Estado=Vacío` no hay `Texto ·
   Valor`, y el botón es el único hijo del marco, que lo pone al principio. El ojo va **siempre a la
   derecha** del marco, esté vacío o no (por ejemplo, con `primaryAxisAlignItems = 'MAX'` en el
   marco cuando no hay valor, o con el valor siempre presente y vacío y estirado). Mira el resultado
   en todas las variantes del conjunto, no solo en una pantalla.
2. **Un campo en error no tiene el borde rojo**: en `Registro con errores` solo el campo de los
   ingresos (`Campo de importe`) lleva el borde rojo; los de contraseña en error, no. El estado
   `Error` del `Campo` y del `Campo de contraseña` lleva el **borde `danger` de 1 px**, como el
   `Campo de importe` en error (además de la cruz y el texto que ya tiene: nada solo por color).

Y en `Registro con errores`, las dos contraseñas salen **escritas** (lo que la persona tecleó): la
de «Contraseña» con **«•••••»** (5 puntos: es corta, de ahí el error de los 8 caracteres) y la de
«Repite la contraseña» con **«••••••••»**. Las dos con `Visible=No`.

Los textos no cambian ni una coma. Lee `.opencode/skills/cdc-ejecutar/SKILL.md`, `cdc-prototipo` y
`cdc-accesibilidad`.

## Ficheros

`design/opendesign/components.html`, `design/opendesign/pantallas/` (las contraseñas de `Registro con
errores`), `design/opendesign/figma/`, las vistas (`make diseno-vistas`) y `ESTADO.md` (la nota).

## Cómo se comprueba

El criterio mide en `03 · Pantallas` que en cada `Campo de contraseña` el ojo acaba a como mucho
13 px del borde derecho del marco (el relleno es de 12), que todo campo con `Estado=Error` tiene el
borde rojo y que `Registro con errores` lleva las dos contraseñas escritas. Mira además las
miniaturas de `registro`, `registro-con-errores` y `cambiar-la-contrasena` y di en el informe que
las has mirado.

## Al terminar

Ficheros tocados y la salida del criterio.
