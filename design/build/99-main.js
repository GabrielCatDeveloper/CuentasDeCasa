/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 99-main.js — punto de entrada: carga Inter, construye variables y estilos,
 * crea las páginas y la de fundamentos.
 * ========================================================================== */

async function main() {
  for (const peso of ['Regular', 'Medium', 'SemiBold', 'Bold']) {
    await figma.loadFontAsync({ family: 'Inter', style: peso });
  }

  buildVariables();
  buildTextStyles();

  /* La semilla se borra: el documento se genera entero desde aquí. */
  figma.root.children[0].remove();

  const pFundamentos = figma.createPage();
  pFundamentos.name = '00 · Fundamentos';
  const pComponentes = figma.createPage();
  pComponentes.name = '01 · Componentes';
  const pVentanas = figma.createPage();
  pVentanas.name = '02 · Ventanas';
  const pPantallas = figma.createPage();
  pPantallas.name = '03 · Pantallas';
  const pContenidos = figma.createPage();
  pContenidos.name = '04 · Contenidos';
  /* Lo que se ha dibujado y se ha dejado fuera de momento: no se desarrolla,
   * pero se queda en el prototipo para verlo. */
  const pDescartado = figma.createPage();
  pDescartado.name = '05 · Descartado';

  buildFundamentos(pFundamentos);
  buildComponents(pComponentes);
  buildVentanas(pVentanas);
  buildCuenta(pPantallas);
  buildCasas(pPantallas);
  buildListaDeGastos(pPantallas);
  buildNuevoGasto(pPantallas);
  buildResponsables(pPantallas);
  buildCambiarGasto(pPantallas);
  buildMes(pPantallas);
  buildQueHacemosConElPago(pPantallas);
  buildDeDondeSaleElDinero(pPantallas);
  buildReservas(pPantallas);
  buildCuota(pPantallas);
  buildAportarDinero(pPantallas);
  buildSaldos(pPantallas);
  buildDevolverYCasa(pPantallas);
  buildNoPuedesSalirConSaldo(pPantallas);
  buildCuentaPersonal(pPantallas);
  buildApuntarUnaDeuda(pPantallas);
  buildContactos(pPantallas);
  buildDeudas(pPantallas);
  buildDevoluciones(pPantallas);
  buildHistorial(pPantallas);
  buildTelegram(pDescartado);
  /* «Restablecer con el enlace» ya no se desarrolla: va a «05 · Descartado»,
   * con su contenido en esa página, y no en «03 · Pantallas». */
  buildCuentaRestablecer(pDescartado);
  buildInvitaciones(pPantallas);
  buildEntrarConUnCodigo(pPantallas);
  buildPrecioSugerido(pPantallas);
  buildPlanDePagos(pPantallas);
  buildCorregirNombre(pPantallas);

  /* Las pantallas, agrupadas por recorrido: al final, cuando ya están todas.
   * Los recorridos descartados van a su propia página («05 · Descartado»). */
  const recorridos = ordenarPorRecorridos(pPantallas, pDescartado);

  figma.currentPage = pFundamentos;

  return {
    pages: figma.root.children.map((p) => p.name),
    variables: Object.keys(VARS).length,
    textStyles: TEXT_STYLES.length,
    componentes: Object.keys(COMP).length,
    ventanas: Object.keys(VENTANA).length,
    recorridos: recorridos.secciones,
    sinRecorrido: recorridos.sinRecorrido,
  };
}

main()
  .then((r) => console.log('DONE ' + JSON.stringify(r)))
  .catch((e) => {
    console.log('ERROR ' + (e && e.stack ? e.stack : String(e)));
  });
