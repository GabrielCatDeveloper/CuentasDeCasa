---
id: UIX
titulo: Épica · La app al día con la pasada de UX del prototipo (D13) - control segmentado, diálogos con velo, botones que dicen lo que hacen, formularios sin pestañas, rojo solo para el peligro y el inicio de la casa
estado: pendiente
quien: m3
depende: D13
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas UIX
---

# Épica UIX · La app al día con la pasada de UX

D13 ha cambiado el prototipo (lee la épica `tasks/D13-pasada-de-ux-del-prototipo.md` y sus notas,
y mira las imágenes nuevas de `design/vistas/pantallas/`). Las pantallas que la app ya tiene
(UI1 y UI2: acceso, casas, miembros, gastos, nuevo gasto, responsables, porcentajes, el mes…) se
hicieron con el prototipo de antes. Esta épica las pone al día. Las de UI3 en adelante ya saldrán
del prototipo nuevo.

Manda `tasks/UI-diseno.md` (stack, dónde va cada cosa, textos, estados, comprobaciones) y la
skill `cdc-ux`.

## Lo que cambia

1. **Componentes** (`app/src/ui/componentes.tsx` y su CSS): `ControlSegmentado` (un grupo de
   radios accesible: `role="radiogroup"`, flechas para moverse, un único `tabindex=0`), la
   variante de botón `peligro-secundario`, el velo de los diálogos (`overlay/scrim` como variable
   CSS en claro y oscuro; el diálogo nativo `<dialog>` con `::backdrop`) y el valor del campo de
   importe en el color del texto principal.
2. **El control segmentado** en lugar del selector abierto, en las pantallas que ya existen y lo
   usan (filtro de «Gastos», tipo de «Nuevo gasto», rol de «Añadir a alguien», origen del dinero
   del pago).
3. **Formularios sin la barra de pestañas**: la vista de formulario no pinta la navegación de
   abajo; sus acciones quedan abajo del todo.
4. **Los botones y el rojo**: los textos de los botones primarios que cambió D13 (salen del
   prototipo, a `es.ts`; las claves viejas que queden sin uso se borran de `es.ts`, `ca.ts` y
   `en.ts`), «Rechazar» y los demás en `peligro-secundario`, los avisos que solo informan con
   «Entendido» primario, y los importes que no son error en el color normal.
5. **El inicio de la casa**: el botón «Poner dinero» en la tarjeta (lleva a la pantalla de poner
   dinero si ya existe; si no, el botón no sale todavía y se apunta en las notas), sin la fila
   «Gastos», con la fila «Este mes» y su detalle (de los mismos datos que la pantalla del mes).
6. **«Tú»** en las listas de personas que ya existen (miembros, responsables).
7. **El registro**: el espaciado de D13 y el campo de lo que cobras vacío.

Cada cambio, con su prueba en `app/e2e` (el recorrido que ya pasa por esa pantalla comprueba el
texto nuevo del botón, que no hay barra de pestañas en un formulario y que el control segmentado
se maneja con flechas). axe sin fallos en claro y oscuro, en los tres idiomas.

## Cómo partir

1. Los componentes (1). 2. El control segmentado en sus pantallas (2). 3. Formularios sin
pestañas (3). 4. Botones y rojo (4). 5. El inicio de la casa, «Tú» y el registro (5, 6, 7).
6. `app/README.md` al día.
