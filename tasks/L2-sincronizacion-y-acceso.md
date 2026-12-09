---
id: L2
titulo: Épica · Sincronización y acceso: libros de casa, propios y de pareja, claves y épocas, buzón y canal directo, dispositivos, cuenta y recuperación, entrar en una casa
estado: pendiente
quien: m3
depende: L1
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas L2
---

# Épica L2 · Sincronizar y entrar

**Lee `tasks/L-diseno.md`** (secciones «Libros», «Cifrado», «Sincronización», «Cuentas y acceso» y
«Entrar en una casa»): esta épica las hace todas. Encima de L1, en `core/src/local/`.

## Lo que gana el núcleo

- **Libros con clave**:
  - `house` (clave aleatoria con épocas);
  - `me` (derivada de la clave de persona);
  - `pair` (X25519 entre las dos personas).
  - Los eventos de miembros y claves que necesita la maquinaria: `house_created`, `member_added`,
    `member_joined`, `key_rotated` (la clave nueva sellada para cada miembro que queda),
    `invite_created`, `invite_used` y `person_rekeyed`.
  - Las reglas de **quién** puede emitir cada uno salen de las del servidor (admins, etc.); las de las
    casas en sí son de L3, pero lo mínimo para añadir y quitar miembros va aquí.
- **Rotar la clave**: al salir o echar a alguien, y cada 30 días, como dice el diseño. Quien se ha ido
  no abre ningún paquete posterior.
- **`sync.ts`**: el motor.
  - **Directo**: por un `PeerChannel` (interfaz: `send`, `onMessage` y `close`). Al abrirse, se dicen sus
    `versions()` por libro compartido y se mandan lo que falta.
  - **Por el buzón**: al crear eventos, un paquete a todos los miembros del libro, la propia persona
    incluida (para sus otros dispositivos), troceado para respetar los 50 destinatarios y 1 MiB. Al
    recibir: abrir, `merge`, guardar y **luego** `ack`. Lo que no abre ninguna clave se guarda aparte
    sin `ack`, por si llega la clave después.
  - **Resúmenes**, como dice el diseño: al conectarse y una vez al día, por cada libro, a sus
    miembros y a sí mismo. Quien tiene lo que al otro le falta, se lo manda. Lo repetido se descarta.
    Es lo que hace que **no se pierda nada** aunque un dispositivo pase semanas apagado.
  - `PeerChannel` en memoria para los tests. El de WebRTC es de la interfaz (más adelante), pero la
    señalización por popdata (`signal`: oferta, respuesta y candidatos) ya va aquí, como mensajes.
- **La cuenta** (`account.ts`):
  - `createAccount({ name, monthlyIncomeCents…, password, invite })`, con los mismos campos que el
    registro de ahora, salvo usuario y correo, que ya no hay;
  - `unlock(password)` y `lock()`;
  - `changePassword(current, next)`;
  - `recoveryFile()`: el texto del archivo de `L-diseno.md`, con la cabecera legible
    `CuentasDeCasa · archivo de recuperación`, el nombre, la fecha y el bloque cifrado;
  - `parseRecoveryFile(text)` (`null` si no es uno);
  - `recoveryFileIsStale()`;
  - `enterWithFile(text, password)`: el dispositivo nuevo, como dice el diseño;
  - `personCode()`.
  - Contacto de confianza: `setTrustedContact(personId)` (solo alguien con quien comparte casa:
    `not_housemate`), `helpRecover(personCode)` para el contacto, que firma `person_rekeyed` en las
    casas compartidas, y lo mismo para un admin en su casa.
- **Entrar en una casa**:
  - con el **código de persona**: `addByPersonCode(houseId, code)`, solo admins;
  - con el **código de invitación**: `createInvite(houseId, …)` y `joinWithInvite(code)`. Quien entra
    queda «esperando» hasta que el primer dispositivo del admin lo acepta. Los errores de siempre de
    las invitaciones a una casa (L3 los completa) y `invite_used` o `invite_expired` si el código ya
    no vale.

## Cómo probarlo (en memoria, con una «red» de mentira entre dispositivos)

- Ana crea una casa y añade a Bea por su código de persona; Bea recibe clave y libro por el buzón y
  ve lo mismo que Ana.
- Ana y Bea sin conexión hacen cambios a la vez; al reconectar por el canal directo, las dos pliegan
  igual.
- Echan a Carlos: hay época nueva, y Carlos no abre los paquetes nuevos (los viejos sí, ya los tenía).
- Ana entra en su segundo dispositivo con el archivo y la contraseña y recibe sus casas. Con la
  contraseña mala, no entra.
- **El portátil de Ana pasa 10 días apagado** (más que los 7 del buzón: lo que había en el buzón para
  él caduca). Al encenderlo, los resúmenes le traen todo lo que le falta, de su móvil o de Bea.
- **Lo mismo llega varias veces** (por el buzón, por el canal directo y por un resumen): cada evento
  cuenta una vez.
- Ana cambia algo en el móvil sin conexión y en el portátil otra cosa; al volver a tener conexión
  los dos acaban igual, y Bea también.
- Bea, contacto de confianza de Ana, la recupera tras perderlo todo: Ana vuelve a ser la misma
  persona en la casa que comparten.
- Carlos entra con un código de invitación; Bea prueba el mismo y ya está gastado.
- **Contra popdata-server**, de punta a punta: Ana con móvil y portátil y Bea, una casa, un cambio de
  Bea que les llega a los dos dispositivos de Ana por el buzón.
