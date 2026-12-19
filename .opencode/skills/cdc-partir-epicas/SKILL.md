---
name: cdc-partir-epicas
description: Cómo parte M3 una épica de CuentasDeCasa en subtareas para Flash - tamaños, orden, el criterio de cada una, cómo partir épicas de servidor, de núcleo y de prototipo, y los errores que dejan a Flash sin poder terminar. Léela al planificar una épica (quien m3).
---

# Partir una épica

El prompt del planificador manda (formato, `cola.sh hijas`). Esto es cómo partir bien.

## Antes de partir

- Lee las subtareas **hechas** de una épica parecida (`grep -l '^padre:' tasks/*.md`) y las
  tareas K1–K3 o W4/D6: son el nivel de detalle que funciona.
- Lee el código que se va a tocar: cada brief nombra ficheros y funciones que **existen** hoy.
- Copia de la épica, sin cambiar una letra: esquemas, rutas, códigos, mensajes, textos.
- Las pruebas que hagas contra el servidor o el código (sondas, scripts sueltos) van **fuera del
  repositorio** (`/tmp/...`), nunca en una carpeta del repo: `deno fmt --check` las ve aunque git
  no, y el criterio de la subtarea siguiente falla por ellas (N8.1, 06/12/2026).

## Cómo partir, por tipo

**Servidor:** 1) esquema + migración + `TRUNCATE` de `resetDb` + test del esquema; 2..n) un
grupo de rutas del mismo recurso con sus tests (crear/listar/ver/cambiar/borrar juntas; acciones
como confirmar/rechazar, con su recurso si cabe); lógica pura compleja (saldos, repartos) en su
propia subtarea **antes** de las rutas que la usan; cambios a rutas que ya existían (regla 19:
solo añadir) aparte; README y escenario al final.

**Núcleo:** 1) tipos (`types.ts`) de toda la épica; 2..n) un `XxxApi` por recurso con sus
tests contra el servidor; lógica pura con sus tests sin servidor; `core/README.md` al final.

**Prototipo:** 1) componentes que falten (si la épica nombra alguno); 2..n) un fichero de
pantallas `design/opendesign/pantallas/*.html` por grupo de la épica (5–8 pantallas); la última añade
`vistas.py --estricto <ÉPICA>` al criterio. Piden en `## Informe` la pasada de UX de
`cdc-ux`. **Ninguna lleva `modelo: m4`**: M4 solo entra cuando el revisor (M3) no puede y
lo pide él.

## Tamaño

1–5 ficheros, ~400 líneas nuevas como mucho, una sola idea. Si el brief necesita más de ~250
líneas para explicarse, parte la subtarea.

## El criterio

- Base: `make check && make test` (servidor y núcleo) o `make diseno && make diseno-lint`
  (prototipo). En el servidor, si hay esquema, delante `make generate >/dev/null 2>&1 &&`.
- Más comprobaciones que **fallen hoy**: `test -f` del fichero nuevo, `grep -q` de la firma y de
  **los nombres literales de los tests** de `## Verificación`, `ls prisma/migrations/*_<nombre>`.
- Un `grep` de una firma o de un texto con `[`, `]`, `(`, `*`, `.`, `?` o `$` va con **`grep -qF`**
  (texto literal): `grep -q '...Promise<X[]>'` es una expresión regular rota y el criterio falla
  siempre, haga Flash lo que haga (N8.3, 06/12/2026).
- Comprueba que no pasa ya: ejecútalo antes de cerrar el brief (debe fallar).
- Nada que dependa del orden de los tests, de la hora o de la red de fuera.

### Las comprobaciones con `openpencil eval` (prototipo)

Tres criterios de D7–D8 fallaron por la comprobación, no por el trabajo de Flash. Antes de cerrar
el brief, **ejecuta el `--code` contra el `design/opendesign/figma/` de ahora** y mira que falla por lo que
falta, no por un error de JavaScript:

- En una instancia, `mainComponent.name` es el nombre de la **variante** (`Estado=Marcada`); el del
  **conjunto** («Opción», «Distintivo de estado») está en `mainComponent.parent.name`.
- Una variable del `for (const t of …)` no existe fuera del bucle («t is not defined»).
- Los iconos son **marcos** (`iconoEn`), no instancias: búscalos por el nombre de la capa, sin
  mirar `type === 'INSTANCE'`.
- No pidas en el criterio nada que el brief excluye, ni un texto literal en el código que Flash
  puede construir (`'Tamaño=' + tamaño`): compruébalo en el `.fig`.

## La verificación

Cada test con su nombre literal y casos con **números calculados a mano** (`cdc-dinero`). Al
menos un test por fila de la tabla de errores, y uno de alguien de fuera de la casa (404).

## Lo que deja a Flash atascado

- «Decide», «elige», «haz algo parecido»: decide tú o, si es del principal, a las notas.
- Un brief que presupone una función que no existe o que crea otra subtarea posterior.
- Dos subtareas que tocan el mismo fichero en paralelo sin `depende:` entre ellas.
- Un criterio que pide un nombre de test que el brief no da.
- Textos visibles que no salen de la épica: van a `tasks/<ÉPICA>-notas.md`, nunca inventados.
