---
id: D7
titulo: Épica · Prototipo: cargos del mes y el bote
estado: pendiente
quien: m3
depende: D6
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas D7
---

# Épica D7 · Pantallas de cargos y del bote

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

## Cargos

Los cargos son lo que toca pagar cada mes, salidos del catálogo de gastos (o sueltos). Se ven
desde la fila «Este mes» de `Casa`.

| Pantalla | Ventana | Qué lleva (textos literales) |
|---|---|---|
| `Cargos del mes` | Detalle (título «diciembre de 2026») | Arriba, flechas «‹» y «›» para cambiar de mes; `Tarjeta de importe` Debe «Te tocan este mes» «41,00 €» «De 155,00 € entre todos»; filas `Con importe` + `Distintivo de estado`: «Luz» «75,00 €» «Te tocan 25,00 €» Pendiente; «Internet» «30,00 €» «Te tocan 10,00 €» Pagado; «Arena de los gatos» «18,00 €» «Te tocan 6,00 €» Pendiente; «Fiesta de Bea» «32,00 €» «No participas» Pagado; botones Secundario «Cargo suelto» |
| `Sin cargos del mes` | Detalle (título «enero de 2027») | `Estado vacío`: «Aún no hay cargos de enero», «Se generan solos a principio de mes. Si quieres, puedes adelantarlos.», botón «Generar los cargos» |
| `Cargo` | Detalle (título «Luz») | «diciembre de 2026 · Variable · del gasto «Luz»»; `Importe/Grande` «75,00 €»; sección «Le toca a cada uno»: Ana «25,00 €», Bea «25,00 €», Carlos «25,00 €»; `Distintivo de estado` Pendiente con «Sin pagar»; botones «Editar» y Peligro «Borrar» |
| `Cargo pagado` | Detalle (título «Internet») | Igual con Pagado «Pagado por Ana el 2 de diciembre»; sin «Editar» ni «Borrar», y `Aviso` de información «Ya está pagado: no se puede cambiar ni borrar.» |
| `Cargo suelto` | Formulario (título «Cargo suelto») | `Selector` «Fijo · Variable · Asignado»; `Campo` «Nombre» («Fiesta de Bea»); `Campo de importe` «Importe»; «Mes» con «diciembre de 2026»; texto «Solo para este mes: no entra en el catálogo de gastos.» |
| `Borrar el cargo` | Diálogo · Confirmar | «¿Borrar el cargo «Luz» de diciembre?», «Se quita lo que le tocaba a cada uno este mes. El gasto del catálogo sigue igual.» |

## El bote

El bote es el dinero común. Cada cual dice lo que ha puesto y el tesorero lo confirma. Está en la
pestaña **Pagos**, con un `Selector` arriba «Bote · Pagos de gastos» (D8 hace la otra mitad).

| Pantalla | Ventana | Qué lleva (textos literales) |
|---|---|---|
| `Bote` | App (pestaña Pagos) | `Selector` en «Bote»; `Tarjeta de importe` Neutro «En el bote» «312,40 €» «Lo confirmado por el tesorero»; sección «Por confirmar»: «Carlos» «50,00 €» «hoy, 10:42» Pendiente; sección «Últimas»: «Bea» «100,00 €» «1 de diciembre» Pagado (texto «Confirmada»), «Carlos» «20,00 €» «28 de noviembre» con distintivo «Rechazada»; botón «He puesto dinero» |
| `Bote vacío` | App (pestaña Pagos) | `Selector` en «Bote»; `Estado vacío`: «El bote está vacío», «Cuando alguien ponga dinero, el tesorero lo confirmará y saldrá aquí.», botón «He puesto dinero» |
| `Poner dinero` | Formulario (título «Poner dinero en el bote») | `Campo de importe` «¿Cuánto has puesto?»; `Campo` «Nota (opcional)» («Bizum de diciembre»); `Aviso` de información «El tesorero tiene que confirmarlo. Hasta entonces no cuenta.» |
| `Aportación por confirmar` | Detalle (título «Aportación de Carlos») | «50,00 €», «hoy, 10:42», nota «Bizum de diciembre», `Distintivo de estado` Pendiente; botones Primario «Confirmar» y Peligro «Rechazar» (lo que ve el tesorero) |
| `Mi aportación por confirmar` | Detalle (título «Tu aportación») | Lo mismo visto por Carlos: botones «Editar» y Fantasma «Quitar»; texto «Ana tiene que confirmarla.» |
| `Rechazar la aportación` | Diálogo · Confirmar | «¿Rechazar la aportación de Carlos?», «No contará en el bote. Carlos verá que la has rechazado.» |
| `Lo tuyo lo confirma otro` | Detalle (título «Tu aportación») | Ana, tesorera, ante su propia aportación habiendo otra tesorera: `Aviso` de error «Lo tuyo lo tiene que confirmar otro tesorero» y sin botón «Confirmar» |

## Recorridos (ya en `flujos.json`)

«El mes en la casa» y «Poner dinero en el bote».
