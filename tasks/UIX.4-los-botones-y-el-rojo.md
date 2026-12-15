---
id: UIX.4
titulo: Los botones que dicen lo que hacen y el rojo solo para el peligro y el error
estado: pendiente
quien: flash
padre: UIX
depende: UIX.1
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-test && make app-textos && test -f app/src/i18n/es.ts && grep -qF 'gastos.nuevo.añadir' app/src/i18n/es.ts && grep -qF 'pago.marcar.confirmar' app/src/i18n/es.ts && grep -qF 'anadir.aLaCasa' app/src/i18n/es.ts && grep -qF 'reservas.apartar.confirmar' app/src/i18n/es.ts && grep -qF 'reservas.emergencia.confirmar' app/src/i18n/es.ts && ! grep -qF 'anadir.anadir' app/src/i18n/es.ts && ! grep -qF 'anadir.anadir' app/src/i18n/ca.ts && ! grep -qF 'anadir.anadir' app/src/i18n/en.ts && grep -qF 'tipo="peligro-secundario"' app/src/pantallas/miembros.tsx && grep -qF 'tipo="peligro-secundario"' app/src/pantallas/responsables.tsx && grep -qF 'tipo="peligro-secundario"' app/src/pantallas/corregir-nombre.tsx && grep -q 'se crea un gasto fijo' app/e2e/gastos.spec.ts && grep -q 'un pago entre varios' app/e2e/mes.spec.ts
---

# Los botones que dicen lo que hacen y el rojo solo para el peligro

## Objetivo

Dos cosas de la pasada de UX (D13, puntos 3 y 5), llevadas a la app:

1. **Los botones primarios de los formularios que hacen algo** dicen **lo que hacen** (el mismo
   verbo que el botón que los abrió), en vez de «Guardar». Los de **editar** se quedan con
   «Guardar».
2. **El rojo, solo para el peligro y el error**: el «decir que no» (rechazar, quitar de la casa)
   pasa al **`peligro-secundario`** (borde y texto en `danger`, sin fondo), y los importes que **no
   son un error** van en el color normal.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — los formularios y los cuatro estados.
  - `.opencode/skills/cdc-textos/SKILL.md` — **los textos se copian letra por letra**; solo en
    `es.ts` (las traducciones las hace el principal por tandas).
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: nada que dependa solo del
    color; el botón de peligro tiene que seguir distinguiéndose.
  - `.opencode/skills/cdc-ux/SKILL.md` — «Una acción principal», «Destructivo: botón de peligro» y
    «el botón del diálogo repite el verbo».
- **El componente** `peligro-secundario` lo deja **UIX.1** en `app/src/ui/componentes.tsx`:
  `tipo="peligro-secundario"`. Léete **su contrato** en
  `tasks/UIX.1-los-componentes-de-la-pasada-de-ux.md`.
- **Los formularios de la app** (todos usan `VentanaFormulario`, con la prop `guardar`):

  | Pantalla | Fichero | `guardar` hoy | Botón nuevo |
  |---|---|---|---|
  | Crear una casa | `casas.tsx` (`CrearCasa`, línea 111) | `t("crearCasa.crear")` = «Crear la casa» | **se queda** |
  | Nuevo gasto | `nuevo-gasto.tsx` (`FormularioNuevoGasto`, línea 245) | (ninguna) → «Guardar» | `Añadir gasto` |
  | Añadir a alguien | `miembros.tsx` (`AnadirAlguien`, línea 122) | `t("anadir.anadir")` = «Añadir» | `Añadir a la casa` |
  | ¿De dónde ha salido el dinero? | `origen-pago.tsx` (`DeDondeHaSalidoElDinero`, línea 152) | (ninguna) → «Guardar» | `Marcar como pagado` |
  | Pagado entre varios | `origen-pago.tsx` (`PagadoEntreVarios`, línea 258) | (ninguna) → «Guardar» | `Marcar como pagado` |
  | Apartar dinero | `reservas.tsx` (`FormularioApartar`, línea 212) | (ninguna) → «Guardar» | `Apartar` |
  | Usar en una emergencia | `reservas.tsx` (`FormularioEmergencia`, línea 332) | (ninguna) → «Guardar» | `Usar la reserva` |
  | Editar gasto | `gasto.tsx` (línea 366) | (ninguna) → «Guardar» | **se queda** |
  | Corregir el nombre | `corregir-nombre.tsx` (línea 133) | (ninguna) → «Guardar» | **se queda** |
  | Editar la casa | `porcentajes.tsx` (línea 317) | (ninguna) → «Guardar» | **se queda** |
  | Porcentajes | `porcentajes.tsx` (línea 206) | (ninguna) → «Guardar» | **se queda** |
  | Plan de pagos | `plan-pagos.tsx` (línea 144) | (ninguna) → «Guardar» | **se queda** |
  | Responsables y reparto | `responsables.tsx` (línea 164) | (ninguna) → «Guardar» | **se queda** |

- **El prototipo** (D13, ya hecho):
  - **D13.5** (el botón que dice lo que hace): la tabla de las pantallas y su botón. Los
    **22** botones nuevos y los **8** que se quedan con «Guardar».
  - **D13.6** (el rojo): «Pasan a `Peligro secundario`: «Rechazar» (`Aportación por confirmar`,
    `Corrección por aprobar`, `Deuda por aceptar`, `Te toca aceptar`, y el pequeño de `Mis
    deudas`), «No lo he recibido» (`Devolución por confirmar`), «Dejar de avisarme» (`Telegram
    enlazado`) y «Quitar de la casa» (`Miembro`, que además va al final, separado de lo demás por
    24)». «Los avisos que solo informan (`No puedes salir con saldo`, `No puedes dejar de ser
    admin`, `No se puede borrar el contacto`) llevan su único botón «Entendido» como **Primario**».
    «Siguen en `Peligro` (rojo lleno) los que destruyen: «Este y los siguientes», «Dejarlo»,
    «Confirmar» de `Rechazar el gasto` y de `Salir de la casa`». «Los importes que **no** son un
    error van en `text/primary`: el de «Aún tienes que poner en el bote» (`Casa`, `Casa con plan de
    pagos`) y el de «Debes» en `Mis deudas`. El verde de lo que está a favor se queda».
- **Lo que decide la épica** (`tasks/UIX-la-app-con-la-pasada-de-ux.md`, punto 4).

## Ficheros

- `app/src/i18n/es.ts` — **se toca**: las claves nuevas de los botones (y se borran las que quedan
  sin uso).
- `app/src/pantallas/nuevo-gasto.tsx` — **se toca**: el `guardar` del formulario.
- `app/src/pantallas/miembros.tsx` — **se toca**: el `guardar` del formulario y el botón «Quitar de
  la casa» (que pasa a `peligro-secundario`).
- `app/src/pantallas/origen-pago.tsx` — **se toca**: el `guardar` de los dos formularios.
- `app/src/pantallas/reservas.tsx` — **se toca**: el `guardar` de los dos formularios.
- `app/src/pantallas/responsables.tsx` — **se toca**: el botón «Rechazar» de «Te toca aceptar».
- `app/src/pantallas/corregir-nombre.tsx` — **se toca**: el botón «Rechazar» de «Corrección por
  aprobar».
- `app/e2e/gastos.spec.ts` — **se toca**: los botones que ya no dicen «Guardar».
- `app/e2e/mes.spec.ts` — **se toca**: los botones que ya no dicen «Guardar».
- `app/e2e/porcentajes.spec.ts` — **se toca**: **nada** (el de «Porcentajes» se queda con
  «Guardar»): **no se toca**.

**No** se tocan: `app/src/ui/*` (el componente lo deja **UIX.1**), `app/src/pantallas/casas.tsx`
(el botón «Crear la casa» ya es el correcto), `app/src/pantallas/gasto.tsx`, `app/src/pantallas/
porcentajes.tsx`, `app/src/pantallas/plan-pagos.tsx`, `app/src/pantallas/cuenta.tsx`,
`app/src/pantallas/pago.tsx`, `app/src/i18n/ca.ts`, `app/src/i18n/en.ts`, `app/src/App.tsx`, ni nada
de `core/` o `design/`.

## Contrato

### 1 · Las claves nuevas de `app/src/i18n/es.ts` (textos **literales**)

| Clave | Texto | Dónde se usa |
|---|---|---|
| `gastos.nuevo.añadir` | `Añadir gasto` | el botón de «Nuevo gasto» |
| `anadir.aLaCasa` | `Añadir a la casa` | el botón de «Añadir a alguien» |
| `pago.marcar.confirmar` | `Marcar como pagado` | el botón de «¿De dónde ha salido el dinero?» y de «Pagado entre varios» |
| `reservas.apartar.confirmar` | `Apartar` | el botón de «Apartar dinero» |
| `reservas.emergencia.confirmar` | `Usar la reserva` | el botón de «Usar en una emergencia» |

**Ojo**: `anadir.anadir` («Añadir») **deja de usarse** (el botón de «Añadir a alguien» pasa a decir
«Añadir a la casa»), así que **se borra** de `es.ts`.

**Las claves viejas que se borran de `es.ts`** (y también de `ca.ts` y `en.ts`, que las tienen):
- `anadir.anadir` — el texto «Añadir» ya no sale en ningún sitio.

**Nada más se borra**: `comun.guardar` **se queda** (los formularios de editar lo usan).

### 2 · Los `guardar` de los formularios

- `nuevo-gasto.tsx`: `<VentanaFormulario … guardar={t("gastos.nuevo.añadir")} …>`.
- `miembros.tsx`: `<VentanaFormulario … guardar={t("anadir.aLaCasa")} …>` (sustituye a
  `guardar={t("anadir.anadir")}`).
- `origen-pago.tsx`, `DeDondeHaSalidoElDinero`:
  `<VentanaFormulario … guardar={t("pago.marcar.confirmar")} …>`.
- `origen-pago.tsx`, `PagadoEntreVarios`:
  `<VentanaFormulario … guardar={t("pago.marcar.confirmar")} …>`.
- `reservas.tsx`, `FormularioApartar`:
  `<VentanaFormulario … guardar={t("reservas.apartar.confirmar")} …>`.
- `reservas.tsx`, `FormularioEmergencia`:
  `<VentanaFormulario … guardar={t("reservas.emergencia.confirmar")} …>`.

**Los formularios de editar NO cambian** (siguen con «Guardar», que es `t("comun.guardar")` por
defecto): `gasto.tsx` (Editar gasto), `corregir-nombre.tsx` (Corregir el nombre),
`porcentajes.tsx` (Editar la casa y Porcentajes), `plan-pagos.tsx` (Plan de pagos) y
`responsables.tsx` (Responsables y reparto).

### 3 · Los botones que pasan a `peligro-secundario`

- `miembros.tsx`, `FichaMiembro` (línea 230): el botón «Quitar de la casa»:
  ```tsx
  <Boton tipo="peligro-secundario" ancho onClick={() => setQuitar(true)}>{t("miembro.quitar")}</Boton>
  ```
  - **Ojo**: el `Dialogo` de confirmar **se queda** con `peligro` (destruye: la persona sale de la
    casa). Solo el botón que **abre** el diálogo cambia.
  - El texto del botón **no cambia** («Quitar de la casa»).
- `responsables.tsx`, `TeTocaAceptar` (línea 312): el botón «Rechazar»:
  ```tsx
  <Boton tipo="peligro-secundario" ancho disabled={ocupado} onClick={() => setRechazando(true)}>
  ```
  - El `Dialogo` de «Rechazar el gasto» **se queda** con `peligro` (su botón de confirmar es
    «Confirmar» y **destruye**: la persona sale del reparto).
- `corregir-nombre.tsx`, `CorreccionPorAprobar` (línea 325): el botón «Rechazar»:
  ```tsx
  <Boton tipo="peligro-secundario" ancho disabled={ocupado} onClick={() => void decide(false)}>
  ```
  - **No hay diálogo** detrás: el botón **rechaza** directamente. El texto no cambia.

**Los botones `peligro` que NO cambian** (destruyen: se quedan en rojo lleno):
- `pago.tsx`: el `Dialogo` de «Eliminar el pago» (su confirmar es «Este y los siguientes»).
- `gasto.tsx`: el `Dialogo` de «Dejar el gasto» (su confirmar es «Dejarlo»).
- `responsables.tsx`: el `Dialogo` de «Rechazar el gasto» (su confirmar es «Confirmar»).
- `miembros.tsx`: el `Dialogo` de «Quitar de la casa».
- `cuenta.tsx`: el `Dialogo` de «Borrar todo de este dispositivo».
- `plan-pagos.tsx`: el botón «Quitar el plan» (no lo menciona la épica: **se queda**).

### 4 · Los importes que no son un error

- **El importe de «Aún tienes que poner en el bote»** (la casa, `casas.tsx`, línea 179): hoy es
  `<span className="t-importe-grande">{euros(debe)}</span>`, que **ya** va en `--text-primary`
  (la clase `.t-importe-grande` no pone color). **No hay nada que cambiar aquí**: **se comprueba**
  que sigue así (que no se le pone `--danger`).
- **No hay** ningún otro importe en rojo en la app: ningún `TarjetaImporte` usa el tono `debe`
  (el `tono="debe"` no aparece en ninguna pantalla) y ningún `style` pone `--danger` en un
  importe. **Lo que sí hay** en `--danger`:
  - `pago.varios.sumando` (el texto de lo que tiene que sumar el pago, `origen-pago.tsx`, línea
    297): **es un error** (el pago no cuadra): **se queda en rojo**.
  - `plan.sumando` (el texto de lo que tienen que sumar los plazos, `plan-pagos.tsx`, línea 186):
    **es un error**: **se queda en rojo**.
  - `reservas.porReponer` (`reservas.tsx`, línea 96, en `--pending`): no es un error ni un importe
    rojo: **no se toca**.
- **Los avisos que solo informan, con «Entendido» primario**: en la app **no hay** ninguno de los
  del prototipo («No puedes salir con saldo», «No puedes dejar de ser admin», «No se puede borrar
  el contacto»): son de **UI3** y **UI4**. **El `Dialogo` no cambia**: sigue con «Cancelar» y el
  botón de confirmar. (Ver `tasks/UIX-notas.md`: no hay nada que cambiar aquí.)

### 5 · Los e2e

**`app/e2e/gastos.spec.ts`**:

- El test `se crea un gasto fijo`: los tres `page.getByRole("button", { name: t["comun.guardar"] })`
  (líneas 82, 101, 113 y 119) pasan a ser
  `page.getByRole("button", { name: t["gastos.nuevo.añadir"] })`.
- El test `se eligen los responsables de un gasto`: el `getByRole("button", { name:
  t["comun.guardar"] })` de la línea 182 es el de «Responsables y reparto» (que **se queda** con
  «Guardar»): **no cambia**. El de la línea 192 es el de «Nuevo gasto»: pasa a
  `t("gastos.nuevo.añadir"]`.
- El test `se cambia un gasto`: el `getByRole("button", { name: t["comun.guardar"] })` de la línea
  291 es el de «Editar gasto» (que **se queda**): **no cambia**.
- El test `se corrige el nombre de lo pagado`: el `getByRole("button", { name: t["comun.guardar"] })`
  de la línea 371 es el de «Corregir el nombre» (que **se queda**): **no cambia**.

**`app/e2e/mes.spec.ts`**:

- El test `se marca un cargo como pagado`:
  - el `getByRole("button", { name: t["comun.guardar"] })` de la línea 161 es el de «¿De dónde ha
    salido el dinero?»: pasa a `t["pago.marcar.confirmar"]`.
  - Los demás (`pago.aplazar.confirmar`, `pago.eliminar.confirmar`, `pago.eliminar.soloEsteMes`)
    **no cambian**.
- El test `un pago entre varios`:
  - el `getByRole("button", { name: t["comun.guardar"] })` de la línea 266 (el de «¿De dónde ha
    salido el dinero?», que lleva a «Pagado entre varios»): pasa a
    `t["pago.marcar.confirmar"]`.
  - el de la línea 281 (el botón deshabilitado de «Pagado entre varios»): pasa a
    `t["pago.marcar.confirmar"]`.
  - el de la línea 286: pasa a `t["pago.marcar.confirmar"]`.
- El test `las reservas del bote`: el `getByRole("button", { name: t["comun.guardar"] })` de la
  línea 338 es el de «Apartar dinero» (una reserva nueva): pasa a
  `t["reservas.apartar.confirmar"]`.

**`app/e2e/porcentajes.spec.ts`**: el `getByRole("button", { name: t["comun.guardar"] })` de la
línea 53 es el de «Porcentajes» (que **se queda** con «Guardar»): **no cambia** y el fichero **no
se toca**.

**`app/e2e/acceso-y-casas.spec.ts`**: no pulsa «Guardar» (el de «Crear una cuenta» es otro):
**no se toca**.

## Requisitos

1. Los **cinco** botones de la tabla del contrato dicen **exactamente** el texto de la tabla:
   «Añadir gasto», «Añadir a la casa», «Marcar como pagado», «Apartar» y «Usar la reserva».
2. Los **cuatro** formularios de editar («Editar gasto», «Corregir el nombre», «Editar la casa» y
   «Porcentajes», «Plan de pagos» y «Responsables y reparto») **siguen diciendo «Guardar»**.
3. El botón de «Crear una casa» **sigue diciendo «Crear la casa»**.
4. La clave `anadir.anadir` **se borra** de `es.ts`, de `ca.ts` y de `en.ts`, y **no** queda ninguna
   clave sin uso en los tres ficheros.
5. Las **cinco** claves nuevas están **solo** en `es.ts`, con los textos **exactos** de la tabla.
6. `make app-textos` **no falla** (no dice que sobra ninguna clave).
7. Los **tres** botones «decir que no» («Quitar de la casa», «Rechazar» de «Te toca aceptar» y
   «Rechazar» de «Corrección por aprobar») usan `tipo="peligro-secundario"`.
8. Los **diálogos que destruyen** («Eliminar el pago», «Dejar el gasto», «Rechazar el gasto»,
   «Quitar de la casa», «Borrar todo de este dispositivo») **siguen** con `peligro`.
9. El botón «Quitar el plan» **no cambia**.
10. El importe de «Aún tienes que poner en el bote» **sigue** en `--text-primary` (no se le pone
    `--danger`).
11. Los textos en rojo de «lo que tiene que sumar» (`pago.varios.sumando` y `plan.sumando`)
    **se quedan** en rojo: son errores.
12. Los e2e se **actualizan** con los textos nuevos de los botones (los que cambian) y **no** se
    tocan los que se quedan con «Guardar».
13. `make app-e2e E2E=gastos`, `make app-e2e E2E=mes` y `make app-e2e E2E=porcentajes` **pasan**.
14. Los comentarios del código están en **castellano** y explican el porqué.

## Verificación

`make check && make app-check && make app-test && make app-textos && make app-e2e E2E=gastos && make app-e2e E2E=mes && make app-e2e E2E=porcentajes`.

- `make check` sale con **0**.
- `make app-check` sale con **0**.
- `make app-test` sale con **0** fallos.
- `make app-textos` **no falla** y dice que faltan las **cinco** claves nuevas en `ca` y en `en`
  (y **no** dice que sobra ninguna).
- `make app-e2e E2E=gastos` **pasa**: los tests `las pestañas de gastos y de pagos`, `se crea un
  gasto fijo`, `se eligen los responsables de un gasto`, `se cambia un gasto`, `se corrige el
  nombre de lo pagado` y `el precio sugerido`.
- `make app-e2e E2E=mes` **pasa**: los tests `el mes de la casa`, `se marca un cargo como pagado`,
  `un pago entre varios`, `las reservas del bote`, `el plan de pagos de una persona` y `el aviso
  de que te han anadido`.
- `make app-e2e E2E=porcentajes` **pasa**: el test `los porcentajes de la casa y el cada uno ve
  solo lo suyo` (su botón **sigue** diciendo «Guardar»).

**A mano** (con `make app-dev`): en «Nuevo gasto» el botón de abajo a la derecha dice «Añadir
gasto»; en «Añadir a alguien», «Añadir a la casa»; en «¿De dónde ha salido el dinero?», «Marcar
como pagado»; en «Apartar dinero», «Apartar»; en «Usar en una emergencia», «Usar la reserva». El
botón «Rechazar» de «Te toca aceptar» y el de «Quitar de la casa» **no** son un bloque rojo: son
un **borde** y un **texto** rojos con el fondo transparente.

## Fuera de alcance

- **Los avisos que solo informan con «Entendido»**: en la app no hay ninguno (son de **UI3** y
  **UI4**). El `Dialogo` **no cambia**.
- **Los botones de «Aportación por confirmar», «Deuda por aceptar», «Devolución por confirmar» y
  «Telegram enlazado»**: son de **UI3** y **UI4** (no existen en la app).
- **El botón «Dejar de avisarme»**: es de **UI4**.
- **El botón «Poner dinero»** de la casa: es de **UIX.5** (y **no** sale: no hay pantalla de
  aportar dinero; ver `tasks/UIX-notas.md`, punto 1).
- **La pantalla «Miembros» con la etiqueta «Tú»**: es de **UIX.5**.
- **El control segmentado** en sus pantallas: es de **UIX.2**.

## Informe

Los ficheros tocados, las claves añadidas y borradas (con sus textos), los botones cambiados, los
e2e actualizados, y la salida de `make check`, `make app-check`, `make app-test`,
`make app-textos`, `make app-e2e E2E=gastos`, `make app-e2e E2E=mes` y
`make app-e2e E2E=porcentajes`.

## Revisión (MiniMax‑M3)

- [ ] Los **cinco** botones dicen **exactamente** el texto de la tabla (letra por letra).
- [ ] Los formularios de **editar** **siguen** diciendo «Guardar» (y el e2e de porcentajes lo
      comprueba).
- [ ] «Crear la casa» **sigue** diciendo «Crear la casa».
- [ ] `anadir.anadir` **no está** en `es.ts`, ni en `ca.ts`, ni en `en.ts`; `make app-textos` no
      dice que sobra ninguna.
- [ ] Las **cinco** claves nuevas están **solo** en `es.ts`, con los textos exactos.
- [ ] Los **tres** botones de «decir que no» usan `tipo="peligro-secundario"`.
- [ ] Los diálogos que **destruyen** **siguen** con `peligro` (y «Quitar el plan» no ha cambiado).
- [ ] El importe de «Aún tienes que poner en el bote» **no** está en rojo.
- [ ] Los e2e se han actualizado **solo** donde cambia el texto del botón.
- [ ] `make check`, `make app-check`, `make app-test`, `make app-textos` y los tres e2e pasan.
