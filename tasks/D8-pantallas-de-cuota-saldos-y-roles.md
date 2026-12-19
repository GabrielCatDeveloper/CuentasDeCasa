---
id: D8
titulo: Épica · Prototipo: lo que te toca este mes, qué hacer con lo que sobra, el bote, los saldos, devolver y no salir con saldo
estado: hecha
quien: m3
depende: D7
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas D8
---

# Épica D8 · Recorridos 11 y 13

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

## Pantallas

| Pantalla | Ventana | Qué lleva (textos literales) |
|---|---|---|
| `Tu cuota` | App (pestaña Inicio) | `Tarjeta de importe` Debe «Este mes te toca poner» «38,94 €» «Ya descontados 2,56 € a tu favor»; filas: «Luz» «30,00 €», «Internet» «10,00 €», «Jabón» «1,50 €», «Netflix» «—» («No eres responsable»), «IBI (reserva)» «—»; botones «Poner dinero» y Fantasma «Lo que me sobre» |
| `Lo que me sobre` | Formulario (título «Lo que me sobre») | Texto «Cuando un gasto sale por menos de lo previsto, te sobra dinero en el bote.»; dos opciones con radio: «Descontarlo del mes siguiente» (marcada) y «Que me lo devuelvan del bote a final de mes» |
| `Poner dinero` | Formulario (título «Poner dinero en el bote») | `Campo de importe` «¿Cuánto has puesto?» «38,94 €»; `Campo` «Nota (opcional)» («Bizum de diciembre»); `Aviso` Información «El tesorero tiene que confirmarlo. Hasta entonces no cuenta.» |
| `Aportación por confirmar` | Detalle (título «Aportación de Carlos») | «38,94 €», «hoy, 10:42», «Bizum de diciembre», Pendiente; botones Primario «Confirmar» y Peligro «Rechazar» |
| `Casa con saldos` | App | La pantalla `Casa` de D5 con tres filas más: «Este mes» con «Te toca poner 38,94 €», «Saldos» y «Reservas del bote» |
| `Saldos` | Detalle (título «Saldos») | `Tarjeta de importe` A favor «Tu saldo» «+2,56 €» «Lo tienes a favor»; filas con avatar: «Ana» «+2,57 €», «Bea» «+12,57 €» con texto «Quiere que se lo devuelvan», «Carlos» «+2,56 €»; texto «Lo que ha puesto cada uno menos su parte de lo que ya se ha pagado.» |
| `Saldo de una persona` | Detalle (título «Bea») | `Tarjeta de importe` A favor «+12,57 €»; secciones «Ha puesto» («Bote · 1 de diciembre» «50,00 €») y «Su parte de lo pagado» («Luz · diciembre» «27,43 €», «Internet · diciembre» «10,00 €») (no se dibuja: 50,00 − 37,43 = 12,57 a favor) |
| `Devolver lo que sobra` | Formulario (título «Devolver a Bea») | `Campo de importe` «¿Cuánto le devuelves?» «12,57 €» con ayuda «Tiene 12,57 € a favor»; texto «Sale del bote.» |
| `No puedes salir con saldo` | Diálogo · Confirmar | «No puedes salir», «No se puede salir de la casa con saldo pendiente», solo con el botón «Entendido» |
