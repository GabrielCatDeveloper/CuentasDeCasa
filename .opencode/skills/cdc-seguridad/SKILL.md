---
name: cdc-seguridad
description: Las reglas de seguridad y privacidad de CuentasDeCasa para el servidor, el núcleo y el frontend - 404 en vez de 403 para quien no es de la casa, datos privados (ingresos, cuenta personal), hashes de contraseñas y tokens, secretos, límites de intentos, validación de entrada y XSS. Léela en cualquier tarea con rutas, permisos, sesiones, tokens o datos de personas, y siempre al revisar.
---

# Seguridad y privacidad

## No revelar lo que no te toca

- Quien **no es miembro** de una casa recibe **404 «Casa no encontrada»**, nunca 403: no se
  revela que la casa existe. 403 solo para miembros a los que no les llega el rol.
- Un id mal formado responde **igual** que uno que no existe (mismo estado y mismo cuerpo).
- Lo de otra casa no existe: busca siempre con `where: { id, houseId }` (como `findCharge`), nunca
  solo por `id`.
- La **cuenta personal** (`/me/...`: deudas, contactos) es privada: solo las dos partes ven una
  deuda; para cualquier otro, 404. `paidBy` no sale nunca en datos de la casa ni en el historial.
- Los **ingresos** de una persona solo los ven ella y los admins de su casa.

## Secretos y hashes

- Contraseñas con **Argon2id** (`src/modules/auth/password.ts`); los tokens de invitación,
  restablecer, recuperación, enlazar Telegram e invitación a casa se guardan **hasheados**
  (`hashToken`); el valor en claro sale **una sola vez**, en la respuesta que lo crea.
- `passwordHash`, `codeHash`, tokens y el `JWT_SECRET` no salen nunca en una respuesta, en un
  log, en un mensaje de error ni en un test que imprima el cuerpo.
- Nadie lee ni edita `.env` (los agentes no pueden). Valores de prueba: `.env.test` o el propio
  test. Nunca un secreto real en el repositorio.
- Códigos aleatorios con `crypto.getRandomValues`, nunca `Math.random` (en tests de núcleo, para
  nombres de usuario, `Math.random` vale).

## Entrada

- Todo lo que entra se valida **antes** que el permiso (regla 18): `params` → `query` → `body`
  → `houseAccess`. Los esquemas Zod acotan longitudes (`max`) e importes (`max(100_000_000)`).
- Nada de SQL concatenado: Prisma, o `$executeRaw` con plantilla (`${valor}` parametriza).
- Los límites de intentos (`limitByIp`, limitadores por usuario) se mantienen en las rutas que los
  tienen; una ruta nueva de códigos o contraseñas lleva el suyo si la épica lo pide.

## En el núcleo y el frontend

- El token vive en el `TokenStore`; nunca en la URL, en logs ni en `console`. Un 401 con token
  lo borra (ya lo hace `Http`).
- El frontend **nunca** pinta HTML que venga de datos (`innerHTML`, `dangerouslySetInnerHTML`,
  `v-html`): nombres de casas, notas y conceptos los escribe la gente.
- Nada de `fetch` directo desde la interfaz: todo por el núcleo.
- Los errores se muestran con el `message` del servidor; nunca la pila ni el cuerpo crudo.

## Revisor: qué buscar

Una ruta sin `houseAccess` bajo `/houses/:houseId`; un `findUnique({ where: { id } })` sin la
casa; un campo privado en una forma `*Out`; un hash o token en una respuesta; un 403 donde
tocaba 404; un test que no prueba al de fuera de la casa.
