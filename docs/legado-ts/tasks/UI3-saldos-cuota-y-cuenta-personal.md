---
id: UI3
titulo: Épica · La interfaz de los saldos, la cuota, las aportaciones y las devoluciones, salir de una casa, y la cuenta personal (contactos, deudas y devoluciones)
estado: hecha
quien: m3
depende: C1
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas UI3
---

# Épica UI3 · Los saldos y la cuenta personal

**Lee `tasks/UI-diseno.md` entero antes de partir.** Manda sobre las skills. UI2 está hecha: sus
pantallas y sus recorridos (`app/e2e/`) son el modelo más cercano.

## Qué pantallas

De `design/opendesign/indice.html`, con su código en `design/build/` y su imagen en `design/opendesign/referencia/`:

- **11 · Lo que te toca y los saldos**: Casa con saldos, Tu cuota, Lo que me sobre, Poner dinero,
  Aportación por confirmar, Casa al día, Saldos, Saldo de una persona, Devolver lo que sobra
  (`50-cuota.js`, `51-aportar-dinero.js`, `52-saldos.js`, `53-devolver-y-casa.js`). La tarjeta de
  «La casa» que hoy dice `casa.debes` / `casa.alDia` pasa a usar la cuota del núcleo
  (`client.quota`).
- **13 · Roles, tesorero y salir de una casa**: lo que **falta** de UI1 (Miembros y Miembro ya están):
  No puedes dejar de ser admin, Salir de la casa, No puedes salir, No puedes salir con saldo
  (`54-no-puedes-salir-con-saldo.js`, `41-casas.js`), y lo que ve cada rol (Carlos, Bea).
- **15 · Le presto dinero a alguien que no usa la app**: Sin deudas, Contactos, Nuevo contacto,
  Apuntar una deuda, Deuda, No se puede borrar el contacto (`55`–`58`).
- **16 · Una deuda con alguien de casa**: Apuntar una deuda (lo ve Bea), Mis deudas, Deuda por
  aceptar, Apuntar una devolución, Devolución demasiado grande, Devolución por confirmar (`56`,
  `58`, `59`).

La cuenta personal va en la pestaña «Cuenta» como en el prototipo (mira `55-cuenta-personal.js`:
dónde se entra y qué la separa de «Tu cuenta»). Su API es la de «La cuenta personal en local» de
`core/README.md` (`client.contacts`, `client.debts`, el resumen).

## Reglas de esta épica

- Saldos, cuota, excedente y deudas **los calcula el núcleo**; la interfaz los enseña con `euros()`
  y el signo del prototipo (`+` y `−`, el menos U+2212).
- Con «Cada uno ve solo lo suyo» (`House.ownOnly`, de UI2), «Saldos» enseña lo que da el núcleo
  (solo lo propio): nada de totales calculados con lo de los demás.
- Los ingresos no salen en ninguna pantalla.

## Cómo partir

1. Componentes que falten (de `20-componentes.js`), con su CSS.
2. Un grupo de pantallas por subtarea, en el orden de arriba, cada una con su parte del recorrido
   `app/e2e/saldos.spec.ts` o `app/e2e/cuenta-personal.spec.ts` (`crearCuenta`, `crearCasa`,
   llegar a cada pantalla nueva, `revisar`, `sinErrores`).
3. Lo que necesita a otra persona (aceptar una deuda, confirmar una aportación) se comprueba con lo
   que ve quien lo crea; sincronizar es de UI4.
4. La última: `app/README.md` al día.
