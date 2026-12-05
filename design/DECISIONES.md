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
