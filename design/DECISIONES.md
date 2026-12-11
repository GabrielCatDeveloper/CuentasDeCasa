# Decisiones del diseño

Una línea por decisión: fecha, tema, la opción elegida y por qué. Lo descartado también se apunta.

| Fecha | Tema | Elegida | Por qué |
|---|---|---|---|
| 05/12/2026 | Herramienta del prototipo | **OpenPencil**, generado desde código | Decisión de la persona responsable. Generado, se puede revisar en un diff y rehacer entero |
| 05/12/2026 | Estructura | **Componentes compartidos + ventanas base con hueco de contenido** | Decisión de la persona responsable: componentes que se comparten y ventanas que son la base de otras. Un cambio en la base llega a todas las pantallas |
| 05/12/2026 | Tamaño | **Móvil primero (390 × 844)** | Se apunta en el momento (al pagar, al comprar); el escritorio llega después |
| 05/12/2026 | Modo por defecto | **Claro, con oscuro completo** | Es una app de casa, de día; el oscuro tiene su propia paleta auditada, no es una inversión |
| 05/12/2026 | Acento | **Verde azulado** (`#0F766E` en claro, `#2DD4BF` en oscuro) | Se lee como hogar y como dinero en orden sin ser el verde de «pagado»; `#0F766E` da 5,4:1 sobre blanco |
| 05/12/2026 | Estados del dinero | **Pagado, parcial y pendiente con icono + texto + color** | Nada solo por color (SC 1.4.1) |
| 05/12/2026 | Barra de acciones del formulario | **Marco propio de `Ventana · Formulario`**, no un componente de D2 | Es armazón de la ventana, como la barra de pestañas lo es de la app: solo existe ahí. La regla «todo con instancias» vale para el contenido de las pantallas |
| 05/12/2026 | Contenido de un formulario | **Margen inferior de 72 + 16 px** en el contenido de toda pantalla con `Ventana · Formulario` | La barra de acciones va fija encima de las pestañas (y 708–780) y taparía el final de un contenido largo |
| 06/12/2026 | Tamaño de las pantallas | **La tarjeta del acceso mide siempre lo mismo** (F2) | La persona responsable: «las pantallas bailan». Al pasar de una a otra nada se mueve |
| 06/12/2026 | Orden del prototipo | **Pantallas agrupadas por recorrido, numerados** (F3, `flujos.json`) | La persona responsable fijó los recorridos: 1 registro, 2 entrar, 3 contraseña, 4 recuperar con el archivo, 5 crear casa, 6 añadir a alguien, 7 me añaden, 8 añadir gasto, 9 el mes y pagar, 10 cambiar un gasto |
| 06/12/2026 | Gastos | **Fijo · Variable (con rango y margen) · Puntual**, con responsables que aceptan | Decisión de la persona responsable; el reparto asignado queda dentro de «Responsables» |
| 09/12/2026 | Contraseñas | **Se repite al ponerla nueva, se puede ver con un ojo y no se borra al fallar** (D11) | La persona responsable, al revisar el prototipo: para comprobarla y corregir una errata sin volver a escribirla |
| 09/12/2026 | Avisos de error del acceso | **Abajo del todo de la tarjeta** (D11) | La persona responsable: «para que no baile la interfaz». Al salir el aviso, los campos no se mueven |
| 09/12/2026 | Recuperar con el archivo | **Se elige el archivo**; la app lee de él el usuario y el código (D11, N11) | La persona responsable: el usuario y el código ya están en el archivo |
| 09/12/2026 | Añadir en una lista | **Botón «+» flotante abajo a la derecha** en «Mis casas» (D11) | Preferencia de la persona responsable. El estado vacío sigue con su botón. En «Miembros» lo cambia la del 11/12/2026 |
| 11/12/2026 | Añadir a alguien a la casa | **Lápiz arriba a la derecha en «Miembros»** que abre «Editar la casa» (nombre, reparto y «Añadir a alguien»); antes era el «+» flotante | La persona responsable: añadir es editar el grupo, y de paso se puede cambiar la casa. Pasa poco, así que cuesta un toque más y no importa. Cambiar el rol o quitar a alguien sigue en su ficha. Solo lo ven los admins |
| 09/12/2026 | La tarjeta de la casa | **«Aún tienes que poner en el bote»** en lugar de «Este mes debes»; «Estás al día» si no queda nada (D11) | La persona responsable: lo que importa es lo que queda por poner, no el mes |
| 09/12/2026 | Plan de pagos y precios por temporada | **Se dibujan para validarlos**; el servidor aún no los tiene (D11) | Ideas de la persona responsable: un admin parte en plazos lo que alguien debe; un variable puede tener franjas de meses |
| 09/12/2026 | Avisos por Telegram | **Descartados de momento**: a la página «05 · Descartado», no se desarrollan (D11) | La persona responsable: «de momento no la quiero en desarrollo». El servidor y el núcleo ya los tienen y no se tocan |
| 11/12/2026 | Los ingresos y «Cada uno ve solo lo suyo» | **Los ingresos no los ve nadie, ni los admins**: solo la app los usa para el reparto. Fuera la fila «Ingresos» de la ficha de un miembro; en «Editar la casa», el interruptor **«Cada uno ve solo lo suyo»** (encendido con reparto por ingresos) | La persona responsable: «que solo la app vea esa información para calcular los precios de forma equitativa» y que ver lo que paga el resto sea opcional al configurar la casa. Lo que paga cada uno delata los ingresos con una regla de tres. |
