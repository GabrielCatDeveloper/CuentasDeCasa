---
name: cdc-accesibilidad
description: Los mínimos de accesibilidad (WCAG 2.2 AA) de CuentasDeCasa para el prototipo y el frontend - contraste, no depender del color, área pulsable, foco visible, teclado, nombres accesibles, formularios y errores, movimiento y modo oscuro. Léela al dibujar o programar pantallas y al revisarlas.
---

# Accesibilidad (AA)

Vale para el prototipo (se dibuja) y para el frontend (se programa). No es opcional.

## Ver

- **Contraste**: texto normal 4,5:1; texto grande (≥ 24 px, o ≥ 18,66 px en negrita) 3:1;
  bordes de campos, iconos que informan y el foco 3:1 contra lo que tienen al lado. En claro **y**
  en oscuro. Los tokens ya cumplen: si usas `tok()` y no colores a mano, vas bien.
- **Nada solo por color**: pagado, pendiente, parcial, a favor, debe y error llevan icono **y**
  texto (el `Distintivo de estado` ya lo hace; los saldos llevan signo `+`/`−`).
- Texto que se pueda ampliar al 200 % sin cortarse (auto layout, nada de alturas fijas en textos).

## Tocar y teclado

- Área pulsable mínima **44 × 44** (botones, filas, iconos de volver, casillas, contadores −/+).
- Todo se puede hacer con teclado, en el orden en que se lee; nada atrapa el foco salvo un
  diálogo abierto (y al cerrarlo, el foco vuelve a donde estaba).
- **Foco visible** siempre (el estado Foco de los componentes, con `focusRing`); nunca
  `outline: none` sin otro foco.
- Escape cierra diálogos; Intro envía formularios.

## Nombrar

- Cada control tiene nombre accesible: el texto visible o, si es solo un icono, el nombre de la
  capa (`Botón · Volver` → «Volver»).
- Cada pantalla, un título (`h1`) que coincide con el de su barra superior; listas como listas.
- Importes leídos bien: «25,00 €» como texto, no dividido en piezas.

## Formularios y errores

- Cada campo con su etiqueta visible encima (no solo un placeholder).
- El error, debajo de su campo, con icono y texto, y unido al campo (`aria-describedby`); al
  enviar con errores, el foco va al primer campo que falla.
- Avisos que aparecen solos (guardado, error de red) se anuncian (`role="status"` o `alert`).
- Nada caduca sin avisar (los códigos que caducan dicen cuándo).

## Movimiento

Sin animaciones que no se puedan quitar; respeta `prefers-reduced-motion`. Nada parpadea.

## Revisor

En el prototipo: mira las imágenes de `design/opendesign/referencia/` buscando estados solo por color, botones
pequeños y estados de foco que falten. En el frontend: recorre la pantalla con el teclado y pasa
un comprobador automático si el brief lo da (axe o similar); un fallo AA es `CORRECCIONES`.
