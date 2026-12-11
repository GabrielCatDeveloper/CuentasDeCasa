# Lo legal de CuentasDeCasa

Qué leyes le tocan a la app, cómo las cumple y qué falta. Escrito el 11/12/2026 para la persona
responsable. **No sustituye a un abogado**: lo marcado con `[ABOGADO: …]` en los borradores hay que
confirmarlo con uno antes de publicar. Lo marcado con `[[PENDIENTE: …]]` son datos que solo tú
puedes poner (tu nombre, NIF, dirección, correo). `make legal` cuenta lo que queda;
`make legal-publicar` **falla** mientras quede algún `[[PENDIENTE`.

Base: la guía de `GabrielCatDev/legal` (tutorial 11, «Publicar apps: obligaciones y tiendas»), y el
mismo sistema de borradores que TesoroPersonal.

## Qué es la app, a efectos legales

- **Gratis, sin anuncios, sin analítica, sin cookies de terceros.** No cobra ni vende nada.
- **Los datos viven en los dispositivos** de cada persona (IndexedDB). No hay cuentas en un
  servidor: ni correo, ni usuario, ni contraseña en ningún sitio que no sea el dispositivo.
- **El único servidor es popdata-server**, tuyo. Guarda paquetes **cifrados en el dispositivo** (no
  puede leerlos) hasta 7 días, el `UUID → clave pública` de cada persona (se borra tras 1 año sin
  uso) y no guarda IPs en los logs.
- **No mueve dinero.** Solo apunta lo que la gente de una casa se debe y ha pagado.
- Las invitaciones a la beta las da un **bot de Telegram**.

## Leyes y cómo se cumplen

| Ley                                       | ¿Aplica?                                                                                                                             | Cómo se cumple                                                                                                                                                                                                                                                                                            | Estado                                        |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| **RGPD + LOPDGDD** (datos personales)     | Sí. Tú eres responsable de lo que pasa por popdata (UUID, clave pública, paquetes cifrados, la IP en memoria) y de la app que tratas | Política de privacidad (es, ca, en) en la app y en la web; registro de actividades (`registro-de-actividades.md`); minimización: sin correo ni usuario; cifrado de extremo a extremo; derechos dentro de la app: **descargar mis datos** (portabilidad) y **borrar todo de este dispositivo** (supresión) | Hecho en la app; borradores con `[[PENDIENTE` |
| **Menores y capacidad para contratar**    | Sí: la app pide la edad                                                                                                              | Decisión de la persona responsable (11/12/2026): **solo mayores de 18, o de 16 emancipados**. El registro lo comprueba (con 16 o 17 pide confirmar la emancipación)                                                                                                                                       | Hecho                                         |
| **LSSI** (servicios por internet)         | Probablemente sí aunque sea gratis, si hay actividad económica detrás `[ABOGADO]`; en todo caso, el aviso legal no cuesta nada       | Aviso legal (es, ca, en) enlazado desde la app                                                                                                                                                                                                                                                            | Borrador con tus datos `[[PENDIENTE`          |
| **Cookies (art. 22.2 LSSI)**              | La app no usa cookies; guarda en el dispositivo solo lo **estrictamente necesario** (la cuenta, las casas, el idioma)                | No necesita consentimiento, pero **hay un aviso** la primera vez que dice que no hay cookies ni se recoge nada (decisión de la persona responsable)                                                                                                                                                       | Hecho                                         |
| **Consumo (TRLGDCU)**                     | Solo si cobras. Hoy no                                                                                                               | Términos de uso sin cláusulas abusivas (sin arbitraje, ley española, tus derechos como consumidor intactos)                                                                                                                                                                                               | Borrador                                      |
| **Servicios de pago (PSD2, RDL 19/2018)** | **No**: la app no guarda ni mueve dinero                                                                                             | Los términos lo dicen claro: es un cuaderno de cuentas, no un banco                                                                                                                                                                                                                                       | Hecho en los términos                         |
| **Accesibilidad (Ley 11/2023, EAA)**      | Las microempresas de servicios están exentas                                                                                         | Aun así cumple WCAG 2.2 AA (comprobado con axe)                                                                                                                                                                                                                                                           | Hecho                                         |
| **Ciberresiliencia (CRA)**                | Notificar vulnerabilidades explotadas desde 11/9/2026, si se monetiza `[ABOGADO]`                                                    | Contacto de seguridad en `/.well-known/security.txt`; inventario de dependencias (las licencias)                                                                                                                                                                                                          | `security.txt` con `[[PENDIENTE`              |
| **Propiedad intelectual (licencias)**     | Sí: React, @noble… (MIT) piden conservar su aviso                                                                                    | `app/public/licencias.txt` se genera en cada build y se enlaza desde «Tu cuenta»                                                                                                                                                                                                                          | Hecho                                         |
| **IA (AI Act)**                           | No: la app no usa IA                                                                                                                 | —                                                                                                                                                                                                                                                                                                         | —                                             |

## Lo que tienes que decidir o arreglar (importante)

1. **Tus datos de responsable** (nombre, NIF, dirección, correo de contacto y de seguridad). Sin
   ellos no se puede publicar el aviso legal ni la privacidad. Si no quieres publicar tu casa, mira
   la oficina virtual (`GabrielCatDev/legal/tutoriales/08-oficina-virtual-y-domicilio.md`).
2. **STUN propio: hecho** (rama `stun-propio` de `WebRTC-PopData-Server`). popdata contesta él mismo
   el STUN en UDP 3478 y ya no recomienda el de Google. Al desplegar: abrir el **3478/udp** y poner
   `POPDATA_STUN_URLS=stun:tu-dominio:3478`.
3. **Los ingresos y quién los ve.** Decidido el 11/12/2026: **no los ve ninguna persona, ni los
   admins**; solo la app los usa para el reparto (van cifrados con la clave de la casa y el cliente
   no los devuelve nunca de otra persona). Como lo que paga cada uno delata los ingresos con una
   regla de tres, la casa tiene la opción **«Cada uno ve solo lo suyo»**, encendida por defecto con
   el reparto por ingresos. En casas de dos personas se pueden deducir igualmente (lo dice la
   privacidad). La regla está en la épica L5; si el núcleo no la cumple, el texto deja de ser
   verdad.
4. **Dónde está popdata**: en **España** (dicho por la persona responsable el 11/12/2026), así que
   no hay transferencias internacionales. Falta el nombre de la empresa del servidor. Recomendación:
   un VPS en España mejor que un servidor en casa (la IP de casa no da la dirección, pero abre la
   red de casa, cambia y se cae con la luz; y el STUN necesita UDP, que no pasa por túneles como
   Cloudflare, que además es de EE. UU.).
5. **Telegram**: quien pide una invitación al bot le da a Telegram lo que Telegram ya sabe de él. La
   privacidad lo cuenta; no hay que hacer nada más.
6. **La edad** se usa para el mínimo (18, o 16 emancipados). Que la emancipación se confirme con un
   interruptor, sin comprobar documentos, es lo razonable para una app así `[ABOGADO: confirmar]`.

## Lo que dicen claro los textos (decisiones de la persona responsable, 11/12/2026)

- **Solo se guarda lo imprescindible para dar el servicio, y nada sensible**: la **IP** y un
  **identificador** al azar, que sirven para que los dispositivos de una casa se encuentren por
  internet (explicado sin tecnicismos: «como un número de teléfono que solo sirve para llamar»).
  Nombre, edad, ingresos y cuentas nunca llegan al servidor.
- **Todo lo que se envía va cifrado y el responsable no puede leerlo de ninguna manera**: no tiene
  las claves y no hay llave maestra.
- **Sin cookies**, con el aviso de la primera vez.

- **El servidor puede no estar disponible siempre** y no se garantiza; si cae, no se pierde nada. Y
  **siempre se puede sincronizar sin él** (red local o Tailscale): esto último lo prometen los
  términos con un `[[PENDIENTE`, porque **la app aún no lo hace** (tarea UI6 del roadmap).

**Más adelante (idea, sin fecha):** sincronizar **solo por la red local** (los dispositivos de la
casa se hablan en la misma wifi) y dejar sin usar lo de internet. Entonces el responsable no
guardaría **ningún** dato: ni IP ni identificador. Habría que cambiar la privacidad (quedaría mucho
más corta) y el registro de actividades.

## Lo que hace la app (ya está)

- El aviso de «sin cookies» la primera vez (se cierra con «Entendido» y no vuelve).

- «Tu cuenta» → **Privacidad**, **Aviso legal**, **Términos de uso**, **Licencias**, en el idioma de
  la app. También desde el registro, antes de crear la cuenta.
- El registro informa (sin casillas, porque la base es el contrato de uso, no el consentimiento) de
  que al crear la cuenta se aceptan los términos y se ha leído la privacidad.
  `[ABOGADO: confirmar
  que la base del art. 6.1.b vale también para los ingresos]`.
- **Descargar mis datos**: un JSON con tu cuenta, tus casas, sus miembros y sus gastos.
- **Borrar todo de este dispositivo**: con confirmación; explica que lo que compartiste con tu casa
  sigue en los dispositivos de los demás (es de la casa, no solo tuyo).
- No hace ninguna petición a terceros (ni fuentes de Google, ni CDN, ni analítica): la app entera
  sale de tu servidor.

## Antes de publicar

- [ ] Rellenar los `[[PENDIENTE` (`make legal` dice cuántos quedan) y `make legal-publicar` en
      verde.
- [ ] Que un abogado lea los `[ABOGADO` (una consulta de una hora suele bastar para esto).
- [ ] Desplegar popdata con el STUN propio (3478/udp abierto y `POPDATA_STUN_URLS`).
- [ ] Publicar privacidad y aviso legal también en una URL pública (las tiendas lo piden).
- [ ] Rellenar el registro de actividades con Facilita RGPD de la AEPD y guardarlo.
- [ ] Tener a mano el procedimiento de brechas: si se filtra algo con riesgo, aviso a la AEPD en 72
      h.

## Cuando deje de ser una beta cerrada

Hoy es una **beta cerrada, gratis y sin anuncios**: probablemente sin actividad económica, así que
la LSSI quizá no aplica y bastan nombre y correo (`[ABOGADO]`). La idea de la persona responsable
(11/12/2026) para cuando esté terminada: **darse de alta de autónomo**, poner **anuncios** y una
**versión de pago único** para quitarlos. Eso obliga a revisar, antes de lanzarlo:

- **LSSI**: aviso legal con nombre, **domicilio** y NIF (el domicilio fiscal de autónomo, o una
  dirección profesional si el abogado lo da por bueno).
- **Anuncios**: casi todas las redes (AdSense, AdMob…) usan cookies o identificadores y mandan la IP
  a terceros, a menudo fuera de la UE. Entonces «sin cookies» deja de ser verdad: hace falta un
  **banner de consentimiento de verdad** (aceptar y rechazar igual de fácil), la lista de terceros y
  las transferencias en la privacidad. Alternativa más coherente con la app: **anuncios contextuales
  sin seguimiento**, servidos sin cookies ni datos personales.
- **Modelo decidido (11/12/2026)**: los anuncios, solo en la **versión gratuita**, con su propio
  texto de cookies. **Quien no acepta, no usa la gratuita y va a la de pago** (sin anuncios ni
  cookies de terceros). Es un «muro de cookies» con alternativa de pago, y la Guía de cookies de la
  AEPD (2023) lo admite si se informa bien antes y la alternativa sin cookies existe de verdad,
  aunque no sea gratis. Condiciones:
  - el **precio razonable** (no disuasorio);
  - **no cargar** el SDK de anuncios **antes** de aceptar;
  - retirar el consentimiento tiene que ser tan fácil como darlo (y entonces se vuelve a la
    elección: pagar o aceptar);
  - aunque no acepte, la persona tiene que poder **descargar y borrar sus datos** (derechos del RGPD
    sin condiciones);
  - el EDPB (dictamen 8/2024, para grandes plataformas) pide además una opción gratis con menos
    seguimiento: no obliga aquí, pero los anuncios contextuales en la gratuita lo evitarían
    `[ABOGADO: confirmar el muro de cookies y el precio]`.
- **Pago único**: condiciones de venta (precio con IVA, desistimiento de 14 días y su excepción para
  contenido digital con consentimiento expreso), facturas e IVA. Si se vende por Google Play o la
  App Store, ellos cobran y gestionan el IVA; en la web, hace falta una pasarela de pago (Stripe,
  Redsys…).
- **Política de privacidad**: la base legal de los anuncios (consentimiento) y los datos del pago.
