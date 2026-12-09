---
id: L6
titulo: Épica · La cuenta personal en local: contactos, deudas y devoluciones (libro propio y libros de pareja)
estado: pendiente
quien: m3
depende: L5
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas L6
---

# Épica L6 · La cuenta personal, sin servidor

**Lee `tasks/L-diseno.md`.** Lo que hoy hacen `client.contacts` y `client.debts` (N7), con las reglas
de la sección «Cuenta personal» de `../Server/README.md` («Contactos», «Deudas» y «Devoluciones») y
del módulo `account` del servidor.

## Dónde vive cada cosa

- **Los contactos** y **las deudas con un contacto**: en el libro **`me`** de la persona. Son privados:
  solo los ven sus dispositivos.
- **Las deudas con otra persona** y sus devoluciones: en el libro **`pair`** de las dos.
  - Lo ven las dos y nadie más.
  - Aceptar, rechazar y confirmar lo hace la otra parte, como dice el servidor.
  - El libro `pair` se crea la primera vez que hace falta, con las claves públicas de la otra persona,
    que salen de una casa compartida o de su código de persona.
- **Las deudas que vienen de la casa** salen del estado de la casa (L4): no se copian, se calculan. Si en
  la casa se rechaza, la deuda sale `rejected`, como ahora.
- `GET /me/account` pasa a `account.summary()` con la misma forma (`owedToMeCents`, `iOweCents`,
  `netCents` y `people`), juntando los tres sitios.

## La API

Mismos nombres y tipos que ahora en `contacts.ts` y `debts.ts`, sobre el `LocalClient`.

## Cómo probarlo

- Los escenarios de los tests del servidor de `account` y los de N7, con varios dispositivos en
  memoria.
- Ana presta a Bea, Bea lo acepta desde su móvil, y el ordenador de Ana lo ve aceptado.
- Ana pierde todos sus dispositivos y la recupera su contacto de confianza (L2): las deudas con Bea
  vuelven (están en el libro `pair` de Bea); las de sus contactos no (solo estaban en su `me`), y
  así lo dice el README.
