# cdc-fixtures

El almacén de ejemplo congelado de la versión 1.

Este crate **solo contiene datos**: el almacén SQLite de ejemplo que cada
versión publicada deja en el repositorio (la regla de los datos,
`docs/roadmap.md` §3). El almacén **no se cambia nunca**: es la referencia de
las migraciones de las fases siguientes. La prueba de migración de cada fase
abre el de F1, lo migra y comprueba que siguen ahí **todas** las personas, los
gastos, los importes y los ids.

## El fichero

`fixtures/v1.0.0.almacen` es un fichero SQLite con el **mismo esquema que el
de la app** (`meta`, `libros`, `eventos` e `ids_quemados`) y el
`user_version` en **1**. El libro de la casa (`house:<houseId>`) va **cifrado**
con la clave del libro, que a su vez está cifrada con la clave del aparato.

Dentro está el ejemplo del prototipo:

- La casa **«Casa de Ana»**, con la época 1 y los porcentajes 50 / 25 / 25.
- Tres personas: **Ana**, **Bea** y **Carlos**, las tres participando en el
  reparto.
- Tres gastos: **Luz** (8230 céntimos, fija, mensual, desde 2026-01), **IBI**
  (5000 céntimos, variable, anual, desde 2026-01) y **Netflix** (1299
  céntimos, fija, mensual, desde 2026-01), que tiene a Ana como responsable,
  pendiente de aceptar.

Los ids del ejemplo (la casa, las personas y los gastos) son **UUID v4 fijos**:
dos generaciones dan los mismos ids, y por eso el almacén congelado es
comparable entre versiones.

## Cómo se regenera

El script es `src/bin/generar.rs`:

    cargo run -p cdc-fixtures --bin generar

Borra lo que hubiera en `fixtures/v1.0.0.almacen` y lo vuelve a crear con la
misma `SqliteStore` que usa la app. El fichero que se guarda en el
repositorio es **el resultado** del script: si el formato del almacén cambia,
el script se cambia y el almacén **se vuelve a generar**.

## Las pruebas

    cargo test -p cdc-fixtures

Comprueban la versión del esquema, que el almacén **no se modifica** al
abrirlo con la `SqliteStore` de la app, qué hay dentro (la casa, las personas
y los gastos) y que los ids del ejemplo son fijos.
