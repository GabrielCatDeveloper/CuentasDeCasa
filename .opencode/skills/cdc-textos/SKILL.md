---
name: cdc-textos
description: Cómo van los textos que ve una persona en CuentasDeCasa (mensajes de error del servidor, textos del prototipo y del frontend, avisos del bot de Telegram) y los formatos de dinero, meses y fechas. Léela antes de escribir o revisar cualquier texto visible. Los textos solo los decide el principal.
---

# Los textos de CuentasDeCasa

## La regla que manda

**Los textos los decide solo el principal (Claude).** Flash y M3 los copian **letra por letra**
del brief o de la épica: mayúsculas, tildes, comillas «», puntos finales, espacios y emojis
incluidos. No se reescriben, no se «mejoran», no se traducen, no se inventan.

En la app (`app/`), los textos van en `app/src/i18n/es.ts` y salen del **prototipo** o de la épica.
El catalán y el inglés (`ca.ts`, `en.ts`) los escribe solo el principal, por tandas: Flash y M3 no
los tocan (lo que falta sale en castellano; `make app-textos` lo cuenta). Ver `tasks/UI-diseno.md`.

- ¿Falta un texto que el código necesita? En el servidor, el mensaje por defecto del helper
  (`notFound()`, `forbidden()`); en el prototipo, nada: no dibujes ese elemento. Y en los dos
  casos, dilo en el informe (Flash) o en `tasks/<ÉPICA>-notas.md` (planificador).
- Los mensajes de error que vienen del servidor se muestran **tal cual** en la WebApp: el texto
  del prototipo para un error es el `message` del servidor, copiado de `../Server`.
- Revisor: un texto distinto en un solo carácter es `CORRECCIONES`. Compáralos con `grep -F`
  (búsqueda literal), no a ojo.

## Formatos

| Qué | Formato | Ejemplos |
|---|---|---|
| Dinero | `formatCents` del núcleo: miles con punto, decimales con coma, espacio y `€` | `0,00 €`, `25,00 €`, `1.234,56 €` |
| Saldo con signo | `+` o `−` (signo menos U+2212, no guion) delante | `+24,50 €`, `−10,00 €` |
| Mes | mes en minúscula, «de», año | `diciembre de 2026` (al principio de frase, también en minúscula salvo que el brief diga otra cosa) |
| Fecha | día, «de», mes | `5 de diciembre`, `5 de diciembre de 2026` si no es este año o lo pide el brief |
| Hora | 24 h | `10:42` |
| Usuario | con arroba | `@ana` |
| Porcentaje | coma decimal, espacio antes de `%` solo si el brief lo pone | `33,33 %` |

En la API el dinero va **siempre** en céntimos enteros (`amountCents`) y los periodos como
`YYYY-MM`; los formatos de arriba son solo para lo que se ve.

## Tono (para reconocer un texto bien escrito, no para escribirlos)

Castellano de España, tuteo, frases cortas, sin tecnicismos («No se puede salir de la casa con
saldo pendiente», no «Error 409: balance constraint»). Los errores dicen qué pasa y, si se
puede, qué hacer.

## Texto corrupto

Caracteres chinos, cirílicos o árabes en mitad de una frase, palabras pegadas, frases a medio
traducir al inglés o `?` donde iba una tilde: **siempre** es un error. Búscalo en código,
comentarios, tests y textos:

```bash
git diff | grep -nP '[\x{4E00}-\x{9FFF}\x{0400}-\x{04FF}\x{0600}-\x{06FF}]'
```

Los comentarios del código, en castellano y explicando el porqué.
