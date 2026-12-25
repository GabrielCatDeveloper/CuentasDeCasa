---
id: RD1
titulo: Los tokens del ancho grande: breakpoints y medidas
estado: hecha
quien: m3
padre: RD
depende: ninguna
intentos: 0
reintentos: 2
criterio: bash design/opendesign/scripts/ancho.sh este-mes
---

# Los tokens del ancho grande: breakpoints y medidas

Decidir (con la persona responsable) cómo se mide el ancho grande y escribirlo en el design system.

## Qué hay que decidir

- **Los tres anchos**: 390 (móvil, el de hoy), 768 (tablet) y 1440 (escritorio).
- **La medida de la columna**: cuánto ocupa la app en cada ancho y cuánto aire queda.
- **Los tokens nuevos**: los que hagan falta (el ancho de la columna, el margen del escritorio, el
  alto de la barra lateral si la hay). **Tokens nuevos, no valores sueltos**, y con sus nombres en
  la misma lengua que los de ahora (`--ancho-max`, `--alto-barra`…).

## Dónde se escribe

En el design system, en `design/opendesign/DESIGN.md`, con una sección nueva **«Anchos tablet y
escritorio»** (encima de «Ancho» y debajo de «Tipografía»): qué cambia en cada ancho, con los tokens
que lo miden. Y los tokens, en `design/opendesign/tokens.css` (y en `app/src/estilos/tokens.css`,
que es la copia de la app).

## Criterio

La sección existe y los tokens nuevos están en los dos `tokens.css`:

```sh
grep -q "Anchos tablet y escritorio" design/opendesign/DESIGN.md
```

## Lo que se escribió (14/12/2026)

- La sección **«5 · Anchos tablet y escritorio»** de `design/opendesign/DESIGN.md`: los tres anchos
  (móvil hasta 767 px, tablet desde 768 px, escritorio desde 1024 px) y las reglas (los cortes son
  `min-width`; la columna se estira y el contenido no; las listas largas a dos columnas; la barra de
  pestañas pasa a barra lateral en escritorio; el diálogo se estrecha; la barra de acciones del
  formulario sigue fija abajo).
- Los tokens nuevos en `design/opendesign/tokens.css` y en `app/src/estilos/tokens.css`:
  `--ancho-columna`, `--ancho-columna-tablet`, `--ancho-columna-escritorio`, `--bp-tablet`,
  `--bp-escritorio`, `--margen-lateral`, `--ancho-barra-lateral`.

**Pendiente de que lo apruebe la persona responsable**: es una propuesta, y las medidas concretas
(--ancho-columna-tablet 720 px, --ancho-columna-escritorio 960 px, la barra lateral de 240 px) son
un punto de partida, no una decisión cerrada.
