---
name: cdc-nucleo-tests
description: Cómo se escriben los tests del núcleo de la WebApp de CuentasDeCasa contra el servidor real en Docker - make test, testClient con su IP, usuarios únicos, preparar una casa, comprobar ApiError y la imagen del servidor. Léela en cualquier tarea del núcleo que añada tests.
---

# Tests del núcleo

## Cómo corren

`make test` levanta una BD limpia y el servidor (imagen `cuentasdecasa-api:webapp`, hecha con
`make api-imagen` desde el **último commit** de `../Server`) y corre `core/tests/*_test.ts` contra
él. Si el servidor ha cambiado y tu test necesita lo nuevo, `make api-imagen` antes.

El servidor de tests tiene el registro abierto y `TRUST_PROXY=true`: cada cliente manda su propia
`X-Forwarded-For`, así los límites por IP no mezclan tests.

## Lo básico

```ts
import { assertEquals, assertRejects } from "@std/assert";
import { ApiError } from "../mod.ts";
import { testClient, uniqueUsername } from "./helpers.ts";

Deno.test("un member no puede generar cargos", async () => {
  const ana = testClient();
  await ana.auth.register({ username: uniqueUsername("ana"), password: "contraseña-segura",
    name: "Ana", age: 30, works: false });
  // ...
  const e = await assertRejects(() => carlos.charges.generate(casa.id, periodo), ApiError);
  assertEquals(e.status, 403);
  assertEquals(e.code, "forbidden");
});
```

- **Un cliente por persona** (`testClient()`): cada uno guarda su token.
- **Nombres únicos** siempre (`uniqueUsername("ana")`): la BD **no** se vacía entre tests.
- El nombre del test, literal del brief (el criterio lo busca).
- Si varios tests montan lo mismo (casa con Ana admin, Bea editor, Carlos member), una función
  en el propio fichero de test, o en `helpers.ts` si el brief lo dice.
- Para añadir a alguien a una casa hace falta su id: `me.get()` de su cliente.
- Periodos: `periodOf(new Date())` del núcleo, nunca un mes fijo si el servidor mira hoy.

## Qué probar

1. Cada función, al menos una vez, con lo que devuelve el servidor (campos y cifras).
2. Los errores de la tabla del brief: `status` y `code` del `ApiError` (y `details[].field` en
   un 422).
3. Que se manda bien lo opcional: un filtro que sí filtra, uno ausente que no se manda. Un
   filtro se prueba con **al menos dos** elementos en la casa y uno que el filtro deja fuera
   (con uno solo, el test pasa igual sin filtro). Cada filtro, con la longitud y el id.
4. La lógica pura, con `Deno.test` sin servidor y cifras a mano (`cdc-dinero`).

## Lo que no vale

- Un `fetch` falso donde el brief pide servidor real (el falso solo para `Http` mismo).
- Depender de datos de otro test o de que la BD esté vacía.
- Esperar a ciegas (`setTimeout`): si algo es asíncrono en el servidor, el brief dirá cómo.
