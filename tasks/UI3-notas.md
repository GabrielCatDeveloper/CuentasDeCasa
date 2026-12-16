# Notas de la épica UI3 · Los saldos y la cuenta personal

Para el principal. No son decisiones: son huecos que la épica deja abiertos y que **no se
inventan** en las subtareas.

## Lo que el núcleo hace y la épica no cuenta

1. **El detalle «Quiere que se lo devuelvan»** de «Saldos** (`52-saldos.js`, línea 87): la fila de
   Bea lleva ese texto debajo de su nombre. El `LocalClient` **no dice** si una persona quiere que
   se le devuelva lo que le sobra: el `Member` solo tiene `surplus` (`"carry"` o `"refund"`), que es
   el modo de excedente, y lo dice **la propia persona** (con `members.setSurplus`). La subtarea
   **UI3.4** **no pinta** ese detalle (solo pone `Tú` en la fila de quien mira). Si el principal
   quiere ese texto, hace falta una función del núcleo (o un dato más).

2. **Las filas de la «Tu cuota»** (`50-cuota.js`, líneas 58–84): el prototipo enseña **cinco** filas
   con dos casos que el núcleo **no distingue**: `Netflix` con el detalle `No eres responsable` y
   `IBI (reserva)` con `Lo va apartando el bote`. La regla que la subtarea **UI3.2** sigue es:
   - si el cargo **no tiene ninguna parte** (`shares.length === 0`), el importe es `—` y el detalle es
     `Lo va apartando el bote`;
   - si el cargo tiene partes pero **quien mira no está en ellas**, el importe es `—` y el detalle es
     `No eres responsable`.
   - El caso real del `IBI (reserva)` (un cargo del bote) tiene **`shares` vacías**, así que sale
     `Lo va apartando el bote`. El texto `IBI (reserva)` del prototipo es un nombre de ejemplo: el
     nombre real lo da el núcleo (el del gasto).
   - **Ojo**: el prototipo llama «Netflix» a un gasto al que la persona **no** es responsable
     (`No eres responsable`), y al `IBI` un cargo sin partes. Con la regla de arriba, un gasto del
     que la persona **no** es responsable (pero otras sí) sale con `No eres responsable`, y uno sin
     partes sale con `Lo va apartando el bote`. Si el principal quiere distinguirlos de otra manera,
   hace falta decidirlo.

3. **La nota de «Tu cuota»** (`50-cuota.js`, línea 42): `Ya descontados 2,56 € a tu favor`. sale del
   `creditCents` de la cuota del núcleo (lo que tenía a favor al acabar el mes anterior). La
   subtarea **UI3.2** lo pinta **solo si** hay crédito. Correcto.

4. **La fecha de las aportaciones y devoluciones**: el núcleo da `createdAt` (una cadena ISO) en las
   aportaciones y `paidAt` (un `"YYYY-MM-DD"`) en las devoluciones. **No hay** un formateador de
   meses en castellano en el núcleo, así que las pantallas los escriben con `Intl.DateTimeFormat` (lo
   hace ya `app/src/pantallas/mes.tsx` con su `textoDelMes`). Lo mismo con el formato de **«hoy,
   10:42»** de «Aportación por confirmar»: **la hora** sale de `Intl.DateTimeFormat` con
   `hour: "2-digit", minute: "2-digit"`, y el día se escribe `hoy` si es el de hoy. **El «hoy» en
   minúscula** y la coma con un espacio son del prototipo.

5. **El «Detalle» de la fila de «Mis deudas»** (`55-cuenta-personal.js`, línea 220): `Cena de
   cumpleaños · De 45,00 €`. El `De 45,00 €` es el **importe original** de la deuda
   (`amountCents`), y sale solo si ya se ha devuelto algo (`amountCents > remainingCents`). El
   separador es un punto medio con espacios (` · `).

6. **El apoyo `De 45,00 €` de la tarjeta «Te deben»** (`55-cuenta-personal.js`, línea 119): el
   prototipo lo pone como el apoyo de la tarjeta. La subtarea **UI3.7** lo pinta con la **primera**
   deuda abierta de la que te deben que tenga devoluciones. **Si hay varias con devoluciones**, el
   prototipo no dice cuál: la subtarea elige la primera del núcleo.

7. **La sección «Por aceptar» de «Mis deudas»**: el prototipo la pinta como una **tarjeta** con la
   fila de la persona y los dos botones («Aceptar» y «Rechazar») **dentro**. La subtarea **UI3.7**
   lo hace así, y **UI3.10** añade el enlace a la fila de la deuda por aceptar: el enlace y los
   botones **son hermanos** (un `<a>` y dos `<button>`, **no** anidados).

8. **El aviso de la aportación** (`51-aportar-dinero.js`, línea 31): `El tesorero tiene que
   confirmarlo. Hasta entonces no cuenta.`. En local, **la aportación de una persona que es
   tesorera también nace pendiente** (la confirma **otro** tesorero: el núcleo lanza
   `own_needs_other_treasurer` si quien la registra es el único tesorero). Con una sola persona en la
   casa, la aportación **no** se puede confirmar: la pantalla «Aportación por confirmar» sale, pero
   el botón «Confirmar» **falla** con ese error. **El recorrido de UI3.3** llega a esa pantalla por la
   ruta y **no** confirma (o la confirma y dice en el informe qué pasó).

9. **El «No puedes salir con saldo»** (`54-no-puedes-salir-con-saldo.js`): el mensaje del prototipo es
   `No se puede salir de la casa con saldo pendiente`, que es **exactamente** el texto del error del
   núcleo `member_has_balance` (ya está en `es.ts` como `error.member_has_balance`). La subtarea
   **UI3.6** usa esa clave y **no** añade una nueva.

10. **«Salir de la casa»**: el prototipo tiene **un** diálogo (`¿Salir de la casa?`) y la épica nombra
    además la pantalla «Salir de la casa» (`41-casas.js`). La subtarea **UI3.6** hace **las dos
    cosas**: el diálogo dentro de «Mi rol» y la pantalla `/casa/:id/salir` (para poder llegar a ella
    por la ruta). Los dos caminos hacen **lo mismo** (`members.leave`).

11. **El botón de «Borrar» de los contactos**: el prototipo **no** lo tiene (la lista de contactos no
    tiene ficha ni botón). Para que el diálogo «No se puede borrar el contacto» sea alcanzable, la
    subtarea **UI3.8** **añade** un botón «Borrar» en cada fila (tipo peligro secundario, con el
    nombre accesible «Borrar a {nombre}»). Es una **decisión de la subtarea**, no del prototipo: si
    el principal prefiere otra forma de llegar al diálogo (por ejemplo, una ficha de contacto), hay
    que rehacer esa parte.

12. **Renombrar un contacto** (`contacts.rename`): la API existe pero el prototipo **no** tiene
    pantalla de contacto. La subtarea **UI3.8** **no** la hace.

13. **La deuda con una persona de casa**: `debts.create` con un `userId` necesita que la otra parte
    **exista** para quien mira (`otraParteDe`): o es miembro de una casa compartida, o hay que
    conocerla por su **código de persona**. En local, con una sola cuenta (el caso del recorrido), no
    hay con quién apuntar una deuda de casa: **la deuda con una persona de casa no se puede probar en
    el recorrido** (la subtarea **UI3.9** lo dice en su informe). Con un **contacto** sí: la deuda
    nace **abierta** y se ve en «Mis deudas» sin necesidad de que nadie la acepte.

14. **La devolución de una deuda con un contacto**: la registra el acreedor (quien te debe a ti), así
    que **nace confirmada** (un contacto no confirma nada): en «Deuda» sale con el distintivo
    `Pagado`. Para ver el estado **pendiente** (y la pantalla «Devolución por confirmar») hace falta
    una deuda con una **persona**, que en local no se puede crear desde un solo dispositivo (el punto
    13). La subtarea **UI3.11** lo dice en su informe.

## Lo que el recorrido de alcance (`app/e2e/alcance.spec.ts`) obliga

- **Cada pantalla nueva** necesita su `pantalla="..."` (el `data-pantalla` de su ventana) **y** su
  entrada en la lista `PANTALLAS` y en el recorrido `RECORRIDO` de `app/e2e/alcance.spec.ts`. **Si no
  se añade, el test falla** («pantallas de la app sin recorrer»).
- La lista `PANTALLAS` de `app/e2e/alcance.spec.ts` la tiene que tocar **la subtarea que añade cada
  pantalla**, no la última. **Ojo**: `app/e2e/alcance.spec.ts` **no** se toca en la subtarea del
  README (**UI3.12**): es un fichero de tests de otra subtarea.
- Los **`data-pantalla`** que se han usado en los briefs de UI3 (para que no se repitan): `cuota`,
  `sobre`, `poner-dinero`, `aportacion`, `saldos`, `saldo`, `devolver`, `mi-rol`, `salir`,
  `mis-deudas`, `sin-deudas`, `contactos`, `nuevo-contacto`, `apuntar-deuda`, `deuda`,
  `deuda-por-aceptar`, `apuntar-devolucion`, `devolucion-por-confirmar`.

## Lo que decide el principal y las subtareas no pueden

- Si el detalle «Quiere que se lo devuelvan» (el punto 1) tiene que salir.
- Si las filas de «Tu cuota» distinguen los dos casos como en el prototipo (el punto 2).
- Si los contactos necesitan una ficha (con renombrar y borrar) o el botón «Borrar» basta (el punto
  11).
