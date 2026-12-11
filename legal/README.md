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
| **Menores (art. 7 LOPDGDD)**              | Sí: la app pide la edad                                                                                                              | Por debajo de **14 años** no se puede crear la cuenta (lo comprueba el registro)                                                                                                                                                                                                                          | Hecho                                         |
| **LSSI** (servicios por internet)         | Probablemente sí aunque sea gratis, si hay actividad económica detrás `[ABOGADO]`; en todo caso, el aviso legal no cuesta nada       | Aviso legal (es, ca, en) enlazado desde la app                                                                                                                                                                                                                                                            | Borrador con tus datos `[[PENDIENTE`          |
| **Cookies (art. 22.2 LSSI)**              | La app guarda en el dispositivo solo lo **estrictamente necesario** (la cuenta, las casas, el idioma)                                | Exento de consentimiento; se explica en la privacidad. **Sin banner** porque no hace falta                                                                                                                                                                                                                | Hecho                                         |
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
2. **El STUN de Google.** popdata trae por defecto `stun:stun.l.google.com:19302`: cada dispositivo
   le enseña su IP a Google (EE. UU.) al conectar con otro. Para no tener que contarlo en la
   privacidad ni depender del Marco UE-EE. UU., **pon tu propio STUN** (el TURN que ya tienes sirve:
   `POPDATA_STUN_URLS=stun:tu-dominio:3478`). Los borradores ya suponen que lo cambias
   (`[[PENDIENTE` si no).
3. **Los ingresos y quién los ve.** La app dice «Solo lo ven tú y los admins de tus casas». Hoy es
   verdad porque los ingresos **no salen de tu dispositivo**. Cuando se haga el reparto por ingresos
   en local (L5), los ingresos **no pueden ir en el libro de la casa** tal cual: ese libro lo tienen
   todos los miembros en su dispositivo, aunque la pantalla no se lo enseñe. Tienen que ir cifrados
   **solo para los admins**, o hay que cambiar el texto. Es una decisión de diseño del núcleo: va
   apuntada para L5.
4. **Dónde está popdata** (país del servidor y empresa de hosting). Si está fuera del Espacio
   Económico Europeo hay que contarlo como transferencia internacional.
5. **Telegram**: quien pide una invitación al bot le da a Telegram lo que Telegram ya sabe de él. La
   privacidad lo cuenta; no hay que hacer nada más.
6. **La edad.** La app la pide y el núcleo la guarda, pero no la usa para nada (los repartos van por
   ingresos o a partes iguales). Por minimización de datos (art. 5.1.c RGPD) lo correcto es **pedir
   solo «tengo 14 años o más»** y no guardar la edad. Mientras se decide, se usa para el mínimo de
   14 años y la privacidad lo dice.

## Lo que hace la app (ya está)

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
- [ ] STUN propio en popdata.
- [ ] Publicar privacidad y aviso legal también en una URL pública (las tiendas lo piden).
- [ ] Rellenar el registro de actividades con Facilita RGPD de la AEPD y guardarlo.
- [ ] Tener a mano el procedimiento de brechas: si se filtra algo con riesgo, aviso a la AEPD en 72
      h.
