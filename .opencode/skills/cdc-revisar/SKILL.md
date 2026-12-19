---
name: cdc-revisar
description: Cómo revisa M3 una tarea de CuentasDeCasa (servidor, núcleo de la WebApp o prototipo) - en qué orden, qué órdenes ejecutar, la lista por tipo de tarea, cómo saber si un test prueba de verdad y cómo escribir correcciones que Flash pueda cumplir. Léela al empezar cada revisión.
---

# Revisar una tarea

Tu prompt de revisor manda (formato del veredicto, lo que no puedes hacer). Esto es el método.

## 1. Orden

1. Brief entero; la lista `## Revisión (MiniMax‑M3)` es tu guion.
2. El diff entero (`git diff <base>` y `git status --porcelain` para lo nuevo sin seguimiento).
   `base` es el punto de control de la tarea (`.tasks/fase`, línea `base=`).
3. Ejecuta tú el criterio desde la raíz. Si falla, `CORRECCIONES` con la línea que falla.
4. Punto por punto: cada requisito y cada `- [ ]`, sí o no, mirando el **código**, no el informe.
5. La lista del tipo de tarea (abajo), y `cdc-seguridad`, `cdc-textos` y `cdc-dinero` si tocan.

## 2. Órdenes útiles (solo leen)

```bash
B=$(sed -n 's/^base=//p' .tasks/fase)
git diff --stat $B; git status --porcelain       # qué se ha tocado
git diff $B -- deno.json deno.lock                # dependencias de más
git diff $B | grep -nE 'deno-lint-ignore|ts-ignore|ts-expect-error|: any\b|as unknown as'
grep -rnF 'Texto literal del brief' src/          # textos, búsqueda literal
```

Para probar algo aparte, `mktemp -d` y trabaja allí; nunca edites el árbol.

## 3. ¿El test prueba de verdad?

Un test vale si **se pondría en rojo** con el código roto. Pregúntate, para cada uno:

- ¿Llama como lo haría quien lo usa? (servidor: `api.call(...)` de `makeApp`; núcleo: el
  cliente contra el servidor real; lógica pura: la función exportada).
- ¿Las cifras esperadas son literales calculados a mano, o salen de la misma función?
- ¿Comprueba el estado **y** el `error` en los casos de error? ¿Y que el efecto no ocurrió (el
  pago rechazado no cubre el cargo)?
- Si borraras el `houseAccess` o el `if` de la regla, ¿fallaría algún test? Si no, falta un test.

## 4. Lista por tipo de tarea

**Esquema y migración (servidor):** migración nueva creada con `make migrate` (nombre del
brief); ninguna migración vieja tocada; `@@map` en snake_case; índices y únicos del brief;
`onDelete` como dice el brief; tablas nuevas en el `TRUNCATE` de `tests/helpers.ts`.

**Rutas (servidor):** orden `requireAuth → params → query → body → houseAccess → handler`;
`params` con el `notFound` de cada campo; rol de la tabla; búsquedas con `houseId`;
transacción donde se escriben varias filas; `*Out` campo por campo; códigos y mensajes
literales; la ruta montada en `src/app.ts`; nada roto de lo que ya existía (regla 19).

**Núcleo (WebApp):** método, ruta, query y cuerpo idénticos al servidor (léelo en `../Server`);
tipos campo por campo con la `*Out` (opcionales y `null` incluidos); `encodeURIComponent` en los
ids; lo `undefined` no se manda; exportado en `core/mod.ts`; tests contra el servidor real con
usuarios nuevos; sin `console`.

**Prototipo (OpenPencil):** `make diseno && make diseno-lint` sin errores ni avisos; cada
pantalla es instancia de su ventana con el hueco cambiado (lo mira `estructura.js`); textos letra
por letra; colores con `tok()`; nada redibujado que ya sea componente. **Mira las imágenes**:
`make diseno-vistas` y abre `design/opendesign/referencia/<pantalla>.png`; texto cortado, solapado o
fuera de la pantalla es `CORRECCIONES`.

**README / ESTADO:** lo que pide el brief y nada más; la nota de `ESTADO.md` arriba de «Notas
de sesión», 3 líneas como mucho.

## 5. Escribir correcciones

Una por problema, con fichero, línea si la hay, qué está mal y qué tiene que pasar, citando el
requisito: `CORRECCION: src/modules/payments/routes.ts:88 — confirmar un pago ya confirmado da
200; tiene que ser 409 not_pending (requisito 6).` Nunca «revisa X» ni «mejora Y». Si el brief
se contradice y Flash lo dijo, apruébalo y añade `NOTA PARA EL PRINCIPAL:`.
