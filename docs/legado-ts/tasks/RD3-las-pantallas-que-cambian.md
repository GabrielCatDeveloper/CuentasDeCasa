---
id: RD3
titulo: Las pantallas que cambian de forma en ancho grande
estado: pendiente
quien: m3
padre: RD
depende: ninguna
intentos: 0
reintentos: 2
criterio: bash design/opendesign/scripts/ancho.sh este-mes
---

# Las pantallas que cambian de forma en ancho grande

Las pantallas cuya forma depende del ancho: las listas, el mes y los pagos, los formularios y los estados.

## Qué hay que decidir

- **Las listas** (gastos, miembros, deudas, contactos): ¿una columna o dos en escritorio? ¿Con más
  columnas o con más aire?
- **El mes y los pagos**: la parte de «lo previsto / lo pagado / lo que falta» y la lista de cargos.
- **Los formularios**: el ancho del formulario y si la barra de acciones sigue fija abajo o pasa a
  un lado.
- **Los estados** (vacío, cargando, error): cómo se ven en cada ancho.

## Cómo se hace

Igual que `RD2`: en OpenDesign, sobre el artefacto de la pantalla, con las reglas de `DESIGN.md`.

## Criterio

```sh
bash design/opendesign/scripts/ancho.sh <slug>…
```
