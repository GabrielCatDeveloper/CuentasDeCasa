# Estado de CuentasDeCasa (WebApp)

<!-- estado:inicio — lo genera `make estado-escribir`; no lo edites a mano -->

_Actualizado: 5/12/26, 19:35_

**Tareas:** 0 de 4 hechas (0 %).
**Ahora:** W1 — Base del núcleo: cliente HTTP, ApiError, almacén del token, dinero, periodos y helpers de tests (en_curso, paso ejecutar).

### Etapas

| Etapa | Progreso | |
|---|---|---|
| Etapa 1 — Núcleo de lo que ya hay en el servidor | `░░░░░░░░░░` | 0/4 |
| Etapa 2 — Núcleo de lo que va llegando al servidor | `░░░░░░░░░░` | 0/4 |
| Etapa 3 — Prototipo | `░░░░░░░░░░` | 0/2 |
| Etapa 4 — Frontend definitivo | `░░░░░░░░░░` | 0/1 |

### Cola

- W2 — Núcleo de la cuenta: registro, login, perfil, contraseña, sesiones y recuperar la cuenta _(depende de W1)_
- W3 — Núcleo de casas y miembros: roles, tesorero, bajas de admin a 24 h y salir de una casa _(depende de W2)_
- W4 — Núcleo de gastos: catálogo de la casa y reparto asignado _(depende de W3)_

### Últimos commits

- `8b0f91e` WebApp: núcleo en TypeScript puro, entorno de tests contra el servidor y bucle

<!-- estado:fin -->

## Te toca a ti (la persona responsable)

<!-- Lo mantiene Claude. Cuando se resuelve un punto, se borra de aquí y la decisión va a ROADMAP.md. -->

- **Prototipo:** con qué se hace (no corre prisa: primero el núcleo).

## Notas de sesión

<!-- MiniMax (Flash): al acabar cada tarea, añade arriba del todo, como mucho 3 líneas:
     «- <ID> (<fecha>): qué has cerrado · qué queda o qué dudas tienes». Sin repetir el brief. -->

- W1 (5/12/26): atado el requisito de la cabecera `Authorization`: tests que comprueban `Bearer <token>` con token guardado y que con `auth: false` no se manda · 17 tests verdes contra el servidor real · siguiente: W2 (cuenta, login y sesiones).
- W1 (5/12/26): corrección de `parseEuros`: los formatos ambiguos (varias comas o varios puntos) ahora dan `null` en vez de un importe inventado · se añade su test; 15 tests verdes contra el servidor real · siguiente: W2 (cuenta, login y sesiones).
- W1 (5/12/26): núcleo base cerrado (cliente HTTP, ApiError, token, dinero, periodos) con 14 tests verdes contra el servidor real · duda: `parseEuros` acepta "1.234,56" (punto de millares) y rechaza "1,234"; "1.234" suelto se trata como tres decimales y se rechaza · siguiente: W2 (cuenta, login y sesiones).
