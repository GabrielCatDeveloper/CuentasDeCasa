---
id: RD5
titulo: La accesibilidad en todos los anchos
estado: pendiente
quien: m3
padre: RD
depende: ninguna
intentos: 0
reintentos: 2
criterio: bash design/opendesign/scripts/ancho.sh este-mes
---

# La accesibilidad en todos los anchos

Que el diseño no rompa a 320 px, con la letra al 200 % y con las escalas a 1,5.

## Lo que hay hoy

Medido en los artefactos actuales (el diseño de 390 px):

| Pantalla | 320 px | 320 px con la letra al 200 % |
|---|---|---|
| Este mes | 13 elementos que se desbordan | 32 |
| Gastos | 0 | 12 |
| Miembros | 0 | 11 |
| Casa | 0 | 12 |
| Nuevo gasto | 0 | 19 |
| Registro | 0 | 11 |

O sea: **a 320 px se rompe** y **con la letra grande se rompe en casi todas**. Es el mismo criterio
que ya mide el e2e de estrés de la app (`app/e2e/estres-visual.spec.ts`): sin desplazamiento
horizontal y sin texto cortado.

## Qué hay que hacer

- Que nada se desborde a 320 px: lo que no cabe, **baja de línea** o **se esconde**; no se recorta.
- Que la letra al 200 % y las escalas a 1,5 no rompan el armazón.
- Que el foco siga viéndose y el área pulsable siga siendo de 44 px.

## Criterio

El diseño pasa el mismo e2e de estrés que la app: la app no puede tener lo que su diseño no
permite.

```sh
python3 design/opendesign/scripts/verificar-react.py
```

(esto es la parte de React; para el diseño, la comprobación es la misma, medida sobre los
artefactos).
