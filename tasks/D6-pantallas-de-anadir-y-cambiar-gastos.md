---
id: D6
titulo: Épica · Prototipo: me añaden a una casa, añadir un gasto (fijo, variable con margen, puntual) con sus responsables, y cambiar un gasto
estado: hecha
quien: m3
depende: D5 F3
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas D6
---

# Épica D6 · Recorridos 7, 8 y 10

Sustituye a la tarea D6 anterior (catálogo de gastos): la persona responsable rehízo los recorridos
el 06/12/2026.

## Reglas comunes de las épicas del prototipo

- Lee `design/opendesign/README.md` y las skills `cdc-prototipo`, `cdc-accesibilidad` y `cdc-textos`. Cada
  pantalla es `pantalla(...)` con su ventana base y su `Contenido · …` en `04 · Contenidos`; solo
  instancias de los componentes de D2; nada redibujado. Si falta un componente o una variante, la
  **primera** subtarea lo añade a `20-componentes.js` con el nombre que da esta épica.
- **Los textos son literales** (de las tablas de abajo); importes `1.234,56 €`; meses «diciembre de
  2026». Si falta un texto, va a `tasks/<ÉPICA>-notas.md`; no se inventa.
- Un fichero de pantallas por subtarea (`design/build/4x-*.js`), más `99-main.js` y `design/opendesign/figma/`.
- El criterio de cada subtarea: `make diseno && make diseno-lint` y que sus pantallas existan
  (`openpencil find design/opendesign/figma/ --page "03 · Pantallas" --name "Pantalla · <nombre>" --type INSTANCE | grep -q Found`).
  La **última** añade `python3 design/opendesign/scripts/navegacion.py --estricto <ÉPICA>`: sus recorridos de
  `design/opendesign/recorridos.json` (ya escritos, con `"tarea": "<ÉPICA>"`) tienen que salir enteros, y salen
  solos en su sección (F3). `flujos.json` no se toca.
- Gente del ejemplo: Ana (admin y tesorera), Bea (editora), Carlos (miembro), en «Piso Gràcia».
- Las reglas del dinero son las del servidor desde el 06/12/2026 (`../Server/ROADMAP.md`, reglas 5
  y 8, y sus épicas E12–E14): **lo que no se ha pagado no ha pasado**; un cargo está *previsto*,
  *pagado* o *no se paga*; solo lo pagado queda fijo.

## 7 · Me añaden a una casa

| Pantalla | Ventana | Qué lleva (textos literales) |
|---|---|---|
| `Te han añadido` | App (pestaña Inicio) | La lista de `Mis casas` con `Aviso` Éxito arriba «Ana te ha añadido a «Piso Gràcia».» y la fila de «Piso Gràcia» («3 personas», `Distintivo de rol` Miembro) |

## 8 · Añadir un gasto

| Pantalla | Ventana | Qué lleva (textos literales) |
|---|---|---|
| `Gastos` | App (pestaña Gastos) | `Selector` «Todos · Fijos · Variables · Puntuales»; filas `Con importe`: «IBI» «Cada año» «600,00 €»; «Luz» «Cada mes · entre 60,00 y 90,00 €» «90,00 €»; «Netflix» «Cada mes» «12,99 €» con `Distintivo de estado` Pendiente «Bea tiene que aceptarlo»; «Pintura del salón» «Una vez» «180,00 €»; botón «Nuevo gasto» |
| `Sin gastos` | App (pestaña Gastos) | `Estado vacío`: «Aún no hay gastos», «Añade los gastos de la casa para repartirlos.», botón «Nuevo gasto» |
| `Nuevo gasto` | Formulario (título «Nuevo gasto») | `Selector` «Fijo · Variable · Puntual» en Fijo; `Campo` «Nombre» («IBI»); `Campo de importe` «Importe» «600,00 €»; «¿Cada cuánto?» con «Cada año» (opciones: «Cada mes», «Cada dos meses», «Cada tres meses», «Cada seis meses», «Cada año»); «Desde» «enero de 2026»; fila «Responsables» «Todos» con chevron |
| `Nuevo gasto variable` | Formulario (título «Nuevo gasto») | `Selector` en Variable; «Nombre» («Luz»); sección «¿Cuánto suele ser?»: dos `Campo de importe` «Desde» «60,00 €» y «Hasta» «90,00 €»; `Campo de importe` «Se prevé» «90,00 €» con ayuda «Mejor con margen: si sobra, se descuenta el mes siguiente.»; «¿Cada cuánto?» «Cada mes»; fila «Responsables» «Todos» |
| `Nuevo gasto puntual` | Formulario (título «Nuevo gasto») | `Selector` en Puntual; «Nombre» («Pintura del salón»); `Campo de importe` «Importe» «180,00 €»; «¿Cuándo?» «diciembre de 2026»; fila «Responsables» «Todos»; texto «Solo una vez: no se repite.» |
| `Responsables del gasto` | Formulario (título «Responsables») | Texto «¿Quién se hace responsable de este gasto? Tendrán que aceptarlo; mientras tanto, ya cuenta.»; opción «Todos los que participan» con `Interruptor` No; filas con avatar y casilla: «Ana» (marcada, «Tú»), «Bea» (marcada), «Carlos» (sin marcar) |
| `Gasto por aceptar` | Detalle (título «Netflix») | «12,99 € · Cada mes · Variable»; sección «Responsables»: «Ana» `Distintivo de estado` Pagado con texto «Aceptado», «Bea» Pendiente «Por aceptar»; texto «Ya cuenta: si Bea lo rechaza, sale del reparto.»; botones «Editar» y Fantasma «Dejar el gasto» |
| `Te toca aceptar` | Detalle (título «Te toca aceptar») | Lo que ve Bea: «Ana te ha puesto como responsable de «Netflix».»; `Tarjeta de importe` Neutro «Te tocaría» «6,50 €» «Al mes, de 12,99 €»; botones Primario «Aceptar» y Peligro «Rechazar» |
| `Rechazar el gasto` | Diálogo · Confirmar | «¿Rechazar «Netflix»?», «Saldrás del reparto y se repartirá entre los demás responsables.» |

## 10 · Cambiar un gasto

| Pantalla | Ventana | Qué lleva (textos literales) |
|---|---|---|
| `Gasto` | Detalle (título «Jabón») | «3,00 € · Cada mes · Variable»; responsables con sus partes; sección «Meses»: «diciembre de 2026» «3,00 €» `Distintivo de estado` Pendiente «Previsto», «noviembre de 2026» «3,00 €» Pagado «Pagado»; botones «Editar» y Fantasma «Dejar el gasto» |
| `Editar gasto` | Formulario (título «Editar «Jabón»») | Los campos del gasto con «Importe» «4,50 €»; `Aviso` Información «Lo pagado no cambia. Lo previsto, desde diciembre de 2026, pasa a 4,50 €.» |
| `Dejar el gasto` | Diálogo · Confirmar | «¿Dejar «Netflix»?», «Desde este mes ya no se prevé. Lo ya pagado se queda como está.», botón Peligro «Dejarlo» |
| `Gasto pagado` | Detalle (título «Jabón · noviembre de 2026») | «3,00 €», «Pagado el 3 de noviembre con el bote»; las partes de cada uno; `Aviso` Información «Ya está pagado: no se puede cambiar.»; sin botones de editar |
