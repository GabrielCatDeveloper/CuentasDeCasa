---
id: L1
titulo: Épica · Base local: identidad, cifrado, eventos y libros, almacén en memoria y el cliente de popdata-server
estado: pendiente
quien: m3
depende: F11
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas L1
---

# Épica L1 · La base de la app en local

**Antes de nada, lee `tasks/L-diseno.md`**: es el diseño de todas las épicas L y manda sobre lo demás.
Esta épica pone las piezas de abajo; aún **no** toca la API de casas, gastos ni dinero (sigue el
cliente HTTP hasta L7).

## Lo que gana el núcleo

Todo en `core/src/local/` (y exportado en `core/mod.ts`):

- **Dependencias**: `npm:@noble/ciphers`, `npm:@noble/curves` y `npm:@noble/hashes`, con versión fija en
  `deno.json`. Ninguna más.
- **`crypto.ts`**:
  - el **sobre** v1 (`seal(key, plaintext, aad)` / `open(key, envelope, aad)`: `[0x01][nonce 24][cifrado
    + etiqueta]`, XChaCha20-Poly1305, nonce aleatorio);
  - la **caja sellada** para una persona (X25519 efímera + HKDF-SHA256 + sobre);
  - HKDF, el JSON canónico (claves ordenadas, sin espacios);
  - **PBKDF2-SHA256** (WebCrypto, 600 000 iteraciones, sal de 16 bytes) para cifrar con contraseña.
  - `open` falla con un error claro si la clave no es o el sobre está tocado; nunca devuelve basura.
- **`identity.ts`**:
  - crear una persona (`personId` y claves Ed25519 + X25519) y un `deviceId` para este
    dispositivo;
  - firmar y verificar;
  - el **código de persona**: `encodePersonCode` / `decodePersonCode`, en base64url, con `personId`
    y las dos claves públicas; `decodePersonCode` da `null` si no vale.
- **`events.ts`**:
  - el evento de `L-diseno.md` (`v`, `id`, `book`, `author`, `seq`, `lamport`, `at`, `kind`, `data`,
    `sig`);
  - `signEvent` y `verifyEvent`;
  - el orden `(lamport, author, id)`.
- **`book.ts`**: un libro en memoria.
  - `append` de los eventos propios, con `seq` y `lamport` bien puestos.
  - `merge` de los ajenos: verifica la firma, **descarta sin error los que ya tiene** (lo mismo puede
    llegar varias veces y por distintos caminos) y no acepta huecos de `seq` (los guarda aparte
    hasta que llega lo que falta).
  - `versions()`: el último `seq` de cada autor.
  - `missingFor(versions)`: lo que le falta al otro.
  - `fold(reducer, initial, ctx)`: pliega en orden; un evento que el reductor rechaza (lanza `Rejected`
    con un `code`) no cuenta y se apunta.
- **`store.ts`**: la interfaz `Store` (identidad propia, claves por libro y época, eventos por libro,
  pendientes de `ack`) y `MemoryStore`. La interfaz tiene que poder hacerse con IndexedDB más adelante:
  métodos `async`, nada que obligue a tenerlo todo en memoria.
- **`popdata.ts`**: el cliente de popdata-server por WebSocket, siguiendo su `PROTOCOL.md` letra por
  letra:
  - `hello` (con el `personId`, la clave de persona y el `device`), `challenge` y `auth`, con
    `invite` solo la primera vez;
  - `signal`, `put`, `fetch`, `ack`, `turn` y `ping`;
  - los avisos `mail_available` y `signal` como eventos.
  - Los errores del servidor salen como `PopdataError` con su `code` (`invite_required`,
    `invite_used`, `offline`, `mailbox_full`, `app_full`, `too_many_devices`, …).
  - Reconecta solo con espera creciente, y el reloj es inyectable.
  - Funciona con el `WebSocket` estándar (Deno y navegador).
- **Reloj y aleatorio inyectables** en todo lo que los usa, para los tests.

## Docker para los tests

- `docker-compose.yml` gana el servicio **`popdata`**, construido desde `../../WebRTC-PopData-Server`
  (`build:`), en `127.0.0.1:8190`.
  - Usa unas claves de administrador **de desarrollo** fijas: `POPDATA_ADMIN_PK` en el compose y la
    privada en un `core/tests/` de ayuda, con un comentario de que son de pruebas.
  - Con `POPDATA_APP_MAX_GB` pequeño.
  - El `dev` recibe `POPDATA_URL=ws://popdata:8080/ws`.
- `make test` lo levanta junto con lo que ya hay (el servidor de Deno sigue hasta L7).
- Un helper de tests firma invitaciones con la clave de desarrollo, con el formato de `invite.rs` del
  servidor: `<payload>.<firma>` en base64url, y la firma `"popdata-invite-v1" || payload`.

## Cómo probarlo

- **Sin red**:
  - sellar y abrir;
  - abrir con otra clave o con un byte cambiado falla;
  - una caja sellada solo la abre su persona;
  - PBKDF2 con la contraseña buena y la mala;
  - el código de persona va y vuelve;
  - un evento con la firma cambiada no entra;
  - dos libros que reciben los mismos eventos en distinto orden pliegan igual;
  - recibir tres veces el mismo evento lo deja como si llegara una;
  - un hueco de `seq` espera hasta que llega lo que falta;
  - `missingFor` da justo lo que falta.
- **Contra popdata-server**:
  - dos personas se registran con invitaciones; sin invitación, `invite_required`;
  - **la misma persona en dos dispositivos** (mismo `personId`, dos `device`): el segundo entra sin
    invitación; lo que Bea deja a Ana le llega al móvil y al portátil de Ana; el móvil lo confirma
    y el portátil, que estaba apagado, lo sigue teniendo;
  - A manda un `signal` a B y le llega;
  - A deja un `put` a B, B está desconectado, entra, hace `fetch`, abre el sobre y hace `ack`, y ya no
    está;
  - un blob sin cifrar, `not_encrypted`.
