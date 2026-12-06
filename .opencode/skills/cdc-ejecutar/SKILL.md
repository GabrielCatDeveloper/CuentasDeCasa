---
name: cdc-ejecutar
description: Cómo ejecuta Flash una tarea de CuentasDeCasa sin quedarse a medias ni salirse del brief - orden de trabajo, comprobar pronto, correcciones del revisor, el informe y los fallos típicos que el revisor devuelve. Léela al empezar cada tarea, de servidor, de núcleo o de prototipo.
---

# Ejecutar una tarea

El brief manda sobre esta skill; el prompt del rol, también. M3 vuelve a ejecutar todo lo que
digas que pasa: un «pasa» falso cuesta un intento.

## 1. Antes de escribir (5 minutos, no más)

1. Lee el brief entero, sobre todo `## Contrato`, `## Requisitos`, `## Verificación` y
   `## Revisión (MiniMax‑M3)`: esa lista es exactamente lo que te van a mirar.
2. Lee el criterio (`criterio:` de la cabecera): cada `grep -q '...'` es un nombre que tiene que
   existir **tal cual** (nombre de test, firma, fichero).
3. Abre solo los ficheros que el brief nombra y el ejemplo que cita («como `findCharge`»).
4. Carga las skills de la tarea (lista en el prompt): rutas, Prisma, tests, núcleo, prototipo…

## 2. Escribir en pasos pequeños, comprobando cada uno

- Orden normal: tipos/esquema → lógica → rutas o funciones → tests → README/ESTADO.
- Tras cada fichero, `make check` (tipos y formato). Tras los tests, `make test`. No dejes todo
  para el final: un error de tipos al final cuesta el doble.
- `make fmt` antes de dar nada por hecho (el criterio corre `deno fmt --check`).
- Nunca acabes un mensaje diciendo lo que vas a hacer sin hacerlo en ese mismo mensaje: la sesión
  se cierra y la tarea queda a medias.

## 3. Quedarse dentro

- Solo los ficheros de `## Ficheros`. Un fallo que ves fuera se apunta en el informe, no se
  arregla.
- Nada de API, exports, helpers, rutas, campos ni dependencias que el brief no pida.
- No reformatees ni renombres código vecino: el diff solo tiene líneas que la tarea necesita.
- Un test que ya existía no se toca (salvo que el brief lo diga). Si crees que está mal, dilo.
- Una orden denegada es un límite, no un obstáculo: no la rodees con un script ni `bash -c`.
- Nunca `deno-lint-ignore`, `@ts-ignore`, `@ts-expect-error`, `any` ni `as` para que pase.

## 4. Correcciones del revisor

Cada `CORRECCION:` es obligatoria y literal. El código anterior sigue en el árbol: corrígelo, no
empieces de cero. Si una corrección vuelve a salir, el enfoque está mal: cámbialo, no insistas.
Responde en el informe una línea por corrección: qué has cambiado y dónde.

## 5. Lo que más devuelve el revisor (míralo antes de entregar)

1. Una firma, un nombre de campo o un código de error **parecido** al del brief.
2. Un texto con un carácter distinto (ver `cdc-textos`).
3. Un test con el nombre cambiado (el criterio hace `grep` del nombre exacto).
4. Cifras de dinero calculadas en el test con la misma función que se prueba (ver `cdc-dinero`).
5. Falta el caso de error de la tabla del brief, o el de alguien de fuera de la casa.
6. Tablas nuevas sin añadir al `TRUNCATE` de `resetDb` (servidor).
7. Ficheros tocados fuera de `## Ficheros`; `deno.json`/`deno.lock` cambiados.
8. Falta la nota en `ESTADO.md` o se ha tocado algo más de ese fichero.
9. Un test que pasaría igual con el código roto: un filtro probado con **un solo** elemento (que
   cumple el filtro y también lo cumpliría sin él), un orden probado con datos **ya** ordenados, o
   un «guarda X» comprobado cuando X ya estaba puesto. M3 lo comprueba rompiendo el código a
   propósito: cada test tiene que **fallar** si se quita lo que prueba (en un filtro, al menos dos
   elementos y uno que el filtro deje fuera).
10. En un reintento, **dos** notas de la tarea en `ESTADO.md`: la nota se **sustituye** (una sola
    por tarea, 3 líneas como mucho), no se añade otra debajo.

## 6. El informe

El formato que pida el brief; si no pide ninguno: ficheros tocados, qué hace cada uno en una
línea, dudas o contradicciones del brief, y **la salida real** del criterio ejecutado desde la
raíz (las últimas líneas, con el resultado de los tests). Sin preámbulo.
