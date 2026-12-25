# Roadmap · Port de CuentasDeCasa a Rust + Tauri V2

Estado: propuesta de MiniMax M4 para revisar con Gabriel. 25 de diciembre de 2026.
Rama: `rust-tauri`. Ninguna fase está empezada ni aprobada.

## 1. Qué es el proyecto

CuentasDeCasa es una app para llevar las cuentas de una casa compartida: cuánto tiene que
pagar cada persona, quién ha pagado y quién debe. La usan personas que conviven y comparten
gastos (un piso, una pareja, una familia), de pie y con el móvil en la mano, en el momento de
pagar o de comprar; también en tableta y escritorio.

Este es el plan del **port** de la versión TypeScript (núcleo en `core/`, interfaz web en
`app/`) a **Rust + React + Tauri V2**. Los datos viven en los dispositivos: no hay servidor de
cuentas. El único servidor, a partir de F4, es **WebRTC-PopData-Server** (señalización WebRTC y
buzón cifrado); su `PROTOCOL.md` es el contrato.

`ROADMAP.md`, `ESTADO.md` y `README.md` de la raíz describen la versión TypeScript. Sus tareas
y decisiones están en `docs/legado-ts/` (el diseño, en `L-diseno.md` y `E-diseno.md`; las fases
de publicación, en `fases.md`) y el diseño, en `design/`. Las reglas de negocio del legado y sus
pruebas son la referencia del port; donde el legado y este roadmap no coincidan, manda este
roadmap.

## 2. Restricciones

- **Arquitectura fija.** Backend en Rust con pruebas unitarias; interfaz React dentro de Tauri
  V2 para Android, Windows y Linux, sin PWA. La interfaz solo presenta y llama al backend: nada
  de cálculos, validaciones de negocio, persistencia de dominio ni sincronización en el
  frontend. El backend valida sus entradas y devuelve resultados y errores que la interfaz
  representa sin decidir nada.
- **Puerta de cada fase.** Cada fase tiene su prototipo interactivo responsive y el UML de su
  backend (`docs/diseno/<fase>/` y `docs/uml/<fase>/`). M4 los revisa y Gabriel los aprueba de
  forma explícita antes de desarrollar. El diseño de `design/` es una referencia visual válida,
  no un prototipo aprobado.
- **Entorno.** Todo el desarrollo y las pruebas van en Docker, salvo las compilaciones de
  Android y Windows, que se hacen en GitHub Actions al cerrar cada fase.
- **Datos.** El esquema va versionado desde F1. Cada actualización migra los datos sin
  perderlos, con pruebas de migración.
- **Personas.** La identidad de cada persona de la casa es estable, para poder vincularla más
  adelante a su cuenta real conservando su historial y sus importes.
- **Sincronización.** Entre dispositivos usa WebRTC con WebRTC-PopData-Server, contra una
  versión fijada de su imagen Docker (en desarrollo, `ws://popdata:8080/ws`). Entra a partir de
  F4.
- **Requisitos.** No hay requisitos fuera de lo que ya está en el proyecto. Lo que falta está
  en «Decisiones pendientes».

## 3. Reglas que valen para todas las fases

### Datos

- El dinero va en céntimos enteros. El reparto de un importe entre varias personas cuadra al
  céntimo (método del resto mayor, como en el legado).
- El almacén guarda el número de versión de su esquema. Al abrirlo, la app aplica en orden las
  migraciones que falten, sin dejarlas a medias: si una falla, no se cambia nada. Un almacén
  de una versión más nueva que la de la app se rechaza con un aviso, sin escribir.
- Cada versión publicada deja en el repositorio un almacén de ejemplo congelado. La prueba de
  migración abre cada uno de los anteriores, los migra a la versión actual y comprueba que
  siguen ahí todas las personas, los gastos, los pagos, los importes y los ids.
- Cada persona de la casa tiene un id que no depende de su nombre y no se reutiliza. Su
  historial y sus importes no se borran: ni al quitarla de la casa ni al vincularla a una
  cuenta.

### Textos, idiomas y accesibilidad

- Castellano, catalán e inglés (decisión del 11/12/2026 en el legado). Los textos salen del
  prototipo aprobado, en castellano; el catalán y el inglés los traduce Gabriel antes de cerrar
  la fase, como en el legado.
- Accesibilidad WCAG 2.2 AA: teclado, foco visible, contraste en claro y oscuro, nada que
  dependa solo del color, zonas pulsables de 44 px.
- Responsive: móvil, tableta y escritorio.

### Cierre de una fase

- Los criterios de aceptación de la fase en verde, con la salida real de las órdenes.
- Pruebas unitarias del backend, pruebas de la interfaz contra el backend real y pruebas de
  extremo a extremo de los recorridos de la fase, en verde.
- Prueba de migración desde la versión anterior en verde.
- Textos legales revisados si la fase guarda o envía algo nuevo.
- Compilaciones de Android y Windows en GitHub Actions verificadas; un fallo impide cerrar la
  fase. Linux compila en el entorno de desarrollo.
- Revisión hecha y merge a `main`.

## 4. Fases

Cada fase amplía la anterior sin romperla: los datos de las fases anteriores se migran y
siguen ahí. La primera es una versión usable; las siguientes añaden funciones sobre ella.

| Fase | Qué entrega | Depende de |
|---|---|---|
| **F1** · La casa y el reparto | Una casa con personas virtuales, sus gastos y cuánto paga cada persona, en el dispositivo | — |
| **F2** · Lo pagado | Pagos, bote, saldos, historial y copia de seguridad | F1 |
| **F3** · El mes | No pagar, aplazar, cuota, devoluciones y reservas | F2 |
| **F4** · Personas con cuenta y sincronización | Cuentas reales, vínculo con las personas virtuales, WebRTC y popdata | F3 |
| **F5** · La cuenta personal | Contactos, deudas y devoluciones | F4 |
| **F6** · Refinamientos del mes | Planes de pago, temporadas y corrección de nombres | F3, F4 |
| **F7** · Sincronizar sin servidor | WebRTC por QR en la misma red local | F4 |
| **F8** · Tickets | Leer un ticket en foto o PDF, en el dispositivo | F4, F5 |
| **F9** · Ajustes visuales y de accesibilidad | Letra por partes, contraste, movimiento y restablecer | F4 |

El orden es por valor para una casa: primero saber cuánto toca; después quién ha pagado y quién
debe; después el mes; después que cada persona lo tenga en su dispositivo; después lo de cada
persona fuera de la casa. F7 y F8 no dependen la una de la otra y se pueden cambiar de orden;
F9 puede ir antes.

De dónde sale cada fase (tareas del legado, en `docs/legado-ts/tasks/`; recorridos, en
`design/opendesign/recorridos.json`):

| Fase | En el legado |
|---|---|
| F1 | `L3` (casas, miembros, gastos), `L4` (cargos y reparto), recorridos 5, 6 y 8 |
| F2 | `L4` (aportaciones, pagos, compras, saldos), `L3.5` (historial), `L7` (copia de seguridad), recorridos 9 y 11 |
| F3 | `L5` (cargos, cuota, devoluciones, reservas), recorridos 9 y 11 |
| F4 | `L1`, `L2`, `L7`, `C1`–`C6`, `UI4`, recorridos 1–4, 7, 12–14 y 17 |
| F5 | `L6`, `UI3`, recorridos 15 y 16 |
| F6 | `L5` (plan de pagos, temporadas, corrección de nombres), `UI2`, recorridos 10b, 18 y 19 |
| F7 | `UI6` |
| F8 | `L8`, `UI7` |
| F9 | `fases.md`, «Ajustes visuales y de accesibilidad» |

### F1 · La casa y el reparto: cuánto paga cada persona

**Objetivo.** Que una persona pueda llevar la cuenta de una casa en un solo dispositivo: apuntar
los gastos y ver cuánto tiene que pagar cada persona. Es la primera versión usable.

**Qué entrega.**

- Una casa con sus personas virtuales: las que existen en la casa sin cuenta propia, con su
  nombre y un id estable.
- El registro de los gastos de la casa: concepto, importe y cómo se reparte entre las personas.
  Los tipos de gasto y los modos de reparto son los que apruebe el prototipo de la fase (D1).
- El cálculo de cuánto tiene que pagar cada persona, con el desglose por concepto. Lo hace el
  backend.
- El almacén local con esquema versionado (versión 1), el mecanismo de migración con su prueba y
  un almacén de ejemplo congelado de esta versión.
- Todo en el dispositivo: sin servidor, sin cuentas y sin red.

**Criterios de aceptación.**

- Crear la casa, añadir personas, registrar un gasto y ver cuánto tiene que pagar cada persona
  funciona de punta a punta contra el backend real.
- El reparto de cada gasto suma exactamente su importe, y el total de cada persona es la suma
  de sus partes (pruebas unitarias).
- El id de una persona no cambia al cambiar su nombre ni se reutiliza, y su historial y sus
  importes se conservan (pruebas unitarias).
- El almacén guarda su versión; una versión desconocida se rechaza sin escribir nada; la prueba
  de migración está en verde. En F1 no hay versión anterior: la prueba comprueba que un almacén
  de la versión 1 se abre sin cambiarlo.
- La interfaz no calcula importes: todas las cifras que muestra salen de una llamada al backend
  (prueba de integración).
- La app no hace ninguna petición de red (prueba de extremo a extremo sin red).

**Depende de.** Nada. Requiere el prototipo y el UML de F1 aprobados.

### F2 · Lo pagado: pagos, bote, saldos y copia de seguridad

**Objetivo.** Pasar del «cuánto toca» al «quién ha pagado y quién debe»: registrar lo que se paga
de verdad, el dinero común y los saldos. Y que los datos del dispositivo se puedan sacar y
recuperar.

**Qué entrega.**

- Pagos de gastos: quién paga, cuánto y de dónde sale el dinero (su bolsillo, el bote —el
  dinero común de la casa— o entre varias personas).
- Aportaciones al bote (poner dinero) y su confirmación. Sin cuentas todavía no hay roles:
  confirma quien usa el dispositivo; los roles llegan en F4.
- Compras puntuales de la casa, en un solo paso.
- Saldos: lo que debe cada persona, lo que queda pendiente y la caja del bote, con el detalle
  de cada persona.
- Historial de la casa: los cambios, del más nuevo al más antiguo.
- Copia de seguridad: exportar todo lo del dispositivo a un archivo cifrado con una contraseña,
  importarlo y borrar todo lo del dispositivo (D4).
- Migración de la versión 1 a la 2.

**Criterios de aceptación.**

- Solo lo pagado es deuda: lo previsto no cuenta. Los saldos de todas las personas más la caja
  del bote suman cero (pruebas unitarias).
- Un pago marca el gasto como pagado y cambia el saldo de quien paga; una compra puntual crea
  su cargo y su pago a la vez (pruebas unitarias).
- Una persona con saldo pendiente no se puede quitar de la casa (regla del legado; prueba
  unitaria).
- Una copia exportada se restaura en un dispositivo vacío con los mismos datos, y una copia de
  la versión anterior se importa en la nueva (pruebas).
- El almacén congelado de F1 se abre en F2 con las mismas personas, los mismos gastos, los
  mismos importes y los mismos ids (prueba de migración).

**Depende de.** F1.

### F3 · El mes: cuota, devoluciones y reservas

**Objetivo.** Completar la rutina del mes: lo que le toca poner a cada persona, qué pasa cuando
un gasto no se paga o se aplaza, y qué se hace con lo que sobra o con el dinero que se aparta
para los gastos anuales.

**Qué entrega.**

- No pagar este mes (saltar un cargo, lo que un gasto toca pagar en un mes) y aplazar un cargo
  al mes siguiente.
- La cuota de cada persona en el mes: lo previsto, lo pagado, el crédito y lo que falta.
- El modo de excedente: qué se hace con lo que sobra al pagar.
- Devoluciones: el bote devuelve a quien ha puesto de más.
- Reservas del bote: apartar dinero para gastos anuales, usarlo en una emergencia y reponerlo.
- Migración de la versión 2 a la 3.

**Criterios de aceptación.**

- Un cargo saltado o aplazado sale del previsto del mes y no es deuda; un cargo ya pagado no se
  mueve aunque cambie el gasto (pruebas unitarias).
- La cuota de cada persona cuadra: lo que falta es lo previsto menos lo pagado menos el crédito
  (pruebas unitarias).
- Apartar dinero en una reserva no baja la caja del bote, solo deja de estar libre; una
  emergencia deja la reserva por reponer (pruebas unitarias).
- Una devolución baja el saldo de quien la recibe y la caja del bote (pruebas unitarias).
- El almacén congelado de F2 se abre en F3 sin perder nada (prueba de migración).

**Depende de.** F2.

### F4 · Personas con cuenta y sincronización entre dispositivos

**Objetivo.** Que cada persona de la casa tenga la app en sus dispositivos con su propia cuenta,
y que los cambios se sincronicen entre ellos sin un servidor de cuentas.

Una **cuenta real** es la identidad propia de una persona (sus claves), protegida por una
contraseña, con la que entra en sus dispositivos y firma sus cambios. **Vincular** es unir una
persona virtual con la cuenta real de esa persona: la persona no cambia de id y conserva su
historial y sus importes.

**Qué entrega.**

- Cuenta real: claves, contraseña, archivo de recuperación, código de persona, cambio de
  contraseña, contacto de confianza, comprobación de edad y textos legales.
- Vincular personas virtuales a cuentas reales.
- Sincronización: canal directo por WebRTC entre dispositivos conectados, buzón cifrado de
  popdata para los que no lo están, resúmenes para ponerse al día, y «hasta dónde ha llegado
  cada cambio» (tus dispositivos y la casa).
- Avisos de los cambios propios que no han contado y de los posibles duplicados.
- Entrar en la casa: con código de persona o con código de invitación (también en QR); roles y
  permisos (admin, editor, miembro y tesorero); bajas de admin a 24 h; salir de la casa;
  rotación de la clave de casa.
- Más de una casa por persona.
- Compatibilidad entre versiones: lo que llega de una versión más nueva y esta no entiende se
  guarda y no se pierde; la app avisa y pide actualizar.
- Plazos que no dependen del reloj del dispositivo sin comprobar.
- Pruebas del cliente de popdata contra el servidor de verdad (la versión fijada de la imagen,
  D5).
- Migración de la versión 3 a la 4.

**Criterios de aceptación.**

- Una persona virtual con historial se vincula a una cuenta real y conserva su id, su historial
  y sus importes (prueba).
- Siete personas y diez dispositivos, con cambios simultáneos, desconexiones y entregas
  desordenadas y repetidas, acaban con el mismo estado (prueba de convergencia con semillas
  fijas, como en el legado).
- Lo que va al buzón va cifrado: el servidor solo ve identificadores y bytes que no puede abrir
  (prueba contra el servidor de verdad).
- Un dispositivo apagado más tiempo del que dura el buzón se pone al día al volver (prueba).
- Un miembro no puede hacer lo que solo puede un admin (pruebas de permisos).
- El cliente de popdata pasa sus pruebas contra la versión fijada de la imagen Docker, en
  `ws://popdata:8080/ws`.
- El almacén congelado de F3 se abre en F4 sin perder nada, y las personas virtuales siguen con
  su id (prueba de migración).

**Depende de.** F3 y la versión fijada de la imagen de popdata.

**Riesgo.** La sincronización tiene que vivir en el backend: el procedimiento no la permite en
el frontend. El estudio de la fase empieza comprobando que WebRTC funciona desde Rust en
Android, Windows y Linux contra popdata. Si no fuera viable, decide Gabriel (D6).

### F5 · La cuenta personal: contactos y deudas

**Objetivo.** Lo que una persona debe o le deben fuera de la casa, y lo que nace dentro de ella.

**Qué entrega.**

- Contactos: gente sin cuenta.
- Deudas con un contacto (nacen abiertas) y con otra persona con cuenta (nacen pendientes; la
  otra parte las acepta o las rechaza).
- Devoluciones por partes: las registra quien cobra y cuentan; las registra quien debe y quedan
  pendientes hasta que la otra parte las confirma.
- Deudas que nacen en la casa cuando alguien paga la parte de otra persona.
- Resumen: lo que me deben, lo que debo y el neto, con el desglose por persona.
- Migración de la versión 4 a la 5.

**Criterios de aceptación.**

- Cada persona ve solo su cuenta personal (pruebas).
- El resumen cuadra con las deudas abiertas (pruebas unitarias).
- Un contacto con deudas no se puede borrar (prueba).
- El almacén congelado de F4 se abre en F5 sin perder nada (prueba de migración).

**Depende de.** F4.

### F6 · Refinamientos del mes: planes de pago, temporadas y corrección de nombres

**Objetivo.** Los ajustes del mes que necesitan que haya varias personas con cuenta.

**Qué entrega.**

- Plan de pagos: lo que alguien tiene que poner, repartido en plazos. No cambia ninguna cuenta;
  solo dice cuánto y para cuándo. Lo pone un admin y lo ven el admin y la persona.
- Temporadas de los gastos variables y precio sugerido (lo que costó la última vez).
- Corrección del nombre de algo ya pagado: lo pide alguien y lo aprueba otra persona de la casa.
- Migración de la versión 5 a la 6.

**Criterios de aceptación.**

- Un plan de pagos no cambia ningún saldo (prueba unitaria).
- El previsto de un mes usa el precio de su temporada, y dos temporadas no comparten meses
  (pruebas unitarias).
- Quien pide una corrección de nombre no puede aprobarla (prueba).
- El almacén congelado de F5 se abre en F6 sin perder nada (prueba de migración).

**Depende de.** F3 y F4.

### F7 · Sincronizar sin servidor

**Objetivo.** Sincronizar dos dispositivos en la misma red local sin internet y sin popdata.

**Qué entrega.**

- Conexión directa por WebRTC entre dos dispositivos de la misma red (o de una red privada como
  Tailscale), con la oferta y la respuesta en un QR.
- Los términos de uso dejan de llevar el PENDIENTE de la sincronización en red local.

**Criterios de aceptación.**

- Dos dispositivos en la misma red se sincronizan sin popdata y sin salida a internet (prueba).
- La oferta y la respuesta de WebRTC caben en un QR y se leen en el otro dispositivo (prueba).
- Los textos legales quedan sin el PENDIENTE.

**Depende de.** F4.

### F8 · Leer tickets en el dispositivo

**Objetivo.** Apuntar una compra a partir de la foto o el PDF de un ticket, sin escribir los
importes a mano.

**Qué entrega.**

- Lectura del ticket en el dispositivo (la imagen no sale de él): tienda, fecha, total y cada
  producto con su precio. Los PDF con texto se leen sin OCR.
- Ticket mixto: cada producto va a una casa, a «Lo mío» (la cuenta personal) o a «Fuera». Al
  guardar, cada casa recibe una compra con la suma de sus productos y solo sus productos.
- Nombres acortados: lo que la persona llama a cada producto se recuerda en su cuenta personal
  (en todos sus dispositivos, nunca en las casas), con la última casa elegida.
- Todo se revisa antes de guardar.
- Textos legales: el ticket se lee en el dispositivo y no se envía a nadie.

**Criterios de aceptación.**

- Una foto y un PDF se leen en el dispositivo y la imagen no sale de él (prueba sin red).
- La suma de los productos cuadra con el total leído, o la app lo avisa antes de guardar
  (pruebas).
- Un ticket mixto crea una compra por casa con solo sus productos, y ninguna casa ve lo que se
  puso en otra (prueba).
- Los nombres acortados se guardan en la cuenta personal y no en la casa (prueba).

**Depende de.** F4 y F5.

### F9 · Ajustes visuales y de accesibilidad

**Objetivo.** Que cada persona ajuste la app a su vista y a su forma de moverse por ella.

**Qué entrega.**

- Ajustes de tamaño de letra por partes (títulos, importes y texto), más contraste y menos
  movimiento.
- Pantalla de ajustes, guardados en la cuenta personal para que valgan en todos los
  dispositivos de la persona.
- «Restablecer ajustes» siempre alcanzable.

**Criterios de aceptación.**

- Ningún ajuste rompe la app: el recorrido de estrés visual pasa con los valores extremos en
  todas las pantallas (prueba).
- «Restablecer ajustes» se alcanza siempre, también si un ajuste lo ha dejado todo inservible
  (prueba).
- Los ajustes valen en todos los dispositivos de la persona (prueba).

**Depende de.** F4. Puede ir antes si los ajustes se guardan solo en el dispositivo.

## 5. Decisiones pendientes

### D1 · Alcance de F1: qué se registra y cómo se calcula

> **Decidido (Gabriel, 25/12/2026):** como recomienda M4.

El encargo dice «registrar lo necesario y calcular cuánto tiene que pagar cada persona». Faltan
los tipos de gasto, los modos de reparto y el periodo del cálculo.

- Tipos de gasto. El legado tiene fijo, variable (con rango y margen) y puntual.
- Modos de reparto. El legado tiene a partes iguales, por porcentajes y por ingresos.
- Periodo. El cálculo puede ser lo previsto del mes en curso o el total de lo registrado.

**Recomendación:** los tres tipos del legado; reparto a partes iguales y por porcentajes;
cálculo por mes (lo previsto del mes en curso, con el desglose por concepto). El reparto por
ingresos, fuera (D8). Los pagos y el bote, fuera: llegan en F2.

**Por qué:** es lo que ya está decidido en el legado (06/12 y 11/12/2026) y lo que hace que F1
sea una versión usable de la app que existe; los gastos fijos se pagan cada mes, así que el mes
es la unidad natural. Con menos, F1 sería una calculadora de repartos; con más, dejaría de ser
la primera versión.

**Cuándo:** antes del prototipo de F1.

### D2 · Cómo se guarda el historial de cambios desde F1

> **Decidido (Gabriel, 25/12/2026):** como recomienda M4.

El esquema va versionado y cada actualización migra, en cualquier caso. La pregunta es qué se
migra.

- **(a) Tablas.** El estado va en filas; las migraciones transforman filas.
- **(b) Registro de cambios.** Cada cambio se guarda como un registro que no se reescribe
  (salvo por una migración explícita), con su versión; el estado se deriva de ellos.

**Recomendación:** (b), como en el legado.

**Por qué:** la sincronización de F4 necesita que cada cambio se pueda reenviar y que todos
los dispositivos lo ordenen igual. Con (a), F4 tendría que cambiar el modelo de datos y la
forma de validar a mitad del proyecto. Con (b), las migraciones siguen existiendo (transforman
registros antiguos y el estado derivado) y se prueban igual con almacenes congelados. El coste
es que F1 lleva algo más de maquinaria, aunque sin claves ni cifrado, porque no hay cuentas.

**Cuándo:** antes del UML de F1.

### D3 · Herramienta de prototipado (decisión común, de AI.apps)

> **Decidido (Gabriel, 25/12/2026):** OpenPencil 0.19.0; los recorridos van en `flujos.json` y los monta `/opt/ai/prototipo/navegable.mjs` (ver `docs/PROCEDIMIENTO.md` de AI.apps).

El procedimiento exige un prototipo interactivo por fase; OpenPencil 0.19.0 no cubre los
recorridos entre pantallas.

**Recomendación:** elegirla antes de lanzar el diseño de F1. Mientras tanto se puede hacer el
estudio UX/UI de F1, que no la necesita. El diseño de `design/` sirve de referencia visual y de
banco de pruebas.

**Por qué:** sin prototipo interactivo aprobado no se puede desarrollar ninguna fase.

**Cuándo:** antes del prototipo de F1.

### D4 · Copia de seguridad: cuándo

> **Decidido (Gabriel, 25/12/2026):** en F2, como recomienda M4.

En el legado la copia va con la cuenta (F4). Hasta F4, los datos están en un solo dispositivo.

**Recomendación:** en F2, con una contraseña propia del archivo, junto con «borrar todo de este
dispositivo»; en F4 se amplía a la cuenta. Alternativa: en F1, si la primera versión ya tiene
que permitir sacar los datos.

**Por qué:** hasta que llegue la sincronización, una copia es la única protección contra la
pérdida del dispositivo, y F2 ya tiene pagos y saldos que no se pueden reescribir de memoria.

**Cuándo:** antes del prototipo de F2 (o de F1, si se quiere en F1).

### D5 · Versión de la imagen de popdata

> **Fijada provisionalmente:** `gabrielcatdev/popdata-server:d93d08e` (último `main`, 38 pruebas en verde). Se confirma antes del UML de F4.

Hay que fijar la versión (etiqueta o digest) de la imagen Docker de WebRTC-PopData-Server
contra la que se prueba F4. En el legado se construía desde el repositorio hermano, sin fijar.

**Recomendación:** fijar por digest la versión con la que se probó el cliente del legado, si se
puede identificar; si no, la última estable al empezar F4. Su `PROTOCOL.md` es el contrato y
hay que leerlo al diseñar la fase.

**Por qué:** una versión que se mueve puede cambiar el protocolo y romper la sincronización sin
que lo detecten las pruebas.

**Cuándo:** antes del UML de F4.

### D6 · Si WebRTC no fuera viable desde Rust

El procedimiento no permite sincronizar en el frontend. Si la comprobación de F4 muestra que
WebRTC no funciona desde Rust en alguna plataforma, hay que decidir.

**Recomendación:** no relajar la regla; buscar primero otra vía en el backend. Solo si no la
hay, decidir qué se relaja.

**Por qué:** la regla existe para que las reglas de negocio y la sincronización no se dupliquen
ni se pierdan; una excepción obligaría a revisar el procedimiento común.

**Cuándo:** solo si la comprobación de F4 falla.

### D7 · Cómo consigue la gente nueva su invitación de popdata

En el legado, el primer dispositivo de cada persona necesita una invitación que da un bot de
Telegram; en desarrollo el registro está abierto.

**Recomendación:** en desarrollo, registro abierto (como en el legado); para producción,
mantener el bot de Telegram hasta que haya otra forma. No bloquea F4.

**Por qué:** sin invitación no se puede entrar en popdata por primera vez, pero en el entorno
de desarrollo no hace falta.

**Cuándo:** antes de publicar.

### D8 · Reparto por ingresos y «cada uno ve solo lo suyo»

En la versión local del legado el reparto por ingresos no llegó a funcionar: cae a partes
iguales.

**Recomendación:** no incluirlo antes de F4 y decidirlo después. Si entra, sería en una fase
posterior a F4, con los ingresos cifrados y sin que ninguna persona los vea.

**Por qué:** con un solo dispositivo, quien apunta los ingresos de todos los ve; «cada uno ve
solo lo suyo» solo tiene sentido cuando cada persona tiene su dispositivo y su cuenta.

**Cuándo:** después de F4.

### D9 · Las ideas del legado: Mis gastos, grupos y planes, comunidades, vecinos y votaciones

Están en `docs/legado-ts/tasks/E-diseno.md` como borrador para decidir, con decisiones
abiertas.

**Recomendación:** no entran en el roadmap todavía; decidir una a una después de F4. La
primera candidata es «Mis gastos» (decisión del 14/12/2026: «primero la casa, luego Mis
gastos»).

**Por qué:** todas se apoyan en la maquinaria de libros compartidos y en la sincronización, que
en el port aún no existen.

**Cuándo:** después de F4.

## 6. Lo que no está en las fases

- Las ideas del legado: Mis gastos, grupos y planes, comunidades, la comunidad de vecinos,
  votaciones y fotos de justificantes (D9).
- El reparto por ingresos (D8).
- Lo que el legado ya descartó: los avisos por Telegram, restablecer la contraseña con un
  enlace, la PWA y el servidor de Deno con su cliente HTTP.
- La publicación y el despliegue: popdata en producción, tiendas, firmas y claves de
  actualización. Lo deja pendiente el procedimiento común.
