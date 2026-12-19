---
name: cdc-ux
description: Las buenas prácticas de UX de CuentasDeCasa para el prototipo y el frontend - qué tiene que entenderse de un vistazo en cada pantalla, una acción principal, jerarquía, formularios que no castigan, confirmar y deshacer, estados vacíos que invitan a actuar, navegación predecible y la pasada de UX antes de entregar. Léela al dibujar, programar o revisar pantallas (con cdc-accesibilidad, que va aparte).
---

# UX de CuentasDeCasa

Quien la usa: gente que comparte gastos de casa (pareja, piso, familia), desde el móvil, con prisa
y sin ganas de pensar en dinero. La app gana si responde rápido a **tres preguntas**: ¿qué me toca
pagar?, ¿qué está pagado y qué falta?, ¿quién debe a quién? Cada pantalla ayuda a una de ellas o a
hacer algo sobre ellas.

Las reglas de accesibilidad (contraste, 44 × 44, foco, nombres) están en `cdc-accesibilidad`.
Aquí está lo demás. Los textos salen de la épica o del prototipo (`cdc-textos`): si una pantalla
necesita un texto que no existe, se apunta en las notas, no se inventa.

## Cada pantalla

1. **Una pregunta, una respuesta arriba.** Lo primero que se ve (tras el título) es el dato que la
   persona vino a buscar: el importe que le toca, lo que falta del mes, su saldo. Lo secundario,
   debajo o detrás de un toque.
2. **Una acción principal**, y solo una, como `Botón · Primario` (abajo, al alcance del pulgar).
   Las demás, secundarias o en la fila que toca. Dos primarios en una pantalla es un fallo.
3. **Jerarquía con tamaño y peso, no con colores nuevos.** Usa los estilos de texto que hay:
   importe grande, etiqueta pequeña. No metas cajas, bordes o tarjetas para separar lo que el
   espacio ya separa.
4. **Listas fáciles de escanear**: lo que identifica a la izquierda (nombre), el importe a la
   derecha alineado, el estado con su distintivo (icono + texto). Mismo orden en todas las listas.
5. **El dinero se ve igual en todas partes**: `1.234,56 €`, signo `+`/`−` en saldos, y la misma
   palabra para lo mismo (si es «Pagado» en la lista, es «Pagado» en el detalle y en el aviso).
6. **Nada sorprende**: lo que cuesta dinero o no se puede deshacer dice lo que va a pasar antes de
   pasar («Se apartarán 50,00 € del bote»).

## Los cuatro estados (todos dibujados o programados)

- **Vacío**: qué es esto, por qué está vacío y el botón para llenarlo («Sin gastos» + «Añadir
  gasto»). Un vacío sin acción es un callejón.
- **Cargando**: el esqueleto de la pantalla o un indicador en su sitio, sin saltos al llegar los
  datos (reserva el espacio).
- **Error**: qué ha pasado y qué hacer (reintentar, corregir). Nunca «Error» a secas, nunca culpa.
- **Con datos**, incluido el caso largo: nombres largos, 30 gastos, importes de 5 cifras. Que
  nada se corte ni se solape (auto layout, `ellipsis` solo en nombres, nunca en importes).

## Formularios

- Etiqueta visible encima de cada campo; ayuda debajo si el campo no es obvio (el margen de un
  gasto variable, los porcentajes).
- Lo más probable ya puesto (la fecha de hoy, el mes en curso, repartir entre todos), sin
  quitarle a la persona poder cambiarlo.
- Teclado adecuado: numérico para importes, sin obligar a escribir el `€` ni los decimales.
  Se aceptan `12`, `12,5`, `12.50`.
- Validar al salir del campo o al enviar, no mientras se escribe. El error, debajo del campo,
  con causa y arreglo. Al fallar, el foco al primer campo con error y **nada se borra**.
- El botón de enviar no se deshabilita de antemano: al pulsarlo dice qué falta. Solo se bloquea
  mientras se guarda (con su estado «Guardando…»).
- Pocos campos a la vista; lo avanzado (reparto distinto, responsables) detrás de una fila que se
  abre (divulgación progresiva), con un resumen de lo elegido en la fila.
- Salir con cambios sin guardar pregunta; salir sin cambios, no.

## Acciones con consecuencias

- **Destructivo** (eliminar un gasto, dejar una casa, borrar la cuenta): botón de peligro,
  separado de los normales, y un diálogo que nombra lo que se pierde. El botón del diálogo repite
  el verbo («Eliminar gasto»), nunca «Aceptar».
- **Lo que se puede deshacer, se deshace** en lugar de preguntar: aviso con «Deshacer» unos
  segundos (marcar pagado, aplazar).
- **Confirmación de lo hecho**: un aviso breve que no roba el foco («Gasto guardado»), con el
  mismo verbo del botón.
- Lo que espera a otra persona (aceptar un reparto, aprobar un cambio de nombre) se ve como
  **pendiente**, con quién falta y qué puede hacer cada uno.

## Navegación

- Las pestañas de la casa son el primer nivel; dentro, volver siempre lleva a donde estabas, con
  el filtro y el scroll como estaban.
- Los flujos de varios pasos dicen en qué paso estás y dejan volver sin perder lo escrito.
- Los diálogos son para confirmar o elegir, no para flujos largos: un flujo largo es una pantalla.
- Una opción que no está disponible se ve deshabilitada y dice por qué (no se esconde sin más).
- Privacidad: «Cada uno ve solo lo suyo» manda sobre todo. Nunca enseñes lo que pagan otros ni un
  dato del que se puedan deducir ingresos.

## Usable siempre (lo primero de todo)

Lo exige la persona responsable: si un cambio impide entrar en un menú o acabar de leer algo, es un
fallo grave, por bonito que quede.

- **Se llega a todo**: cada pantalla y cada diálogo, pulsando desde el inicio.
- **Se lee todo hasta el final**: con desplazamiento. Nada fijo (pie, barra o cabecera) tapa el
  final del contenido.
- **La acción principal se puede pulsar**: está a la vista o se llega desplazando, y nunca queda
  debajo de otra cosa.
- **Siempre hay salida**: atrás, cerrar o Escape. Ninguna carga es eterna.
- **Aguanta**: la letra al 200 %, 320 px de ancho, el móvil en horizontal, claro y oscuro, y los
  textos largos en catalán e inglés.
- **Un fallo nunca deja la pantalla en blanco**: está la red de seguridad.

En el prototipo: dibuja el caso extremo (el texto más largo, la lista larga), no solo el bonito. En
la app: los e2e de estrés y de alcance tienen que pasar.

## La pasada de UX antes de entregar

Mira cada pantalla que has hecho (`design/opendesign/referencia/<Pantalla>.png`, o la app en el
navegador) y responde, una a una:

1. ¿Se entiende en 3 segundos qué es y qué hago aquí?
2. ¿El dato importante es lo primero que se ve? ¿Hay un único botón primario?
3. ¿Están los cuatro estados? ¿Aguanta un nombre largo y un importe grande?
4. ¿Cada error dice qué pasó y cómo arreglarlo? ¿Lo destructivo pide confirmación con su verbo?
5. ¿Las mismas cosas se llaman y se ven igual que en las otras pantallas?
6. ¿Algo sobra? Quita un adorno, una caja o un texto que no ayude.

Apunta en el informe lo que hayas visto y arreglado. Lo que no puedas arreglar porque necesita
un texto nuevo o una decisión, va a `tasks/<ÉPICA>-notas.md`.

## Revisor

Lo de «Usable siempre» **siempre es `CORRECCIONES`**, nunca una nota.


Mira las imágenes (prototipo) o recorre la pantalla (frontend) con la pasada de arriba. Son
`CORRECCIONES`: dos primarios, un estado que falta, un vacío sin acción, un error sin arreglo,
algo destructivo sin confirmar, texto cortado o solapado, un dato privado a la vista. Lo demás
(gusto, «quedaría mejor») va como nota, no bloquea.

---

Reglas sacadas en parte de *UI/UX Pro Max* (nextlevelbuilder/ui-ux-pro-max-skill, licencia MIT),
adaptadas a CuentasDeCasa.
