---
id: RD
titulo: Épica · El diseño en tablet y escritorio - el plano de las pantallas, también en ancho grande
estado: pendiente
quien: m3
depende: ninguna
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas RD
---

# Épica RD · El diseño en tablet y escritorio

**Lee `tasks/UI-diseno.md` antes de partir.**

Decisión de la persona responsable (19/12/2026): el diseño se hace **responsive** antes de volverse
código. Hoy el diseño es una columna de 390 px; falta lo que pasa en tablet y en escritorio.

## Por qué antes de React

La interfaz se exporta desde el artefacto de OpenDesign. Si se exporta antes de que el diseño
sepa cómo es en ancho grande, la exportación se queda corta y hay que rehacerla. Por eso **la
épica RD es la puerta de las tareas de interfaz**: ninguna tarea de interfaz empieza hasta que su
`OD` **y** su `RD` están hechas.

## Los tres anchos

| Ancho | Qué es | Cómo se maqueta |
|---|---|---|
| 390 px | el móvil, el de hoy | una columna; la barra de pestañas abajo |
| 768 px | tablet | la misma columna centrada con más aire, o dos columnas si la pantalla lo pide |
| 1440 px | escritorio | la columna de la app a un lado y el contenido a lo otro, o la pantalla a lo ancho |

Los tres anchos van **en el mismo artefacto**, marcados con `data-od-ancho="390"`, `data-od-ancho="768"`
y `data-od-ancho="1440"`. Se comprueba con:

```sh
bash design/opendesign/scripts/ancho.sh <slug>…
```

## Lo que no cambia

- **Móvil primero**: el diseño de 390 px sigue mandando. El ancho grande se **suma**, no sustituye.
- **Los tokens**: los de `app/src/estilos/tokens.css`. Si hace falta una medida nueva (el ancho de
  la columna, el margen), es un token nuevo **en el design system**, no un valor suelto.
- **La accesibilidad**: 44 px de área pulsable, foco visible, contraste AA y nada solo por color, en
  los tres anchos. Y lo que ya falla hoy en 320 px y con la letra al 200 % (RD5).
- **El núcleo** (`core/`): no se toca.

## Las tareas

| Tarea | Qué es |
|---|---|
| `RD1` | Los tokens del ancho grande: los breakpoints y las medidas, decididos y escritos en `design/opendesign/DESIGN.md`. |
| `RD2` | La navegación en escritorio: la barra de pestañas, la cabecera y el diálogo. |
| `RD3` | Las pantallas que cambian de forma: las listas, el mes y los pagos, los formularios y los estados. |
| `RD4` | Los artefactos: las tres variantes de cada pantalla en OpenDesign. |
| `RD5` | La accesibilidad en todos los anchos: 320 px, letra al 200 % y escalas a 1,5. |
