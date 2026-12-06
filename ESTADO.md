# Estado de CuentasDeCasa (WebApp)

El prototipo pantalla a pantalla: [design/FLUJO.md](design/FLUJO.md) (con miniaturas) o, para
recorrerlo con las flechas, `design/flujo.html` en el navegador.

<!-- estado:inicio — lo genera `make estado-escribir`; no lo edites a mano -->

_Actualizado: 6/12/26, 12:18_

**Tareas:** 48 de 59 hechas (81 %).
**Ahora:** F5 — Prototipo: corregir el nombre de algo ya pagado, con la aprobación de otra persona de la casa (en_curso, paso ejecutar).

### Etapas

| Etapa | Progreso | |
|---|---|---|
| Etapa 1 — Núcleo de lo que ya hay en el servidor | `███░░░░░░░` | 1/4 |
| Etapa 2 — Núcleo de lo que va llegando al servidor | `░░░░░░░░░░` | 0/6 |
| Etapa 3 — Prototipo en OpenPencil (en paralelo con el núcleo) | `█████████░` | 12/13 |
| Etapa 4 — Frontend definitivo | `░░░░░░░░░░` | 0/1 |

### Cola

- F7 — Prototipo: aire entre el avatar y el nombre, «Tú» al lado de la casilla, el interruptor de «Responsables» a la izquierda, botones de diálogo con margen y la cuota del mes en tono neutro, y en las deudas: los botones dentro de la tarjeta y la balanza en «Sin deudas»; «Crear código» al invitar _(depende de F6)_
- N5 — Épica · Núcleo de cargos por periodo _(depende de K3 W4)_
- N6 — Épica · Núcleo del bote, los pagos de gastos y las compras _(depende de E6 N5)_
- N7 — Épica · Núcleo de la cuenta personal (contactos, deudas y devoluciones) _(depende de E7 N6)_
- N8 — Épica · Núcleo de saldos, estado de los gastos y resumen del mes; el escenario completo _(depende de E8 N7)_
- N9 — Épica · Núcleo del historial, los avisos por Telegram, el precio sugerido y las invitaciones con código _(depende de E11 N10)_
- N10 — Épica · Núcleo de lo previsto y lo pagado, no pagar un cargo, aplazarlo, corregir el nombre de lo pagado, cuota del mes, devoluciones, responsables, variables con margen y reservas del bote _(depende de E14 N8)_
- W2 — Núcleo de la cuenta: registro, login, perfil, contraseña, sesiones y recuperar la cuenta _(depende de W1)_
- W3 — Núcleo de casas y miembros: roles, tesorero, bajas de admin a 24 h y salir de una casa _(depende de W2)_
- W4 — Núcleo de gastos: catálogo de la casa y reparto asignado _(depende de W3)_

### Últimos commits

- `3acb16e` tasks(F7): «Crear código» en vez de «Guardar» al invitar con un código
- `d61010b` feat(D10.7): Prototipo: los recorridos 17 y 18 enteros, con sus vistas y su recorrido escrito
- `f6117f4` feat(D10.6): Prototipo: la pantalla «Precio sugerido» (el «Saco de los gatos»)
- `0e891f0` feat(D10.5): Prototipo: las pantallas «Entrar con un código» y «Código no válido»
- `670145e` feat(D10.4): Prototipo: las pantallas «Invitar con un código» y «Código de invitación»
- `6eb84ba` tasks(D10): la caducidad del código de invitación es un contador de días
- `5d07251` feat(D10.3): Prototipo: las pantallas «Avisos por Telegram», «Código de Telegram» y «Telegram enlazado»
- `d51d8f7` feat(D10.2): Prototipo: la pantalla «Historial» de la casa

<!-- estado:fin -->

## Te toca a ti (la persona responsable)

<!-- Lo mantiene Claude. Cuando se resuelve un punto, se borra de aquí y la decisión va a ROADMAP.md. -->

- **Prototipo:** cuando estén D4–D6, abrir `design/ui.fig` en OpenPencil y validarlo.

## Notas de sesión

<!-- MiniMax (Flash): al acabar cada tarea, añade arriba del todo, como mucho 3 líneas:
     «- <ID> (<fecha>): qué has cerrado · qué queda o qué dudas tienes». Sin repetir el brief. -->

- F5 (6/12/26): cerradas las tres pantallas («Corregir el nombre», «Corrección pendiente» y «Corrección por aprobar»), cada una instancia de su ventana con su «Contenido · …» en «04 · Contenidos» y la pestaña «Gastos»; el recorrido 10b sale entero en `design/FLUJO.md` y en su sección de «03 · Pantallas» · lint con 0 errores, 0 avisos y 0 problemas de estructura, y el criterio pasa entero.
- F5 (6/12/26): dudas: el «Guardar» es el de la barra de acciones de «Ventana · Formulario» (como en «Editar gasto»), no un botón del contenido · el interruptor de la fila lleva el texto «Sí» del propio componente «Interruptor», y su avatar se tapa porque ahí no hay ninguna persona · los distintivos de las dos «Fila de mes» («Pendiente» y «Pagado») son los del componente: el brief no da texto para ellos.

- D10.7 (6/12/26): cerrados los recorridos 17 y 18: salen enteros en `design/FLUJO.md` y `design/flujo.html` y en sus dos secciones de «03 · Pantallas» (5 y 4 pantallas, en el orden de los pasos); las nueve pantallas de D10 exportadas y miradas una a una, sin texto cortado ni solapado · quedan fuera de D10 el recorrido «10b · Corregir el nombre de algo pagado» (F5) y la pantalla «Pagar desde el bote sin ser tesorero», que sigue sin recorrido.

- D10.6 (6/12/26): cerrada la pantalla «Pantalla · Precio sugerido» (instancia de «Ventana · Detalle» con su «Contenido · Precio sugerido» en «04 · Contenidos», la barra «Saco de los gatos» y la pestaña «Gastos»): el aviso de Información y el botón «Poner 16,00 €» van arriba, y debajo el resumen, «Responsables» y «Meses» con los importes de «Gasto» · lint con 0 errores, 0 avisos y 0 problemas de estructura, y el criterio pasa entero.
- D10.6 (6/12/26): el recorrido 18 de `design/FLUJO.md` sale entero (le faltaba esta pantalla); `design/flujos.json` no se ha tocado · dudas: los importes son los de «Gasto» («3,00 €») porque la épica no da los del «Saco de los gatos», y el importe de la fila de responsable sale en la capa «Texto · Estado» del componente «Fila de persona» (igual que en «Gasto»).

- D10.5 (6/12/26): cerradas las dos pantallas («Pantalla · Entrar con un código» y «Pantalla · Código no válido»), instancias de «Ventana · Formulario» con el hueco cambiado por un «Contenido · …» propio en «04 · Contenidos», las dos con la barra «Entrar en una casa» y la pestaña «Inicio» · lint con 0 errores, 0 avisos y 0 problemas de estructura, y el criterio pasa entero.
- D10.5 (6/12/26): dudas: el error «Ese código no vale. Pide otro a quien te invitó.» cabe en una línea a 358 px, así que no hay que partirlo · el campo con el error no va en estado «Foco» (el brief pide solo «Error» y el criterio lo comprueba): el foco al primer campo que falla queda para el frontend · las dos pantallas ya salen en el recorrido 17 de `design/FLUJO.md`; el 18 sigue pendiente por «Precio sugerido» (D10.6).

- D10.4 (6/12/26): cerradas las dos pantallas («Pantalla · Invitar con un código» y «Pantalla · Código de invitación»), instancias de «Ventana · Formulario» y «Ventana · Detalle» con el hueco cambiado por un «Contenido · …» propio en «04 · Contenidos», las dos con la pestaña «Inicio» · lint con 0 errores, 0 avisos y 0 problemas de estructura, y el criterio pasa entero.
- D10.4 (6/12/26): el código va en un componente propio («Código · Invitación») dentro de la ranura de la «Tarjeta · Contenido» (el «Texto · Título» y el «Texto · Apoyo» de la tarjeta se tapan); la fila del código vigente se acota a 256 px para que su título largo baje de línea y el botón «Anular» quepa al lado: con «HUG» el texto se salía de la pantalla y el botón se iba con él.
- D10.4 (6/12/26): dudas: el ancho del botón «Anular» (90 px) está medido a mano, y las dos pantallas no salen todavía en ningún recorrido entero (el 17 sigue pendiente: faltan «Entrar con un código» y «Código no válido», de D10.5).

- D10.3 (6/12/26): cerradas las tres pantallas («Pantalla · Avisos por Telegram», «Pantalla · Código de Telegram» y «Pantalla · Telegram enlazado»), las tres instancias de «Ventana · Detalle» con su hueco cambiado por un «Contenido · …» propio en «04 · Contenidos», la barra con el título «Avisos por Telegram» y la pestaña «Inicio» activa · lint con 0 errores, 0 avisos y 0 problemas de estructura, y el criterio pasa entero.
- D10.3 (6/12/26): el botón «Copiar» va dentro de la tarjeta del código, en un componente propio («Copiar · Código») porque la ranura de la «Tarjeta · Contenido» solo admite instancias; el «Texto · Apoyo» de esa tarjeta se tapa (si no salía «Texto de apoyo») y la caducidad va en un texto aparte debajo.
- D10.3 (6/12/26): dudas: el párrafo de «Avisos por Telegram» sale en tres líneas y no en dos (es el texto entero de la épica con el estilo «Cuerpo» a 358 px) · las tres pantallas están en su sección «18 · Avisos por Telegram» de «03 · Pantallas», pero en `design/FLUJO.md` salen en «Pantallas que no están en ningún recorrido» porque a `vistas.py` le falta «Precio sugerido» (D10.6) para dar el recorrido 18 por entero; `design/flujos.json` no se toca.

- D10.2 (6/12/26): cerrada la pantalla «Pantalla · Historial» (instancia de «Ventana · Detalle» con su «Contenido · Historial» en «04 · Contenidos», la barra con el título «Historial» y la pestaña «Inicio» activa): los tres días («Hoy», «Ayer», «3 de diciembre») con su «Texto · Día» en «Título/Sección» antes de sus filas, las cuatro «Fila de historial» con los sucesos y las horas exactos y, al final, el «Esqueleto · Cargando más» (Tipo=Fila) sin texto · lint con 0 errores, 0 avisos y 0 problemas de estructura, y el criterio pasa entero.
- D10.2 (6/12/26): cada día va en su «stack» («Día · …») dentro de otro («Días · Historial»), para que las filas de días distintos no se mezclen; el esqueleto va fuera de ese «stack», al final del contenido, y no lleva nada debajo (la épica no nombra botón de «cargar más»).
- D10.2 (6/12/26): dudas: «Historial» sí es el último paso del recorrido 17 de `design/flujos.json` y sale en su sección de «03 · Pantallas», pero en `design/FLUJO.md` aparece en «Pantallas que no están en ningún recorrido» porque `vistas.py` deja el recorrido 17 entero fuera mientras le falten las pantallas de D10.4 a D10.6 · en OpenPencil el auto layout no descuenta el `itemSpacing` del ancho del hijo que se estira, así que entre el suceso y la hora hay 0 px en vez de 12 (como ya pasaba con la «Fila de historial» de D10.1): la hora no se sale de la fila, pero se ve pegada al suceso en las dos filas largas.

- D10.1 (6/12/26): cerrados los dos componentes que le faltaban a D10 en «01 · Componentes»: «Fila de historial» (una sola variante «Tipo=Fila», 358 × 64, con «Texto · Suceso» que se estira y «Texto · Hora» a la derecha, sin estirar) y «Contador» (una sola variante «Tipo=Número», 44 de alto, con «Texto · Valor» de 32 px y los botones «−» (U+2212) y «+» como instancias del «Botón» de D2, de 44 × 44) · lint con 0 errores, 0 avisos y 0 problemas de estructura, el criterio pasa entero y las pantallas de antes siguen iguales (comparadas nodo a nodo con el .fig anterior).
- D10.1 (6/12/26): dudas: el ancho y el alto del botón se ponen con `resize(ALTO_BOTON, ALTO_BOTON)` (en el API de Figma `width` y `height` son de solo lectura) y con el relleno lateral a 0, que es lo que hace que mida 44 × 44 en vez de más · en OpenPencil el auto layout no descuanta el `itemSpacing` del ancho del hijo que se estira, así que entre el suceso y la hora hay 0 px en vez de 12: es lo que hace ya la «Fila de persona» y el texto no se sale de la fila.
- D10.1 (6/12/26): el ancho de 32 px del «Texto · Valor» viene del brief y no hay constante para él · en las pantallas, la instancia se llamará «Fila de historial · <lo que pasó>» y «Contador · <la etiqueta>» · `make diseno-vistas` no cambia ni `design/vistas/` ni `design/FLUJO.md` (aquí no hay pantallas nuevas) y los recorridos 17 y 18 de `design/flujos.json` siguen pendientes hasta D10.2–D10.7.

- D9.7 (6/12/26): cerrados los recorridos 15 y 16: su sección propia en «03 · Pantallas» con las seis pantallas en el orden de los pasos, sus pasos con miniatura en `design/FLUJO.md` y en `design/flujo.html`, y `vistas.py --estricto D9` sale con 0 sin que ninguno salga en «Recorridos pendientes» · las doce pantallas de D9 exportadas y revisadas una a una: nada cortado, nada solapado, ningún hueco sin cambiar y los estados «Pagado» y «Pendiente» con icono y texto.
- D9.7 (6/12/26): dudas: la lista de imágenes del brief describe «Apuntar una deuda» con el importe vacío, la nota «Entradas del concierto» y el aviso azul, pero esa es la versión de «lo ve Bea»; la de Ana lleva «45,00 €», «Cena del sábado» y sin aviso, que es lo que decidió el principal (nota 2 de `tasks/D9-notas.md`) y lo que exige el criterio de D9.3 · en «Mis deudas» la tarjeta dice «Te deben 25,00 €» (no 45,00 €), también por decisión del principal (nota 1).
- D9.7 (6/12/26): en «Sin recorrido» sigue «Pagar desde el bote sin ser tesorero», que no es de D9 y no está en `design/flujos.json` · `design/ui.fig` no sale byte a byte igual entre dos `make diseno` seguidos (ya lo era antes de esta tarea).

- D9.6 (6/12/26): cerradas las tres pantallas («Pantalla · Apuntar una devolución» y «Pantalla · Devolución demasiado grande», de «Ventana · Formulario», y «Pantalla · Devolución por confirmar», de «Ventana · Detalle»), cada una con su «Contenido · …» en «04 · Contenidos» y la pestaña «Cuenta»; la ayuda «Quedan 20,00 €» va como texto aparte (el «Campo de importe» no tiene capa de ayuda) y en la pantalla del error ese texto no sale · lint con 0 errores, 0 avisos y 0 problemas de estructura, y el criterio pasa entero.
- D9.6 (6/12/26): con `make diseno-vistas` el recorrido 16 de `design/FLUJO.md` sale entero (le faltaban estas tres pantallas): `design/flujos.json` no se ha tocado, así que a D9.7 solo le queda revisar el texto de los pasos · el criterio del prompt traía «5 de december de 2026» corrupto; el de `tasks/D9.6-devoluciones.md` dice «5 de diciembre de 2026» y es el que pasa.
- D9.6 (6/12/26): `make check` falla por 12 ficheros sin formatear (los `SKILL.md` de `.opencode/skills/` y `ROADMAP.md`): ya estaban así y no los he tocado.

- D9.5 (6/12/26): cerradas las dos pantallas («Pantalla · Deuda» y «Pantalla · Deuda por aceptar»), cada una instancia de «Ventana · Detalle» con su «Contenido · …» en «04 · Contenidos» y la pestaña «Cuenta»; en «Deuda» la fila de la devolución usa la «Fila de gasto» con el «Texto · Detalle» tapado y el distintivo cambiado a «Pagado» (icono ✓ y texto) · lint con 0 errores, 0 avisos y 0 problemas de estructura, y el criterio pasa entero.
- D9.5 (6/12/26): dudas: el importe «25,00 €» y el apoyo «Quedan de 45,00 €» no cuadran entre sí, pero son los textos de la épica y no se tocan (`tasks/D9-notas.md`, punto 1) · «Deuda por aceptar» sale en «Pantallas que no están en ningún recorrido» de `design/FLUJO.md`: el recorrido 16 sigue incompleto (le faltan las pantallas de D9.6) y `design/flujos.json` no se toca.

- D9.4 (6/12/26): cerradas las tres pantallas («Pantalla · Contactos», «Pantalla · Nuevo contacto» y «Pantalla · No se puede borrar el contacto»), cada una instancia de su ventana («Detalle», «Formulario» y «Diálogo · Confirmar») con su «Contenido · …» en «04 · Contenidos»; las dos primeras con la pestaña «Cuenta» y el diálogo sin barra de pestañas, con el «Cancelar» y el «Texto de apoyo» tapados y el «Confirmar» renombrado a «Botón · Entendido» · lint con 0 errores, 0 avisos y 0 problemas de estructura, y el criterio pasa entero.
- D9.4 (6/12/26): dudas: el «Entendido» sale en rojo (tipo «Peligro» del «Botón · Confirmar» de la ventana), como ya pasaba en «No puedes dejar de ser admin» y en «No puedes salir con saldo» · la épica no dice cómo se borra un contacto, así que las filas no llevan botón de borrar (está en `tasks/D9-notas.md`, punto 3).
- D9.4 (6/12/26): las tres pantallas salen en «Pantallas que no están en ningún recorrido» de `design/FLUJO.md`: el recorrido 15 sigue incompleto (le falta la pantalla «Deuda» de D9.5) y `design/flujos.json` no se toca.

- D9.3 (6/12/26): cerradas las dos pantallas («Pantalla · Apuntar una deuda» y «Pantalla · Apuntar una deuda (lo ve Bea)»), cada una instancia de «Ventana · Formulario» con la pestaña «Cuenta» y su «Contenido · …» en «04 · Contenidos»; el ayudante nuevo es «selectorDeDosOpcionesEn» (el «Selector» de D2 con dos segmentos y el tercero tapado) · lint con 0 errores, 0 avisos y 0 problemas de estructura, y el criterio pasa entero.
- D9.3 (6/12/26): dudas: el espaciado del contenido hay que ponerlo en el hueco de la ventana, no en el componente (el hueco conserva su propio `itemSpacing` de 12 y `contenido()` no lo cambia): con 12 px el campo de la nota quedaba tapado por la barra de acciones · la «Fila de persona» de casilla marcada enseña su casilla, así que en la pantalla de Ana «Marta» sale con la casilla marcada y «Bea» y «Carlos» con la vacía.
- D9.3 (6/12/26): las dos pantallas salen en «Pantallas que no están en ningún recorrido» de `design/FLUJO.md`: los recorridos 15 y 16 siguen incompletos (les faltan las pantallas de D9.4 a D9.6).

- D9.2 (6/12/26): cerradas las dos pantallas («Pantalla · Mis deudas» y «Pantalla · Sin deudas»), cada una instancia de «Ventana · App» con la pestaña «Cuenta» y su «Contenido · …» en «04 · Contenidos»; los dos ayudantes nuevos son «filaDeDeudaEn» y «botonPequenoEn» · lint con 0 errores, 0 avisos y 0 problemas de estructura, y el criterio pasa entero.
- D9.2 (6/12/26): dudas: en la fila sin importe («Bea dice que le debes 20,00 €») hay que tapar el marco «Derecha · Fila» entero, no solo el distintivo: el distintivo tapado sigue dejando sus 116 px y el nombre se corta · las dos pantallas salen en «Pantallas que no están en ningún recorrido» de `design/FLUJO.md`: los recorridos 15 y 16 siguen incompletos (les faltan las pantallas de D9.3 a D9.6).

- D9.1 (6/12/26): cerrado el componente «Botón pequeño» en «01 · Componentes»: conjunto nuevo con las dos variantes «Tipo=Primario» (accent) y «Tipo=Peligro» (danger), de 44 px de alto, con el texto de 14 px (estilo «Etiqueta») en la capa «Texto · Botón», relleno lateral de 12, radio de 6 y el ejemplo «Botón» · lint con 0 errores, 0 avisos y 0 problemas de estructura, y las pantallas de antes sin cambios (comparadas nodo a nodo con el .fig anterior).
- D9.1 (6/12/26): dudas: el botón pequeño no lleva estados (Foco, Deshabilitado, Cargando) porque D9 solo necesita «Aceptar» y «Rechazar»; en las pantallas su capa se llamará «Botón · Aceptar» / «Botón · Rechazar» y su texto se cambia con `ponerTextoDeBoton`, que busca «Texto · Botón» · en la lámina el bloque nuevo va después del del «Botón» y empuja 300 px los de abajo.

- D8.6 (6/12/26): cerrada la pantalla «Pantalla · No puedes salir con saldo» (instancia de «Diálogo · Confirmar», con su «Contenido · No puedes salir con saldo» en «04 · Contenidos», el texto de apoyo tapado y solo el botón «Entendido») · los recorridos 11 y 13 salen enteros: sección propia en «03 · Pantallas» con sus pantallas en el orden de los pasos, pasos con miniatura en `design/FLUJO.md` y `design/flujo.html`, y las nueve pantallas de D8 exportadas en `design/vistas/pantallas/`.
- D8.6 (6/12/26): dudas: el «Entendido» sale en rojo (tipo «Peligro» del «Botón · Confirmar» de la ventana), como ya pasaba en «No puedes dejar de ser admin» · `vistas.py --estricto D8` sale con 0 y ni el 11 ni el 13 salen en «Recorridos pendientes» · lint con 0 errores, 0 avisos y 0 problemas de estructura.

- D8.5 (6/12/26): cerradas las dos pantallas («Pantalla · Devolver lo que sobra», de «Ventana · Formulario», y «Pantalla · Casa con saldos», de «Ventana · App»), cada una con su «Contenido · …» en «04 · Contenidos»; la ayuda «Tiene 12,57 € a favor» va como texto aparte debajo del «Campo de importe» (que no tiene capa de ayuda) y las seis filas de la casa van sin avatar · lint con 0 errores, 0 avisos y 0 problemas de estructura.
- D8.5 (6/12/26): dudas: el check de la pestaña del criterio busca `x.name === 'INSTANCE'` y eso no encuentra nada (ningún nodo se llama así): falla igual en «Saldos» (D8.4), así que es un error del criterio, y con `x.type === 'INSTANCE'` el criterio pasa entero · «Casa con saldos» ya sale en el recorrido 11 (primer paso), no en «Sin recorrido»: `design/flujos.json` lo cambió en 6ba752b.

- D8.4 (6/12/26): cerradas las dos pantallas («Pantalla · Saldos» y «Pantalla · Saldo de una persona»), cada una instancia de «Ventana · Detalle» con su «Contenido · …» en «04 · Contenidos»; el ayudante nuevo «filaDeSaldoEn» enseña el detalle solo en la fila de Bea · lint con 0 errores, 0 avisos y 0 problemas de estructura, y el criterio pasa entero.
- D8.4 (6/12/26): las dos salen en «Pantallas que no están en ningún recorrido» de `design/FLUJO.md`: `vistas.py` deja el recorrido 11 entero fuera mientras le falten las pantallas de D8.5 y D8.6, aunque en «03 · Pantallas» ya están en su sección.

- D8.3 (6/12/26): cerradas las dos pantallas («Pantalla · Poner dinero», de «Ventana · Formulario», y «Pantalla · Aportación por confirmar», de «Ventana · Detalle»), cada una con su «Contenido · …» en «04 · Contenidos»; el «Pendiente» con su reloj y los dos botones («Confirmar» primario y «Rechazar» de peligro) en una fila dentro del contenido · lint con 0 errores, 0 avisos y 0 problemas de estructura.
- D8.3 (6/12/26): el criterio corregido pasa entero: el «Información» del fallo anterior era el tipo del aviso, no un texto visible (el componente «Aviso» solo lleva icono y `Texto · Aviso`), así que el contenido no lo lleva · las dos salen en «Pantallas que no están en ningún recorrido» de `design/FLUJO.md` porque `vistas.py` deja el recorrido 11 entero fuera mientras le falten las pantallas de D8.4 a D8.6.

- D8.2 (6/12/26): cerradas las dos pantallas («Pantalla · Tu cuota», de «Ventana · App», y «Pantalla · Lo que me sobre», de «Ventana · Formulario»), cada una con su «Contenido · …» en «04 · Contenidos»; la de la cuota mide 564 px de alto, dentro de los 724 del hueco, y la otra 248 · lint con 0 errores, 0 avisos y 0 problemas de estructura, y el criterio pasa entero.
- D8.2 (6/12/26): las dos salen en el apartado «Pantallas que no están en ningún recorrido» de `design/FLUJO.md`: `vistas.py` deja el recorrido 11 entero fuera mientras le falten las pantallas de D8.3 a D8.6, aunque en «03 · Pantallas» ya están en su sección · el «azul» del brief (el botón «Poner dinero») es en el sistema el botón «Primario», con el acento (#0F766E).

- D8.1 (6/12/26): cerrado el componente «Opción» (el radio) en «01 · Componentes»: conjunto con las dos variantes «Estado=Marcada» y «Estado=Sin marcar», el círculo de 24 px con el punto de 10 px dentro y el texto «Descontarlo del mes siguiente» al lado · lint con 0 errores, 0 avisos y 0 problemas de estructura, y las pantallas de antes sin cambios.
- D8.1 (6/12/26): dudas: el círculo son 24 × 24 px, como la «Casilla», así que el área pulsable de 44 × 44 px que pide cdc-accesibilidad la tendrá que dar la fila (o la etiqueta) en el frontend, no el componente · el texto del componente no lleva ancho fijo, como pide el brief: quien lo use tiene que poner `layoutSizingHorizontal = 'FILL'` en la instancia y en el texto para que quepa «Que me lo devuelvan del bote a final de mes».

- D7.6 (6/12/26): el recorrido 9 sale entero: sección propia «9 · El mes: pagar, aplazar, eliminar y reservar» en «03 · Pantallas» con sus once pantallas en el orden de los pasos, sus once pasos con miniatura en `design/FLUJO.md` y en `design/flujo.html`, y las doce pantallas de D7 exportadas en `design/vistas/pantallas/` · `vistas.py --estricto D7` sale con 0 y el recorrido no sale en «Recorridos pendientes» · lint con 0 errores, 0 avisos y 0 problemas de estructura.
- D7.6 (6/12/26): «Pagar desde el bote sin ser tesorero» se queda en la sección «Sin recorrido» de «03 · Pantallas» y en el apartado «Pantallas que no están en ningún recorrido» de `design/FLUJO.md`: no está en `design/flujos.json`, que no se toca.
- D7.6 (6/12/26): dudas: el botón de peligro «Este y los siguientes» de «Eliminar el pago» se queda sin relleno (el texto ocupa 157 de los 159 px del botón, en vez de los 16 px de `ESPACIO_4`): no está cortado, pero roza los bordes · es de D7.3, que no se toca aquí · los «azul» del brief (el botón «Aplazar» y el aviso de «Usar en una emergencia») son en el sistema el botón primario y el aviso de información, que usan el acento (#0F766E).

- D7.5 (6/12/26): cerradas las tres pantallas («Reservas», «Apartar dinero» y «Usar en una emergencia»), cada una instancia de su ventana con su «Contenido · …» en «04 · Contenidos»; el «Por reponer: 50,00 €» va en `pending` dentro de la pila «Filas · Reservas», entre la fila del IBI y la del seguro, y las tres salen en el recorrido 9 de `design/FLUJO.md` · lint con 0 errores, 0 avisos y 0 problemas de estructura.
- D7.5 (6/12/26): dudas: los importes de los dos «Campo de importe» salen en gris porque `campoImporteEn` usa el estado «Vacío» (el brief no pide `estado: 'Lleno'`), como en D6.3 · la ayuda «Libre en el bote: 162,40 €» va como texto aparte porque el componente «Campo de importe» no tiene capa de ayuda.

- D7.4 (6/12/26): cerradas las cuatro pantallas («¿De dónde ha salido el dinero?», «Pagado entre varios», «Ha sobrado» y «Pagar desde el bote sin ser tesorero»), cada una instancia de su ventana con su «Contenido · …» en «04 · Contenidos»; el «Selector» de D2 con dos opciones («Del bote» y «De alguien»), el tercero tapado y el resaltado movido a la elegida · lint con 0 errores, 0 avisos y 0 problemas de estructura.
- D7.4 (6/12/26): dudas: «Pagar desde el bote sin ser tesorero» no sale en ningún recorrido de `design/flujos.json` (los decide el principal) y las cuatro quedan en «sin recorrido» de `design/FLUJO.md` porque el recorrido 9 sigue pendiente (le faltan las pantallas de D7.5).

- D7.3 (6/12/26): cerradas las cuatro pantallas del recorrido 9 («Qué hacemos con este pago», «Marcar como pagado», «Aplazar el pago» y «Eliminar el pago»), cada una instancia de su ventana con su «Contenido · …» en «04 · Contenidos»; en los dos diálogos el «Confirmar» de la tarjeta pasa a «Aplazar» (Primario) y a «Este y los siguientes» (Peligro), y el «Solo este mes» (Secundario) va dentro del hueco · lint con 0 errores, 0 avisos y 0 problemas de estructura.
- D7.3 (6/12/26): dudas: el botón de «Solo este mes» usa `filaDeBotones` (que trae el ancho del formulario, 358) y hay que ajustarlo al del diálogo (326), o se saldría de la tarjeta · las cuatro pantallas salen en «sin recorrido» de `design/FLUJO.md` porque el recorrido 9 sigue pendiente (le faltan las pantallas de D7.4 y D7.5) y `vistas.py` deja el recorrido entero fuera mientras le falte una.

- D7.2 (6/12/26): cerrada la pantalla «Pantalla · Este mes» (instancia de «Ventana · App», pestaña «Pagos» y casa «Piso Gràcia») con su «Contenido · Este mes» en «04 · Contenidos»: cabecera con las dos flechas y «diciembre de 2026», las tres tesoras en una fila y las tres secciones con sus seis filas · lint con 0 errores, 0 avisos y 0 problemas de estructura.
- D7.2 (6/12/26): dudas: el contenido mide 676 px de alto y el hueco ofrece 692 (724 − sus 32 de relleno), así que con `itemSpacing = ESPACIO_2` entra entero y sobran 16 px; el brief lo calculaba en 736 px · «Este mes» sale en «sin recorrido» de `design/FLUJO.md` porque el recorrido 9 sigue pendiente (le faltan las pantallas de D7.3 a D7.5) y `vistas.py` deja el recorrido entero fuera mientras le falte una.

- D7.1 (6/12/26): el «Distintivo de estado» gana «Aplazado» (flecha) y «No se paga» (cruz, neutro) —cinco variantes— y la «Tarjeta de importe» gana el eje «Tamaño»: las tres «Pequeño» miden 114 px con el importe en 16 px · criterio en verde y lint con 0 errores, 0 avisos y 0 problemas de estructura.
- D7.1 (6/12/26): dudas: la tarjeta pequeña mide 88 px de alto, no los 64 que dice el brief: con las tres capas que pide (Etiqueta, Importe y Apoyo) no cabe en 64 · además, el «chevronRight» y el «close» de `00-lib.js` salían torcidos (el giro de OpenPencil es sobre la esquina, como el ✓) y se han redibujado con `trazoGirado`: solo los usan los dos distintivos nuevos.

- F6 (6/12/26): cada pantalla con su pestaña activa («Cuenta», «Gastos» o «Inicio»), el contenido de las ventanas App, Detalle y Formulario arriba (los dos vacíos, centrados) y la casa «Piso Gràcia» en «Casa», «Te han añadido», «Gastos» y «Sin gastos» · el icono ✓ de `00-lib.js` sale ya como un ✓ (dos trazos, con el giro de OpenPencil, que es sobre la esquina) y el nombre de las filas de persona va pegado al avatar.
- F6 (6/12/26): dudas: OpenPencil solo guarda como cambio lo que de verdad cambia, así que el hueco se pone primero en el valor contrario y luego en el bueno (si no, al recargar el hueco volvía a quedar centrado) · las muestras de las ventanas base se quedan como estaban, con su contenido centrado · «Miembros (lo ve Carlos)» y «Mi rol (lo ve Bea)» no llevan pestaña: les sale «Inicio», que es la suya.

- F4 (6/12/26): las tres pantallas nuevas («Miembros (lo ve Carlos)», «Mi rol (lo ve Bea)» y «No puedes dejar de ser admin») y el cambio de «Miembros»: Bea sale «Admin» con su baja debajo y sin botón, y solo ella tiene el «Seguir siendo admin» · lint con 0 errores, 0 avisos y 0 problemas de estructura.
- F4 (6/12/26): dudas: la baja de admin es un texto de 14 px en la línea de la fila y no el distintivo «Pendiente» de antes, porque dentro de una instancia OpenPencil no deja ajustar el ancho del texto y el distintivo se salía de la tarjeta · el «Entendido» del diálogo sale en rojo, porque es el botón «Confirmar» de la ventana y el brief no dice de qué tipo es.

- D6.6 (6/12/26): los tres recorridos de D6 salen enteros: «7 · Me añaden a una casa», «8 · Añadir un gasto» y «10 · Cambiar un gasto» tienen su sección en «03 · Pantallas» (con las pantallas en el orden de los pasos) y sus pasos con miniatura en `design/FLUJO.md` y `design/flujo.html`; `vistas.py --estricto D6` sale con 0 · lint con 0 errores, 0 avisos y 0 problemas de estructura.
- D6.6 (6/12/26): las catorce pantallas de D6 están exportadas en `design/vistas/pantallas/`; los estados («Previsto», «Pagado», «Aceptado», «Por aceptar») llevan icono y texto, y también la casilla marcada y la sin marcar.
- D6.6 (6/12/26): dudas: en «Nuevo gasto» el desplegable de periodo va **cerrado** (con «Cada año»), no abierto con sus cinco opciones como pedía la lista del brief: es lo que decidió D6.3, porque abierto el formulario no cabía en los 390 × 844 · en «Editar gasto» la fila de «Responsables» queda pegada a la barra de acciones (sin el margen de 88 px que D6.3 sí puso) · el icono «check» de `00-lib.js` sale como un gancho y no como un ✓, y lo usan los distintivos «Pagado»/«Aceptado» y la casilla marcada.

- D6.5 (6/12/26): las cuatro pantallas del recorrido 10 («Gasto», «Editar gasto», «Dejar el gasto» y «Gasto pagado»), cada una instancia de su ventana con su «Contenido · …» en «04 · Contenidos», y el recorrido 10 ya sale entero en `design/FLUJO.md` · lint con 0 errores y 0 avisos.
- D6.5 (6/12/26): las filas de responsable pierden su distintivo «Pendiente» (aquí lo pendiente es el mes, no la persona); el «Texto · Apoyo» de la tarjeta del diálogo se esconde y su «Confirmar» pasa a decir «Dejarlo».
- D6.5 (6/12/26): dudas: el aviso de «Editar gasto» va arriba (como dicen el contrato y la revisión) aunque la lista de verificación del brief lo describe «abajo del todo» · los importes salen en gris porque `campoImporteEn` usa el estado «Vacío» (como en D6.3) · la pestaña activa es «Inicio» y el contenido va centrado: eso es de F6.

- D6.4 (6/12/26): las cuatro pantallas del final del recorrido 8 («Responsables del gasto», «Gasto por aceptar», «Te toca aceptar» y «Rechazar el gasto»), cada una instancia de su ventana con su «Contenido · …» en «04 · Contenidos» · lint con 0 errores y 0 avisos.
- D6.4 (6/12/26): los distintivos de «Gasto por aceptar» se cambian con `swapComponent` (de «Pendiente» a «Pagado») y luego se les cambia el texto; el «Texto · Apoyo» de la tarjeta del diálogo se esconde, para que el mensaje no salga dos veces.
- D6.4 (6/12/26): dudas: el «Texto · Detalle» de las filas de persona («@ana») se queda en el componente, pero escondido; el «Interruptor» va en «No» (el knob a la izquierda) y los dos botones de cada fila se reparten el ancho del hueco.

- D6.3 (6/12/26): las tres pantallas del formulario de «Nuevo gasto» (fija, variable y puntual), cada una instancia de «Ventana · Formulario» con su «Contenido · …» en «04 · Contenidos» y el título «Nuevo gasto» en las tres · lint con 0 errores y 0 avisos.
- D6.3 (6/12/26): dudas: el desplegable de periodo va cerrado (como dice el brief) y la variante cerrada del «Selector de opciones» no tiene segmentos, así que sus cinco textos («Cada dos meses»…) no salen en la pantalla: están en el componente · los importes salen en gris, porque `campoImporteEn` usa el estado «Vacío» (el brief no pone `estado: 'Lleno'`).
- D6.3 (6/12/26): el hueco de la ventana centra el contenido y su relleno es de 16 px, así que en estas tres pantallas le he puesto el margen de 88 px de la barra de acciones: sin él, la fila de «Responsables» del formulario variable quedaba detrás de la barra.

- D6.2 (6/12/26): las tres pantallas («Te han añadido», «Gastos» y «Sin gastos»), cada una instancia de «Ventana · App» con su «Contenido · …» en «04 · Contenidos»; pestañas «Gastos» activas en las dos de gastos · lint con 0 errores y 0 avisos.
- D6.2 (6/12/26): dudas: el avatar de «Piso Gràcia» lleva «P» (las iniciales son mías) y la barra superior dice «Mi casa», porque el brief no da textos de ventana · «Gastos» y «Sin gastos» salen aún como pantallas sueltas: el recorrido 8 está a medias hasta D6.6.

- D6.1 (6/12/26): los cinco conjuntos nuevos en «01 · Componentes» (Casilla, Fila de persona, Fila de gasto, Fila de mes y Selector de opciones), cada uno con sus variantes y su muestra · lint con 0 errores y 0 avisos.
- D6.1 (6/12/26): dudas: en «Fila de gasto» el distintivo va en un marco `Derecha · Fila` (como en «Fila de persona»), debajo del importe, porque al lado la fila de «Netflix» se salía de ancho · el texto de ejemplo de «Texto · Opción» es «Opción» y el de «Texto · Estado» es «Tú», porque el brief no da ninguno.

- F3 (6/12/26): «03 · Pantallas» agrupada por recorrido: 11 secciones (una por recorrido, en el orden de `design/flujos.json`), con sus pasos de izquierda a derecha y debajo el texto del paso; las pantallas repetidas son copias con `clone()` y las que aún no existen se saltan · lint con 0 errores y 0 avisos.
- F3 (6/12/26): dudas: en «Sin recorrido» quedan las cinco pantallas de muestra de D3, porque no salen en ningún recorrido · `vistas.py` sigue contando «Miembro», «Salir de la casa» y «No puedes salir» como sueltas: mira solo los recorridos completos, y el 13 aún no lo está.

- F2 (6/12/26): la «Tarjeta» de «Ventana · Acceso» llena el alto que queda (724 px, siempre en y=96) y su contenido va arriba, con lo que sobra vacío abajo: las cuatro pantallas de acceso miden igual · el diálogo y las demás ventanas sin tocar · lint con 0 errores y 0 avisos.
- F2 (6/12/26): en «Registro con errores» el contenido (696 px) es 4 px más alto que la caja interior de la tarjeta (692 px): no se corta nada, pero el relleno de abajo de la tarjeta queda en 12 px en vez de 16 en esa pantalla.

- D5 (6/12/26): cerradas las 10 pantallas de casas y miembros (Mis casas, Sin casas, Crear una casa, Casa, Miembros, Añadir a alguien, Añadir: no existe, Miembro, Salir de la casa y No puedes salir), cada una instancia de su ventana con el hueco cambiado por su «Contenido · …» en «04 · Contenidos» · lint con 0 errores y 0 avisos.
- D5 (6/12/26): el selector de rol va cerrado con «Editor» en la ficha de «Miembro» (el rol que lleva Bea en «Miembros») y abierto con «Miembro · Editor · Admin» en «Añadir a alguien».
- D5 (6/12/26): dudas: los datos de ejemplo («Mi casa», «Casa del pueblo», «5 personas», «@ana»…) son míos · el brief pone a Bea como «Editor», pero el servidor dice que hasta que no vence la baja sigue siendo admin · `vistas.py` sigue sin exportar estas miniaturas (su `find` corta a 100 nodos) y las he exportado a mano para mirarlas.

- F1 (5/12/26): el contenido de toda pantalla con `Ventana · Formulario` deja 88 px libres abajo (`MARGEN_FORMULARIO = ALTO_BARRA_ACCIONES + ESPACIO_4`), aplicado en `pantalla()` antes de cambiar el hueco · lint con 0 errores y 0 avisos.
- F1 (5/12/26): el «Contenido · Muestra» de las pantallas de muestra de D3 es el mismo para las cinco ventanas, así que también lleva el margen: las tarjetas de «Muestra de Ventana · Acceso» y «Muestra de Diálogo · Confirmar» salen 72 px más altas y cambian sus PNG.
- F1 (5/12/26): dudas: el hueco de la ventana es una instancia con su propio relleno de 16 px, así que el margen queda en el componente de contenido y no se ve en la pantalla · `vistas.py` sigue sin exportar «Cambiar la contraseña» (su `find` corta a 100 nodos) y la he exportado a mano para mirarla.
- D4 (5/12/26): corregidas las pantallas de la cuenta: el «Tu id: …» y el botón «Copiar» van dentro de la tarjeta (con la «Tarjeta · Contenido» de D3, que tiene ranura), las pantallas se quedan a la derecha de las de muestra y las 10 miniaturas de D3 vuelven al repo · lint con 0 errores y 0 avisos.
- D4 (5/12/26): queda que el principal añada `--name`, `PREFIJO` (o `--limit`, `500`) al `openpencil find` de `design/build/vistas.py` (línea 31): corta a 100 nodos y con 16 pantallas solo exporta 13; ese fichero me está denegado.
- D4 (5/12/26): dudas: el distintivo de «Archivo de recuperación» es «Sin descargar» (el «Descargado el 05/12/2026» del brief no cabe en la fila y ensancha la pantalla) · los datos de ejemplo (Ana, 34, 1.800,00 € al mes, el uuid y el enlace) son míos.
- D3 (5/12/26): cerradas las cinco ventanas base en «02 · Ventanas» (Acceso, App, Detalle, Formulario y Diálogo), cada una con su hueco, y las pantallas de muestra que enseñan a cambiarlo; Detalle y Formulario llevan dentro la instancia de su base · lint con 0 errores y 0 avisos.
- D3 (5/12/26): la «Tarjeta» de D2 queda intacta (320×84, sin ranura): el hueco va en componentes propios de D3 («Tarjeta · Contenido» y «Tarjeta · Diálogo», esta con los botones dentro de la tarjeta, detrás de la ranura) · la barra de acciones del formulario va sobre las pestañas (y=708) y las pestañas se ven.
- D3 (5/12/26): dudas: los textos de ejemplo («Gastos de la casa», «Texto de apoyo», «¿Borrar «Arena de los gatos»?») son míos y los decide el principal, y las pantallas de muestra no salen en ningún recorrido de `design/flujos.json` (los decide él).
- D2 (5/12/26): cerrados los 17 componentes compartidos en la página «01 · Componentes», cada uno con sus variantes como conjunto de verdad, y `COMP` + `variante()` para que las ventanas los usen como instancias · el lint del prototipo da 0 errores y 0 avisos · quedan D3 (ventanas) y que el principal decida los textos de ejemplo que he puesto (el «MG» del avatar, «Alquiler», «Mi casa», «Texto de apoyo», «Valor»…).
- D1 (5/12/26): fundamentos del prototipo cerrados: 21 variables de color en modo claro y oscuro, 8 de espacio, 4 de radio y 8 estilos de texto; página «00 · Fundamentos» y lint sin errores ni avisos · arreglado un fallo de `build.sh`: concatenaba el comprobador `estructura.js` y el `.fig` salía vacío · queda: D2 (componentes) y decidir los textos de ejemplo de los estilos.
- W1 (5/12/26): atado el requisito de la cabecera `Authorization`: tests que comprueban `Bearer <token>` con token guardado y que con `auth: false` no se manda · 17 tests verdes contra el servidor real · siguiente: W2 (cuenta, login y sesiones).
- W1 (5/12/26): corrección de `parseEuros`: los formatos ambiguos (varias comas o varios puntos) ahora dan `null` en vez de un importe inventado · se añade su test; 15 tests verdes contra el servidor real · siguiente: W2 (cuenta, login y sesiones).
- W1 (5/12/26): núcleo base cerrado (cliente HTTP, ApiError, token, dinero, periodos) con 14 tests verdes contra el servidor real · duda: `parseEuros` acepta "1.234,56" (punto de millares) y rechaza "1,234"; "1.234" suelto se trata como tres decimales y se rechaza · siguiente: W2 (cuenta, login y sesiones).
