# Notas de D7 · Para el principal

Decisiones que la épica D7 **no da** y que hubo que tomar para poder escribir los briefs. Están
elegidas de forma que no se note, pero si prefieres otra cosa, se cambian en los briefs (y en las
pantallas).

## 1 · La «Tarjeta de importe» gana una variante «Pequeña»

La pantalla `Este mes` lleva **tres** `Tarjeta de importe` **pequeñas** («Previsto» «172,49 €»,
«Pagado» «30,00 €», «Falta» «142,49 €»). La `Tarjeta de importe` que hay es de 320 px de ancho con
el importe en 32 px: **tres de esas no caben** en los 358 px del contenido (y, en columna, la
pantalla no cabe: se va de los 724 px del hueco de la app).

**Lo que se ha hecho**: el conjunto `Tarjeta de importe` gana un eje `Tamaño` y pasa a tener seis
variantes: `Tono={Neutro, A favor, Debe} × Tamaño={Normal, Pequeño}`. La pequeña mide 114 px de
ancho, con el importe en el estilo `Importe` (16 px) y la etiqueta en `Etiqueta` (14 px).

**Lo que hay que confirmar**: que las tres tesoras de `Este mes` sean tres tarjetas **pequeñas en una
fila** y no tres tarjetas grandes apiladas. Si prefieres apiladas, la pantalla no cabe y hay que
quitar filas o alargar la pantalla.

**Aviso**: al añadir el eje, **los nombres de las variantes cambian** (`Tono=Neutro` pasa a
`Tono=Neutro, Tamaño=Normal`), así que hay que actualizar los tres sitios que ya la usaban
(`30-ventanas.js`, `41-casas.js` y `44-responsables.js`). Si no se actualizan, siguen funcionando
(`variante()` busca solo por las propiedades que se le pasan), pero es mejor que digan las dos.

## 2 · El `Selector` de «Del bote · De alguien» es el de D2, con el tercer segmento tapado

El `Selector` de D2 tiene **tres** segmentos fijos («Fijo», «Variable», «Asignado»). El de D7 tiene
**dos** («Del bote · De alguien»). La épica no añade un `Selector de opciones` de dos opciones.

**Lo que se ha hecho**: se usa el `Selector` de D2 con `Estado=Abierto`, se cambian los textos de los
dos primeros segmentos («Del bote», «De alguien»), se **tapan** (`visible = false`) el tercero y se
cambian los nombres de sus capas (`Segmento · Del bote`, `Texto · Del bote`…). El marco de los
segmentos se ajusta a lo que miden (`HUG`), para que no quede un hueco de 200 px a la derecha.

**Lo que hay que confirmar**: que el selector de dos opciones sea el de D2 con un segmento tapado. La
otra opción era añadir `Cantidad=2` al conjunto `Selector de opciones` de D6.1, que ya existe y
trae los segmentos dimensionados al texto (más limpio, pero es otro componente).

## 3 · En `Este mes`, lo que dice el distintivo es lo que dice la épica

La épica escribe las filas así: «Agua» «35,00 €» **Aplazado** «Aplazado de noviembre»; «Luz»
«90,00 €» **Pendiente** «Previsto»; «Internet» «30,00 €» **Pagado** «Pagado con el bote»; «Gimnasio»
«25,00 €» con distintivo «No se paga».

**Lo que se ha hecho**: la palabra suelta (Aplazado, Pendiente, Pagado) es la **variante** del
`Distintivo de estado`, y el texto entre comillas es **lo que dice el distintivo** (se cambia el
`characters` de su capa `Texto · <estado>`, como hace D6 con «Previsto»). El `Texto · Detalle` de la
`Fila de gasto` **se tapa** en las seis filas: la épica no da ningún detalle para ellas y el que trae
el componente («Cada año») no se puede ver.

**Lo que hay que confirmar**: que «Aplazado de noviembre», «Previsto», «Pagado con el bote» y «No se
paga» sean el texto del distintivo y no el detalle de la fila. Si son el detalle, el distintivo
diría «Aplazado», «Pendiente», «Pagado» y «Pendiente» (que, para el gimnasio, no encaja: el
distintivo debería decir «No se paga»).

## 4 · «No se paga» usa la variante `Pendiente`

La épica solo dice que el `Distintivo de estado` gana la variante `Estado=Aplazado`. **«No se paga»**
(no «No se paga» de la sección, sino el distintivo del gimnasio) es un estado que no tiene variante
propia.

**Lo que se ha hecho**: el distintivo del gimnasio es la variante `Estado=Pendiente` (el reloj, que es
lo que tiene el color `pending`) con el texto cambiado a «No se paga». El estado se sigue viendo por
el texto, no solo por el color.

**Lo que hay que confirmar**: que «No se paga» reutilice `Pendiente`. Si prefieres una variante
propia (por ejemplo, con el icono de la cruz), es un cambio pequeño en `ESTADOS_DISTINTIVO`.

## 5 · Las flechas del mes son chevrons, no los caracteres «‹» y «›»

La épica escribe «Flechas «‹» «›» y «diciembre de 2026»».

**Lo que se ha hecho**: son **chevrons dibujados** (`chevronEn` con `izquierda` y `derecha`, como la
flecha de «volver» de la barra superior y la de las filas), en marcos de 44 × 44 para que se puedan
pulsar. No se usan los caracteres «‹» y «›» como texto.

**Lo que hay que confirmar**: que las flechas sean iconos y no los caracteres «‹» y «›» de texto.

## 6 · La ayuda del «Campo de importe» es un texto aparte

El componente `Campo de importe` **no tiene** capa de ayuda (solo `Texto · Etiqueta` y
`Texto · Importe`); el `Campo` de texto sí la tiene.

**Lo que se ha hecho**: la ayuda «Libre en el bote: 162,40 €» de `Apartar dinero` es un texto
`Pequeño` de color `text/secondary` **debajo** del campo, con el nombre `Texto · Ayuda del bote`.

**Lo que hay que confirmar**: que la ayuda vaya como texto suelto debajo del campo.

## 7 · El tercer botón de «Eliminar el pago» va dentro del diálogo

La `Tarjeta · Diálogo` (la del `Diálogo · Confirmar`) trae **dos** botones: «Cancelar» (Fantasma) y
«Confirmar» (Peligro). «Eliminar el pago» necesita **tres**: «Solo este mes» (Secundario), «Este y
los siguientes» (Peligro) y «Cancelar» (Fantasma). Dentro de una instancia **no se pueden añadir
capas**, así que no caben los tres en la fila de la tarjeta.

**Lo que se ha hecho**:
- El botón «Confirmar» de la tarjeta pasa a decir **«Este y los siguientes»** (sigue siendo Peligro).
- El «Cancelar» de la tarjeta se queda como está (Fantasma, «Cancelar»).
- El **«Solo este mes»** (Secundario) va **dentro del hueco del diálogo**, debajo del mensaje, en una
  fila de botones a todo el ancho.

**Lo que hay que confirmar**: que el botón de «Solo este mes» esté dentro del hueco del diálogo (y
no en la fila de la tarjeta, que no cabe) y que «Este y los siguientes» sea el «Confirmar» de la
tarjeta.

## 8 · En «Pagado entre varios», el nombre es la etiqueta del campo del importe

La pantalla lleva «filas con avatar y `Campo de importe`: «Ana» «50,00 €», «Bea» «32,30 €»,
«Carlos» «0,00 €»».

**Lo que se ha hecho**: cada fila es un `Avatar` (`Tamaño=32`) al lado de un `Campo de importe`; el
**nombre de la persona es la etiqueta** del campo (`Texto · Etiqueta` = «Ana») y la cantidad es su
importe (`Texto · Importe` = «50,00 €»).

**Lo que hay que confirmar**: que el nombre vaya como etiqueta del campo y no como un texto aparte
al lado del avatar.

## 9 · «Pagar desde el bote sin ser tesorero» lleva el selector y el aviso, no la tarjeta del bote

**Lo que se ha hecho**: la pantalla lleva el `Selector` con «Del bote» elegido y el `Aviso` Error
«Solo un tesorero puede pagar desde el bote». **No** lleva la `Tarjeta de importe` «En el bote» ni
el texto «Solo un tesorero puede pagar desde el bote.» (el aviso dice lo mismo).

**Lo que hay que confirmar**: que quien no es tesorero no vea el saldo del bote.

## 10 · Los formularios de D7 conservan los botones de la ventana

La `Ventana · Formulario` trae la barra de acciones con «Cancelar» y «Guardar». La épica no dice qué
botones llevan los formularios de D7 («Marcar como pagado», «¿De dónde ha salido el dinero?», «Pagado
entre varios», «Apartar dinero», «Usar en una emergencia», «Pagar desde el bote sin ser tesorero»).

**Lo que se ha hecho**: se dejan como están («Cancelar» y «Guardar»); la épica no los nombra y
cambiar «Guardar» por «Pagar» sería inventar un texto.

**Lo que hay que confirmar**: que en «Marcar como pagado» el botón siga diciendo «Guardar» y no
«Pagar».

## 11 · Los diálogos de D7 tapan el «Texto de apoyo» de la tarjeta

Igual que los diálogos de D6 («Dejar el gasto», «Rechazar el gasto»): el `Texto · Apoyo` de la
`Tarjeta · Diálogo` («Texto de apoyo») **se tapa**, porque si no sale debajo del mensaje.

## 12 · Los importes de `Este mes` cuadran

Para que se vea que las cifras de la épica son coherentes:

- «Previsto» 172,49 € = «Falta» 142,49 € + «Pagado» 30,00 €.
- «Falta» 142,49 € = 35,00 (agua) + 90,00 (luz) + 4,50 (jabón) + 12,99 (Netflix).
- «Pagado» 30,00 € = el internet, pagado con el bote.
- El gimnasio (25,00 €) **no** cuenta: es «No se paga».
- El bote: 312,40 € en total, 150,00 € apartados (el IBI) → 162,40 € libres.
- Sobrado de la luz: 90,00 − 82,30 = 7,70 € → 2,57 + 2,57 + 2,56 (reparto por resto mayor).
- «Pagado entre varios»: 50,00 + 32,30 + 0,00 = 82,30 €.

## Respuestas del principal (06/12/2026)

- **1–3 y 5–12**: aceptadas tal como están (en los formularios de D7 el botón sigue siendo
  «Guardar»).
- **4**: no. Lo que no se paga no es pendiente: el distintivo del gimnasio es una variante propia,
  `Estado=No se paga` (neutra: `text/secondary` sobre `bg/inset`, con la cruz `close`). La añade
  D7.1 y la usa D7.2; los briefs ya lo dicen.
