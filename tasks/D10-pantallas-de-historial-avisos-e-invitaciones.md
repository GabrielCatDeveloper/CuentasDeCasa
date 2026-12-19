---
id: D10
titulo: Épica · Prototipo: historial de la casa, avisos por Telegram e invitar con un código
estado: hecha
quien: m3
depende: D9
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas D10
---

# Épica D10 · Historial, avisos e invitaciones

## Reglas comunes de las épicas del prototipo

- Lee `design/opendesign/README.md` y haz como D4–D6: cada pantalla es `pantalla(...)` con su ventana base
  y su `Contenido · …` en `04 · Contenidos`; solo instancias de los componentes de D2; nada
  redibujado. Si falta un componente, la **primera** subtarea lo añade a D2 (`20-componentes.js`)
  como variante o componente nuevo, con su nombre en esta épica.
- **Los textos son literales** (letra por letra, de las tablas de abajo); importes `1.234,56 €`;
  meses «diciembre de 2026». No inventes textos: si falta uno, va a `tasks/<ÉPICA>-notas.md`.
- Un fichero de pantallas por subtarea (`design/build/4x-*.js`), más `99-main.js` y `design/opendesign/figma/`.
- El criterio de cada subtarea: `make diseno && make diseno-lint` y que sus pantallas existan
  (`openpencil find ... --name "Pantalla · <nombre>" --type INSTANCE | grep -q Found`, como D6). La
  **última** subtarea añade `python3 design/opendesign/scripts/navegacion.py --estricto <ÉPICA>`: los recorridos de
  esta épica en `design/opendesign/recorridos.json` (ya escritos, con `"tarea": "<ÉPICA>"`) tienen que salir
  enteros. `flujos.json` no se toca.
- Gente del ejemplo: Ana (admin y tesorera), Bea (editora), Carlos (miembro), en «Piso Gràcia».
- **Cada pantalla con su pestaña** (F6): `pantalla(page, ventana, nombre, contenido, textos,
  { pestana })` con `'Inicio' | 'Gastos' | 'Pagos' | 'Cuenta'` según la sección de la app (las del
  mes, los pagos, la cuota y los saldos van en `Pagos`; la cuenta personal, en `Cuenta`; el
  historial y las invitaciones de la casa, en `Inicio`). El contenido empieza arriba; los estados
  vacíos llevan `centrado: true`. En la barra superior, la casa es «Piso Gràcia».

| Pantalla | Ventana | Qué lleva (textos literales) |
|---|---|---|
| `Historial` | Detalle (título «Historial») | Filas agrupadas por día («Hoy», «Ayer», «3 de diciembre»): «Ana confirmó 50,00 € de Carlos» «10:58»; «Carlos puso 50,00 € en el bote» «10:42»; «Se generaron los cargos de diciembre de 2026» «00:00»; «Bea añadió el gasto «Arena de los gatos»» «18:20»; al final `Esqueleto` Fila (cargando más) |
| `Avisos por Telegram` | Detalle (título «Avisos por Telegram») | Texto «Te avisaremos por Telegram cuando confirmen lo que pones, cuando haya algo que confirmar y cuando salgan los cargos del mes.»; botón «Pedir un código» |
| `Código de Telegram` | Detalle (título «Avisos por Telegram») | Pasos: «1. Abre el bot de CuentasDeCasa en Telegram.» «2. Mándale esto:»; `Tarjeta` con «/enlazar 482913» y botón «Copiar»; «Caduca en 10 minutos.» |
| `Telegram enlazado` | Detalle (título «Avisos por Telegram») | `Aviso` de éxito «Telegram enlazado: te avisaremos allí.»; botón Peligro «Dejar de avisarme» |
| `Invitar con un código` | Formulario (título «Invitar con un código») | `Selector` «Miembro · Editor · Admin»; «¿Cuántas personas pueden usarlo?» con contador «1»; «¿En cuántos días caduca?» con contador «7» |
| `Código de invitación` | Detalle (título «Código de invitación») | `Tarjeta` con «K7QM-PX3R-9T» en `Importe/Grande` y botón «Copiar»; «Para 1 persona · caduca el 12 de diciembre»; `Aviso` de información «Solo se ve ahora. Si lo pierdes, crea otro.»; abajo, sección «Códigos vigentes»: «Miembro · 0 de 1 usos · caduca el 12 de diciembre» con botón Fantasma «Anular» |
| `Entrar con un código` | Formulario (título «Entrar en una casa») | `Campo` «Código» con ayuda «Te lo pasa alguien de la casa» |
| `Código no válido` | Formulario | El mismo con el campo en error «Ese código no vale. Pide otro a quien te invitó.» |
| `Precio sugerido` | Detalle (título «Saco de los gatos») | La pantalla `Gasto` de D6 con un `Aviso` de información «La última vez costó 16,00 € por mes. ¿Lo cambias?» y botón «Poner 16,00 €» |

`Sin casas` (D5) no se toca: `Entrar con un código` se abre desde la pestaña Inicio.

## Recorridos (ya en `flujos.json`)

«Invitar a Carlos con un código» y «Avisos por Telegram».
