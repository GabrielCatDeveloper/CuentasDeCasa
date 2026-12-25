---
id: D7
titulo: Épica · Prototipo: el mes, qué hacer con cada pago (pagado, aplazar o eliminar), de dónde ha salido el dinero y las reservas del bote
estado: hecha
quien: m3
depende: D6 F6
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas D7
---

# Épica D7 · Recorrido 9: el mes, pagar y reservar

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
- **Cada pantalla con su pestaña** (F6): `pantalla(page, ventana, nombre, contenido, textos,
  { pestana })` con `'Inicio' | 'Gastos' | 'Pagos' | 'Cuenta'` según la sección de la app (las del
  mes, los pagos, la cuota y los saldos van en `Pagos`; la cuenta personal, en `Cuenta`; el
  historial y las invitaciones de la casa, en `Inicio`). El contenido empieza arriba; los estados
  vacíos llevan `centrado: true`. En la barra superior, la casa es «Piso Gràcia».
- Las reglas del dinero son las del servidor desde el 06/12/2026 (`../Server/ROADMAP.md`, reglas 5
  y 8, y sus épicas E12–E14): **lo que no se ha pagado no ha pasado**; un cargo está *previsto*,
  *pagado* o *no se paga*; solo lo pagado queda fijo.
- Cada pago del mes se marca como **pagado**, **aplazado** (se paga el mes que viene; sigue
  pendiente) o **eliminado** (solo este mes, o este y los siguientes: se deja el gasto). Decisión
  del 06/12/2026; en el servidor, E12 (`skip` y `postpone`).

## Componente que falta

`Distintivo de estado` gana la variante `Estado=Aplazado`: colores de `Pendiente` (`pending`,
`pending/soft`), icono `chevronRight` de `ICONS` (que no se distinga solo por el color) y texto
«Aplazado». La añade la primera subtarea en `20-componentes.js` (`ESTADOS_DISTINTIVO`).

## Pantallas

| Pantalla | Ventana | Qué lleva (textos literales) |
|---|---|---|
| `Este mes` | App (pestaña Pagos) | Flechas «‹» «›» y «diciembre de 2026»; tres `Tarjeta de importe` pequeñas: «Previsto» «172,49 €», «Pagado» «30,00 €», «Falta» «142,49 €»; sección «Por pagar»: «Agua» «35,00 €» Aplazado «Aplazado de noviembre»; «Luz» «90,00 €» Pendiente «Previsto»; «Jabón» «4,50 €» Pendiente «Previsto»; «Netflix» «12,99 €» Pendiente «Previsto»; sección «Pagado»: «Internet» «30,00 €» Pagado «Pagado con el bote»; sección «No se paga»: «Gimnasio» «25,00 €» con distintivo «No se paga» |
| `Qué hacemos con este pago` | Detalle (título «Luz · diciembre de 2026») | Texto «Se previeron 90,00 €.»; tres `Fila de lista` `Simple`: «Pagado» con detalle «Ya se ha pagado», «Aplazar» con «Se paga el mes que viene» y «Eliminar» con «Este mes no se paga» |
| `Marcar como pagado` | Formulario (título «Pagar la luz») | «Luz · diciembre de 2026 · se previeron 90,00 €»; `Campo de importe` «¿Cuánto ha sido?» «82,30 €»; «Fecha» «5 de diciembre de 2026» |
| `¿De dónde ha salido el dinero?` | Formulario (título «Pagar la luz») | Título de sección «¿De dónde ha salido el dinero?»; `Selector` «Del bote · De alguien»; con «Del bote»: `Tarjeta de importe` Neutro «En el bote» «312,40 €» «Libre: 162,40 €»; texto «Solo un tesorero puede pagar desde el bote.» |
| `Pagado entre varios` | Formulario (título «Pagar la luz») | `Selector` en «De alguien»; filas con avatar y `Campo de importe`: «Ana» «50,00 €», «Bea» «32,30 €», «Carlos» «0,00 €»; botón Fantasma «A partes iguales»; ayuda «Tiene que sumar 82,30 €.» |
| `Ha sobrado` | Detalle (título «Luz · diciembre de 2026») | `Aviso` Éxito «Pagado: 82,30 €.»; texto «Se previeron 90,00 € y han sido 82,30 €: sobran 7,70 €.»; filas: «Ana» «+2,57 €», «Bea» «+2,57 €», «Carlos» «+2,56 €»; texto «Queda a favor de cada uno: se descuenta el mes que viene o se devuelve del bote, como prefiera cada cual.» |
| `Aplazar el pago` | Diálogo · Confirmar | «¿Aplazar «Jabón» a enero de 2027?», «Seguirá pendiente y saldrá en enero junto a lo de ese mes.», botón Primario «Aplazar» (en lugar de «Confirmar») y Fantasma «Cancelar» |
| `Eliminar el pago` | Diálogo · Confirmar | «¿Eliminar «Netflix» de diciembre?», «¿Solo este mes o también los siguientes? Lo ya pagado no cambia.», botones Secundario «Solo este mes», Peligro «Este y los siguientes» (en lugar de «Confirmar») y Fantasma «Cancelar» |
| `Reservas` | Detalle (título «Reservas del bote») | Texto «Dinero del bote apartado para los gastos grandes. Lo aparta el tesorero.»; `Tarjeta de importe` Neutro «Apartado» «150,00 €» «De 312,40 € en el bote»; filas: «IBI» «150,00 € de 600,00 €» «Faltan 450,00 €», con «Por reponer: 50,00 €» en `pending`; «Seguro del hogar» «0,00 € de 240,00 €» «Faltan 240,00 €»; botón «Nueva reserva» |
| `Apartar dinero` | Formulario (título «Apartar para el IBI») | `Campo de importe` «¿Cuánto apartas?» «100,00 €» con ayuda «Libre en el bote: 162,40 €»; `Campo` «Nota (opcional)»; texto «Primero se repone lo que se usó en emergencias.» |
| `Usar en una emergencia` | Formulario (título «Usar la reserva del IBI») | `Campo de importe` «¿Cuánto usas?» «50,00 €»; `Campo` «¿Para qué?» («Se ha roto la nevera»); `Aviso` Información «Habrá que reponerlo antes de pagar el IBI.» |
| `Pagar desde el bote sin ser tesorero` | Formulario (título «Pagar la luz») | Lo que ve Carlos con «Del bote»: `Aviso` Error «Solo un tesorero puede pagar desde el bote» |
