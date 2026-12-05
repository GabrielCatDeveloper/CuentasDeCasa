---
id: D6
titulo: Prototipo: pantallas del catálogo de gastos y su reparto
estado: pendiente
quien: flash
depende: D5
intentos: 0
reintentos: 3
criterio: make diseno && make diseno-lint && python3 design/build/vistas.py --estricto && test -f design/build/42-gastos.js && for p in 'Gastos' 'Sin gastos' 'Nuevo gasto' 'Nuevo gasto asignado' 'Gasto' 'Reparto asignado'; do openpencil find design/ui.fig --page '03 · Pantallas' --name "Pantalla · $p" --type INSTANCE | grep -q "Found" || { echo "falta $p"; exit 1; }; done
---

# Pantallas de gastos

## Objetivo

Las pantallas del catálogo de gastos de una casa con `pantalla(...)` y su `Contenido · …`. Lee
`design/README.md`.

## Contexto

- Reglas en `../Server/README.md` («Gastos»): `fixed` (IBI, basuras…), `variable` (agua, luz,
  internet, suscripciones) y `assigned` (comida y arena de los gatos…), que se reparte por pesos
  entre algunas personas (Ana tiene 1 gato de 3 → 33,33 %). Frecuencias: mensual, bimestral,
  trimestral, semestral, anual, una vez. Dinero en euros con dos decimales.
- Ver los gastos puede todo el mundo de la casa; crearlos y cambiarlos, editor o admin.

## Ficheros

`design/build/42-gastos.js` (nuevo), `design/build/99-main.js`, `design/ui.fig`.

## Pantallas

| Pantalla | Ventana | Qué lleva (textos literales) |
|---|---|---|
| `Gastos` | App (pestaña Gastos) | `Selector` «Todos · Fijos · Variables · Asignados»; filas con importe: «IBI · Anual · 600,00 €», «Luz · Mensual · 75,00 €», «Arena de los gatos · Mensual · 18,00 €» (con «Ana 33 % · Bea 67 %» debajo); un gasto desactivado con distintivo «Desactivado»; botón «Nuevo gasto» |
| `Sin gastos` | App | `Estado vacío`: «Aún no hay gastos», «Añade los gastos de la casa para repartirlos.», botón «Nuevo gasto» |
| `Nuevo gasto` | Formulario (título «Nuevo gasto») | `Selector` «Fijo · Variable · Asignado»; campos «Nombre», `Campo de importe` «Importe»; selector de frecuencia «Cada mes» (opciones: «Cada mes», «Cada dos meses», «Cada tres meses», «Cada seis meses», «Cada año», «Una vez»); «Desde» con «diciembre de 2026» |
| `Nuevo gasto asignado` | Formulario | El mismo en «Asignado», con la sección «¿Entre quién se reparte?»: filas con avatar, nombre y un contador de peso (−/+), y el porcentaje que sale («33,33 %», «66,67 %») |
| `Gasto` | Detalle (título «Arena de los gatos») | Importe, frecuencia, desde, categoría; el reparto con porcentajes; `Interruptor` «Activo»; botones «Editar» y Peligro «Borrar» |
| `Reparto asignado` | Formulario (título «Reparto») | Solo la sección de reparto, para cambiarlo |
| `Borrar el gasto` | Diálogo · Confirmar | «¿Borrar «Arena de los gatos»?», «Se borra del catálogo. Lo que ya se haya cargado no cambia.» |

## Requisitos

1. Cada pantalla, una instancia de su ventana con el hueco cambiado.
2. Los textos, letra por letra; importes con el formato `1.234,56 €`.
3. Los porcentajes del reparto cuadran con los pesos dibujados.

## Informe

Ficheros tocados y la salida de `make diseno` y `make diseno-lint`.

## Revisión (MiniMax‑M3)

- [ ] Están todas las pantallas, en su ventana, con su contenido en `04 · Contenidos`.
- [ ] Textos letra por letra; importes y porcentajes correctos.
- [ ] Solo instancias de componentes; nada redibujado.
