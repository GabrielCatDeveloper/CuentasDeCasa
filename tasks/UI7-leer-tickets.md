---
id: UI7
titulo: Épica · Leer tickets en foto o PDF, en el dispositivo - cada producto a una casa, los nombres que se recuerdan y una compra por casa
estado: pendiente
quien: m3
depende: L8
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas UI7
---

# Épica UI7 · Leer tickets

**Lee `tasks/UI-diseno.md` antes de partir.** Decisión de la persona responsable (13/12/2026).
Usa el núcleo de L8 (`items` de la compra y `client.tickets`).

## La regla de privacidad

La foto, el PDF y su texto **no salen del dispositivo**: todo se lee en el navegador, y la app no
pide nada a ningún sitio de fuera (ni CDN ni APIs). Lo comprueba el recorrido (abajo).

## Leer

- **PDF** con `pdfjs-dist` (la última estable, versión exacta): si tiene texto (los tickets
  digitales), se usa su texto tal cual, sin OCR. Si no tiene (un escaneo), cada página se pinta en
  un `canvas` y va al OCR.
- **Foto** (o PDF sin texto) con `tesseract.js` (la última estable, versión exacta), con los idiomas
  `spa`, `cat` y `eng` en su versión rápida (`@tesseract.js-data/spa`, `/cat` y `/eng`, versión
  exacta). El worker, el núcleo wasm y los datos de idioma se sirven **desde la propia app**
  (copiados a `dist/ocr/` en el build), nunca de un CDN.
- Todo esto se carga **solo** al pulsar «Leer un ticket» (`import()` dinámico): no pesa en la carga
  normal de la app, y el service worker de UI5 lo guarda para usarlo sin conexión.
- **Sacar los datos**: lógica pura con tests en `app/src/tickets/leer.ts`: la tienda (la primera
  línea con letras), la fecha (`dd/mm/aaaa`, `dd-mm-aa`…), el total (la línea con `TOTAL`, sin
  `SUBTOTAL`) y cada producto con su importe en **céntimos** (`2 x 0,95` → una línea de 190; los
  descuentos en negativo; se saltan IVA, efectivo, cambio, tarjeta y la base imponible). Los casos
  de los tests, con tickets de ejemplo escritos a mano en el propio test (de un súper con
  cantidades y un descuento, de una farmacia, de un ticket digital en PDF).

## Primero, el prototipo

Las pantallas en `design/build/67-leer-tickets.js` y un recorrido «21 · Leer un ticket» en
`flujos.json` (`cdc-prototipo`). Se entra desde la pestaña «Pagos» con el botón `Leer un ticket`.
Los textos, **letra por letra** (también para `es.ts`):

1. **Leer un ticket** — `Haz una foto del ticket o elige un PDF. El ticket no sale de tu dispositivo.`
   Botones `Hacer una foto` y `Elegir una foto o un PDF`.
2. **Leyendo** — `Leyendo el ticket…` (`role="status"`). La primera vez, debajo:
   `La primera vez se descarga el lector. Después funciona sin conexión.`
3. **El ticket** — campos `Tienda` y `Fecha`; la lista de productos: cada fila con su nombre, su
   importe y un selector `¿Para qué casa?` con las casas de la persona y la opción `No apuntar`.
   Si la app recuerda el producto, sale con el nombre puesto y su casa elegida. Cada fila tiene la
   acción `¿Qué es?`. Abajo: `Total del ticket: {total}` y `Suma de los productos: {suma}`. Botón
   `Seguir`.
4. **¿Qué es esto?** (diálogo) — campo `Nombre`, con la ayuda `En el ticket pone «{texto}». La próxima vez saldrá con este nombre.`
   Botón `Guardar`. Guarda con `client.tickets.setItemName` (y la casa elegida).
5. **Repartir** — una fila por casa con su suma: `{casa}: {importe}`, y `Lo has pagado tú. En cada casa se apunta una compra con sus productos.`
   Botón `Apuntar las compras`. Crea **una compra por casa** (`purchases.create` con `items`,
   pagada por la persona) y guarda la casa elegida de cada producto (`setItemName`).
6. **Hecho** — título `Listo`, `Se han apuntado las compras en {n} casas.` (con `tn`: `{n} casa` /
   `{n} casas`). Botón `Volver`.
7. Avisos y errores:
   - `No se ha podido leer el ticket. Prueba con más luz y con el ticket bien plano.`
   - `La suma de los productos no coincide con el total. Revisa los importes.` (aviso, deja seguir)
   - `Pon cada producto en una casa o en «No apuntar».` (al pulsar Seguir con alguno sin elegir)

## Cómo se comprueba

- `app/src/tickets/leer_test.ts` con los casos de arriba.
- `app/e2e/tickets.spec.ts`: genera en el propio test un ticket en HTML, lo convierte en **PDF**
  (`page.pdf()`) y en **imagen** (`screenshot`), sube los dos, reparte los productos entre dos
  casas, apunta las compras y comprueba que cada casa tiene su compra con su importe. Vuelve a subir
  el mismo ticket y comprueba que los nombres puestos con «¿Qué es?» salen solos. Durante todo el
  recorrido, **ninguna petición** sale de `127.0.0.1` (`page.on("request")`). `revisar` en cada
  pantalla.

## Cómo partir

1. El prototipo (con `modelo: m4` y la pasada de `cdc-ux` en su informe). 2. `leer.ts` con tests. 3. La lectura (PDF y OCR, cargada al pulsar).
4. Las pantallas y `tickets.spec.ts`. 5. `app/README.md` al día.
