---
id: L7
titulo: Épica · Cierre: fuera el cliente HTTP y el servidor de Deno de la WebApp, punta a punta con tres dispositivos, README y ESTADO
estado: pendiente
quien: m3
depende: L6
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas L7
---

# Épica L7 · La app ya no necesita el servidor de Deno

**Lee `tasks/L-diseno.md`.**

## Qué se hace

- **Fuera el cliente HTTP**:
  - `createClient`, `http.ts`, `auth.ts` (el registro y el login contra el servidor), `recovery.ts`
    (el de los enlaces), lo de las sesiones y `client.me.logoutAll`;
  - todo lo que quede de los avisos por Telegram (lo que iba a hacer N13, descartada).
  - Lo que sustituye a cada cosa (L2) queda en el README.
- **Copia de seguridad**: `exportBackup(password)` y `importBackup(text, password)`.
  - La copia lleva todos los libros que tiene el dispositivo, cifrados con la contraseña como el
    archivo de recuperación.
  - Es para quien vive solo en una casa, que no tiene a nadie más con sus datos.
  - Importarla en un dispositivo nuevo deja lo mismo que había.
- **Docker**: fuera los servicios `db` y `api` del `docker-compose.yml` y `make api-imagen`. Los tests
  usan solo `popdata`.
- **Un escenario de punta a punta contra popdata-server de verdad**, con tres dispositivos (Ana con
  móvil y ordenador, y Bea):
  - crear las cuentas con invitación;
  - una casa, Bea entra con un código;
  - un gasto, una aportación que confirma el tesorero, un plan de pagos;
  - una deuda entre las dos;
  - Ana desconecta el móvil y lo vuelve a conectar días después (reloj inyectado): le llega todo por
    el buzón.
  - Echan a Bea: no abre nada nuevo.
- **`core/README.md`** reescrito para lo local:
  - cómo se crea el `LocalClient`;
  - los libros;
  - qué hace popdata-server y qué no sabe;
  - la tabla de funciones, ya sin «Ruta del servidor».
- **`ESTADO.md`** al día.
- **`ROADMAP.md`**: la etapa «local» hecha, y lo que queda para la interfaz:
  - el `Store` de IndexedDB;
  - el `PeerChannel` de WebRTC;
  - el QR del código de persona;
  - sincronizar **sin internet** escaneando un QR entre dos dispositivos (la oferta y la respuesta de
    WebRTC en el QR).

Lo del repositorio `../Server` (archivarlo; nunca se llegó a desplegar) **no** es de esta épica: lo hace el principal.
