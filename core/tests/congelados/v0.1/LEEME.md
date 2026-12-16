# Los libros de ejemplo congelados

Estos ficheros son los **libros de ejemplo** de la app (de una casa, de la cuenta propia y de una
pareja) con el **estado que deben dar**. Cada versión publicada deja los suyos en su carpeta (y no
toca las de antes).

## Qué es cada fichero

| Fichero              | Qué es                                                                 |
| -------------------- | ---------------------------------------------------------------------- |
| `casa.json`          | El libro de la casa: la lista de sus sucesos (con su firma), en orden. |
| `casa.esperado.json` | El estado que ese libro tiene que dar (lo que ve la app).              |
| `me.json`            | El libro propio de la persona (sus contactos y sus deudas).            |
| `me.esperado.json`   | El estado que ese libro tiene que dar.                                 |
| `pair.json`          | El libro de pareja (las deudas con la otra persona).                   |
| `pair.esperado.json` | El estado que ese libro tiene que dar.                                 |
| `LEEME.md`           | Este fichero.                                                          |

## Cómo se generaron

Con `make congelar`, que corre `core/tests/congelar.ts`. El script es **determinista**: el reloj
(las 10:00 del 15 de enero de 2026), las personas (sus ids y sus claves) y los ids de los sucesos
están escritos en el código, así que al correrlo dos veces los ficheros salen **idénticos**.

## Estos ficheros no se cambian nunca

Cada versión publicada **añade** su carpeta y **no toca** las de antes. El test
(`core/tests/local_congelados_test.ts`) pliega cada libro de cada carpeta y lo compara con su estado
esperado: si una versión nueva da otro estado, **el test falla** (se ha roto algo publicado).

Para eso hace falta que los libros **no cambien**: si se cambiaran, el test compararía el estado con
el del fichero y no probaría nada. Si algo está mal en un libro congelado, se arregla en el
**código**, no en estos ficheros.
