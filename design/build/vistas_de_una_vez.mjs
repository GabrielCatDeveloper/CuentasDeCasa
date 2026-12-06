// Exporta las pantallas del prototipo a PNG cargando el .fig UNA sola vez y sin ventana (antes:
// `openpencil export --node` dos veces por pantalla, y cada llamada vuelve a cargar el .fig entero).
// Adaptado de NinjaEncrypt (ai/prototipo/png_de_una_vez.mjs). Lo llama vistas.py:
//   node vistas_de_una_vez.mjs <ui.fig> <lista.json>
// lista: [{ "id": "12:34", "miniatura": "/…/miniaturas/x.png", "pantalla": "/…/pantallas/x.png" }, …]
// Se ejecuta desde una carpeta con un enlace node_modules → el del CLI de OpenPencil, porque usa sus
// paquetes internos (vistas.py la prepara).
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import { BUILTIN_IO_FORMATS, IORegistry } from '@open-pencil/core/io'
import { populateAllFigPages } from '@open-pencil/core/io/formats/fig'
import { headlessRenderNodes } from '@open-pencil/core/io/formats/raster'
import { computeAllLayouts } from '@open-pencil/core/layout'
import { prepareGraphFonts } from '@open-pencil/core/text'

const [fig, lista] = process.argv.slice(2)
const io = new IORegistry(BUILTIN_IO_FORMATS)
const { graph } = await io.readDocument({ name: fig, data: new Uint8Array(await readFile(fig)) })
graph.applyDerivedLayoutDuring(() => computeAllLayouts(graph))
if (populateAllFigPages(graph)) graph.applyDerivedLayoutDuring(() => computeAllLayouts(graph))
const fuentes = await prepareGraphFonts(graph, graph.getPages(true).map((p) => p.id))
// Sin las fuentes de verdad el texto se mide y se pinta con otra letra: las imágenes engañarían.
if (fuentes.faithful === false) {
  console.error('ERROR: faltan fuentes; las imágenes saldrían con otra letra', JSON.stringify(fuentes).slice(0, 500))
  process.exit(3)
}
const paginaDe = new Map()
for (const pg of graph.getPages(true)) {
  const pendientes = [...pg.childIds]
  while (pendientes.length) {
    const id = pendientes.pop()
    paginaDe.set(id, pg.id)
    pendientes.push(...(graph.getNode(id)?.childIds ?? []))
  }
}
let n = 0, errores = 0
for (const { id, miniatura, pantalla } of JSON.parse(await readFile(lista, 'utf8'))) {
  try {
    for (const [ruta, escala] of [[pantalla, 1], [miniatura, 0.5]]) {
      const png = await headlessRenderNodes(graph, paginaDe.get(id), [id], { scale: escala, format: 'PNG' })
      if (!png) throw new Error('sin imagen')
      await mkdir(dirname(ruta), { recursive: true })
      await writeFile(ruta, png)
    }
    n++
  } catch (e) { errores++; console.error('ERROR', id, String(e).slice(0, 200)) }
}
console.log(n, 'pantallas exportadas,', errores, 'errores')
process.exit(errores ? 1 : 0)
