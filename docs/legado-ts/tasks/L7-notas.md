# Notas de L7 (para el principal)

Decisiones que la épica L7 deja abiertas y que **quien la parte** ha tenido que fijar (12/12/2026).
Cada una está en la subtarea correspondiente.

## 1 · El `deviceId` de la copia de seguridad (L7.3)

La copia de seguridad (`exportBackup`) lleva **la identidad del dispositivo que la hizo**, y su
`deviceId` va dentro.

**Decisión de la subtarea (L7.3)**: `importBackup` **restaura** el `deviceId` de la copia. Si alguien
copia su casa a un móvil nuevo, ese móvil nuevo tiene el `deviceId` **del móvil viejo**.

**Pregunta para el principal**: ¿no sería mejor que `importBackup` **genere** un `deviceId` **nuevo**
(el de `createDeviceId()`), como hace `enterWithFile` (el archivo de recuperación, que **sí** genera uno
nuevo)? Si es así, la copia **no** puede llevar el `deviceId` (o el `importBackup` lo ignora).

**Lo que hay hoy**: la copia lleva la identidad **entera** (`personId`, las cuatro claves y el `deviceId`),
así que importarla en un dispositivo nuevo **deja el mismo `deviceId`**. Con eso, el dispositivo nuevo se
presenta en popdata **como el viejo** (y el servidor de popdata ve **dos** dispositivos con el mismo
`deviceId`, que es lo que puede **liar** las confirmaciones).

## 2 · La lista de libros del `Store` (L7.3)

Para hacer la copia había que **saber qué libros tiene el dispositivo**, y el `Store` **no** tenía forma de
decirlo (guarda los libros por nombre, pero no sabe cuáles hay).

**Decisión de la subtarea (L7.3)**: la interfaz `Store` gana **`listBooks(): Promise<string[]>`** (los
nombres de todos los libros, sin repetir y ordenados) y `MemoryStore` lo implementa.

**Lo que hay de fondo**: el `LocalClient` **también** lleva un índice de las casas que conoce **en
memoria** (`casasConocidas`, en `core/src/local/client.ts`), pero **no** de los libros `me` y `pair`. El
`Store` es el único sitio donde están **todos** los libros.

**Pregunta para el principal**: ¿el `Store` de IndexedDB (el de la interfaz) puede dar esa lista easily?
Con IndexedDB se puede (hay un almacén de nombres de libro, o se mira el índice de eventos). Si **no**
fuera fácil, la alternativa sería que el `LocalClient` llevara el índice de los libros (como lleva el de las
casas) y que la copia se pidiera al cliente en vez de al almacén.

## 3 · `dismissRejected` y `dismissDuplicate` comparten la lista (L7.4)

Los **descartados** (lo que la persona ya vio y no quiere volver a ver) se guardan en el `Store`, en
**una** lista (`saveDismissed`/`loadDismissed`). `dismissDuplicate` (de L4.11) **ya** la usaba.

**Decisión de la subtarea (L7.4)**: `dismissRejected` usa **la misma** lista. Un id es un id.

**Pregunta para el principal**: ¿está bien que un cambio que se descartó como **duplicado** **no** salga
también entre los **rechazados** (y al revés)? Si se quiere **separado**, hace falta un campo más en el
`Store` (o un `Store` con dos listas).

## 4 · La comparación de los libros personales en la prueba de convergencia (L7.6)

La red de mentira de los tests **pierde** paquetes a propósito: así, un dispositivo puede **no** tener un
libro personal (el `me` o el `pair`) que otro sí tiene. Si la comparación fuera «todos los dispositivos
tienen los mismos libros personales», la prueba **fallaría siempre** (y no por un fallo del núcleo).

**Decisión de la subtarea (L7.6)**: la comparación de los libros personales es **entre los dispositivos que
los tienen**: si dos dispositivos tienen el mismo libro personal, tienen que ver **los mismos eventos** y el
**mismo estado**. La de la **casa** (que es la que tiene que seguir igual) **no** cambia.

**Pregunta para el principal**: ¿la red de mentira debería repartir **también** los libros personales (para
que al final todos tengan todo y la comparación pueda ser «entre todos»)? Sería más fiel, pero es más
trabajo y más tiempo de prueba.

## 5 · El `Makefile` sin `logs` y sin `api-imagen` (L7.7)

`make logs` seguía los logs del servidor de Deno (`api`). Ese servidor ya no está.

**Decisión de la subtarea (L7.7)**: la orden `logs` **desaparece** (o apunta a `popdata`: **elige tú y
dilo en el informe**).

**Pregunta para el principal**: ¿los logs de `popdata-server` son útiles para depurar los tests? Si sí,
`make logs` debería apuntar a `popdata`.

## 6 · Lo que el README borra (L7.9)

El `core/README.md` tiene hoy una tabla grande (`## Las funciones del cliente`) con **tres** columnas
(`Función`, `Qué hace`, `Ruta del servidor`) y **otras** secciones de la API HTTP con sus rutas.

**Decisión de la subtarea (L7.9)**: la tabla pasa a **dos** columnas y **todas** las rutas del servidor
**desaparecen** del README (el servidor de Deno ya no existe).

**Pregunta para el principal**: ¿alguna de las secciones de la API HTTP (`## Cargos`, `## Bote, pagos y
compras`, `## Cuenta personal`, `## Saldos`, `## Lo previsto y lo pagado`, `## Las reservas del bote`,
`## Historial, avisos e invitaciones`) **se reescribe** para lo local o **se borra** (porque su contenido
ya está en las secciones de lo local)? El criterio **no** obliga a ninguna de las dos: solo a que no queden
rutas.

## 7 · Los avisos por Telegram (la épica lo quita, pero no dice de dónde)

La épica L7 dice: «todo lo que quede de los avisos por Telegram (lo que iba a hacer N13, descartada)».

En el núcleo, lo de Telegram es: `me.telegramLinkCode()` y `me.unlinkTelegram()` (en `core/src/me.ts`) y
el tipo `TelegramLinkCode` (en `core/src/types.ts`). **Los dos** están en ficheros que **se borran enteros**
en L7.1, así que **no queda nada** de Telegram en el núcleo.

**Lo que NO se ha tocado**: el **prototipo** (los ficheros de `design/`), que tiene pantallas de Telegram
(la D10.3, «las pantallas de telegram»). Esos **no** son de esta épica (es el prototipo, no el núcleo), y
**la épica no los menciona**.

**Pregunta para el principal**: ¿las pantallas de Telegram del prototipo se quitan (en otra subtarea) o se
dejan?

## 8 · La tabla de las funciones: sin «Ruta del servidor» (L7.9)

La tabla de `## Las funciones del cliente` **se reescribe** en local, **sin** la columna de la ruta.

**Pregunta para el principal**: ¿las funciones del cliente **HTTP** que ya no existen (las de `auth`,
`me`, `recovery` y las de las casas que no tienen equivalente local) **se quitan** de la tabla, o se
dejan con una nota de «esto ya no está»? El criterio **no** lo dice: solo pide que no queden rutas.
