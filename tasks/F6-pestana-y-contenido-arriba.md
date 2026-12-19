---
id: F6
titulo: Prototipo: cada pantalla con su pestaña activa, el contenido empieza arriba, la casa se llama «Piso Gràcia», el icono ✓ se ve bien y los nombres de las filas de persona van a la izquierda
estado: hecha
quien: flash
depende: D6
intentos: 0
reintentos: 3
criterio: make diseno && make diseno-lint && grep -q "function pestanaActivaEn" design/opendesign/components.html && ! grep -q "function pestanaActivaEn" design/opendesign/pantallas/ && openpencil eval design/opendesign/figma/ --code "const p = figma.root.children.find(p => p.name.startsWith('03')); const T = { 'Perfil':'Cuenta','Cambiar la contraseña':'Cuenta','Contacto de confianza':'Cuenta','Ayudar a recuperar':'Cuenta','Sin gastos':'Gastos','Gastos':'Gastos','Nuevo gasto':'Gastos','Nuevo gasto variable':'Gastos','Nuevo gasto puntual':'Gastos','Responsables del gasto':'Gastos','Gasto por aceptar':'Gastos','Te toca aceptar':'Gastos','Gasto':'Gastos','Editar gasto':'Gastos','Gasto pagado':'Gastos','Sin casas':'Inicio','Mis casas':'Inicio','Crear una casa':'Inicio','Casa':'Inicio','Miembros':'Inicio','Añadir a alguien':'Inicio','Añadir: no existe':'Inicio','Miembro':'Inicio','Te han añadido':'Inicio' }; const VACIOS = ['Sin casas','Sin gastos']; const CASA = ['Casa','Te han añadido','Sin gastos','Gastos']; const err = []; for (const nombre of Object.keys(T)) { const ss = p.findAll(n => n.name === 'Pantalla · ' + nombre && n.type === 'INSTANCE'); if (!ss.length) { err.push('falta ' + nombre); continue; } for (const s of ss) { const b = s.findAll(x => x.type === 'INSTANCE' && x.mainComponent && x.mainComponent.name.startsWith('Activa='))[0]; if (!b || b.mainComponent.name !== 'Activa=' + T[nombre]) err.push(nombre + ': pestaña ' + (b && b.mainComponent.name)); const h = s.findAll(x => (x.name || '').startsWith('Contenido · '))[0]; const quiere = VACIOS.includes(nombre) ? 'CENTER' : 'MIN'; if (!h || h.primaryAxisAlignItems !== quiere) err.push(nombre + ': contenido ' + (h && h.primaryAxisAlignItems)); if (CASA.includes(nombre)) { const t = s.findAll(x => x.name === 'Texto · Casa')[0]; if (!t || t.characters !== 'Piso Gràcia') err.push(nombre + ': casa ' + (t && t.characters)); } } } const g = p.findAll(n => n.name === 'Pantalla · Gasto' && n.type === 'INSTANCE')[0]; const ana = g && g.findAll(n => n.type === 'TEXT' && n.characters === 'Ana')[0]; if (!ana) err.push('Gasto: falta Ana'); else { if (ana.textAlignHorizontal !== 'LEFT') err.push('Ana: texto ' + ana.textAlignHorizontal); if (ana.absoluteBoundingBox.x - g.absoluteBoundingBox.x > 100) err.push('Ana: empieza en x=' + Math.round(ana.absoluteBoundingBox.x - g.absoluteBoundingBox.x)); } if (err.length) throw new Error(err.join(' | '));" >/dev/null
---

# Cada pantalla con su pestaña y el contenido arriba

## Objetivo

Tres fallos de las ventanas base que se ven al pasar de una pantalla a otra (la persona responsable
se quejó el 06/12/2026 de que «las pantallas bailan»):

1. **La pestaña activa es siempre «Inicio»**: la `Ventana · App` trae `Barra de pestañas`
   `Activa=Inicio` y solo las pantallas de `42-lista-de-gastos.js` la cambian (con
   `pestanaActivaEn`). «Cambiar la contraseña» o «Nuevo gasto» salen con «Inicio» activa.
2. **El contenido corto sale centrado en vertical**: al cambiar el hueco por el contenido
   (`swapComponent` en `pantalla()`), el hueco queda con `primaryAxisAlignItems = 'CENTER'`, y
   «Cambiar la contraseña» o «Gastos» empiezan a media pantalla. El contenido tiene que empezar
   **arriba**, bajo la barra superior.
3. **La barra superior dice «Mi casa»** en las pantallas de la casa del ejemplo: tiene que decir
   «Piso Gràcia».

Lee `.opencode/skills/cdc-ejecutar/SKILL.md`, `cdc-prototipo` y `cdc-accesibilidad`.

## Qué hay que hacer

1. **`pestanaActivaEn(pantalla, activa)`** se **mueve** de `design/opendesign/pantallas/` a
   `design/opendesign/components.html` (igual que está; en `42-…` ya no se define, se usa la de
   `30-…`).
2. **`pantalla(page, ventana, nombre, contenido, textos, opciones)`** gana un sexto parámetro
   opcional `opciones = { pestana, centrado }`:
   - `pestana` (`'Inicio' | 'Gastos' | 'Pagos' | 'Cuenta'`): si se da y la ventana tiene barra de
     pestañas, llama a `pestanaActivaEn(instancia, pestana)`.
   - Después del `swapComponent`, en las ventanas `App`, `Detalle` y `Formulario`, el hueco queda
     con `primaryAxisAlignItems = 'MIN'` (arriba), salvo con `centrado: true`, que lo deja en
     `'CENTER'` (para los estados vacíos). `Ventana · Acceso` y `Diálogo · Confirmar` no cambian.
3. Cada fichero de pantallas pasa su pestaña (y `centrado: true` en los vacíos):

| Pestaña | Pantallas |
|---|---|
| `Cuenta` | Perfil, Cambiar la contraseña, Contacto de confianza, Ayudar a recuperar |
| `Gastos` | Sin gastos (`centrado`), Gastos, Nuevo gasto, Nuevo gasto variable, Nuevo gasto puntual, Responsables del gasto, Gasto por aceptar, Te toca aceptar, Gasto, Editar gasto, Gasto pagado |
| `Inicio` | Sin casas (`centrado`), Mis casas, Crear una casa, Casa, Miembros, Añadir a alguien, Añadir: no existe, Miembro, Te han añadido |

   En `42-lista-de-gastos.js` (y en los de D6 que la llamen a mano) la llamada suelta a
   `pestanaActivaEn` se cambia por la opción `pestana` de `pantalla()`.
4. En «Casa», «Te han añadido», «Sin gastos» y «Gastos», el texto `Texto · Casa` de la barra
   superior dice **«Piso Gràcia»** (no «Mi casa»). «Mis casas» y «Sin casas» siguen con «Mis casas».
5. Las muestras de `02 · Ventanas` no cambian.
6. **El icono ✓ (`check` de `ICONS`, en `design/opendesign/scripts/regenerar-pantallas.py`) está mal dibujado**: sus dos
   rectángulos giran sobre su esquina, no sobre su centro, y en el distintivo «Pagado» y en la
   `Casilla` marcada sale un garabato en lugar de un ✓. Tiene que verse como un ✓ en el cuadro de
   24 × 24: un trazo corto que baja de (5, 12) a (10, 17) y uno largo que sube de (10, 17) a (19, 7),
   de grosor 3 y puntas redondeadas, **dentro** del cuadro (nada se sale ni se corta). Coloca cada
   rectángulo teniendo en cuenta que la rotación es sobre su esquina superior izquierda (o dibújalo
   con un vector si el runner lo admite). Tiene que seguir viéndose bien escalado a 16 (`escalaIcono`).
   Comprueba la miniatura de «Gasto» (`design/opendesign/referencia/gasto.png`: el distintivo
   «Pagado») y la de «Responsables del gasto» (las casillas de Ana y Bea) y di en el informe que las
   has mirado.
7. **En la `Fila de persona` el nombre va a la izquierda**, pegado al avatar (como en `Fila de
   lista`), no centrado: `Cuerpo · Fila` llena el ancho que queda (`FILL`), alineado a la izquierda, y
   `Texto · Título` y `Texto · Detalle` con `textAlignHorizontal = 'LEFT'`. Se arregla en el
   componente (`20-componentes.js`), no pantalla a pantalla.

## Ficheros

`design/opendesign/scripts/regenerar-pantallas.py` (el icono ✓), `design/opendesign/components.html` (la `Fila de persona`),
`design/opendesign/components.html`, `design/opendesign/pantallas/`, `design/opendesign/pantallas/`, los de D6
(`42-lista-de-gastos.js`, `43-nuevo-gasto.js`, `44-responsables.js`, `45-cambiar-gasto.js`),
`design/opendesign/figma/`, las vistas (`make diseno-vistas`) y `ESTADO.md` (la nota).

## Cómo se comprueba

El criterio construye el prototipo y mira, pantalla a pantalla, la pestaña activa, que el contenido
empiece arriba (o centrado en los dos vacíos) y el nombre de la casa. Mira además las miniaturas de
«Cambiar la contraseña» y «Gastos»: el contenido empieza justo bajo la barra superior.

## Al terminar

Ficheros tocados y la salida del criterio.
