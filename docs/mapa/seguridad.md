# Mapa de seguridad · modelo de amenazas de toda la app (F0.3)

> Mapa de **referencia**: decide **qué se protege**, **de quién** y **con qué
> medida**, para **todas** las fases (F1–F9). Cada fase se cierra con una
> **revisión de seguridad** contra este documento (§8).
>
> No programa nada y no dibuja pantallas: es el plano. Lo que programen las
> fases se comprueba contra §8.
>
> Fuentes: `docs/mapa/dominio.md` y `docs/mapa/arquitectura.md` (F0.1),
> `docs/mapa/pantallas.md` y `docs/mapa/diseno.md` (F0.2), `docs/roadmap.md`
> (las fases F1–F9 y las decisiones D1–D9), `docs/legado-ts/tasks/L-diseno.md`
> (el cifrado, la sincronización y las cuentas que ya están decididos),
> `legal/README.md` y `legal/registro-de-actividades.md` (lo que ya se promete
> fuera), y la documentación de Tauri V2.
>
> **Una cosa, un sitio.** Este documento **no repite** la lista de comandos ni
> la de los `code` de error: las **enlaza**
> (`docs/mapa/arquitectura.md` §3.3 y §3.4). Tampoco repite las reglas del
> dominio: las **enlaza** (`docs/mapa/dominio.md` §4). Lo que sí es propio de
> este documento es el **modelo de amenazas**: quién puede hacer qué contra la
> app, y qué medida lo para.

---

## De dónde sale

| Fuente | Qué aporta |
|---|---|
| `docs/mapa/dominio.md` | Las entidades, la fase de cada una, los libros, las claves y el formato del evento. |
| `docs/mapa/arquitectura.md` | Los crates, los 129 comandos con sus errores, y los puntos de extensión de F1. |
| `docs/roadmap.md` §4 | Las fases F1–F9 y sus criterios de aceptación (de donde salen los requisitos verificables de §8). |
| `docs/legado-ts/tasks/L-diseno.md` | El cifrado ya decidido: sobre v1, HKDF, PBKDF2, épocas de la clave de casa, archivo de recuperación, contacto de confianza. |
| `core/src/local/crypto.ts` | Los parámetros exactos del cifrado del legado (600 000 iteraciones, sal de 16 bytes, sobre `[0x01][nonce 24][ct+tag 16]`). |
| `core/src/local/popdata.ts`, `mailbox.ts` | Lo que ve el servidor de popdata, el reto de firma y los límites del buzón. |
| `legal/README.md`, `legal/registro-de-actividades.md` | Lo que **ya se promete** fuera (RGPD, plazos, cifrado de extremo a extremo). El mapa no puede prometer menos. |
| Documentación de Tauri V2 | El modelo de permisos (capabilities), la CSP, los valores por defecto de `tauri.conf.json` y los plugins con permisos. |

---

## 1. Cómo leer este mapa

| § | Qué |
|---|---|
| §1 | Cómo leer este mapa |
| §2 | Los siete axiomas (lo que no se negocia) |
| §3 | **Qué se protege**: el inventario de datos y dónde vive cada uno, por fase |
| §4 | **De quién**: los seis adversarios y qué puede hacer cada uno |
| §5 | **Las amenazas**, por fase, con su medida |
| §6 | **Las medidas transversales**: lo que vale en todas las fases |
| §7 | Lo que **obliga a cambiar F0.1**: se corrige **antes de F1** |
| §8 | **Requisitos verificables por fase**: la revisión de seguridad de cada fase |
| §9 | **Dudas para Gabriel** |
| §10 | Las referencias |

### 1.1 Las reglas de este mapa

1. **Una amenaza es una frase con un «quién» y un «qué»**: «otra app del
   dispositivo lee el almacén». Si no se puede escribir así, no es una amenaza.
2. **Cada amenaza lleva una medida que se puede comprobar** (§8). Una medida
   que no se puede comprobar no está escrita: es una intención.
3. **Lo que no esté en el roadmap, en el brief o en el legado es una duda**
   (§9), no un requisito. En particular, este mapa **no inventa** medidas de
   la interfaz: si una necesita algo del backend que no existe, sale en §7.
4. **El mapa no promete menos de lo que ya se promete** en `legal/`: si aquí una
   medida es más débil que la política de privacidad, es un **error**.

---

## 2. Los siete axiomas

Estos siete mandan sobre cualquier fase. Si una fase los incumple, es un
error, no una excepción. Cada uno tiene su prueba en §8.

| # | Axioma | Por qué | Dónde se comprueba |
|---|---|---|---|
| **S1** | **La interfaz solo presenta y llama.** Ningún dato sensible se calcula, se valida ni se guarda en el frontend. | Una regla de negocio en la interfaz se puede saltarse (basta con llamar al comando a mano) y duplica la verdad. `docs/mapa/arquitectura.md` §1.2. | §8 de F1. |
| **S2** | **Todo lo que entra se valida en Rust, antes de que toque el almacén.** Longitudes, rangos, formatos, pertenencia. | Un comando que no valida es un comando que se puede usar para escribir lo que quiera. | §8 de todas las fases. |
| **S3** | **Cada cambio va firmado por su autor, y la firma se comprueba al plegar.** | Sin firma, cualquiera que pueda escribir en el libro puede escribir por otro. | §8 de F4. |
| **S4** | **Los permisos de Tauri son una lista explícita, no «todo lo que hay».** Cada plugin con permisos se declara uno a uno. | `core:default` y los plugins opens dan a la interfaz el archivo y el sistema. | §8 de F1. |
| **S5** | **Nada sensible en los logs.** Ni un nombre, ni un importe, ni una clave, ni un código de invitación, ni una contraseña. | Un log se copia, se sube a un servidor de errores y se queda. | §8 de F1. |
| **S6** | **El borrado es real y es «todo o nada».** | «Borrar todo de este dispositivo» es un derecho (RGPD) y una promesa (`legal/borradores/es/privacidad.md`). | §8 de F2. |
| **S7** | **Lo que no se entiende no se borra, y lo que se borra se aparta 90 días.** | Un evento de una versión más nueva es la historia firmada de otra persona: borrarlo es perder datos ajenos. `docs/mapa/dominio.md` §8.4. | §8 de F4. |

> **S1 es la primera porque es la que más caro sale si se rompe**: si la
> interfaz calcula o valida, hay **dos** reglas y la que está en el dispositivo
> es la que se puede saltar.

---

## 3. Qué se protege: el inventario de datos

### 3.1 La tabla

Cada fila es un dato. «Dónde vive» dice **dónde está el dato en reposo**, no
quién lo puede ver: eso es §3.2.

| # | Dato | Qué es | Fase en que aparece | Dónde vive (en reposo) | Cifrado en reposo |
|---|---|---|---|---|---|
| **D1** | **Identidad del dispositivo** | `personId` (UUID v4) y `deviceId` (UUID v4) | F1 (locales) / F4 (los reales) | `meta` del almacén | No (no es secreto); se cambia a F4, cuando pasa a ser una clave |
| **D2** | **Claves privadas de persona** | Ed25519 (firma) y X25519 (cifrar a esa persona) | F4 | El sobre cifrado con la contraseña, en el libro `me:` o en el almacén del aparato (según **D-M**) | **Sí**: sobre v1 (XChaCha20-Poly1305), clave derivada con PBKDF2-SHA256 |
| **D3** | **Clave de la casa** | 32 bytes aleatorios, con **épocas** | F1 (la forma) / F4 (el valor) | El almacén, por libro y época | **Hoy (D-O):** en F1–F3 no hay clave. **Propuesta (C-1, C-3):** existe desde F1 y va cifrada con la clave del aparato |
| **D4** | **Libro de la casa** | Los eventos: miembros, gastos, cargos, pagos, aportaciones, saldos, planes | F1 | El almacén (`eventos`) | **Hoy (D-O):** en claro en F1–F3; cifrado desde F4 con la clave de casa. **Propuesta (C-1):** cifrado desde F1 con la clave del aparato |
| **D5** | **Libro propio** | Contactos, deudas, devoluciones, nombres acortados, ajustes | F1 (vacío) → F5 | El almacén | **Hoy (D-O):** en claro en F1–F3; cifrado desde F4 con la clave de persona (HKDF `cdc-me-v1`). **Propuesta (C-1):** cifrado desde F1 con la clave del aparato |
| **D6** | **Libro de pareja** | Deudas entre dos personas con cuenta | F5 | El almacén | **Sí** (X25519 de los dos + HKDF `cdc-pair-v1`) |
| **D7** | **Importes** | En céntimos enteros, dentro de los eventos | F1 | Dentro de D4, D5, D6 | Con el libro |
| **D8** | **Nombres** | De las personas, de los gastos, de los contactos, de las notas | F1 / F5 | Dentro de D4, D5 | Con el libro |
| **D9** | **Clave privada del aparato** | La que envuelve las claves del libro y la identidad | F4 | El almacén (`meta`) o el almacén de credenciales del sistema | **Sí**: con la clave del sistema (Keychain / Android Keystore) o, si no hay, derivada del secreto de la cuenta |
| **D10** | **Contraseña** | La de la cuenta —la misma con la que se cifra el archivo de recuperación— y la de la copia de seguridad | F4 / F2 | **Nunca se guarda.** Lo que se guarda es lo que ella cifra, con una clave derivada (PBKDF2-SHA256, 600 000 iteraciones, sal de 16 bytes): en F2, la copia (**D11**); en F4, el sobre de las claves (**D2**) y el archivo de recuperación (**D12**) | **Sí**: nunca está en claro en ningún sitio |
| **D11** | **Copia de seguridad** | El archivo exportado: libros, claves, identidad, mensajes apartados | F2 | Un **fichero** que la persona elige | **Sí**: sobre con la contraseña de la copia (PBKDF2 + AAD `cdc-backup-v1`) |
| **D12** | **Archivo de recuperación** | Claves de persona + una foto de las casas (ids, nombres) | F4 | Un **fichero** que la persona elige | **Sí**: bloque cifrado con la contraseña de la cuenta. La cabecera legible lleva solo la fecha y el número de libros (**T4.14**) |
| **D13** | **Código de invitación** | `<houseId>\|<personId del admin>\|<secreto de 32 bytes>` | F4 | Solo en la **pantalla**, una vez. En el libro va **el hash** (SHA-256) | El **secreto** sale una vez y no se guarda; el **hash** sí |
| **D14** | **Código de persona** | `personId` + claves públicas, en base64url | F4 | En la pantalla y en el QR. No es secreto (las claves son públicas) | No hace falta: es material público |
| **D15** | **Contacto de confianza** | El `personId` de quien puede firmar el `person_rekeyed` | F4 | En la cuenta de la persona (el libro `me:` o el almacén del aparato, según **D-M**) | Con la cuenta |
| **D16** | **Ingresos** | `works` y `monthlyIncomeCents` de una persona | **Solo si entra D8** (F4+) | El evento `income_updated`, campo `sealed` | **Sí**: cifrado con la clave de casa |
| **D17** | **Foto del ticket** | La imagen del recibo | F8 | **Nunca se guarda.** Vive en memoria mientras se lee | **Sí**: no sale del proceso; no se escribe en disco |
| **D18** | **Datos leídos del ticket** | Tienda, fecha, total y productos | F8 | El campo `ticket` del evento `charge_created` | Con el libro de la casa |
| **D19** | **Ajustes visuales** | Tamaño de letra, contraste, movimiento | F1 (el tipo) / F9 (el uso) | El libro `me:` | Con el libro |
| **D20** | **Mensajes del buzón** | Paquetes cifrados que el servidor guarda | F4 | El buzón de popdata (7 días) y el almacén local (los que no se entienden) | **Sí**: el servidor **no tiene** la clave (§4.4) |
| **D21** | **Identidad en popdata** | `personId` → clave pública, y la IP de la conexión | F4 | El servidor de popdata | No se puede cifrar (el servidor tiene que poder usarlo). Es **metadato**, no contenido |

### 3.2 Qué ve cada quien

Una fila de §3.1 no dice quién puede leerla. Esto sí:

| Dato | Lo ve | **No** lo ve |
|---|---|---|
| **D1** (identidad) | El propio dispositivo | Los demás miembros de la casa (solo el `personId`, que es público) |
| **D2** (claves privadas) | El propio dispositivo, desbloqueado | Nadie más. **Ni el servidor**: el archivo de recuperación es lo único que las saca del dispositivo, y lo abre quien tenga el archivo **y** su contraseña |
| **D3, D4** (libro de la casa) | Los miembros de la casa | Quien no es miembro: **404 «Casa no encontrada»**, nunca 403 (no se revela que la casa existe) |
| **D5** (libro propio) | La persona | **Nadie**. Ni los admins de su casa. Ni su pareja (el `pair:` es de los dos, y el `me:` no) |
| **D6** (libro de pareja) | Las dos partes | Los demás |
| **D10** (contraseña) | Nadie (no se guarda) | Nadie, **incluida** la propia persona: solo se deriva |
| **D11** (copia de seguridad) | Quien tenga el archivo **y** su contraseña | El servidor (no lo ve: el archivo no sube), los demás dispositivos |
| **D13** (invitación) | Quien la creó, una vez | El libro solo guarda el **hash** |
| **D16** (ingresos) | La propia persona | **Ni los admins** (decisión del 11/12/2026, en `legal/README.md` §3). Ojo: `docs/mapa/dominio.md` §4.1 dice lo contrario («solo los admins y la propia persona los ven»): hay que corregir esa fila (**C-7**) |
| **D20** (buzón) | Los dispositivos destinatarios | El servidor (no tiene la clave del libro) |
| **D21** (metadato) | El servidor | — (es suyo por necesidad: es lo que le permite enrutar) |

> **El dato más delicado no es el dinero: es «quién pagó qué».** Lo que una
> persona paga delata lo que gana, si se hace una regla de tres con los
> gastos de la casa. Por eso `ownOnly` («cada uno ve solo lo suyo») **también
> oculta los pagos de los demás** y no solo sus cargos, y por eso **los
> admins tampoco** ven lo de los demás cuando está encendido. Está en
> `docs/mapa/dominio.md` §4.1 («Reglas de `ownOnly`») y en `legal/README.md` §3.
> Es una regla de **privacidad**, no de interfaz: la aplica el backend.
>
> **El dominio y lo legal no coinciden en los ingresos.** `legal/README.md` §3
> promete que **no los ve ninguna persona, ni los admins**; la fila de
> `works` / `monthlyIncomeCents` de `docs/mapa/dominio.md` §4.1 dice «solo los
> admins y la propia persona los ven», y sus reglas de `ownOnly` solo los
> ocultan «con `ownOnly` encendido». Manda el texto legal (axioma §1.1, regla
> 4), y la corrección de esa fila va **apartada** en **C-7**.

---

## 4. De quién: los adversarios

Seis. Cada uno tiene un **alcance** (qué puede alcanzar) y un **poder**
(qué puede hacer sin más).

### 4.1 Otra app del mismo dispositivo

**Alcance.** El espacio de la app: su almacén, sus ficheros, su proceso.

**Poder sin más.** Si el sistema no lo impide: leer los ficheros de la app, leer
el almacén, y si la app está desbloqueada, **llamar a sus comandos**.

**Poder si la app está desbloqueada.** Como los comandos de Tauri son la
**única** puerta al dominio (axioma **S1**), quien puede llamar a un comando
puede hacer **todo lo que puede la persona** con esa cuenta: leer los libros,
escribir en ellos, exportar la copia de seguridad.

**Medida.**

- La **clave del sistema** protege el almacén y el sobre de las claves (**S4**:
  permisos mínimos de Tauri; el plugin `fs` solo con los **paths de la app**).
- La **contraseña** bloquea el **desbloqueo**: sin ella no se abre el sobre de
  las claves privadas (**D10**), y sin las claves privadas no se descifra ni el
  libro `me:` ni el de la casa.
- Los comandos **no hacen nada** con la cuenta bloqueada: `unauthorized`
  («No autenticado»).
- La app **no expone** un servidor HTTP ni un puerto: la superficie es la
  lista de comandos, y esa lista está en `docs/mapa/arquitectura.md` §3.4.

### 4.2 Alguien con el dispositivo en la mano

**Alcance.** Todo el dispositivo, encendido o no.

**Poder sin más.** Ver la pantalla, abrir la app, leer los ficheros que se
pueden leer.

**Medida.**

- **Bloqueo por tiempoouts** y bloqueo al bloquear la pantalla (decisión de
  producto pendiente: §9, **Q-3**).
- **Contraseña** para desbloquear (PBKDF2 600 000, y el **límite de intentos**:
  §9, **Q-1**).
- **Cifrado en reposo** del almacén (la clave del sistema + el sobre de la
  contraseña).
- Lo que la app escribe en el **portapapeles** y en la **captura de pantalla**
  (los importes en la pantalla de la cuota): §9, **Q-2**.
- **Borrado seguro** al «borrar todo de este dispositivo» (**S6**).

### 4.3 Un miembro de la casa

**Alcance.** El libro de la casa (todo lo que ve la casa) y lo que la casa le
enseña a los demás.

**Poder sin más.** Ver lo de la casa: gastos, importes, quién pagó, saldos,
miembros. Apuntar y cambiar gastos (si es editor o admin), confirmar
aportaciones (si es tesorero), y **proponer** correcciones de nombre.

**Lo que no puede.** Ver la **cuenta personal** de nadie (contactos, deudas,
ingresos, ajustes), ver los **ingresos** de nadie (**ni los admins**: lo
promete `legal/README.md` §3; el dominio aún dice otra cosa, **C-7**),
aprobar **su propia** corrección de nombre, confirmar **su propia**
aportación si hay otro tesorero, quitarse a sí mismo de la casa si tiene saldo
pendiente.

**Medida.**

- Los **roles** (`admin`, `editor`, `member`) y el **tesorero** se aplican **en
  el backend**, en el plegado: un evento que no cumple la regla «quien puede
  qué» **no cuenta** (`docs/mapa/dominio.md` §3.3, regla 2), y su `code` es el
  que la interfaz ya conoce (`forbidden`, `own_correction`,
  `own_needs_other_treasurer`, `not_treasurer`, `pot_needs_treasurer`).
- La **firma** del autor de cada evento: no se puede escribir un evento en
  nombre de otro (**S3**).
- La **rotación de la clave de casa** (épocas) cuando alguien sale o se echa a
  alguien: quien se va **ya no puede leer nada** desde su salida
  (`docs/legado-ts/tasks/L-diseno.md`, «Épocas de la clave de casa»).
- `ownOnly` para lo que se ve de los demás.

> **El adversario más peligroso de esta lista no es un atacante: es un miembro
> con un `admin`.** El admin ve la casa entera y puede cambiar el reparto, los
> porcentajes y los gastos. Lo que **no** puede es ver la cuenta personal ni
> los ingresos de nadie. Y su poder **está en el historial**: todo lo que hizo
> queda firmado y con fecha.

### 4.4 El servidor (popdata)

**Alcance.** El buzón y la señalización.

**Poder sin más.** Ver los **metadatos**: el `personId` del destinatario, el
`deviceId` de quien manda, el tamaño y el momento de cada paquete, y la IP de
la conexión (en memoria, **no se guarda**: `legal/registro-de-actividades.md`).

**Lo que no puede.** Abrir un paquete: **no tiene la clave del libro**. El
paquete es un sobre v1 (XChaCha20-Poly1305) con el AAD
`"cdc-v1|<book>|<epoch>"`, cifrado en el dispositivo con la clave de casa. Al
servidor le llega **bytes**.

**Medida.**

- **Cifrado de extremo a extremo**: el cifrado se hace **antes** de salir del
  dispositivo.
- El servidor solo **enruta**: `put`, `fetch`, `ack`.
- **Límites** del protocolo: 50 destinatarios por paquete, 1 MiB por paquete,
  7 días de caducidad, 60 días sin conexión, 1 año sin uso de la identidad.
  Los mensajes que no se entienden **se confirman y se guardan**, no se borran
  (`docs/mapa/dominio.md` §8.4).
- El **saludo con reto**: el servidor manda un `nonce`, el dispositivo firma
  `"popdata-auth-v1" || nonce || id` con Ed25519 y lo manda como `auth`. El
  servidor no ve la clave privada.
- La **invitación** se manda **una sola vez**: cuando el `personId` aún no está
  registrado en el servidor. Después ya no se vuelve a mandar, así que no es
  un secreto reutilizable.

> **Lo que aquí **no** se afirma.** Este mapa afirma lo que el servidor **no**
> puede ver (el contenido) y lo que sí (los metadatos). **No** afirma nada
> sobre la seguridad **del propio servidor**: su repositorio no estaba
> disponible al escribir esto, así que lo que no se ha podido leer está en
> **Q-13**.

> **El riesgo del servidor no es que lea: es que niegue.** Un servidor malicioso
> puede **no entregar** un paquete (censura) o **rechazar** a un dispositivo.
> Contra eso están los **resúmenes** (cada dispositivo dice lo que tiene, cada
> 30 s por libro) y el **canal directo** (WebRTC entre dispositivos, que no
> pasa por el servidor). Y contra la censura de los datos, el **libro es la
> historia firmada**: lo que falta se puede reclamar con un resumen.

### 4.5 La red

**Alcance.** Todo lo que viaja entre dispositivos y hacia el servidor.

**Poder sin más.** Ver las cabeceras (IPs, tamaños, tiempos). En una red local
adversaria, ver el tráfico **de WebRTC**, que **no** va cifrado por la app
(va cifrado por DTLS, que es lo que hace WebRTC por debajo).

**Medida.**

- El tráfico hacia el servidor va **dentro del sobre** (§4.4).
- El tráfico directo entre dispositivos va cifrado por **DTLS-SRTP** (lo
  aporta WebRTC): el **SRTP** no es una medida de esta app, pero **sí** hay que
  comprobarla (§8, F7).
- En la red local (F7) la oferta y la respuesta de WebRTC viajan **en un QR**:
  el QR es el transporte, y el contenido va cifrado.
- El **Tailscale** o una red privada: es una medida de la **red**, no de la
  app, pero la app tiene que funcionar con ella (`docs/roadmap.md`, F7). El
  criterio de aceptación de F7 es sincronizar en la misma red **sin salida a
  internet**.

### 4.6 Una versión antigua de la app

**Alcance.** Los datos del dispositivo (el libro, tal como está) y su propia
interfaz.

**Poder sin más.** Ver lo que la versión vieja sabe leer; escribir con las
reglas viejas (que son **más laxas**: por ejemplo, en F1–F3 cualquiera puede
confirmar una aportación, y no hay roles).

**Lo que no puede.** Enganar a una versión nueva: **la firma no depende de la
versión**; los libros que necesitan una versión más nueva se marcan con
`book_requires` y **la versión vieja no deja escribir en ellos**
(`update_required`), de modo que no puede calcular mal las cuentas ni
corromper el libro.

**Medida.**

- El **registro de tipos** (`REGISTRY`) y el `CORE_PROTOCOL`: lo que no se
  conoce **se guarda y no cuenta**.
- `book_requires { proto, reason }` con `reason: "feature"` (avisa, no bloquea)
  o `"accounts"` (bloquea: hay que actualizar).
- Los **libros congelados**: toda versión nueva tiene que plegar los libros de
  ejemplo de las versiones viejas **igual**.
- La **firma de cada evento** es válida para siempre: una versión vieja no
  puede **refirmar** lo que ya está firmado.

> **La amenaza de 4.6 es la razón de ser del «registro de cambios»**: una
> versión vieja **no puede** reescribir la historia, solo **añadir** cosas que
> las nuevas no cuentan hasta que se actualizan.

---

## 5. Las amenazas, por fase

Cada amenaza: **id**, **qué pasa**, **de quién** (§4), **la medida**, y **el
requisito verificable** (§8). La columna «Fase» es la fase en la que la
amenaza **existe** (no la en que se arregla).

### 5.1 F1 · La casa y el reparto (todo en el dispositivo)

| # | Amenaza | De quién | Medida | Requisito (§8) |
|---|---|---|---|---|
| **T1.1** | **Otra app del dispositivo lee el almacén** y ve los gastos, los nombres y los importes en claro | 4.1 | El almacén se cifra en reposo (**C-1**, §7) y la carpeta de la app tiene los permisos del sistema. **Antes de F4** no hay claves de cuenta, así que el cifrado es con la **clave del aparato**, no con la contraseña. | F1-R1 |
| **T1.2** | **Un evento mal formado rompe el plegado** y deja la app sin estado (DoS local) | 4.1, 4.2 | **S2**: todo lo que entra se valida en Rust antes de escribir. Un evento con un `period` inválido **se ignora** y no rompe el plegado (`docs/mapa/dominio.md` §6.2, regla 5). | F1-R2 |
| **T1.3** | **Un importe disparado** (un `i64` enorme, un negativo) descuadra los saldos o desborda | 4.1, 4.2 | El dinero es **`i64` de céntimos enteros**, con un **tope** en la validación de entrada (el legado usaba `max(100_000_000)`). El `split` rechaza pesos e importes que no sean enteros ≥ 0. | F1-R3 |
| **T1.4** | **Un nombre con HTML o con 10 000 caracteres** se guarda y luego se inyecta al pintarlo | 4.1, 4.3 | Los **límites de cada nombre** (`docs/mapa/dominio.md` §11, **D-W**) y, en la interfaz, **nada de HTML desde datos**: React escapa por defecto y **no se usa `dangerouslySetInnerHTML`**. **Ojo**: la propuesta de D-W hereda los límites del legado, y el legado **no ponía tope** al nombre del gasto, de la reserva ni de la corrección: el tope de esos tres hay que decidirlo en D-W (§6.1). | F1-R4 |
| **T1.5** | **Un comando de la interfaz hace de más**: la interfaz valida o calcula, y alguien la engaña | 4.1 | **S1**: los comandos **validan antes de escribir** (`docs/mapa/arquitectura.md` §3.1, regla 8) y devuelven el error con su `code`. La prueba es que **ningún dato se calcula en el frontend**. | F1-R5 |
| **T1.6** | **El permiso de Tauri es demasiado ancho**: la interfaz puede leer el disco entero o lanzar un proceso | 4.1 | **S4**: `capabilities/*.json` con la **lista explícita** de permisos, sin `core:default` amplio, sin `shell`, sin `process`, sin `http` libre. | F1-R6 |
| **T1.7** | **Un error de la app escribe el importe o el nombre en el log** (y el log se sube a un servidor de errores) | 4.1, 4.3 | **S5**: los logs llevan `code` y un **id de correlación**, nunca un nombre, un importe ni una clave. Una prueba que **falla** si aparece un texto de usuario en el log. | F1-R8 |
| **T1.8** | **Un fichero temporal con datos se queda en el disco** (un temporal de SQLite; en F2, la copia de seguridad; en F8, el ticket) | 4.2 | Los ficheros que escribe la app van al **directorio de la app** (el permiso de `fs` no deja escribir fuera: F1-R6), y los temporales se borran al terminar. | F1-R6, F2-R3 |
| **T1.9** | **Un almacén más nuevo se abre y se corrompe** (DoS y pérdida de datos) | 4.2 | El almacén **más nuevo se rechaza sin escribir** (`docs/mapa/arquitectura.md` §2.4, módulo `schema`; `docs/uml/F0/backend.md` §4.1). | F1-R9 |

### 5.2 F2 · Lo pagado, el bote, los saldos y la copia de seguridad

| # | Amenaza | De quién | Medida | Requisito (§8) |
|---|---|---|---|---|
| **T2.1** | **La copia de seguridad se abre sin contraseña** (se roba el fichero y se lee) | 4.2 | La copia es un **sobre v1** cifrado con PBKDF2-SHA256 (600 000 iteraciones, sal de 16 bytes) y **AAD** `cdc-backup-v1`. La contraseña **nunca** se guarda. Una copia con la contraseña equivocada **no** se abre: **error genérico**, sin decir qué falló. | F2-R1 |
| **T2.2** | **La copia no se borra del disco** (la persona la exporta y la deja) | 4.2 | La app **no elige** dónde se guarda: usa el selector del sistema. El aviso dice que el archivo lleva los datos cifrados y que lo borre ella. | F2-R2 |
| **T2.3** | **«Borrar todo de este dispositivo» no borra del todo** (el WAL de SQLite, los ficheros, la copia en el portapapeles) | 4.2 | **S6**: el borrado **vacía el almacén y los ficheros de la app** (incluido el WAL de SQLite: `VACUUM` o borrar el fichero), y **avisa** de lo que no puede borrar (el portapapeles, las copias que la persona haya hecho). | F2-R4 |
| **T2.4** | **Importar una copia manipulada** mete un libro falso o un importe alterado | 4.1, 4.2 | La copia lleva su **versión** (`BACKUP_VERSION`): una más nueva **no se abre** (`backup_newer_version`). El bloque va **autenticado** (etiqueta de Poly1305), así que un archivo tocado **no** se descifra. Y lo que se restaura se **vuelve a validar** al plegar: un evento que no vale no cuenta. | F2-R5 |
| **T2.5** | **Los importes y los nombres van al log** de la aplicación | 4.1, 4.3 | **S5**, como en F1: el log de errores de la app **no** lleva importes ni nombres. | F2-R6 |
| **T2.6** | **El bote muestra un saldo negativo** y alguien lo usa para pagar de más | 4.3 | `pot_insufficient`: el bote **no** deja pagar más de lo libre, y la caja **puede** ser negativa (es un dato real, no un error). La regla la aplica el backend al plegar. | F2-R7 |
| **T2.7** | **Un miembro con saldo pendiente se quita de la casa** y se lleva su deuda | 4.3 | `member_has_balance`: nadie sale con saldo pendiente. **Regla del plegado**, no de la interfaz. | F2-R8 |

### 5.3 F3 · El mes: cuota, devoluciones y reservas

| # | Amenaza | De quién | Medida | Requisito (§8) |
|---|---|---|---|---|
| **T3.1** | **Alguien aplaza o salta un cargo para no pagar**, y el saldo no cuadra | 4.3 | Los estados del cargo (`planned`, `skipped`, `postponed`, `paid`) los lleva **el evento**; el saldo se **deriva** de los eventos válidos. Los cargos ya pagados **no se mueven** aunque cambie el gasto (`docs/mapa/dominio.md` §11, **D-V**). | F3-R1 |
| **T3.2** | **Una devolución mayor que lo que se debe** deja el bote negativo sin control | 4.3 | `refund_too_big`, `reserve_insufficient`, `pot_insufficient`: los tres se comprueban **contra el estado**, en Rust, antes de escribir. | F3-R2 |
| **T3.3** | **Un reloj del dispositivo mal puesto** salta un plazo o degrada a un admin antes de tiempo | 4.2, 4.3 | **El plazo no depende del reloj del dispositivo**: se usa la hora del **servidor** (con desfase) y, ante la duda, **se espera más, nunca menos** (`docs/mapa/dominio.md` §7.3). En F1–F3 no hay plazos; en F4, con la hora sospechosa la baja de admin **no** se aplica sola. | F3-R3, F4-R8 |
| **T3.4** | **Un plan de pagos se usa para cambiar un saldo** | 4.3 | Un plan de pagos **no cambia ninguna cuenta** (`docs/mapa/dominio.md` §4.11): es un dato, no un movimiento de dinero. La prueba es que el saldo es **igual** con y sin plan. | F3-R4 |

### 5.4 F4 · Cuentas reales, sincronización y popdata

La fase más delicada: aquí aparecen **las claves**, **la red** y **el
servidor**.

| # | Amenaza | De quién | Medida | Requisito (§8) |
|---|---|---|---|---|
| **T4.1** | **Alguien entra en la cuenta con la contraseña** | 4.2 | PBKDF2-SHA256 con 600 000 iteraciones y sal de 16 bytes. El **límite de intentos** es una **duda** (§9, **Q-1**): el legado no lo tiene y el roadmap tampoco lo pide. | F4-R1 |
| **T4.2** | **La clave privada de la persona sale del dispositivo** | 4.1, 4.4, 4.5 | Solo sale en el **archivo de recuperación**, y solo **cifrado con su contraseña**. En el almacén, la clave privada va **dentro de un sobre**; en el sistema, con la **clave del sistema**. | F4-R2 |
| **T4.3** | **Un evento falsificado**: alguien escribe un cambio como si fuera de otra persona | 4.1, 4.3, 4.5 | **S3**: cada evento lleva la **firma Ed25519** de su autor sobre el **JSON canónico** (claves ordenadas, sin espacios) **sin** el campo `sig`. Al plegar, la firma se **comprueba** y el `deviceId` **va dentro de lo firmado**. Un evento con firma inválida **no cuenta** (`Rejected` con su `code`). | F4-R3 |
| **T4.4** | **Un paquete del buzón es manipulado en el camino** | 4.5 | El sobre va cifrado **y** autenticado (etiqueta de Poly1305) con el **AAD** `"cdc-v1\|<book>\|<epoch>"`: un paquete de otro libro, o de otra época, **no se abre**. | F4-R4 |
| **T4.5** | **El servidor lee el contenido** | 4.4 | El cifrado es **de extremo a extremo**: lo cifra el **dispositivo**, con la clave del libro; el servidor solo ve bytes. La prueba es contra el **servidor de verdad**: el cliente de popdata **no** puede abrir lo que él mismo mandó. | F4-R5 |
| **T4.6** | **El servidor entrega un paquete manipulado o un evento con la firma de otro** | 4.4 | La **firma** es la que manda: un paquete alterado **no** pasa la etiqueta; un evento con firma inválida **no cuenta**. El servidor puede **mentir con metadatos**, pero no **falsear un cambio**. | F4-R6 |
| **T4.7** | **Un miembro sin rol hace de admin** (crea gastos, cambia los porcentajes, echa a alguien) | 4.3 | Los **roles se aplican en el plegado** (F4 es cuando empiezan a valer): `forbidden`, `last_admin`, `not_treasurer`, `own_needs_other_treasurer`, `pot_needs_treasurer`. Y **nadie decide lo suyo**. | F4-R7 |
| **T4.8** | **El que se va de la casa sigue leyendo** lo que pasa después | 4.3 | **Épocas de la clave de casa**: al salir o echar a alguien se rota la clave (evento `key_rotated`) y la clave nueva va **sellada solo** para los que quedan. Quien se fue, ya no abre los paquetes nuevos. | F4-R9 |
| **T4.9** | **Un evento de una versión más nueva se pierde o se borra** | 4.6 | **S7**: lo que no se entiende **se guarda y no cuenta**, **nunca** se borra; lo que se descarta (lo que no es de la app) se **aparta 90 días**, va en la copia de seguridad y se relee al actualizar. | F4-R10 |
| **T4.10** | **Una versión vieja calcula mal las cuentas** (saldo, reparto) y alguien paga de menos | 4.6 | `book_requires { proto, reason: "accounts" }` + `required: true`: la versión vieja **no deja seguir** hasta actualizar. Con `reason: "feature"` avisa pero no bloquea. | F4-R11 |
| **T4.11** | **Un cambio propio se queda sin entregar** y la persona no sabe si se ha perdido | 4.3 | **Resúmenes** por libro (cada 30 s), **columnas de entrega** («tus dispositivos» / «la casa») y **cambios rechazados** con su `code`. | F4-R12 |
| **T4.12** | **Una invitación se reutiliza o se usa sin permiso** | 4.3, 4.5 | El secreto (32 bytes) **solo** sale una vez; al libro va **el hash** (SHA-256). **Caducidad** (1–30 días) y **usos** (1–20). Un código **caducado** es `invite_expired`; uno **inválido** es `invite_code_invalid` (no se distingue si no se debe). | F4-R13 |
| **T4.13** | **La recuperación de la cuenta la usa cualquiera** | 4.3 | Solo el **contacto de confianza** (que tiene que **compartir casa**: `not_housemate` al elegirlo) firma el `person_rekeyed`, y solo en las casas que comparte con la persona perdida. El `personId` **no cambia**: la cuenta se recupera, no se suplanta. **Ojo**: el legado deja firmar también a un **admin** de la casa; si el port lo hereda, un admin puede cambiar las claves de otro miembro y firmar en su nombre (§9, **Q-14**). | F4-R14 |
| **T4.14** | **El archivo de recuperación es una puerta abierta**: la cabecera legible lleva el **nombre de la persona** (y la fecha), como en el legado | 4.2 | La cabecera legible lleva **solo** la fecha y el número de libros (como la de la copia de seguridad). Los ids, los nombres y las claves van **dentro** del bloque cifrado. | F4-R15 |
| **T4.15** | **Los ingresos de una persona los ve otro** (o se deducen con una regla de tres) | 4.3 | Los ingresos van **cifrados** con la clave de casa (`sealed` en el evento) y **no se devuelven** a nadie salvo a la propia persona. Con `ownOnly` encendido, **los admins tampoco** ven los pagos de los demás. Promesa de `legal/README.md` §3; la fila del dominio que dice lo contrario se corrige en **C-7**. | F4-R16 |
| **T4.16** | **La IP se queda en los logs** del servidor o de la app | 4.4 | El servidor **no guarda la IP** (solo en memoria, para el STUN y el límite por IP). La app **no la registra** (**S5**). | F4-R17 |
| **T4.17** | **El bloque de la cuenta no se puede abrir en otro dispositivo** (o se abre con la contraseña de otro) | 4.2 | El **archivo de recuperación** se cifra con **la contraseña de la cuenta** en el momento de descargarlo, con **su propia sal** (la del archivo): la contraseña nueva **no** abre el archivo viejo, y la vieja **sí** (un archivo no se anula). La app lo dice. | F4-R18 |

### 5.5 F5 · La cuenta personal

| # | Amenaza | De quién | Medida | Requisito (§8) |
|---|---|---|---|---|
| **T5.1** | **Una persona ve las deudas de otra** | 4.1, 4.3 | La cuenta personal es **privada**: el libro `me:` solo lo ve su dueño; el `pair:` solo las dos partes. En el backend, **la búsqueda es por `(id, libro)`**, nunca solo por `id`. | F5-R1 |
| **T5.2** | **Un contacto se borra con deudas** y desaparece el historial | 4.3 | `contact_has_debts`: no se puede borrar un contacto con deudas. | F5-R2 |
| **T5.3** | **Una deuda se acepta sin que la otra parte lo sepa** | 4.3 | En el `pair:` la deuda **nace pendiente** (`debt_accepted` / `debt_rejected`); solo la **otra parte** decide (`cannot_decide` si no). | F5-R3 |
| **T5.4** | **Una devolución de deuda es mayor que lo que queda** | 4.3 | `repayment_too_big`, comprobado contra el estado al plegar. | F5-R4 |
| **T5.5** | **Los nombres de los contactos (gente sin cuenta) se filtran** a la casa | 4.3 | El libro `me:` **no** va a los dispositivos de la casa: solo a los de la persona. El **ticket** es el caso delicado: los **nombres acortados** van en el `me:`, **nunca** en la casa (§8). | F5-R5, F8-R3 |

### 5.6 F6 · Refinamientos del mes

| # | Amenaza | De quién | Medida | Requisito (§8) |
|---|---|---|---|---|
| **T6.1** | **Quien pide una corrección de nombre la aprueba** | 4.3 | `own_correction`: lo tiene que aprobar **otra** persona de la casa. La regla es del plegado. | F6-R1 |
| **T6.2** | **Un plan de pagos se pone a alguien sin su consentimiento y le fija una deuda** | 4.3 | `poner_plan` lo pone **un admin** (`forbidden` si no), y **no cambia ninguna cuenta**: solo dice cuánto y para cuándo. | F6-R2 |
| **T6.3** | **Un plan manipulado** con plazos que no cuadran | 4.1 | `installments_total`: los plazos tienen que **sumar** el importe; se comprueba antes de escribir. | F6-R3 |

### 5.7 F7 · Sincronizar sin servidor (QR en la red local)

| # | Amenaza | De quién | Medida | Requisito (§8) |
|---|---|---|---|---|
| **T7.1** | **Alguien lee el QR** de la oferta y se mete en la sesión | 4.2, 4.5 | La oferta de WebRTC viaja **dentro del QR** y la oferta **no lleva la clave de la casa**: la sincronización **sigue** necesitando las claves de los libros. `bad_offer` / `bad_qr` cuando el QR no vale. | F7-R1 |
| **T7.2** | **La sincronización en la red local manda datos a internet** (y el «PENDIENTE» de los términos de uso es una mentira) | 4.5 | La prueba de F7 es **sin salida a internet**: se comprueba que **no** hay peticiones fuera de la red local. | F7-R2 |
| **T7.3** | **El QR se queda en la pantalla** (o en una foto) | 4.2 | El QR **caduca**: la sesión de emparejamiento tiene un plazo corto y, al terminar, se **descarta**. | F7-R3 |
| **T7.4** | **Un intermediario en la red local** lee o cambia los paquetes | 4.5 | DTLS-SRTP (lo aporta WebRTC) **más** el cifrado de la app: los paquetes van **dentro del sobre** del libro, como en el buzón. **Las dos capas**. | F7-R4 |

### 5.8 F8 · Tickets

| # | Amenaza | De quién | Medida | Requisito (§8) |
|---|---|---|---|---|
| **T8.1** | **La foto del ticket sale del dispositivo** (a un OCR en la nube, a una galería, a un servidor) | 4.1, 4.4, 4.5 | **El OCR es local** (nativo, en Rust: `docs/mapa/arquitectura.md` §7) y la foto **no se guarda nunca** (`docs/mapa/dominio.md` §4.10). La prueba de F8 es **sin red**. Los PDF con texto se leen **sin OCR**. | F8-R1 |
| **T8.2** | **El lector del OCR se baja de un CDN** (o de un sitio que no es el nuestro) y, al bajarlo, se entera de quién lee un ticket | 4.5 | El lector y los datos de idioma van **en la app** (como en el legado, `docs/legado-ts/tasks/UI7-leer-tickets.md`: copiados en el build, **nunca de un CDN**) y se cargan **solo** cuando se pide una lectura: leer un ticket **no** hace ninguna petición de red. | F8-R2 |
| **T8.3** | **Lo que una persona llama a un producto se comparte con la casa** | 4.3 | Los **nombres acortados** van en el libro **`me:`** (privado), **nunca** en el de la casa. La casa ve los **productos** (`items`), no el nombre que le puso su dueño. | F8-R3 |
| **T8.4** | **Un producto se apunta a la casa equivocada** y se ve lo de otra casa | 4.3 | Al guardar, **cada casa recibe una compra con la suma de sus productos y solo sus productos**: **ninguna** casa ve lo que se puso en otra. Es una regla del backend, no de la interfaz. | F8-R4 |
| **T8.5** | **Un ticket manipulado** con un total que no cuadra | 4.1 | `purchase_items_mismatch` y `purchase_too_many_items`: se avisa **antes** de guardar, y el backend lo comprueba. | F8-R5 |

### 5.9 F9 · Ajustes visuales

| # | Amenaza | De quién | Medida | Requisito (§8) |
|---|---|---|---|---|
| **T9.1** | **Un ajuste deja la app inservible** (letra gigante, contraste nulo) | 4.2 | «Restablecer ajustes» **siempre** alcanzable, y el recorrido de estrés visual pasa con los valores extremos. | F9-R1 |
| **T9.2** | **Los ajustes de una persona se leen en otro** (si se guardan en el dispositivo y el dispositivo cambia de dueño) | 4.2 | Los ajustes van en el libro **`me:`** (de la persona, no del aparato) — o, si se decide lo contrario (§9, **Q-4**), se **borran** al recuperar la cuenta. | F9-R2 |

---

## 6. Las medidas transversales

Valen en **todas** las fases. No son «temas de una fase»: son la base.

### 6.1 Validación en Rust de toda entrada (**S2**)

**La regla.** Todo lo que llega por un comando se valida **antes** de que
toque el almacén, en este orden:

1. **Forma**: el tipo, el formato y la longitud. Un id mal formado responde **igual** que uno que no existe.
2. **Rango**: importes, pesos, periodos, fechas, números de usos y días.
3. **Pertenencia**: la persona es miembro de la casa; el gasto es de la casa; el `period` es `YYYY-MM`.
4. **Regla de negocio**: la del dominio (`docs/mapa/dominio.md` §4).
5. **Permiso**: el rol, el tesorero, y **nadie decide lo suyo**.

El orden importa: **se valida antes del permiso**, para que el error no
dependa de quién pregunta.

**Dónde está el límite de cada nombre**: `docs/mapa/dominio.md` §11, **D-W**
(la tabla buena, por comando). `docs/mapa/arquitectura.md` §3.4.2 **enlaza**
con ella; no la repite.

**El tope que falta.** La propuesta de D-W hereda los límites del legado, y el
legado **no ponía tope** al nombre del gasto, de la reserva ni de la corrección
(solo «no vacío»): un nombre de 10 000 caracteres entraría. Hace falta un
**máximo absoluto** para todo nombre; este mapa lo recomienda, y el número se
decide en **D-W** (F0.1), no aquí.

**El tope de los importes.** El legado acotaba los importes a
`max(100_000_000)` (céntimos). Ese tope **se hereda** y vive en la
validación de entrada, no en la regla del dinero.

### 6.2 Permisos mínimos de Tauri (**S4**)

La app **no** es una página web con permisos: es un programa de escritorio con
un puente. Lo que se declara:

| Qué | Cómo |
|---|---|
| **El modelo de permisos** | `src-tauri/capabilities/*.json` (o `.toml`), con la **lista explícita** de permisos de cada plugin, **una capability por ventana**. Sin `core:default` amplio: se conceden **uno a uno** los que se usan (`core:event:allow-listen`, `core:event:allow-unlisten`, `core:window:allow-set-title`, `core:app:allow-version`…). |
| **Los comandos de la propia app** | **Por defecto, Tauri deja que la interfaz llame a todos los comandos registrados**. Eso hay que **restringirlo**: con `AppManifest::commands` en `build.rs` se declara **qué** comandos expone la app. Sin eso, la lista de `docs/mapa/arquitectura.md` §3.4 es la frontera, pero **no la impone Tauri**. |
| **Una ventana sin capability no tiene IPC** | Una webview que no encaja en ninguna capability «no tiene acceso a la capa IPC». Es la **frontera real**, y por eso la capability es **por etiqueta de ventana**, no por título. |
| **El sistema de ficheros** | Solo los **paths de la app** (el almacén, la carpeta de datos), con un *scope* declarado. Nunca `$HOME/*`, nunca `**`. Y **`app.appDirectoriesOverride` a una subcarpeta de la app**: con `"./"`, `fs:default` deja leer (y escribir) **junto al ejecutable**, y en Windows eso permite **dejar una DLL** que se carga al arrancar: **ejecución de código**. |
| **Los plugins que no se usan, no se declaran** | `shell`, `process`, `http`, `os` (la huella del aparato), `notification`, `clipboard-manager` (salvo para copiar un código de invitación, y solo ese), `opener`, `dialog`, `sql` (**escritura arbitraria**), `store`, `log`, `deep-link`, `websocket`, `localhost`. |
| **El asset protocol** | `app.security.assetProtocol.enable` **en `false`**: sirve ficheros del disco al WebView, y solo con un `scope` explícito. En V2 **no hay** plugin `protocol` (era de V1). |
| **La red** | El permiso de red es del **sistema** (Android: `INTERNET`, que ya viene en la plantilla de Tauri), no de Tauri. La app **no** usa el plugin `http` para nada que no sea el servidor de sincronización, y ese cliente es **del backend**. En Android, `usesCleartextTraffic` en **`false`**. |
| **La CSP** | `app.security.csp` **explícita** (ver §6.3). **Tauri no pone ninguna por defecto** (el valor por defecto es `null`): sin esto, no hay CSP. |
| **El `unsafe` de Rust** | `#![forbid(unsafe_code)]` en los crates del backend: la app no usa `unsafe`. **Esto es una decisión del proyecto, no un requisito de Tauri** (la documentación de Tauri no lo pide). Las dependencias que lo usen (si las hay) están **aisladas** y revisadas. |
| **El contexto de la webview** | `withGlobalTauri: false` (ya es el valor por defecto): la interfaz **no** tiene el objeto global de Tauri. |
| **Las ventanas** | Cada ventana con **etiqueta única** y **su propia capability**. Si alguna vez hay una ventana «de más alto privilegio» (un diálogo del sistema, una vista de depuración), su capability es **más estrecha**. |
| **El aislamiento** | `app.security.pattern` en `isolation` **si** el coste de un paso de build extra se acepta: cada mensaje del IPC pasa por una aplicación en un `<iframe>` con sandbox que puede rechazarlo. Con `brownfield` (el valor por defecto) el frontend habla **directo** con el núcleo. |
| **El prototipo** | `app.security.freezePrototype` en `true`: `Object.freeze(Object.prototype)` como script de inicio **endurece el frontend contra la contaminación de prototipos**. Ojo: rompe las librerías que amplían los prototipos nativos (algunos polyfills), así que hay que probarlo **antes** de publicarlo. |

**Por qué importa**: el puente de Tauri es una puerta que el **frontend** abre.
Si el frontend puede pedir cualquier permiso, un XSS en la interfaz es una
ejecución de código con los permisos de la app.

**Por qué `core:default` no vale.** No es «un permiso grande»: son **nueve**
permisos de módulo (`app`, `event`, `image`, `menu`, `path`, `resources`,
`tray`, `webview`, `window`). Y arrastran cosas que esta app **no** quiere:
`core:event:default` incluye `allow-emit` y `allow-emit-to` (emitir eventos a
**cualquier** ventana), `core:webview:default` incluye
`allow-internal-toggle-devtools`, y `core:window:default` son **28**
permisos. Con la lista explícita, cada permiso tiene que **justificarse**.

**Lo que el modelo de capabilities **no** protege** (y hay que decirlo, porque
es donde se suele confiar de más): el Rust **malicioso o inseguro**, los
**scopes demasiado laxos**, una **comprobación mal hecha** dentro de un
comando, un **0-day** del WebView del sistema y los **ataques de la cadena de
suministro**. La propia documentación de Tauri lo dice. Por eso **S1** (el
backend valida) y **S2** (toda entrada se valida en Rust) **no** se pueden
apoyar solo en las capabilities: son la **segunda** capa, no la primera.

**Y el alcance real del IPC**: Tauri comprueba, en **cada** llamada, que el
origen está permitido, que está en alguna capability y que los scopes lo
permiten; si algo falla, **el comando no se ejecuta nunca**. Ese es el
mecanismo del que hay que fiarse.

### 6.3 CSP y nada de HTML desde datos

- **La CSP hay que ponerla**: el valor por defecto de `app.security.csp` es
  **`null`**, es decir, **no hay CSP** hasta que se configura. Tauri **añade
  solo** los nonces y los hashes de los scripts y los estilos **locales**, así
  que la CSP se escribe sin ellos:

  ```json
  "csp": {
    "default-src": "'self'",
    "connect-src": "ipc: http://ipc.localhost",
    "img-src": "'self' asset: http://asset.localhost blob: data:",
    "style-src": "'unsafe-inline' 'self'",
    "script-src": "'self'"
  }
  ```

  `connect-src` necesita `ipc: http://ipc.localhost` para que el IPC
  funcione; `asset:` solo vale si `assetProtocol.enable` está activo.

- **`script-src` sin `data:` ni `blob:`**: con un nonce o un hash en la
  directiva, los navegadores **ignoran** el `'unsafe-inline'`, y sin eso un
  `<script src="data:text/javascript,…">` se ejecuta. Tauri avisa de esto
  explícitamente.
- **No hace falta `dangerousDisableAssetCspModification`**: si hay que
  escribir `'unsafe-inline'` a mano en `style-src`, esa clave **desactiva** la
  protección de los estilos y de los scripts locales, y la propia
  documentación avisa de que la app «puede quedar vulnerable a XSS sin esta
  protección de Tauri». Como los estilos de la app son propios, se pueden
  evitar.
- **Sin `unsafe-eval`** (y sin `'wasm-unsafe-eval'`, salvo que el frontend
  use WebAssembly: aquí no).
- **La interfaz no pinta HTML que venga de datos**: React escapa por defecto y
  **no** se usa `dangerouslySetInnerHTML` ni `innerHTML`. Los nombres de las
  personas, los conceptos de los gastos, las notas y los mensajes de los
  tickets son **texto**, nunca marcado.
- **Las URLs de los datos** (un `src` o un `href` de un dato) no se aceptan
  sin validar el esquema: solo `https:` (y `mailto:` cuando haga falta).

### 6.4 Nada sensible en los logs (**S5**)

**Lo que NO va nunca en un log, un `panic!`, un `eprintln!` o un mensaje de
error que se muestre al usuario:**

| Qué | Por qué |
|---|---|
| Nombres de personas, de gastos, de contactos | Son datos personales: un log se copia y se queda. |
| Importes y saldos | Son el dato más delicado (delatan ingresos). |
| Claves (de persona, de casa, de libro), **en cualquier forma** | Un log de una clave es una fuga. |
| Contraseñas y sus derivadas | Nunca. |
| Códigos de invitación (el **secreto**, no el hash) | Salen una vez; si van a un log, salen dos veces. |
| El `personId` como identificador de persona | Es un identificador, pero si va a un log que sale del dispositivo, correlaciona. Se puede usar el `deviceId` o un id de correlación. |
| El contenido de los paquetes, los mensajes del buzón y los tickets | Con el libro y sus claves. |

**Lo que sí va**: el `code` del error, un **id de correlación** (por comando),
el nombre del comando, el **número** de versión de la app y del `proto`, y el
tiempo. Nada más.

**Los errores que ve la persona** son el `message` del backend
(`docs/mapa/arquitectura.md` §3.1): **nunca** la pila, nunca el cuerpo crudo.
Un error interno es `unexpected` con un texto fijo.

### 6.5 Borrado seguro (**S6**)

**«Borrar todo de este dispositivo»** tiene que borrar, de verdad:

| Qué | Cómo |
|---|---|
| El almacén (libros, eventos, claves, identidad, metadatos) | Borra el fichero de SQLite **y** su `-wal` y su `-shm`, o `VACUUM` + truncar. |
| Los ficheros de la app (copias, temporales, imágenes del ticket) | Los borra la app. |
| La **clave del sistema** | Se borra la entrada del Keychain / Keystore. |
| El **portapapeles** | **No** se puede borrar (lo controla la persona). La app lo **avisa**. |
| Las **copias** que la persona exportó | **No** se pueden borrar (están fuera). La app lo **avisa**, con el texto exacto de lo que queda fuera. |
| Lo que ya está en **los dispositivos de los demás** | **No** se puede borrar: el libro de la casa es de la casa, y el `pair:` es de los dos. El libro `me:` solo está en los dispositivos de la persona, y el `person_rekeyed` cambia las **claves**, no borra nada (§5.4, T4.13). |

**El aviso tiene que ser exacto**: si dice «se ha borrado todo» y queda una
copia en el escritorio, es una mentira (`legal/borradores/es/privacidad.md`).

### 6.6 Límites

Los límites son la **defensa contra el agotamiento de recursos** y, a la vez,
la **promesa** que popdata ya cumple (`legal/registro-de-actividades.md`).

| Límite | Valor | De dónde sale |
|---|---|---|
| Destinatarios por paquete | 50 | El protocolo de popdata (`core/src/local/mailbox.ts`) |
| Tamaño de un paquete | 1 MiB | El protocolo de popdata |
| Caducidad de un paquete | 7 días | El protocolo de popdata |
| Un dispositivo sin conexión | 60 días | `legal/registro-de-actividades.md` |
| Identidad sin uso | 1 año | `legal/registro-de-actividades.md` |
| Usos de una invitación | 1–20 | `core/src/local/join.ts` (`MAX_USOS`) |
| Días de una invitación | 1–30 | `core/src/local/join.ts` (`MAX_DIAS`) |
| Época de la clave de casa | cada 30 días (y al salir alguien) | `docs/legado-ts/tasks/L-diseno.md` |
| Dispositivos «activos» | señales en los últimos 60 días | `docs/mapa/dominio.md` §4.9 |
| Importes | `i64` de céntimos, con tope de 100 000 000 | El legado (§6.1) |
| Nombres | los de cada comando (`docs/mapa/dominio.md` §11, **D-W**) | El legado |
| Límite de un ticket | 200 productos (`purchase_too_many_items`) | `docs/legado-ts/tasks/L8-nucleo-de-los-tickets.md` (el `code`, en `docs/mapa/arquitectura.md` §3.3) |
| Lo que se guarda sin entender | **sin límite** (nada se borra por ocupar) | `docs/mapa/dominio.md` §8.4 |

### 6.7 Lo que **no** es una medida

| Se dice a veces | Por qué **no** cuenta |
|---|---|
| «Los datos están cifrados en el dispositivo» (sin decir con qué clave) | El cifrado solo vale si la **clave** está protegida; si la clave está al lado, no hay nada. |
| «El servidor no ve nada» | El servidor ve **metadatos** (ids, IP, tamaños, tiempos). La afirmación correcta es: **no ve el contenido**. |
| «Es de extremo a extremo» | Lo es **el libro**, con la clave de la casa. La copia de seguridad y el archivo de recuperación son **de persona a persona**, no de extremo a extremo, y su contraseña es la que los protege. |
| «La clave del sistema protege el almacén» | Solo si el almacén **está cifrado** con ella. En F1–F3 no hay clave de cuenta, y por eso hay que cifrar con la clave del aparato (§7, **C-1**). |
| «El usuario decide» | La interfaz **no decide** (**S1**). Si una regla depende de que la persona no engañe a la interfaz, no es una regla. |

---

## 7. Lo que obliga a cambiar F0.1: se corrige **antes de F1**

Estas **siete** cosas **no** se pueden dejar para después: o cambian el **modelo de
datos** o cambian la **arquitectura** ya escrita, y el coste de corregirlas
después es una **migración de los datos ya publicados**.

> **El criterio**: si la corrección **cambia el formato de un evento ya
> publicado** o **el esquema del almacén**, se hace **antes de F1**. Si solo
> cambia **el comportamiento de un comando**, se puede hacer en su fase.

### 7.1 C-1 · El libro y el almacén de F1–F3: ¿cifrados o en claro?

**El problema.** `docs/mapa/dominio.md` §11, **D-O** decide que **en F1–F3 no
hay claves ni cifrado** (no hay cuentas), y avisa de que eso es una decisión
de **seguridad** que no se puede «cifrar después» sin una migración.
`docs/uml/F0/backend.md` §4.2 (el esquema v1) pone la clave del libro
**cifrada con la clave del dispositivo** en la tabla `libros` («La clave se
cifra con la clave del dispositivo»), pero **no dice de dónde sale esa clave de
dispositivo** ni cómo se protege.

En F1–F3 el almacén es un **SQLite en el disco del aparato**. En Android, el
sistema ya cifra el almacenamiento de la app; **en escritorio, no**.

**Lo que hay que decidir.** ¿Se cifra el libro en F1 con una **clave local del
aparato** (derivada, sin contraseña, atada a la clave del sistema), o se
acepta que los datos de F1–F3 estén **en claro** en el SQLite?

**Lo que propone este mapa.** **Cifrar desde F1**, con una clave de aparato:

- Se deriva de la **clave del sistema** (Keychain en macOS, Credential Manager
  en Windows, `secret-service` en Linux, Keystore en Android) y **se guarda en
  el almacén de credenciales del sistema**, nunca en el mismo SQLite que los
  datos.
- Con ella se cifran **las claves de los libros** (que en F1–F3 son claves de
  casa reales, aunque sin sincronización) y, por debajo, el contenido del
  libro.
- **No** es lo mismo que la cuenta de F4: esta clave **no** sale del aparato y
  no migra con la persona. En F4, el libro pasa a cifrarse con la **clave de la
  casa**, y las claves de casa de F1–F3 **se sella** para los miembros, como en
  F4. La rotación de la clave de casa en F4 **no** tiene que reescribir el
  almacén: solo cambia la clave con la que se sella la clave de casa.

**Por qué importa.** Es la **única** medida que protege los datos de F1–F3,
que son **una parte real de la casa** (la primera versión publicada es la que
recibe los datos de todas las demás). Sin esto, el port arranca con una
ventana de datos en claro que luego hay que cerrar con una migración de un
formato **ya publicado**.

**Qué hay que cambiar en F0.1.** En `docs/mapa/arquitectura.md`:
- §2.4 (`cdc-store`): el módulo `books` pasa a guardar **la clave cifrada con
  la clave del aparato**, y hay un módulo nuevo (`device_key`).
- §2 (`los crates`): `cdc-store` necesita poder cifrar → depende de
  `cdc-crypto` desde F1 (hoy `cdc-crypto` está **vacío** hasta F4).
- §5 (las fases): `cdc-crypto` deja de estar «vacío hasta F4» y pasa a
  tener contenido en F1 (el mínimo: **XChaCha20-Poly1305 + HKDF**).

Y en `docs/uml/F0/backend.md`:
- §4.2 (el esquema v1): la tabla `libros` ya tiene `clave` (blob): hay que
  **usar** esa columna y **no** dejarla para F4.

**Y en `docs/mapa/dominio.md`:** **D-O** deja de decidir «no se cifra en F1–F3»
y pasa a decidir lo de arriba. **Es la decisión que hay que tomar antes de
F1**, no una duda de F4.

### 7.2 C-2 · El `Event.sig`: ¿qué se firma exactamente?

**El problema.** `docs/mapa/dominio.md` §3.2 dice que la firma es «Ed25519 del
JSON canónico (claves ordenadas, sin espacios) del evento **sin** `sig`». Es
correcto, pero **no dice qué campos van dentro**. Si mañana se añade un campo
al evento, ¿se firma? ¿Qué pasa con un evento firmado al que le llega un campo
**desconocido**, que se puede **reinterpretar**?

**Lo que hay que decidir.** La **lista exacta** de campos que entran en el
JSON canónico, y la regla de qué hacer con un campo **desconocido** que llega
en un evento firmado.

**Lo que propone este mapa.**

- Se firma **el evento entero** salvo `sig`: `{v, id, book, author, device, seq, lamport, at, kind, data}`.
- **Todos** los campos van firmados, **incluido `data`**: el contenido del
  suceso es lo que se está autorizando.
- Un campo **desconocido** en `data` **se ignora** (regla 1 de §6.2 del dominio),
  pero **no se quita de la firma**: la firma cubre el JSON tal cual llegó. Si se
  ignorara antes de firmar, dos dispositivos podrían firmar el mismo suceso con
  datos distintos.
- El **`deviceId`** va dentro de lo firmado (ya está decidido en §3.2): sin
  él, un evento de un dispositivo se podría atribuir a otro de la misma
  persona.

**Qué hay que cambiar en F0.1.** En `docs/mapa/dominio.md` §3.2: la fila de
`sig` pasa a decir **la lista exacta** de campos que se firman. Y en
`docs/mapa/arquitectura.md` §4 (los puntos de extensión): la fila de
`Event.sig` deja de decir «el tipo de la firma, va vacío» y dice **la forma
exacta** que tendrá (la lista de campos), porque en F1 la **estructura** del
evento ya está y no se puede cambiar después.

### 7.3 C-3 · La clave de la casa en F1: ¿existe o no?

**El problema.** `docs/mapa/dominio.md` §3.1 dice que el libro `house:` tiene
«clave de casa aleatoria (32 bytes) con épocas», y que «las claves son de F4».
Pero **F1 ya crea casas** (`crear_casa`) y **el libro de la casa ya existe** en
F1. Si la clave de casa no existe hasta F4, ¿con qué se guarda el libro de la
casa en F1–F3?

**Lo que hay que decidir.** Si en F1 la casa **tiene** una clave de casa real
(32 bytes, en el almacén, cifrada con la clave del aparato), o si el libro de
la casa de F1–F3 **no tiene clave** (está cifrado solo con la clave del
aparato) y en F4 se le asigna una clave de casa.

**Lo que propone este mapa.** **La casa tiene clave desde F1**, y es la **misma
clave** que tendrá en F4: no se regenera al llegar F4 (si se regenerara, la
casa de F1 quedaría con una historia que no se puede abrir). En F4, la clave
de casa se **sella** (caja sellada X25519) para cada miembro con cuenta, y la
**rotación por época** empieza en F4.

**Por qué importa.** Es lo que hace que la transición a F4 **no** toque los
datos: en F4 solo se **sella** una clave que ya existe.

**Qué hay que cambiar en F0.1.** En `docs/mapa/dominio.md` §3.1: la columna
«Clave» de la tabla de los tres libros deja de decir «las claves son de F4» y
dice que la **clave de casa existe desde F1** (el valor) y que lo que llega en F4
es el **sello** y las **épocas**. Y en §5.2, el `house_created` ya lleva
`signingPublicKey` y `encryptionPublicKey` (vacíos hasta F4): **eso ya está
bien**, y no hay que cambiarlo.

### 7.4 C-4 · El almacén: ¿dónde está la clave del aparato?

**El problema.** C-1 dice «clave del aparato, en el almacén de credenciales del
sistema». En **Tauri V2** hay tres sitios posibles: el **Keychain** de macOS,
el **Credential Manager** de Windows, y el **Keystore** de Android. Y en
Linux, no hay uno estándar.

**Lo que hay que decidir.** La **lista de almacenes de credenciales** que la
app usa, y **qué pasa en Linux**, donde no hay uno fiable.

**Lo que propone este mapa.** Un **módulo `device_key`** en `cdc-store` con
**una interfaz** (`almacenar`, `leer`, `borrar`) y **una implementación por
plataforma**:

| Plataforma | Dónde |
|---|---|
| macOS | Keychain |
| Windows | Credential Manager |
| Android | Keystore (con respaldo por hardware si el aparato lo tiene) |
| Linux | `secret-service` (gnome-keyring, KWallet) **si** está disponible; si no, un fichero con permisos `0600` en la carpeta de la app, **con la advertencia** de que en ese caso la protección es la del sistema de ficheros, no una clave del sistema |

**Por qué importa.** Es la diferencia entre «los datos de F1–F3 están cifrados»
y «los datos de F1–F3 están cifrados con una clave que está al lado, en un
fichero que otro programa con tu usuario puede leer». La **segunda** es
cifrado decorativo.

**Qué hay que cambiar en F0.1.** En `docs/mapa/arquitectura.md` §2.4: el
módulo `device_key` entra en `cdc-store` (y su enumeración de plataformas, si
se quiere una lista por SO). Y en §2.5 (`cdc-sync`), nada.

### 7.5 C-5 · Los «materiales foreign» y el porte de la copia de seguridad

**Lo que ya está decidido (no es una duda).** `docs/mapa/dominio.md` §11,
**D-M** decide que «el **libro** guarda lo que es **compartido y firmado**» y que
«el **almacén** guarda lo que es **de este aparato**: la identidad, las claves,
lo que se sabe de cada aparato, el desfase del reloj, **lo que está apartado
por no entenderlo**». Su §5.5 lo refuerza: los mensajes que no se entienden van
«**En el almacén** (y en los «apartados»), no en un libro». El legado lo
confirma (`store.loadSetAside()` / `saveSetAside()`, en
`core/src/local/backup.ts`).

**Por qué no puede ser un evento de libro.** Un libro se **firma** y se
**pliega**, y lo apartado **no** es de nadie: es material de una versión que no
se entiende. Si lo apartado se metiera en un libro, un dispositivo tendría que
**firmar** material que no entiende, y el otro lo **rechazaría** por firma
inválida: el mecanismo de «guardar y no contar» (S7) se rompería.

**Lo que falta de verdad.** La decisión de **dónde** vive ya está tomada; lo que
**no** está escrito es el **detalle concreto** en el esquema v1: **qué tabla**
lo guarda, cómo se llama y qué columnas tiene (el `kind` desconocido, el
contenido en bruto, la fecha en que se apartó y la cuenta atrás de los 90 días).

**Lo que propone este mapa.** Lo apartado es **una tabla del almacén**
(`set_aside`), **como en el legado**: es material del **dispositivo**, no de la
casa. Va en la copia de seguridad (F2) y se relee al actualizar.

**Qué hay que cambiar en F0.1.** En `docs/uml/F0/backend.md` §4.2 (el esquema
v1): **añadir** la tabla `set_aside` con sus columnas, y en la lista de
módulos de `docs/mapa/arquitectura.md` §2.4 (`cdc-store`), el módulo que la
gestiona. En `docs/mapa/dominio.md` **no hay que cambiar nada**: §8.4 y **D-M**
ya dicen que lo apartado está en el **almacén**, no en un libro.

### 7.6 C-6 · El «corte» de una persona de la casa: ¿qué se borra de su lado?

**El problema.** Cuando alguien **sale** de una casa (`member_left`) o se le
**echa** (`member_removed`), su dispositivo **sigue teniendo** los eventos
que ya tenía: el libro de la casa entero, con todos los gastos y todos los
importes.

**Lo que hay que decidir.** Qué hace la app en el dispositivo de quien se va:
¿borra el libro de la casa? ¿lo conserva?

**Lo que propone este mapa.** **Conserva** el libro (no lo borra: es su
historial, y su copia de seguridad lo tiene) y **bloquea el acceso**: a partir
de ese momento, el dispositivo **no puede** sincronizar ese libro ni escribir en
él (`member_not_found` / `forbidden`). Y **rotar la clave de casa** (época
nueva) hace que, además, **no pueda leer** lo que se escriba después (§5.4,
T4.8).

**Por qué importa.** Es la diferencia entre «se va de la casa» y «se va de la
casa **y ya no ve nada nuevo**». Sin esto, alguien que se va sigue teniendo
acceso a los **cargos** y a los **pagos** de la casa.

**Qué hay que cambiar en F0.1.** En `docs/mapa/dominio.md` §2.2 (las reglas de
identidad) hay una regla 2 que dice que «el historial y los importes no se
borran», pero **no dice qué pasa con el que se va**. Y en
`docs/mapa/arquitectura.md` §3.4, `salir_de_casa` no dice qué pasa con el
libro en el dispositivo. **Es un cambio de una regla del dominio**, y por eso
tiene que decidirse **antes de F1**: la regla del plegado del `member_left` y
del `member_removed` ya está escrita y F1 la publica.

### 7.7 C-7 · Los ingresos: el dominio y el texto legal no coinciden

**El problema.** `docs/mapa/dominio.md` §4.1, fila `works` /
`monthlyIncomeCents`, dice: «**Cifrados** con la clave de casa. **Solo los admins
y la propia persona los ven**». Y `legal/README.md` §3 (decidido el 11/12/2026)
promete lo contrario: «**no los ve ninguna persona, ni los admins**; solo la app
los usa para el reparto (van cifrados con la clave de la casa y el cliente no los
devuelve nunca de otra persona)». Lo mismo dice
`legal/borradores/es/privacidad.md` («Tus ingresos no los ve nadie»).

Manda el **texto legal**: es la promesa publicada, y el mapa no puede prometer
menos (§1.1, regla 4). Pero el mapa del dominio dice otra cosa, y ese mapa es
la referencia de las reglas de negocio de las fases: si F4 se programa con la
fila tal como está, la app **devuelve** el ingreso de otra persona a un admin, y
la privacidad **deja de ser verdad**.

**Lo que hay que decidir.** Qué dice **exactamente** la fila del dominio: si los
ingresos los ve **solo** quien es el dueño del dato, o si hay algún caso en el
que un admin los necesita (por ejemplo, para comprobar un reparto por ingresos).
La respuesta es «no», salvo que aparezca un motivo nuevo: **el reparto por
ingresos lo hace la app, no el admin**.

**Lo que propone este mapa.** La fila pasa a decir: «Cifrados con la clave de
casa. **Los ve solo la propia persona**; ni siquiera los admins los ven. Los
escribe `income_updated`, que sigue **sin escritor ni regla** hasta que **D8**
se decida». Es decir: el mismo dato, la misma regla de plegado, pero **quien
puede leerlo** se recorta al dueño.

Ojo al matiz: `docs/mapa/dominio.md` §4.1 dice hoy que `ownOnly` **oculta los
ingresos de los demás** «con `ownOnly` encendido». Eso es **más débil** que lo
que promete `legal/README.md` §3, que no da palos: **no los ve nadie**, ni
admin, ni con la opción apagada. Con la fila corregida, `ownOnly` **deja** de
ocultar los ingresos (ya no los ve nadie) y pasa a ser la regla de los **cargos
y los pagos** de los demás.

**Lo que obliga a cambiar.** El **comportamiento** de los comandos que hoy
podrían devolverlos (`mis_ingresos` y los que devuelven la lista de la casa):
con la fila corregida, **ningún** comando devuelve el ingreso de otra persona,
**tampoco** a un admin, y **tampoco** con `ownOnly` apagado. Eso es un cambio de
**regla de plegado**, no de esquema: no cambia el formato del evento
(`income_updated` con el campo `sealed` sigue igual) ni el del almacén.

**Por qué importa.** Lo que una persona paga delata lo que gana: con la fila
como está, un admin de una casa ve los ingresos de los demás y puede hacer la
regla de tres. Eso es exactamente lo que `legal/README.md` §3 dice que **no**
ocurre. El texto legal y el comportamiento tienen que decir lo mismo.

**Qué hay que cambiar en F0.1.** En `docs/mapa/dominio.md` §4.1: la fila `works`
/ `monthlyIncomeCents` cambia «Solo los admins y la propia persona los ven» por
«**Los ve solo la propia persona**; ni los admins», y se enlaza con
`legal/README.md` §3 para que se vea de dónde sale. Y en
`docs/mapa/arquitectura.md` §3.4 (los comandos de F4) y §3.8 (los rechazos del
plegado): si algún comando devuelve el ingreso de otra persona, su error pasa a
ser el mismo que para cualquier otro dato ajeno (no un «solo los admins»).

**Fase en que estorba.** **F4**, y no por el esquema, sino porque F4 es la
primera fase con cuentas y con `ownOnly`: la regla se implementa **con** el
evento `income_updated` y **no** se toca después. Antes de F4 solo hay que
**corregir la fila del mapa** (que es un documento, no un dato publicado), pero
corregirla **antes** evita que F4 se programe con la regla equivocada.

### 7.8 Lo que **no** obliga a cambiar nada

Para que quede claro qué está **ya bien**:

| Lo que se audita | Por qué no hay que tocarlo |
|---|---|
| Los **puntos de extensión** de F1 (`Event.author`, `Event.device`, `Event.sig`, `Event.book`, la rejilla de eventos, `Miembro.role`, `Miembro.isTreasurer`, el reloj, `period`, `book_requires`, el registro de `kind`, los ids quemados, el `trait Store`, el `CORE_PROTOCOL`) | Ya están **con la forma puesta y el valor neutro**. F4 rellena, no cambia. |
| El **cifrado del sobre** (XChaCha20-Poly1305, HKDF, PBKDF2 600 000, sal de 16 bytes, AAD) | Ya está decidido en `docs/legado-ts/tasks/L-diseno.md` y en `core/src/local/crypto.ts`. El port **lo hereda tal cual**: el formato del sobre **no** se cambia en F4 (si se cambiara, el archivo de recuperación de la versión anterior dejaría de abrirse). |
| Los **códigos de error** | Son la interfaz entre la app y la persona; cambiarlos es cambiar textos ya traducidos. La lista no crece por seguridad: los `code` de seguridad son los que ya hay (`forbidden`, `unauthorized`, `not_found`, `bad_file`, `backup_newer_version`…). |
| La **firma del reto de popdata** (`"popdata-auth-v1" \|\| nonce \|\| id`) | Es el **contrato** con el servidor: cambiarlo rompe la conexión con el popdata de verdad. |

---

## 8. Requisitos verificables por fase

Cada fase se cierra con una **revisión de seguridad** contra esta tabla. Cada
fila dice **qué se comprueba** y **con qué prueba**. Una fila sin prueba
ejecutable no está escrita.

> **Las pruebas de la columna «Prueba»** son las que se pueden automatizar. Las
> marcadas con **(manual)** son las que necesitan a una persona delante (la
> revisión de permisos de Tauri, la CSP, los logs, el borrado). Las dos valen
> igual: la revisión de seguridad de la fase **no se da por buena** con las
> automáticas en verde y las manuales sin hacer.

### 8.1 F1 · La casa y el reparto

| # | Qué se comprueba | Con qué prueba |
|---|---|---|
| **F1-R1** | El libro y el almacén **no están en claro** en el disco del aparato | Prueba de integración: se crea una casa, se cierra la app, se **lee el fichero del almacén a pelo** y se comprueba que **no** aparece el nombre del gasto ni el importe. **Cifrado del libro con la clave del aparato (C-1).** |
| **F1-R2** | Todo evento con un campo mal formado **no rompe el plegado** | Prueba unitaria: eventos con `period` inválido, `kind` desconocido, `data` de tipo raro → el plegado **no entra en pánico** y el estado es el esperado. |
| **F1-R3** | Un importe disparado **no** entra | Prueba unitaria: importe `i64::MAX`, importe negativo, peso 0, `NaN` (si el tipo lo permite) → `validation` con el `campo` señalado, y **nada** escrito. |
| **F1-R4** | Un nombre con HTML o enorme **no** se guarda | Prueba unitaria de los límites (los de **D-W**, comando por comando): cada comando rechaza lo que pasa de su límite. Los tres que el legado no limitaba (gasto, reserva y corrección) necesitan el tope que **D-W** tiene que decidir (§6.1). Y prueba de la interfaz: un nombre con `<script>` sale **literal** en pantalla, no interpretado. |
| **F1-R5** | La interfaz **no calcula** | La prueba de integración de la fase (la del roadmap): todas las cifras de la pantalla salen de un comando. **Un `grep` al frontend** que falla si aparece `toFixed`, `Intl.NumberFormat`, `Math.round` o una suma de importes en `app/src/`. |
| **F1-R6** | Los permisos de Tauri son **mínimos** | **(manual)** Se lee `capabilities/*.json` y `tauri.conf.json`: la lista de permisos, plugin por plugin; **no** hay `shell`, `process`, `http`, `sql`, `store`, `os`, `protocol`, `notification`, `clipboard`; el `fs` no tiene `$HOME/*` ni `**`; y `appDirectoriesOverride` **no** es `"./"` (si lo fuera, `fs:default` deja escribir junto al ejecutable: una DLL en Windows = ejecución de código). Y en `build.rs`, el `AppManifest::commands` declara **qué** comandos de la app quedan expuestos (por defecto, Tauri los deja **todos**). La **prueba**: una app de prueba con la capability de `fs` denegada **no** puede leer un fichero fuera de la carpeta de la app. |
| **F1-R7** | La **CSP** está puesta y es restrictiva | **(manual)** Se lee `app.security.csp` en `tauri.conf.json`: está **puesta** (el valor por defecto de Tauri es `null`, es decir, **no hay CSP**), con `default-src 'self'`, `script-src` **sin** `data:` ni `blob:` ni `unsafe-eval`, sin `dangerousDisableAssetCspModification` y con `connect-src` incluyendo `ipc: http://ipc.localhost`. Y una prueba de la interfaz: **cero** peticiones a hosts remotos, y **cero** scripts o estilos remotos. |
| **F1-R8** | **Nada sensible en los logs** | **(manual)** Se provocan errores de cada comando y se mira el log: **no** hay nombres, importes, claves ni códigos de invitación. Prueba automática: un filtro de logs que **falla** si encuentra un texto de los datos de ejemplo. |
| **F1-R9** | Un almacén más nuevo **no** se abre ni se modifica | Prueba unitaria: se sube el `user_version` de un almacén de prueba y se comprueba que al abrirlo **no** se escribe nada (el `mtime` del fichero **no** cambia). |

### 8.2 F2 · Lo pagado y la copia de seguridad

| # | Qué se comprueba | Con qué prueba |
|---|---|---|
| **F2-R1** | La copia **no** se abre sin la contraseña, y con la equivocada **no** se abre | Prueba unitaria: exportar con la contraseña A; abrir con B → error, **sin** decir qué falló; abrir con A → los mismos datos. Prueba de la **integridad**: modificar **un byte** del bloque cifrado → **no** se abre. |
| **F2-R2** | La copia **no** sale del aparato por sí sola | **(manual)** Se exporta y se comprueba que la app **no** ha escrito nada fuera de la carpeta elegida (con el permiso `fs` denegado fuera de la app, el export **no** puede escribir en el escritorio: el selector del sistema es el que elige). |
| **F2-R3** | Los ficheros temporales se borran | **(manual)** Se exporta una copia y se mira la carpeta de temporales de la app: **no** queda ningún fichero con datos. |
| **F2-R4** | «Borrar todo de este dispositivo» **borra del todo** | Prueba de extremo a extremo: se crea una casa, se borra, y se comprueba que (a) el almacén **no** existe o está vacío, (b) el `-wal` y el `-shm` **no** existen, (c) no queda ninguna clave en el almacén de credenciales, (d) el **texto del aviso** enumera lo que **no** se puede borrar (portapapeles, copias fuera). |
| **F2-R5** | Una copia manipulada **no** se restaura | Prueba unitaria: una copia con la `v` mayor → `backup_newer_version`; una copia con el bloque tocado → error; una copia con **eventos** manipulados dentro (que sí pasa la etiqueta, porque el atacante tiene la contraseña) → los eventos **no validos no cuentan** al plegar. |
| **F2-R6** | Los logs de F2 tampoco llevan datos | Como **F1-R8**, con los comandos de F2. |
| **F2-R7** | El bote **no** deja pagar más de lo libre | Prueba unitaria: `pot_insufficient` cuando la caja libre no llega; y la caja **puede** quedar negativa (y se ve como tal). |
| **F2-R8** | Nadie sale de la casa con saldo pendiente | Prueba unitaria: `member_has_balance`. |

### 8.3 F3 · El mes

| # | Qué se comprueba | Con qué prueba |
|---|---|---|
| **F3-R1** | Un cargo pagado **no se mueve** aunque cambie el gasto | Prueba unitaria (la de **D-V**): se paga un cargo, se desactiva el gasto, se comprueba que el pago y el saldo **siguen**. |
| **F3-R2** | Los tres límites de dinero se aplican | Prueba unitaria: `refund_too_big`, `reserve_insufficient`, `pot_insufficient`, cada uno con su `code` y **nada** escrito. |
| **F3-R3** | El reloj **no** decide plazos | Prueba unitaria: se inyecta un reloj adelantado y uno atrasado y se comprueba que el resultado es el mismo; con la hora **sospechosa**, la baja de admin **no** se aplica sola. |
| **F3-R4** | Un plan de pagos **no** cambia ninguna cuenta | Prueba unitaria: los saldos **antes** y **después** de poner un plan son **idénticos**. |

### 8.4 F4 · Cuentas, sincronización y popdata

| # | Qué se comprueba | Con qué prueba |
|---|---|---|
| **F4-R1** | La contraseña no abre la cuenta sin el sobre | Prueba unitaria: contraseña equivocada → `validation`; **el número de intentos** está acotado (cuando se decida **Q-1**). |
| **F4-R2** | La clave privada **no sale** del dispositivo salvo en el archivo de recuperación | Prueba de extremo a extremo: se captura **todo** el tráfico (buzón + canal) y se comprueba que **no** aparece la clave privada ni la de la casa en claro. |
| **F4-R3** | Un evento con **firma inválida no cuenta** | Prueba unitaria: se forja un evento con el `author` de otro y la firma de otro → **no cuenta**, con su `code`; se cambia un byte de `data` → **no cuenta**; se cambia el `deviceId` → **no cuenta** (porque va dentro de lo firmado). |
| **F4-R4** | Un paquete de otro libro o de otra época **no** se abre | Prueba unitaria: el AAD ata el sobre al libro y a la época → cambiar cualquiera de los dos → **no se abre**. |
| **F4-R5** | El servidor **no** ve el contenido | Prueba contra el **servidor de verdad** (la imagen fijada, **D5**): se manda un paquete y se **captura** lo que sale del WebSocket: son bytes; el servidor **no** puede devolverlos descifrados. |
| **F4-R6** | Un evento con firma válida llega **igual** desde el servidor | Prueba contra el servidor de verdad: se falsea un paquete en el camino (un intermediario) → la etiqueta lo detecta; se cambia el `author` → la firma lo detecta. |
| **F4-R7** | Los roles se aplican | Prueba unitaria por rol: un `member` que hace de admin → `forbidden`; el que pide una corrección la aprueba → `own_correction`; el tesorero confirma lo suyo → `own_needs_other_treasurer`. |
| **F4-R8** | Los plazos **no** dependen del reloj del aparato | Prueba unitaria: con la hora del aparato manipulada, el plazo de la baja de admin **no** se adelanta. |
| **F4-R9** | Quien sale **no lee** lo de después | Prueba de extremo a extremo: A y B en una casa; A se va; **B, que es admin, rota la clave**; un paquete nuevo para los que quedan **no** se abre en el dispositivo de A. |
| **F4-R10** | Un evento de una versión más nueva **no se pierde** | Prueba: se inyecta un `kind` desconocido → **se guarda**, **no cuenta**, aparece como «de una versión más nueva» y **sigue** en la copia de seguridad. |
| **F4-R11** | Una versión vieja **no** escribe en un libro que necesita versión nueva | Prueba: el libro marcado con `book_requires { reason: "feature" }` → la escritura devuelve `update_required`; con `reason: "accounts"` → la app **no** deja seguir. |
| **F4-R12** | La entrega se sabe | Prueba de extremo a extremo (la de convergencia): con siete personas y diez dispositivos, al final **todos** tienen todo y las columnas de entrega están a «todo». |
| **F4-R13** | Una invitación caduca y no se reutiliza de más | Prueba unitaria: `expiresAt` pasado → `invite_expired`; más usos de los permitidos → `invite_code_invalid`; el **secreto** **no** aparece en el libro (solo su **hash**). |
| **F4-R14** | Solo el contacto de confianza recupera (o también un admin, si se decide **Q-14**) | Prueba unitaria: quien **no** es el contacto de confianza → `forbidden`; un contacto que no comparte casa → `not_housemate` al elegirlo; el `personId` **no** cambia al recuperar. |
| **F4-R15** | La cabecera del archivo de recuperación **no lleva** datos | Prueba unitaria: se exporta el archivo y se comprueba que la cabecera **en claro** **no** contiene ni el nombre de la persona, ni un nombre de casa, ni un `personId`, ni una clave. |
| **F4-R16** | Los ingresos **no** salen | Prueba unitaria: `mis_ingresos` devuelve los de quien pregunta; **ningún** comando devuelve los de otro; con `ownOnly`, la lista de pagos de los admins **no** incluye los de los demás. Y **tampoco** un admin: el ingreso de otra persona **no** se le devuelve ni con `ownOnly` apagado (**C-7**). |
| **F4-R17** | La IP **no** se guarda | **(manual)** Del lado del servidor: los logs **no** contienen IPs. Del lado de la app: el log **no** la tiene. |
| **F4-R18** | El archivo viejo **sigue abriéndose** con la contraseña que tenía la cuenta cuando se descargó | Prueba unitaria: se cambia la contraseña de la cuenta; el archivo viejo se abre con la contraseña **vieja** y no con la nueva (y la app lo avisa). |

### 8.5 F5 · La cuenta personal

| # | Qué se comprueba | Con qué prueba |
|---|---|---|
| **F5-R1** | La cuenta personal es **privada** | Prueba unitaria: una persona con cuenta en la casa **no** ve los contactos, las deudas ni los ingresos de otra (ni siquiera por un `id` adivinado). |
| **F5-R2** | Un contacto con deudas **no** se borra | Prueba unitaria: `contact_has_debts`. |
| **F5-R3** | Una deuda entre personas **nace pendiente** y solo la otra parte decide | Prueba unitaria: `debt_accepted` / `debt_rejected` los firma la otra parte; uno mismo → `cannot_decide`. |
| **F5-R4** | Una devolución **no** pasa de lo que queda | Prueba unitaria: `repayment_too_big`. |
| **F5-R5** | El libro `me:` **no** va a los dispositivos de la casa | Prueba de extremo a extremo: un dispositivo de la casa **no** recibe el `me:` de otro (los paquetes van cifrados con la clave del libro: **no lo puede abrir**). |

### 8.6 F6 · Refinamientos del mes

| # | Qué se comprueba | Con qué prueba |
|---|---|---|
| **F6-R1** | Nadie aprueba lo suyo | Prueba unitaria: `own_correction`. |
| **F6-R2** | El plan lo pone un admin y **no** cambia cuentas | Prueba unitaria: `forbidden` para quien no es admin; los saldos **no** cambian. |
| **F6-R3** | Los plazos de un plan cuadran | Prueba unitaria: `installments_total`. |

### 8.7 F7 · Sincronizar sin servidor

| # | Qué se comprueba | Con qué prueba |
|---|---|---|
| **F7-R1** | El QR no da acceso a los libros | Prueba: con el QR capturado, el emparejamiento **no** da acceso a ningún libro que no sea de la persona que lo escaneó. |
| **F7-R2** | **No sale nada a internet** | Prueba de extremo a extremo: con la red local puesta y **la salida a internet cortada**, dos dispositivos se sincronizan. |
| **F7-R3** | El QR **caduca** | Prueba: se espera al plazo → el emparejamiento **deja** de valer. |
| **F7-R4** | El tráfico va en **las dos capas** | Prueba: la captura del tráfico en la red local muestra DTLS **y** sobre de la app (el contenido del paquete **no** aparece en claro). |

### 8.8 F8 · Tickets

| # | Qué se comprueba | Con qué prueba |
|---|---|---|
| **F8-R1** | La foto **no sale** del dispositivo | Prueba de extremo a extremo **sin red**: se lee un ticket, la captura del tráfico **no** muestra ninguna imagen; y el disco **no** tiene el fichero de la foto después. |
| **F8-R2** | La lectura **no** pide nada a la red | Prueba: se abre la app **sin** red y sin pedir una lectura → **cero** peticiones; se lee un ticket **sin red** → funciona, y la captura del tráfico no muestra ninguna petición. |
| **F8-R3** | Los nombres acortados **no** van a la casa | Prueba: se guarda un nombre acortado y se comprueba que **no** aparece en el libro de la casa, solo en el `me:`. |
| **F8-R4** | Cada casa recibe **solo** sus productos | Prueba: un ticket mixto con productos de dos casas → el libro de cada casa tiene **su** compra con **sus** productos, y **no** ve los de la otra. |
| **F8-R5** | Un ticket que no cuadra **avisa antes** | Prueba unitaria: `purchase_items_mismatch` y `purchase_too_many_items`, y **nada** escrito. |

### 8.9 F9 · Ajustes visuales

| # | Qué se comprueba | Con qué prueba |
|---|---|---|
| **F9-R1** | «Restablecer ajustes» **siempre** se alcanza | El recorrido de estrés visual con los valores extremos, en todas las pantallas. |
| **F9-R2** | Los ajustes **no** se leen de otro | Prueba: se recuperan los datos en otro aparato y se comprueba que el libro `me:` **no** ha cambiado de dueño sin querer (o, si se decide **Q-4**, que los ajustes se han borrado). |

### 8.10 Lo que se comprueba en **todas** las fases

| # | Qué se comprueba | Con qué prueba |
|---|---|---|
| **T-R1** | **El grafo de dependencias** no se invierte: `cdc-domain` no depende de nadie | La prueba del CI (§6 de `docs/mapa/arquitectura.md`). |
| **T-R2** | **El grafo de crates** no crece hacia atrás | La prueba del CI de `docs/mapa/arquitectura.md` §2.1 (o `cargo-modules`): falla si un crate de una fase posterior se importa desde uno anterior. |
| **T-R3** | **No hay `unsafe` en Rust** | `cargo geiger` o `cargo +nightly geiger` en el CI: **cero** `unsafe`. |
| **T-R4** | **Las dependencias están fijadas** y **sin vulnerabilidades conocidas** | `cargo audit` (o `cargo deny`) en el CI, sin errores. |
| **T-R5** | **El grafo de permisos de Tauri** no crece sin decisión | La revisión **(manual)** de `capabilities/*.json` en cada fase: cada permiso nuevo tiene un **porqué** escrito en el diff. |
| **T-R6** | **Los libros congelados** siguen plegando igual | La prueba de los libros de ejemplo (la del roadmap, en todas las fases). |
| **T-R7** | **La copia de seguridad** de la fase anterior se importa en la nueva | La prueba de migración de la fase. |
| **T-R8** | **Ningún dato de ejemplo aparece en los logs** de las pruebas | Filtro de logs en el CI (como **F1-R8**). |

---

## 9. Dudas para Gabriel

Lo que este mapa **no decide**: lo que no está en el roadmap, en el brief ni en el
legado, y lo que F0.1 y el legado no dicen igual. Cada una necesita una respuesta
**antes** de la fase que indica.

### Q-1 · ¿Cuántos intentos tiene la contraseña?

**La duda.** El límite de intentos de la contraseña de la cuenta (F4) y de la
de la copia de seguridad (F2) **no está** en el roadmap ni en el legado: el
legado no lo tiene (el `cdc-seguridad` del legado lo exigía para las rutas
del servidor de Deno, que ya no existe).

**Lo que hay que decidir.** El número de intentos y **qué pasa al pasarse**:
¿bloqueo temporal? ¿bloqueo **permanente** (y entonces hay que hablar de
recuperación)? ¿o nada, porque la clave de la cuenta está protegida por
PBKDF2 con 600 000 iteraciones?

**Mi recomendación.** **Reintentos ilimitados pero con un retardo creciente**
(1 s, 2 s, 4 s, … hasta un tope) y **un límite por minuto**. Es lo que resiste
un ataque automatizado sin dejar a la persona atrapada fuera de sus datos por
teclear mal tres veces. El **número de intentos** no se decide aquí: no está en
ninguna parte.

**Fase en que estorba.** F2 (la copia de seguridad).

### Q-2 · ¿Qué pasa con la pantalla y con el portapapeles?

**La duda.** La pantalla de la cuota enseña **importes** y **saldos**: eso es
lo que la persona ve cuando el móvil está en la mesa del café. Y el
**portapapeles** puede llevar un código de invitación o un código de persona.

**Lo que hay que decidir.** (a) ¿Se **borra el portapapeles** a los X segundos
cuando se copia un código? (b) ¿Se bloquea la app **automáticamente** al
bloquear la pantalla? (c) ¿Se permite una **captura de pantalla** de la app
(Android lo controla con `FLAG_SECURE`)?

**Mi recomendación.** (a) **Sí**, y con un aviso («Se borrará del portapapeles
en 30 segundos»); (b) **sí**, con el bloqueo inmediato al bloquear la
pantalla y un **timeout** de 5 minutos; (c) **FLAG_SECURE en Android** (que
también impide la vista en el vídeo), y en escritorio **no** hay equivalente
—se avisa.

**Fase en que estorba.** F4 (el bloqueo y la contraseña), con el resto desde F1.

### Q-3 · ¿El portapapeles y la pantalla son una medida, o es ergonomía?

**La duda.** Lo anterior es **más** que seguridad: es decidir cuánto se
molesta. **Un dato en la pantalla de un móvil desbloqueado no es una fuga** en
el sentido clásico: la amenaza es el **robo con el aparato desbloqueado**, y
ahí el bloqueo automático (Q-2, b) es la medida.

**Lo que hay que decidir.** Si el timeout de bloqueo se cuenta como **requisito
de seguridad** (y por tanto, la revisión de seguridad lo comprueba) o como
**ergonomía** (y lo decide el principal en el diseño).

**Mi recomendación.** Que el **bloqueo automático** sea un requisito de
seguridad (es la medida que protege contra 4.2) y que el **borrado del
portapapeles** sea ergonomía con un aviso.

**Fase en que estorba.** F4.

### Q-4 · Los ajustes visuales: ¿de la persona o del aparato?

**La duda.** `docs/mapa/dominio.md` §11, **D-F** deja la pregunta: si el
dispositivo **cambia de dueño** (la cuenta se recupera con el contacto de
confianza), ¿los ajustes visuales **viajan con la persona** (libro `me:`) o
**se pierden** (son del aparato)?

**Lo que hay que decidir.** Lo mismo, pero con el criterio de seguridad: los
ajustes no son secretos, pero **sí son personales** (el tamaño de letra delata
a alguien con la vista corta, y el contraste, la preferencia).

**Mi recomendación.** **Del aparato**: se guardan en el almacén local y **se
borran** al recuperar la cuenta o al bloquear. La razón es que el libro `me:`
**viaja a todos los dispositivos de la persona**, y el «restablecer ajustes»
del aparato se pierde en los demás. Es la **única** parte de la cuenta
personal que **no** es de la persona.

**Fase en que estorba.** F9 (y la decisión tiene que estar antes de que F9
escriba el `settings_changed` en el libro `me:`).

### Q-5 · ¿La copia de seguridad lleva la **identidad** (las claves de la persona)?

**La duda.** `docs/mapa/dominio.md` §11, **D-E** lo pregunta para F2: la copia
de F2 copia los libros y sus claves, pero **no** la identidad (en F2 no hay
cuentas). Y **además**: la copia de F2 **no** es el archivo de recuperación de
F4 (son cosas distintas y no se mezclan: `core/src/local/backup.ts` lo dice
explícitamente).

**Lo que hay que decidir.** Si la copia de F2 **lleva** la identidad de la
persona cuando esta exista (F4 en adelante), o si **nunca** la lleva (esa
función es la del archivo de recuperación).

**Mi recomendación.** **Nunca**: la copia de seguridad es «los datos del
dispositivo», y el archivo de recuperación es «las claves de la persona». Que
se mezclen es lo que hace que un archivo de recuperación robado dé acceso a
todo. Si la copia de F4+ incluye el libro `me:` (que va cifrado con la clave
de la persona), **no** incluye las **claves privadas**: para eso está el
archivo de recuperación.

**Fase en que estorba.** F2 (y hay que decidirlo **antes** de F2, porque el
formato de la copia **no** cambia después sin romper las copias ya exportadas).

### Q-6 · ¿Quién manda en la **rotación** de la clave de casa?

**La duda.** `docs/legado-ts/tasks/L-diseno.md` dice que la clave de casa se
rota **cada 30 días** y que la rotación la hace **el primer dispositivo de un
admin que pliega**. En F4, con varios admins y varios dispositivos, «el
primero que pliega» es una carrera: **varios** admins pueden rotar a la vez y
crear **épocas distintas**.

**Lo que hay que decidir.** Cómo se coordinan las rotaciones: ¿con el evento
`key_rotated` (que ya tiene `epoch`, y el plegado ya dice que «la época no
retrocede»)? ¿Y quién decide **cuándo** se rota: un admin, o **automáticamente**
al plegar?

**Lo que propone este mapa.** (a) La rotación es **un evento** (`key_rotated`
con `epoch`), y el plegado ya resuelve el conflicto: **manda la época mayor**.
(b) El **disparador** es el tiempo (cada 30 días), pero **solo un admin** lo
dispara, y su clave nueva se **sella** para los miembros con cuenta. (c) Un
evento de rotación de otro admin con **época menor** **no cuenta**.

**Fase en que estorba.** F4.

### Q-7 · ¿El **reloj del servidor** es de fiar para los plazos?

**La duda.** `docs/mapa/dominio.md` §7.3 dice que los plazos usan la hora del
**servidor** con el desfase guardado, y que «ante la duda, se espera más,
nunca menos». Pero **quién** da esa hora: el servidor de popdata (que es de un
tercero, aunque sea nuestro) o el **propio** reloj del aparato.

**Lo que hay que decidir.** De dónde sale el desfase y **cuánto se espera**
antes de fiarse de una hora.

**Mi recomendación.** La hora del servidor de popdata, con la lectura **doble**
separada por una hora (la regla del legado: dos lecturas separadas, y solo
se confirma «estoy al día» si **coinciden**). Y un plazo **nunca** se aplica
antes de la fecha: si la hora es sospechosa, el plazo **se aplaza**, no se
adelanta.

**Fase en que estorba.** F4.

### Q-8 · ¿Quién **lee** los logs de la app?

**La duda.** En un escritorio, la app escribe logs en el sistema. ¿Quién los
lee? ¿Se pueden enviar a un servidor de errores? Si se pueden, **qué** se
puede enviar (la regla de **S5** dice que nada sensible, pero el **qué se
envía** también es una decisión).

**Lo que hay que decidir.** Si la app manda **telemetría de errores** a algún
sitio, y si puede hacerlo sin que la persona lo sepa.

**Mi recomendación.** **Sin telemetría** en el port (coherente con
`legal/README.md`: «sin anuncios, sin analítica»), y logs **locales**, con un
botón «Copiar el diagnóstico» que genera un texto **con los `code` y los ids**,
**sin** datos. Y si algún día se quiere telemetría, es una decisión **explícita
de Gabriel** y un cambio en los textos legales.

**Fase en que estorba.** F1 (es la primera vez que hay logs).

### Q-9 · ¿La app se **autoupdate**?

**La duda.** Una app que se actualiza sola es una app que **cambia el código**
que habla con los datos. En un port con versiones viejas conviviendo (el
legacy `C1`–`C6` de «preparado para crecer»), el que se autoupdate es el que
**más** depende del mecanismo de compatibilidad.

**Lo que hay que decidir.** ¿Hay autoupdate? ¿Y las **actualizaciones de
seguridad** (una vulnerabilidad en el criptográfico)?

**Lo que propone este mapa.** **Autoupdate sí**, pero con la regla de
`docs/mapa/dominio.md` §8: una actualización que **arregla las cuentas** lleva
`required: true` y **bloquea** hasta actualizar; una que añade una función
solo avisa. Y **sin** actualizaciones «silenciosas» que cambien el formato de
un libro: una actualización **nunca** reescribe un libro.

**Fase en que estorba.** F4 (la primera versión con **datos compartidos**).

### Q-10 · ¿Los **códigos de la interfaz** son un problema de seguridad?

**La duda.** Los `code` de error son **estables** y **heredados del legado**
(`docs/mapa/arquitectura.md` §3.3). Dicen cosas como «Casa no encontrada», «No
tienes permiso para esto», «Ese código no vale. Pide otro a quien te invitó.»

**Lo que hay que decidir.** Si un `code` **puede filtrar información**: por
ejemplo, `member_not_found` frente a `forbidden` dice si alguien **es** miembro
de una casa; `invite_expired` frente a `invite_code_invalid` dice si el
código **existió**.

**Mi recomendación.** En el backend **local** (sin servidor de cuentas) esto es
**mucho menos grave** que en el servidor de Deno: no hay un atacante remoto que
pueda probar códigos, solo los miembros del propio aparato. Y **`invite_expired`
es una mejora real** para la persona (le dice que pida uno nuevo). La
**diferencia** que sí importa: **un `code` nunca debe revelar algo que el
backend no sepa**, y nunca se enseña **el por qué** de un fallo interno (`unexpected`
es un texto fijo, sin pila).

**Fase en que estorba.** F4.

### Q-11 · ¿El **registro de actividades** (RGPD) cambia con el port?

**La duda.** `legal/registro-de-actividades.md` describe lo que hace popdata y
dice que «lo que guarda la app en el dispositivo de cada persona **no lo trata
el responsable**». En el port, la app pasa a ser **una app de escritorio y
móvil** (Tauri), y **el que la publica** es el responsable del tratamiento de
los datos que se descargan en el aparato.

**Lo que hay que decidir.** Si el registro de actividades y la política de
privacidad **tienen que cambiar** (la app ahora es un programa que se instala,
no una web que se sirve), y quién revisa los textos legales de cada fase.

**Lo que propone este mapa.** Que el **registro de actividades** mentione
explícitamente el **almacén local cifrado** del aparato y el hecho de que el
titular puede exportarlo (la copia) y borrarlo, y que la revisión de los
textos legales sea un **requisito de cierre de fase** (ya lo es en
`docs/roadmap.md` §3: «Textos legales revisados si la fase guarda o envía algo
nuevo»). **C-1** (el cifrado del almacén) **cambia lo que se promete**, así que
el texto tiene que ir con él.

**Fase en que estorba.** **Antes de publicar** (no hay fase que lo fije).

### Q-12 · ¿Quién **firma** la versión de la app?

**La duda.** Una actualización firmada (firma de código de Android, notarización
de macOS, firma de Windows) es lo que impide que alguien meta una versión
falsa en el aparato de la persona. En un port que se distribuye en tiendas, es
lo normal; en un port que se distribuye por **el repositorio de GitHub**, hay
que decidirlo.

**Lo que hay que decidir.** Si la app se distribuye por tiendas (y entonces la
firma la pone la tienda) o por otro canal (y entonces hay que firmarla, y hay
que **publicar la clave**).

**Mi recomendación.** Distribuir por tiendas (Play Store y Microsoft Store),
que ya dan la firma y la actualización. Si alguna vez se distribuye por otro
canal: **firma de clave** en Android y **notarización** en macOS, con la clave
**en el repositorio** (nunca en un servidor) o en un sistema de firma.

**Fase en que estorba.** Antes de publicar (no bloquea ninguna fase de
desarrollo).

### Q-13 · ¿El **servidor** de popdata, cómo se audita?

**La duda.** Este mapa dice lo que el servidor **no** puede ver (el contenido:
el cifrado es de extremo a extremo) y lo que sí (los metadatos). Pero **la
seguridad del servidor no está auditada aquí**: el repositorio hermano
`WebRTC-PopData-Server` **no está disponible** en el entorno donde se escribió
este mapa, así que su `PROTOCOL.md` no se ha podido leer. Lo que este mapa
afirma de él sale de `docs/legado-ts/tasks/L-diseno.md`,
`legal/registro-de-actividades.md` y del **cliente** del legado
(`core/src/local/popdata.ts`).

**Lo que queda sin comprobar** (y por tanto **no** está en §4.4):

| Qué | Por qué importa |
|---|---|
| El **cifrado del buzón en reposo** en el servidor | El servidor guarda paquetes **cifrados** por la app, pero ¿los guarda cifrados **en su disco**? Si los guarda en claro, un acceso al servidor da los bytes (que no se pueden abrir sin la clave del libro: el daño es menor, pero no es cero). |
| La **rotación de claves** del servidor | Si las claves del servidor nunca se rotan, una filtración vieja sirve para siempre. |
| Los **límites por IP** concretos | `legal/registro-de-actividades.md` los promete («límites por IP»), pero no dice cuáles ni con qué valores. |
| Los **códigos de error** del servidor (`not_encrypted`, `mailbox_full`, `offline`, `closed`) | Los usa el cliente del legado; el port los hereda como `code` de la maquinaria (`docs/mapa/arquitectura.md` §3.7). |
| El **TURN** y sus credenciales | El servidor puede relayear tráfico si el WebRTC directo no se puede establecer. |

**Lo que hay que decidir.** Si la revisión de seguridad de F4 **incluye** una
revisión del servidor (su `PROTOCOL.md` y su código), o si la app **solo**
contrata con el **contrato** (el sobre, la firma, los límites) y el servidor
se trata como una caja negra.

**Mi recomendación.** **Revisar el servidor en F4**, aunque sea una revisión
**de lo que la app necesita** (los mensajes, los límites y los errores) y no
una auditoría completa: el `PROTOCOL.md` es **el contrato, letra por letra**, y
F4 no se puede diseñar sin leerlo. Y **dejar escrito** en la documentación de
F4 qué parte del contrato se ha verificado y cuál no.

**Fase en que estorba.** F4 (y `docs/roadmap.md` §1 y §5, **D5**, ya piden leer el
`PROTOCOL.md` antes de diseñar la fase).

### Q-14 · ¿Quién puede firmar el `person_rekeyed`: solo el contacto de confianza, o también un admin?

**La duda.** F0.1 nombra **solo** al contacto de confianza: `docs/mapa/dominio.md`
§5.2 («Se recupera la cuenta con el contacto de confianza») y
`docs/mapa/arquitectura.md` §3.4 (`ayudar_recuperar`: «El contacto de confianza
firma el `person_rekeyed` en las casas que comparte con la persona perdida»). El
legado deja firmar también a un **admin** de la casa: `canEmit`, caso
`person_rekeyed` (`core/src/local/house.ts`), y `docs/legado-ts/tasks/L-diseno.md`,
«Contacto de confianza» («En las demás casas lo puede firmar **un admin**»).

**Lo que hay que decidir.** Si el port hereda el admin. Si lo hereda, un admin
puede **cambiar las claves públicas de otro miembro** y, con ellas, **firmar en su
nombre** dentro de esa casa: es un poder que F0.1 no le da. Si no lo hereda, quien
lo pierde todo no recupera la cuenta en las casas donde su contacto de confianza
no está.

**Mi recomendación.** **Solo el contacto de confianza**, como dice F0.1: es lo que
menos poder da a un miembro de la casa (4.3). El coste —en las casas donde el
contacto no está, la cuenta no se recupera— se asume. Si el producto no puede
asumirlo, la decisión es de Gabriel, y hay que dejar escrito en F0.1 que un admin
puede suplantar a un miembro dentro de su casa.

**Fase en que estorba.** F4 (el `person_rekeyed` y su regla de plegado).

---

## 10. Las referencias

| Documento | Qué aporta |
|---|---|
| `docs/mapa/dominio.md` | Las entidades, la fase de cada una, los libros y sus claves, el formato del evento, las reglas de plegado, **D-O** (el cifrado en F1–F3), **D-W** (los límites de cada nombre), **D-E** (la copia de seguridad), **D-F** (los ajustes) y **D-M** (qué va en el libro y qué en el almacén). La fila de los ingresos (§4.1) contradice a `legal/README.md` §3: **C-7**. |
| `docs/mapa/arquitectura.md` | Los crates (§2), los comandos y sus errores (§3.3–§3.4), los puntos de extensión (§4), el esquema del almacén (§4 de `docs/uml/F0/backend.md`) y las reglas de las pruebas (§6). |
| `docs/mapa/pantallas.md` | Qué pantalla existe y qué comando llama: la **superficie** que hay que proteger. |
| `docs/roadmap.md` | Las fases F1–F9, sus criterios de aceptación (la base de §8) y las decisiones D1–D9. |
| `docs/legado-ts/tasks/L-diseno.md` | El cifrado ya decidido (sobre v1, HKDF, PBKDF2, épocas, archivo de recuperación, contacto de confianza) y el diseño de la sincronización. |
| `docs/legado-ts/tasks/E-diseno.md` | «Crecer sin rehacer»: las reglas 1–14 que hacen que una versión vieja no rompa a una nueva. |
| `core/src/local/crypto.ts` | Los parámetros del cifrado: 600 000 iteraciones, sal de 16 bytes, sobre `[0x01][nonce 24][ct+tag 16]`, JSON canónico. |
| `core/src/local/popdata.ts`, `mailbox.ts` | El reto de firma (`"popdata-auth-v1" \|\| nonce \|\| id`), los mensajes del protocolo y los límites del buzón. |
| `core/src/local/join.ts` | La invitación: el secreto sale una vez, al libro va el hash, 1–20 usos, 1–30 días. |
| `core/src/local/backup.ts` | La copia de seguridad: `BACKUP_VERSION`, AAD `cdc-backup-v1`, y que **es distinta** del archivo de recuperación. |
| `core/src/local/house.ts` | Las reglas de permiso del plegado (`canEmit`), la rotación de la clave y `needsRotation` (30 días). |
| `legal/README.md`, `legal/registro-de-actividades.md`, `legal/borradores/es/privacidad.md` | Lo que **ya se promete** fuera: el mapa no puede prometer menos. |
| Documentación de Tauri V2 (`v2.tauri.app`) | El modelo de permisos (capabilities), la CSP, `withGlobalTauri` y los plugins con permisos. Las páginas concretas: `/security/capabilities/`, `/security/permissions/`, `/security/scope/`, `/security/csp/`, `/security/asset-protocol/`, `/reference/config/` y `/reference/acl/core-permissions/`. |
