# Fuera de la fase F1

Lo que dice el feedback de `docs/feedback/F1-1/feedback.md` y **no** se hace en
esta fase, con la fase en la que entra.

## F4 · El módulo `device_key`: la clave en el almacén seguro del sistema

**Qué dice el feedback.** El punto 2 pide que la política de privacidad de F1
diga que los datos «van cifrado con una clave guardada en el almacén seguro del
sistema (decisión F1-34)».

**El problema.** En F1 eso **todavía no es verdad en el código**: la clave del
aparato se deriva de la ruta del fichero del almacén
(`crates/cdc-tapi/src/boot.rs`, `clave_del_aparato`), porque el módulo
`device_key` —el que guarda y lee la clave en el Keychain, el Credential
Manager, el `secret-service` o el Keystore— **no está implementado** y **no
está en los módulos de F1** de `cdc-store` (`docs/mapa/arquitectura.md` §2.4).

**Qué se hace en F1.** La tarea **F1.R1.2** escribe el texto con lo que dijo
Gabriel (la opción **A** de la pregunta **F1-43**: la clave en el almacén seguro
del sistema), y la **F1.R1.4** lo apunta en el resumen legal. El **código** no
se toca en F1.

**En qué fase entra.** En la fase que conteste la **F1-43**, que es parte de
F1 pero **no** de esta tanda de correcciones: si Gabriel elige la opción **A**,
hay que implementar el módulo `device_key` de `cdc-store` (con su interfaz
`almacenar` / `leer` / `borrar` y una implementación por plataforma), lo que es
la duda **C-4** de `docs/mapa/seguridad.md` §7.4, y **cambiar** la derivación
de `crates/cdc-tapi/src/boot.rs` para que use la clave de verdad. Si elige la
**B**, hay que corregir el texto de la privacidad y el resumen legal, y
`docs/mapa/seguridad.md` §7.4.

**Ficheros de esa fase**: `crates/cdc-store/src/device_key.rs` (nuevo),
`crates/cdc-store/src/lib.rs`, `crates/cdc-tapi/src/boot.rs`,
`crates/cdc-crypto/src/device_key.rs`, `docs/mapa/arquitectura.md` §2.4,
`docs/mapa/seguridad.md` §7.4.

## F2 · «Descargar mis datos», «Borrar todo» y la copia de seguridad

**Qué dice el feedback.** El punto 2 dice que los derechos de F1 son: corregir
un nombre es quitar y volver a añadir, y **borrar es desinstalar la app o
borrar sus datos desde los ajustes del sistema**, porque «el «Borrar todo» y la
copia llegan en F2».

**Qué se hace en F1.** Los textos de F1 lo dicen así, y el punto 5 del feedback
(punto 5) pone la copia cifrada, «Descargar» y «Borrar todo» en la **columna de
F2** de la tabla «Qué se trata en cada fase» de `legal/README.md`.

**En qué fase entra.** En **F2** («Lo pagado»), donde ya está en el roadmap
(`docs/roadmap.md` §4, «F2 · Lo pagado»): «Copia de seguridad: exportar todo lo
del dispositivo a un archivo cifrado con una contraseña, importarlo y borrar
todo lo del dispositivo».

**Ficheros de esa fase**: `legal/borradores/<idioma>/privacidad.md` (los
derechos), `legal/README.md` (la tabla de fases), `legal/registro-de-actividades.md`
(el apartado «Tratamientos hasta F4»), y los textos que ya están en
`legal/objetivo/<idioma>/privacidad.md` pasan a los borradores.

## F4 · Cuentas, popdata, la IP y la edad

**Qué dice el feedback.** El punto 5: «Añade qué se trata en cada fase: F1,
todo en el dispositivo y cifrado, sin red; F2, la copia cifrada, «Descargar» y
«Borrar todo»; **F4, las cuentas, popdata, la IP y la edad**».

**Qué se hace en F1.** La tabla de `legal/README.md` y el registro de
actividades **nombran** lo de F4 y **marcan** los dos tratamientos del
registro (popdata y Telegram) como **de F4**, con la nota de que no empiezan
antes. Los textos de F4 **no** se escriben: se quedan en
`legal/objetivo/<idioma>/`, que es donde los movió la tarea **F1.R1.1**.

**En qué fase entra.** En **F4** («Personas con cuenta y sincronización»), que
en el roadmap (`docs/roadmap.md` §4) ya trae «Cuenta real: claves, contraseña,
archivo de recuperación, código de persona, cambio de contraseña, contacto de
confianza, **comprobación de edad y textos legales**» y la sincronización con
popdata.

**Ficheros de esa fase**: `legal/borradores/<idioma>/*.md` (los textos pasan de
`objetivo/` a `borradores/`), `legal/README.md`, `legal/registro-de-actividades.md`
(los tratamientos pasan a estar «en marcha»), y `legal/objetivo/` se queda con
lo que siga sin llegar.

## F7 · Sincronizar sin servidor

**Qué dice el feedback.** Nada de esto: no lo menciona. Se anota aquí porque la
**regla** que el punto 5 mete en `legal/README.md` («cada fase que añada un dato
o una conexión actualiza, en la misma fase los textos que enseña la app») **le
alcanza**: F7 mete conexión, aunque sea solo entre dispositivos de la misma red
local.

**En qué fase entra.** En **F7** («Sincronizar sin servidor»), `docs/roadmap.md`
§4: «Conexión directa por WebRTC entre dos dispositivos en la misma red local…».
La tarea de F7 tiene que actualizar `legal/borradores/` y `legal/README.md`
según la regla.

**Ficheros de esa fase**: `legal/borradores/<idioma>/privacidad.md`,
`legal/borradores/<idioma>/terminos.md`, `legal/README.md`.
