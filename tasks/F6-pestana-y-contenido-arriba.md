---
id: F6
titulo: Prototipo: cada pantalla con su pestaña activa, el contenido empieza arriba y la casa se llama «Piso Gràcia»
estado: pendiente
quien: flash
depende: D6
intentos: 0
reintentos: 3
criterio: make diseno && make diseno-lint && grep -q "function pestanaActivaEn" design/build/30-ventanas.js && ! grep -q "function pestanaActivaEn" design/build/42-lista-de-gastos.js && openpencil eval design/ui.fig --code "const p = figma.root.children.find(p => p.name.startsWith('03')); const T = { 'Perfil':'Cuenta','Cambiar la contraseña':'Cuenta','Contacto de confianza':'Cuenta','Ayudar a recuperar':'Cuenta','Sin gastos':'Gastos','Gastos':'Gastos','Nuevo gasto':'Gastos','Nuevo gasto variable':'Gastos','Nuevo gasto puntual':'Gastos','Responsables del gasto':'Gastos','Gasto por aceptar':'Gastos','Te toca aceptar':'Gastos','Gasto':'Gastos','Editar gasto':'Gastos','Gasto pagado':'Gastos','Sin casas':'Inicio','Mis casas':'Inicio','Crear una casa':'Inicio','Casa':'Inicio','Miembros':'Inicio','Añadir a alguien':'Inicio','Añadir: no existe':'Inicio','Miembro':'Inicio','Te han añadido':'Inicio' }; const VACIOS = ['Sin casas','Sin gastos']; const CASA = ['Casa','Te han añadido','Sin gastos','Gastos']; const err = []; for (const nombre of Object.keys(T)) { const ss = p.findAll(n => n.name === 'Pantalla · ' + nombre && n.type === 'INSTANCE'); if (!ss.length) { err.push('falta ' + nombre); continue; } for (const s of ss) { const b = s.findAll(x => x.type === 'INSTANCE' && x.mainComponent && x.mainComponent.name.startsWith('Activa='))[0]; if (!b || b.mainComponent.name !== 'Activa=' + T[nombre]) err.push(nombre + ': pestaña ' + (b && b.mainComponent.name)); const h = s.findAll(x => (x.name || '').startsWith('Contenido · '))[0]; const quiere = VACIOS.includes(nombre) ? 'CENTER' : 'MIN'; if (!h || h.primaryAxisAlignItems !== quiere) err.push(nombre + ': contenido ' + (h && h.primaryAxisAlignItems)); if (CASA.includes(nombre)) { const t = s.findAll(x => x.name === 'Texto · Casa')[0]; if (!t || t.characters !== 'Piso Gràcia') err.push(nombre + ': casa ' + (t && t.characters)); } } } if (err.length) throw new Error(err.join(' | '));" >/dev/null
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

1. **`pestanaActivaEn(pantalla, activa)`** se **mueve** de `design/build/42-lista-de-gastos.js` a
   `design/build/30-ventanas.js` (igual que está; en `42-…` ya no se define, se usa la de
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

## Ficheros

`design/build/30-ventanas.js`, `design/build/40-cuenta.js`, `design/build/41-casas.js`, los de D6
(`42-lista-de-gastos.js`, `43-nuevo-gasto.js`, `44-responsables.js`, `45-cambiar-gasto.js`),
`design/ui.fig`, las vistas (`make diseno-vistas`) y `ESTADO.md` (la nota).

## Cómo se comprueba

El criterio construye el prototipo y mira, pantalla a pantalla, la pestaña activa, que el contenido
empiece arriba (o centrado en los dos vacíos) y el nombre de la casa. Mira además las miniaturas de
«Cambiar la contraseña» y «Gastos»: el contenido empieza justo bajo la barra superior.

## Al terminar

Ficheros tocados y la salida del criterio.
