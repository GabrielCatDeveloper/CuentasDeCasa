# Estado de CuentasDeCasa (WebApp)

El prototipo pantalla a pantalla: [design/FLUJO.md](design/FLUJO.md) (con miniaturas) o, para
recorrerlo con las flechas, `design/flujo.html` en el navegador.

<!-- estado:inicio — lo genera `make estado-escribir`; no lo edites a mano -->

_Actualizado: 5/12/26, 19:47_

**Tareas:** 1 de 10 hechas (10 %).
**Ahora:** D1 — Prototipo en OpenPencil: fundamentos (variables de color claro y oscuro, espaciado, radios y textos) (en_curso, paso ejecutar).

### Etapas

| Etapa | Progreso | |
|---|---|---|
| Etapa 1 — Núcleo de lo que ya hay en el servidor | `███░░░░░░░` | 1/4 |
| Etapa 2 — Núcleo de lo que va llegando al servidor | `░░░░░░░░░░` | 0/4 |
| Etapa 3 — Prototipo en OpenPencil (en paralelo con el núcleo) | `░░░░░░░░░░` | 0/8 |
| Etapa 4 — Frontend definitivo | `░░░░░░░░░░` | 0/1 |

### Cola

- D2 — Prototipo: componentes compartidos con sus variantes y estados _(depende de D1)_
- D3 — Prototipo: ventanas base con hueco de contenido, unas sobre otras _(depende de D2)_
- D4 — Prototipo: pantallas de la cuenta (acceso, registro, recuperar, perfil) _(depende de D3)_
- D5 — Prototipo: pantallas de casas y miembros _(depende de D4)_
- D6 — Prototipo: pantallas del catálogo de gastos y su reparto _(depende de D5)_
- W2 — Núcleo de la cuenta: registro, login, perfil, contraseña, sesiones y recuperar la cuenta _(depende de W1)_
- W3 — Núcleo de casas y miembros: roles, tesorero, bajas de admin a 24 h y salir de una casa _(depende de W2)_
- W4 — Núcleo de gastos: catálogo de la casa y reparto asignado _(depende de W3)_

### Últimos commits

- `5ed4a0c` Prototipo en OpenPencil (D1–D6) con miniaturas y recorridos; «1.234» son euros
- `b50730e` feat(W1): Base del núcleo: cliente HTTP, ApiError, almacén del token, dinero, periodos y helpers de tests
- `8b0f91e` WebApp: núcleo en TypeScript puro, entorno de tests contra el servidor y bucle

<!-- estado:fin -->

## Te toca a ti (la persona responsable)

<!-- Lo mantiene Claude. Cuando se resuelve un punto, se borra de aquí y la decisión va a ROADMAP.md. -->

- **Prototipo:** cuando estén D4–D6, abrir `design/ui.fig` en OpenPencil y validarlo.

## Notas de sesión

<!-- MiniMax (Flash): al acabar cada tarea, añade arriba del todo, como mucho 3 líneas:
     «- <ID> (<fecha>): qué has cerrado · qué queda o qué dudas tienes». Sin repetir el brief. -->

- D1 (5/12/26): fundamentos del prototipo cerrados: 21 variables de color en modo claro y oscuro, 8 de espacio, 4 de radio y 8 estilos de texto; página «00 · Fundamentos» y lint sin errores ni avisos · arreglado un fallo de `build.sh`: concatenaba el comprobador `estructura.js` y el `.fig` salía vacío · queda: D2 (componentes) y decidir los textos de ejemplo de los estilos.
- W1 (5/12/26): atado el requisito de la cabecera `Authorization`: tests que comprueban `Bearer <token>` con token guardado y que con `auth: false` no se manda · 17 tests verdes contra el servidor real · siguiente: W2 (cuenta, login y sesiones).
- W1 (5/12/26): corrección de `parseEuros`: los formatos ambiguos (varias comas o varios puntos) ahora dan `null` en vez de un importe inventado · se añade su test; 15 tests verdes contra el servidor real · siguiente: W2 (cuenta, login y sesiones).
- W1 (5/12/26): núcleo base cerrado (cliente HTTP, ApiError, token, dinero, periodos) con 14 tests verdes contra el servidor real · duda: `parseEuros` acepta "1.234,56" (punto de millares) y rechaza "1,234"; "1.234" suelto se trata como tres decimales y se rechaza · siguiente: W2 (cuenta, login y sesiones).
