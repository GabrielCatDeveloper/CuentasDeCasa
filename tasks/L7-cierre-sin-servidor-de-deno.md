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

## Coherencia (ver «Coherencia» en `tasks/L-diseno.md`)

- **Los cambios propios que no han contado**: `history.myRejected(houseId)` da los eventos **propios**
  rechazados de esa casa con su `kind`, su `code` y el mensaje de error de siempre (el de `ApiError`), y
  lo mismo para la cuenta personal (`account.myRejected()`, libros `me` y `pair`).
  `dismissRejected(eventId)` lo marca como visto, para que la interfaz no lo vuelva a enseñar (se guarda
  solo en el dispositivo).
  Un test: Ana confirma sin conexión una aportación que Bea ya había rechazado (antes en el orden); al
  sincronizar, la de Ana sale en `myRejected` con su `code`.
- **La prueba de convergencia de L4.10, con todo**: lo de L5 y L6 también (plan de pagos, temporadas,
  reservas, deudas entre personas en libros `pair`, contactos en `me`), con las mismas comprobaciones y
  las mismas 20 semillas.
- **Guardar es todo o nada**: la interfaz `Store` guarda lo que llega (eventos y pendientes de `ack`) en
  una sola operación atómica. Un test simula que la app se corta a mitad: al volver, nada está a medias y
  lo que faltaba llega otra vez.

## Hasta dónde ha llegado cada cambio (lo del núcleo es L4.11)

Los textos los decide el principal; son estos:

- **Dos columnas** en cada cambio propio del historial, y en el detalle de un gasto, aportación, pago o
  compra:
  - **«Tus dispositivos»**: «2 de 3», o «Todos» con ✓✓. Al tocarla, se ve cuáles faltan: «Falta: PC
    (visto hace 3 h)».
  - **«La casa»**: «4 de 6 personas», o «Todos» con ✓✓. Al tocarla: «Falta: Bea, Carla».
  - Si es definitivo, debajo pone **«Definitivo»**. Si no: «Pendiente de que lo reciban todos».
  - Mientras no ha salido de este dispositivo: «Solo en este dispositivo».
- **Arriba, tus dispositivos**: una línea por cada uno, con su nombre y «sincronizado hace X».
  - Si alguno tiene cambios que aquí aún no han llegado (`ahead`), en ámbar: **«Tu móvil tiene cambios
    que aún no han llegado aquí. Espera a que se sincronice antes de repetir nada.»**, con el botón
    **«Sincronizar ahora»**.
  - El nombre del dispositivo se pone al crear la cuenta o al entrar en un dispositivo nuevo, y se puede
    cambiar en Ajustes. Por defecto: «Móvil», «Tablet» o «PC», según el navegador.
- **Antes de guardar algo que suma** (`history.similar`): **«Ya hay uno igual: «Compra Mercadona,
  45,20 €», de hace 5 min. ¿Añadir otro?»**, con los botones «Añadir otro» y «Cancelar».
- **Posibles duplicados** (`history.possibleDuplicates`): en el historial, una etiqueta **«¿Repetido?»**
  en cada uno del grupo. Al tocarla: «Estos cambios son iguales y se hicieron con poco tiempo de
  diferencia. Si es el mismo, quita uno.», con los botones **«Quitar este»** (la operación de borrar) y
  **«No está repetido»** (`dismissDuplicate`).
- **Nombres de dispositivo**: `Ajustes → Este dispositivo → Nombre`.

Lo del repositorio `../Server` (archivarlo; nunca se llegó a desplegar) **no** es de esta épica: lo hace el principal.
