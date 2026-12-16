# Fases · Publicar por etapas

Lo decide la persona responsable (14/12/2026):

- **primero la casa, luego Mis gastos, y lo último lo demás**;
- **cada fase se puede publicar sola**.

El detalle técnico de las fases 3 a 7 está en `tasks/E-diseno.md`. Lo de las fases 1 y 2 ya está en
la cola.

## Lo que vale para todas las fases

- **Una fase se publica cuando está entera**:
  - en es, ca y en;
  - con los textos legales al día;
  - con su prueba de punta a punta pasando;
  - usada unos días por la persona responsable en sus dispositivos.
- **Ninguna fase rompe lo anterior.** Los datos son libros de eventos que solo crecen: una versión
  nueva lee todo lo viejo tal cual, sin migraciones.
- **Gente con versiones distintas en la misma casa** (alguien no ha actualizado):
  - Un evento de un tipo que su versión no conoce **se guarda pero no cuenta**. Ya es así:
    `unknown_kind`.
  - Al actualizar, se vuelve a plegar y cuenta.
  - Mientras tanto, la app le dice **«Hay cambios de una versión más nueva: actualiza la app para
    verlos»**. Esto falta: va en la fase 1, en UI5 (actualizar la app) o en su épica de arreglos.
- **Si una versión cambia cómo se calculan las cuentas** (un arreglo en cargos, repartos, saldos o
  pagos), se publica como **actualización necesaria**: sube `CORE_PROTOCOL` marcado de cuentas y
  lleva `required: true` en su `version.json` (C1).
- **Cada dato nuevo que la app guarde o envíe obliga a revisar los textos legales** antes de
  publicar. Por ejemplo, las fotos en la fase 3. Ver `legal/README.md`.

## Fase 1 · Casas (la beta cerrada)

**Qué tiene**: todo lo de la casa.

- gastos, el mes, responsables y reparto;
- saldos, cuota, aportaciones, devoluciones y reservas;
- la cuenta personal: contactos y deudas;
- varios dispositivos e invitaciones;
- instalable y sin conexión;
- **sincronizar en la misma red sin popdata**.

| épica | estado |
|---|---|
| UI2 | hecha |
| D13 (repaso de UX del prototipo) | en marcha |
| UIX (la app al día con D13) | en cola |
| **C1 (preparado para crecer)**: lo que venga de versiones nuevas se guarda y no se pierde; cada dispositivo dice su versión; libros de ejemplo congelados | hecha |
| **C2 (solo se descarta lo que se sabe)**: lo que no se entiende solo se borra si la app ha comprobado que está al día; los límites no borran, guardar y releer sin perder | en cola |
| **C3 y C4 (sin límite)**: lo que no se entiende se guarda sin límite y la app avisa «Tienes N cambios por ver» | en cola |
| **C5 (ante la duda, no se borra)**: un fallo al saber si hay actualización no pierde datos; descartar es apartar 90 días | en cola |
| **C6 (la hora puede estar mal)**: una hora mal puesta (BIOS, cambios a mano) no descuadra las cuentas ni se salta plazos; aviso de hora mal | en cola |
| UI3 (saldos, cuota, cuenta personal) | en cola |
| **C7 (el contacto que ya usa la app)**: vincular un contacto con una persona de tus casas; su nombre queda como apodo privado y sus deudas abiertas pasan como propuestas | en cola |
| **C8 (estamos en paz con otra cosa y los tratos)**: saldar una deuda con un favor en vez de dinero, y negociar cómo se paga (de una vez o en partes) con propuestas y contrapropuestas | en cola |
| UI4 (otro dispositivo, invitaciones, sincronizar) | en cola |
| UI5 (instalable y sin conexión) | en cola |
| UI6 (sincronizar en la red local, por QR) | en cola |

**Antes de publicar**:

- **C1 a C6 tienen que estar**: la primera versión publicada es la «vieja» que recibirá datos de todas las demás (ver «Crecer sin rehacer» en `E-diseno.md`).
- **UI6 tiene que estar**: los términos ya prometen la sincronización en red local, con un
  `[[PENDIENTE`.
- popdata desplegado en España con su STUN propio (3478/udp).
- Los datos de la persona responsable en los textos legales.
- La revisión del abogado, si se hace antes de la beta.

## Fase 2 · Tickets

**Qué tiene**: leer un ticket en foto o PDF, en el dispositivo; repartir cada producto en una casa;
la app recuerda los nombres de los productos.

| épica | estado |
|---|---|
| L8 (núcleo de los tickets) | en cola |
| UI7 (leer tickets) | en cola |

**Antes de publicar**: los textos legales dicen que el ticket **se lee en el dispositivo** y no se
envía a nadie. Lo que se comparte con la casa son los productos apuntados, no la foto.

## Fase 3 · Mis gastos

**Qué tiene**:

- los gastos de cada persona sola: fijos, variables y puntuales;
- los tickets también a «Mis gastos»;
- **las fotos de los justificantes**: WebP, como mucho 1080p y sin ubicación, con validar y borrar;
- **la navegación nueva** (Mis gastos y las casas), pensada para que luego quepan planes y
  comunidades.

| épica | qué |
|---|---|
| L10 | núcleo de Mis gastos y de las fotos de los justificantes |
| D14 | prototipo de la navegación, revisado con la persona responsable |
| D15 → UI8 | prototipo de Mis gastos y la app |

**Antes de publicar**:

- textos legales con las fotos: qué se guarda, que se quita la ubicación y quién las ve;
- comprobar el WebP en Safari, y si no lo hace, usar JPEG.

**Decisiones que faltan** (en `E-diseno.md`): las categorías, y si «tu parte de cada casa» va en
esta fase o después.

## Fase 4 · Grupos y planes

**Qué tiene**:

- grupos de contactos;
- planes con quien va, incluida gente sin la app que luego reclama su nombre;
- repartos, el ticket compartido (cada uno marca lo suyo) y la tesorería y el bote del plan;
- cerrar cuentas con los mínimos pagos;
- fotos en las casas y en los planes.

| épica | qué |
|---|---|
| L9 | lo común de los libros compartidos, instantáneas locales y fotos en los libros compartidos |
| L11 | núcleo de grupos y planes |
| D16 → UI9 | prototipo de planes (revisado con la persona responsable hasta que sea «orgánico y bonito») y la app |

**Antes de publicar**: L9 toca el corazón del núcleo. **La casa tiene que seguir igual**: las
pruebas de varios dispositivos de L4.10 y L7 pasando, y una semana de uso real con la versión nueva
antes de publicar.

## Fase 5 · Comunidades

**Qué tiene**: AMPA, equipos, familias, peñas y asociaciones, con:

- plantillas;
- unidades que pagan;
- cargos;
- cuotas, bote, gastos y derramas;
- exenciones;
- actividades (planes de la comunidad);
- avisos.

| épica | qué |
|---|---|
| L12 | núcleo de comunidades |
| L13 | actividades y avisos |
| D17 → UI10 | prototipo (empezando por un AMPA o un equipo) y la app |

**Antes de publicar**:

- **las invitaciones de popdata** para mucha gente: decidir cómo se reparten (un lote por comunidad,
  por ejemplo);
- probar con una comunidad de verdad, pequeña.

## Fase 6 · La comunidad de vecinos

**Qué tiene**:

- coeficientes;
- presupuesto y partidas;
- fondo de reserva;
- propietarios e inquilinos;
- proveedores;
- incidencias.

| épica | qué |
|---|---|
| L14 | núcleo de la comunidad de vecinos |
| D18 → UI11 | prototipo y app |

**Antes de publicar**:

- textos legales sobre los datos de los vecinos (la morosidad solo la ve la junta);
- conservar las facturas (descargarlas antes de borrar);
- probar con decenas de viviendas.

## Fase 7 · Votaciones

**Votar cualquier cosa en cualquier espacio**. Ver el apartado 6 de `E-diseno.md`.

- **En una casa**: «¿Ponemos Netflix?», y si sale que sí, el gasto relleno.
- **En un plan**: un estado nuevo, **«Planificando»**, donde se vota dónde, cuándo (como un Doodle) y
  qué se hace. Lo que gana pasa al plan: su sitio, sus fechas y la lista de lo que lleva cada uno.
- **En una comunidad**: qué se compra, a dónde se va o qué se hace en la fiesta. Lo que gana se
  convierte en una actividad, un gasto o una derrama, rellenos.

| épica | qué |
|---|---|
| L15 | núcleo de las votaciones y «llevarlo a cabo» |
| D19 → UI12 | prototipo y la app |

**Antes de publicar**: la app dice que **los votos no son secretos**; los demás verán lo que votas.

**Más adelante, aparte**: las **juntas de vecinos**, con convocatoria, quórum, mayorías de la Ley de
Propiedad Horizontal, delegar el voto y acta. Se construyen sobre esta fase, pero antes hay que
estudiar la ley.

## Cuando se decida · Ajustes visuales y de accesibilidad

Lo quiere la persona responsable (14/12/2026), sin fecha todavía:

- **tamaño de letra por partes** (títulos, importes, texto), además del general;
- **más contraste**;
- **menos movimiento**;
- lo que salga de las pautas de accesibilidad.

**Sobre todo, que ningún ajuste rompa la app.** La base ya está desde UIX (fase 1):

- tokens y escalas en variables CSS;
- todo `font-size` desde un token;
- el e2e de estrés visual en cada pantalla.

Esta fase añade un **«Restablecer ajustes»** que siempre se alcanza: en los ajustes, y también
abriendo la app con `?restablecer`, por si un ajuste lo deja todo inservible. Además añade la
pantalla de ajustes, guarda lo elegido en el libro `me` (vale en todos tus
dispositivos) y amplía el e2e de estrés a los valores extremos de cada ajuste.

Puede ir en cualquier momento después de la fase 1: no depende de las demás.
