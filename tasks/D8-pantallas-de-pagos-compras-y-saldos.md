---
id: D8
titulo: Épica · Prototipo: pagos de gastos, compras y saldos
estado: pendiente
quien: m3
depende: D7
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas D8
---

# Épica D8 · Pantallas de pagos, compras y saldos

## Reglas comunes de las épicas del prototipo

- Lee `design/README.md` y haz como D4–D6: cada pantalla es `pantalla(...)` con su ventana base
  y su `Contenido · …` en `04 · Contenidos`; solo instancias de los componentes de D2; nada
  redibujado. Si falta un componente, la **primera** subtarea lo añade a D2 (`20-componentes.js`)
  como variante o componente nuevo, con su nombre en esta épica.
- **Los textos son literales** (letra por letra, de las tablas de abajo); importes `1.234,56 €`;
  meses «diciembre de 2026». No inventes textos: si falta uno, va a `tasks/<ÉPICA>-notas.md`.
- Un fichero de pantallas por subtarea (`design/build/4x-*.js`), más `99-main.js` y `design/ui.fig`.
- El criterio de cada subtarea: `make diseno && make diseno-lint` y que sus pantallas existan
  (`openpencil find ... --name "Pantalla · <nombre>" --type INSTANCE | grep -q Found`, como D6). La
  **última** subtarea añade `python3 design/build/vistas.py --estricto <ÉPICA>`: los recorridos de
  esta épica en `design/flujos.json` (ya escritos, con `"tarea": "<ÉPICA>"`) tienen que salir
  enteros. `flujos.json` no se toca.
- Gente del ejemplo: Ana (admin y tesorera), Bea (editora), Carlos (miembro), en «Piso Gràcia».

## Pagos de gastos y compras

Un pago dice quién pagó uno o varios cargos de un mismo gasto (la luz de noviembre y diciembre,
en una factura); puede pagar el bote (solo si lo registra un tesorero) o una o varias personas.
Una compra es algo que alguien ya ha pagado y se reparte: un cargo y su pago a la vez.

| Pantalla | Ventana | Qué lleva (textos literales) |
|---|---|---|
| `Pagos de gastos` | App (pestaña Pagos) | `Selector` en «Pagos de gastos»; filas: «Luz · noviembre y diciembre» «152,30 €» «Pagó el bote» Pendiente; «Saco de los gatos» «48,00 €» «Pagaron Ana y Bea» Pagado; «Internet · diciembre» «30,00 €» «Pagó Ana» Pagado; botones «Registrar un pago» y Secundario «He comprado algo» |
| `Registrar un pago` | Formulario (título «Registrar un pago») | Sección «¿Qué se paga?»: filas con casilla de los cargos sin pagar de la luz: «Luz · noviembre» «75,00 €» (marcada), «Luz · diciembre» «75,00 €» (marcada); `Campo de importe` «¿Cuánto fue de verdad?» «152,30 €»; sección «¿Quién pagó?»: «El bote» con `Interruptor` Sí; «Fecha» «5 de diciembre de 2026»; texto «Lo de más o de menos se reparte igual que los cargos.» |
| `Registrar un pago a medias` | Formulario | Igual con «El bote» en No y dos filas con importe: «Ana» «76,15 €», «Bea» «76,15 €»; botón Fantasma «A partes iguales»; ayuda «Tiene que sumar 152,30 €.» |
| `Pago con error` | Formulario | El de medias con «Bea» «70,00 €» y `Aviso` de error «Lo que pone cada uno tiene que sumar el importe» |
| `Pago por confirmar` | Detalle (título «Pago de la luz») | «152,30 €», «noviembre y diciembre», «Pagó el bote», «5 de diciembre», registrado por Ana, Pendiente; botones Primario «Confirmar» y Peligro «Rechazar» |
| `He comprado algo` | Formulario (título «He comprado algo») | `Selector` «Fijo · Variable · Asignado» en Variable; `Campo` «¿Qué has comprado?» («Bombillas»); `Campo de importe` «¿Cuánto?» «12,60 €»; sección «¿Quién pagó?» con «Tú» «12,60 €»; texto «Se apunta como un cargo de este mes, ya pagado.» |
| `Solo un tesorero paga del bote` | Formulario | El de registrar un pago, visto por Carlos, con `Aviso` de error «Solo un tesorero puede pagar desde el bote» |

## Saldos y resumen del mes

El saldo de cada cual es lo que ha puesto menos lo que le toca. Se llega desde `Casa con saldos`.

| Pantalla | Ventana | Qué lleva (textos literales) |
|---|---|---|
| `Casa con saldos` | App | La pantalla `Casa` de D5 con tres filas más debajo de las suyas: «Saldos» con «Tu saldo: +24,50 €», «Resumen de diciembre» e «Historial» |
| `Saldos` | Detalle (título «Saldos») | `Tarjeta de importe` A favor «Tu saldo» «+24,50 €» «Has puesto más de lo que te toca»; filas con avatar: «Ana» «+24,50 €» (en `paid`), «Bea» «−10,00 €» (en `pending`), «Carlos» «−14,50 €»; texto «Lo que ha puesto cada uno menos lo que le toca. Suma cero.» |
| `Saldo de una persona` | Detalle (título «Bea») | `Tarjeta de importe` Debe «−10,00 €» «Le falta poner»; secciones «Ha puesto» (filas: «Bote · 1 de diciembre» «100,00 €», «Saco de los gatos» «24,00 €») y «Le toca» (filas: «Cargos de diciembre» «41,00 €», «Cargos de noviembre» «93,00 €») |
| `Mes` | Detalle (título «diciembre de 2026») | Tres `Tarjeta de importe` pequeñas: «Cargado» «155,00 €», «Pagado» «62,00 €», «Falta» «93,00 €»; sección «Gastos»: «Luz» Pendiente, «Internet» Pagado, «Arena de los gatos» Parcial |
| `No puedes salir con saldo` | Diálogo · Confirmar | «No puedes salir», «No se puede salir de la casa con saldo pendiente», solo con el botón «Entendido» |

## Recorridos (ya en `flujos.json`)

«Pagar la factura de la luz» y «¿Quién debe a quién?».
