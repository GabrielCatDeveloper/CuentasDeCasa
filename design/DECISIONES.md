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
