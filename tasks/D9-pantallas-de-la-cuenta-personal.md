---
id: D9
titulo: Épica · Prototipo: la cuenta personal (deudas y contactos)
estado: hecha
quien: m3
depende: D8
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas D9
---

# Épica D9 · Pantallas de la cuenta personal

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

## Qué es

Lo que debes y te deben, con gente de tus casas o con contactos tuyos que no usan la app. **Solo
lo ves tú.** Con gente de tus casas, la otra persona tiene que aceptar la deuda, y las
devoluciones las confirma quien prestó. `Mis deudas` es lo que sale al pulsar la pestaña Cuenta;
el perfil (`Perfil`, D4) no se toca.

| Pantalla | Ventana | Qué lleva (textos literales) |
|---|---|---|
| `Mis deudas` | App (pestaña Cuenta) | Dos `Tarjeta de importe`: A favor «Te deben» «45,00 €» y Debe «Debes» «20,00 €»; texto «Solo lo ves tú.»; sección «Por aceptar»: «Bea dice que le debes 20,00 €» con botones pequeños «Aceptar» y «Rechazar»; sección «Abiertas»: «Marta te debe» «25,00 €» «De 45,00 €», «Debes a Carlos» «20,00 €»; botones «Apuntar una deuda» y Fantasma «Contactos» |
| `Sin deudas` | App (pestaña Cuenta) | `Estado vacío`: «No debes nada ni te deben nada», «Apunta lo que prestas o lo que te prestan, con gente de tus casas o con quien quieras.», botón «Apuntar una deuda» |
| `Apuntar una deuda` | Formulario (título «Apuntar una deuda») | `Selector` «Me deben · Debo»; sección «¿Quién?»: «De tus casas»: Bea, Carlos (con avatar); «Tus contactos»: Marta; fila «Nuevo contacto»; `Campo de importe` «¿Cuánto?»; `Campo` «Nota (opcional)» («Entradas del concierto»); `Aviso` de información «Bea tendrá que aceptarlo.» |
| `Deuda` | Detalle (título «Marta te debe») | `Importe/Grande` «25,00 €» y «Quedan de 45,00 €»; nota «Cena de cumpleaños»; sección «Devoluciones»: «20,00 €» «3 de diciembre» Pagado; botón «Apuntar una devolución» |
| `Deuda por aceptar` | Detalle (título «Bea dice que le debes») | «20,00 €», nota «Entradas del concierto», «hoy»; botones Primario «Aceptar» y Peligro «Rechazar»; texto «Si la aceptas, aparecerá en tus deudas.» |
| `Apuntar una devolución` | Formulario (título «Devolver a Carlos») | `Campo de importe` «¿Cuánto le devuelves?» (ayuda «Quedan 20,00 €»); «Fecha» «5 de diciembre de 2026»; `Aviso` de información «Carlos tiene que confirmar que lo ha recibido.» |
| `Devolución demasiado grande` | Formulario | El mismo con 30,00 € y el campo en error «La devolución es mayor que lo que queda por pagar» |
| `Devolución por confirmar` | Detalle (título «Carlos te ha devuelto») | «20,00 €», «hoy», Pendiente; botones «Confirmar» y Peligro «No lo he recibido» |
| `Contactos` | Detalle (título «Contactos») | Texto «Gente que no usa la app. Solo los ves tú.»; filas: «Marta» «Te debe 25,00 €», «Pablo» «Sin deudas»; botón «Nuevo contacto» |
| `Nuevo contacto` | Formulario (título «Nuevo contacto») | `Campo` «Nombre» |
| `No se puede borrar el contacto` | Diálogo · Confirmar | «No puedes borrar a Marta», «Ese contacto tiene deudas: no se puede borrar», solo con el botón «Entendido» |

## Recorridos (ya en `flujos.json`)

«Le presto dinero a alguien que no usa la app» y «Una deuda con alguien de casa».
