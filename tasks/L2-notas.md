# Notas de L2 · Decisiones que la épica no da

Lo que la épica **sí** da se copia letra por letra en las subtareas. Aquí están las cosas que **no**
da y que son del principal (o que he decidido para que Flash no se atasque, y que el principal puede
cambiar).

## 1 · El `info` de HKDF de la caja con la clave de casa

La épica dice que la clave nueva va **sellada para cada miembro que queda**, pero no dice con qué
`info` se sella (el `info` ata la caja a su uso: si no, la misma caja serviría para otra cosa).

**Decisión de las subtareas (L2.2)**: `"cdc-house-key-v1"`, el mismo para sellar y para abrir.

**Para confirmar**: que el `info` sea el mismo para todos los miembros (es lo que hace la caja
intercambiable) y que **no** sea el mismo que el de los libros.

## 2 · El hash del secreto de la invitación

La épica dice que el evento `invite_created` lleva el **hash** de un secreto, pero no dice con qué
función.

**Decisión de las subtareas (L2.7)**: **SHA-256** del secreto, en base64url sin relleno.

**Para confirmar**: que el secreto sea de **32 bytes** (de `randomBytes`) y que el **código** que se le
da a quien entra sea el texto `<houseId>|<personId del admin>|<secreto>` (tres partes separadas por
`|`). Ojo: el **código de invitación a una casa** en el diseño (`tasks/L-diseno.md`) parece hablar del
código de **10 caracteres** del servidor de Deno, pero el texto del diseño dice que «el código lleva
`houseId`, el `personId` del admin y el secreto»: eso **no** son 10 caracteres del alfabeto. Las
subtareas siguen el texto del diseño (el código largo). **L3 completa las invitaciones a una casa** y
ahí hay que decidir si el código que ve la gente es el corto de 10 caracteres (y el largo va dentro).

## 3 · El AAD de la caja con la clave de casa, en el paquete

El `info` de la caja (punto 1) es el de HKDF. El **AAD** del sobre v1 de la caja es vacío (como ya
hace `sealForPerson` de L1.2). No hay decisión pendiente.

## 4 · El `info` de HKDF con el que se cifra la clave de persona en el dispositivo

La épica dice que la contraseña cifra la clave de persona (PBKDF2 + sobre), pero no dice con qué
`info`.

**Decisión de las subtareas (L2.5)**: `"cdc-account-v1"` (`ACCOUNT_KEY_INFO`).

## 5 · El AAD del archivo de recuperación

**Decisión de las subtareas (L2.5)**: `"cdc-recovery-v1"`.

## 6 · El formato de la clave cifrada que se guarda en el dispositivo

La épica dice que la contraseña cifra la clave de persona en el dispositivo, pero no dice cómo se
guarda lo cifrado.

**Decisión de las subtareas (L2.5)**: el texto `"<sal>|<sobre>"`, los dos en base64url sin relleno, con
la sal de PBKDF2 de 16 bytes.

**Para confirmar**: que la sal se guarde **junto** (la necesita `deriveKey` para repetir la
derivación) y que el sobre sea el v1 de `crypto.ts`.

## 7 · El texto del archivo de recuperación

La épica dice que el archivo tiene «una cabecera legible y un bloque cifrado con la contraseña que
lleva: claves de persona y una foto de sus casas», y que la cabecera es
`CuentasDeCasa · archivo de recuperación`.

**Decisión de las subtareas (L2.5)**: **cuatro líneas**, separadas por `\n`:

```
CuentasDeCasa · archivo de recuperación
Nombre: Ana
Fecha: 1767225600000
Bloque: <base64url sin relleno>
```

**Para confirmar**:
- el **nombre del fichero** (`cuentasdecasa-recuperacion-<nombre>.txt`) lo dice el diseño: el `<nombre>`
  es el nombre de la persona (con los espacios de fuera: «cuentasdecasa-recuperacion-ana.txt»).
- el **bloque** lleva el **JSON canónico** de `{ v, person, name, houses, createdAt }`, con las claves
  privadas de la persona en base64url.
- la **fecha** en **milisegundos desde 1970** (un número, no una fecha en texto).

## 8 · Dónde se guarda el contacto de confianza

La épica no dice dónde. El `Store` de L1.6 no tiene un método para eso.

**Decisión de las subtareas (L2.6)**: el módulo trae su propia interfaz, `TrustedVault` (con
`saveTrustedContact` y `loadTrustedContact`) y su implementación en memoria (`createMemoryVault`).

**Para confirmar**: que en la interfaz esto se guarde en el `Store` real (con IndexedDB), o que el
`Store` de L1.6 se amplíe con un método para el contacto de confianza. Como el `Store` es una
interfaz y el `MemoryStore` la implementa, ampliarlo en L2.6 habría sido más limpio; **no** se hizo para
no tocar un fichero de L1.

## 9 · El «resumen vacío» del dispositivo nuevo

La épica dice: «el dispositivo nuevo … manda **resúmenes vacíos** («no tengo nada») a sí mismo (sus
otros dispositivos) y a la gente de sus casas (de la foto)».

**Decisión de las subtareas (L2.4)**: el resumen vacío es el mismo mensaje de resumen, pero con las
versiones **`{}`** (nada). Y `requestSummaries(book)` lo manda.

**Para confirmar**: que el resumen viaje por el **buzón** (un `put` con el texto
`"<book>|<versiones en JSON>"` en base64 estándar) y **no** por el canal directo. El canal directo ya
hace lo mismo al abrirse (L2.3).

## 10 · El nombre del libro y la época, en claro en el buzón

La épica dice que el paquete es `{ book, epoch, events }` cifrado, y que «quien lo recibe **prueba sus
claves** (la más nueva primero) hasta que una lo abre».

**Decisión de las subtareas (L2.4)**: para poder **saber de qué libro** es un paquete **sin** tener la
clave, el blob que va al buzón es el texto `"<book>|<epoch>|<sobre en base64url>"`, en **base64
estándar** (que es lo que exige el protocolo de popdata). El nombre del libro **no** lleva `|`.

**Para confirmar**: que en claro el nombre del libro y la época **no** rompen nada (el servidor no
mira el contenido; el diseño dice que el servidor «no sabe nada» de casas, gastos ni nombres, pero sí
ve bytes). Si se prefiere que **no** se vea nada en claro, habría que meter el nombre del libro
dentro del sobre y buscar por todas las claves de todos los libros (más caro, pero más oculto).

## 11 · La marca de tiempo de `trust` del contacto

`helpRecover` firma `person_rekeyed` con el `author` del **firmante** (la persona recuperada no tiene
aquí su clave privada: ha creado una cuenta nueva con claves nuevas).

**Para confirmar**: que el plegado acepte ese evento. La regla de `canEmit` de L2.2 dice que
`person_rekeyed` lo puede firmar un admin o el contacto de confianza; en las casas **compartidas** lo
puede firmar cualquiera que sea miembro (que es el caso del contacto de confianza). Si el principal
quiere que **solo** el contacto de confianza y los admins puedan firmarlo (también en las casas
compartidas), hay que cambiar la regla de `house.ts` (L2.2).

## 12 · El texto de los errores de L2

La épica no da los mensajes de los errores nuevos (los del servidor de Deno solo da `not_housemate`).
Las subtareas los han puesto así (y son literales en los briefs):

| Error | Mensaje |
|---|---|
| No es admin y añade a alguien | `solo un admin puede anadir a alguien` |
| No es admin y invita | `solo un admin puede invitar` |
| Código de persona que no vale | `ese codigo no es un codigo de persona` |
| Código de invitación que no vale | `ese codigo no es un codigo de invitacion` |
| Invitación gastada | `invite_used` |
| Invitación caducada | `invite_expired` |
| Ya es miembro | `esa persona ya es miembro de la casa` |
| Código de persona (recuperación) que no vale | `el codigo de persona no vale` |
| Paquete que no abre ninguna clave | `no se puede abrir el paquete` |
| Archivo que no es de recuperación | `ese archivo no es un archivo de recuperacion` |
| Contraseña que no abre el archivo | `la contrasena no abre este archivo` |
| No hay cuenta en el dispositivo | `no hay cuenta en este dispositivo` |
| Contraseña vacía | `la contrasena no vale` |

Los que **son** del servidor de Deno (y se copiaron tal cual): `not_housemate` («Solo puedes elegir a
alguien con quien compartes casa»), `last_admin`, `not_admin`, `not_member`, `not_creator`,
`not_trusted_contact`, `invite_used` y `invite_expired`.

## 13 · La regla de `member_left`

La épica no dice quién puede dejar una casa. El servidor de Deno dice que salir lo puede hacer
**cualquier miembro** (y que si eres admin, la baja se programa para dentro de 24 h; en local **no
hay** las 24 h: la salida es inmediata).

**Decisión de las subtareas (L2.2)**: `member_left` lo puede firmar un **miembro** (la propia persona o
un admin).

**Para confirmar**: que en local la salida sea **inmediata** (sin las 24 h del servidor) y que la
**rotación de la clave** salga con ella (quien se va no abre ningún paquete posterior).

## 14 · Lo que la épica deja para L3 y no se ha tocado

- Las **reglas completas** de las invitaciones a una casa: `invite_code_invalid` (409), la revocación,
  el límite de intentos, y si el código corto de 10 caracteres es el que ve la gente.
- Los **cargos, gastos, saldos, tesorero, bajas de admin a 24 h y el reparto**: son de L3 y L4.
- El **historial** (`describeEvent`) y los textos de la casa: son de L3.
