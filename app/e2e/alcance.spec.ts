// El recorrido de UIX.10: se llega a cada pantalla y a cada diálogo solo
// pulsando, se lee hasta el final y se puede volver.
//
// Las condiciones son las del e2e de estrés (la letra del sistema al 200 %,
// las escalas a 1,5 y los 320 px de ancho) y además 640 × 360 en horizontal.
// El modo (claro y oscuro) ya está en los seis proyectos de Playwright.
import { readdirSync, readFileSync } from "node:fs";
import { createPrivateKey, sign as firmarBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { expect, type Locator, type Page, test } from "@playwright/test";
import {
  type Textos,
  comprobarBotonesTapados,
  comprobarDesplazamiento,
  comprobarTextosCortados,
  crearCasa,
  crearCuenta,
  desbloquear,
  esperarLayout,
  idDeQuienMira,
  pantallaActual,
  sinErrores,
  textos,
  vigilar,
} from "./ayudas.ts";

// El recorrido es largo (cinco condiciones por treinta y dos pantallas): hace
// falta más tiempo que el que trae la configuración.
test.setTimeout(20 * 60 * 1000);

/** El nombre de la casa del recorrido. */
const CASA = "Piso de la playa";

/**
 * Las pantallas que hay: una por cada pantalla de la app (las ramas de
 * `Dentro()`, en app/src/App.tsx, y la de los textos legales).
 *
 * OJO: cuando se añada una pantalla, hay que añadirla aquí: el recorrido
 * comprueba que no se queda ninguna sin recorrer, y falla si falta una.
 */
const PANTALLAS: string[] = [
  "acceso",
  "mis-casas",
  "crear-casa",
  "casa",
  "miembros",
  "mi-rol",
  "salir",
  "editar-casa",
  "anadir",
  "porcentajes",
  "cuenta",
  "mis-deudas",
  "sin-deudas",
  "contactos",
  "nuevo-contacto",
  "gastos",
  "nuevo-gasto",
  "reparto",
  "gasto",
  "editar-gasto",
  "gasto-pagado",
  "corregir-nombre",
  "correccion-pendiente",
  "correccion-por-aprobar",
  "precio-sugerido",
  "aceptar",
  "mes",
  "cuota",
  "sobre",
  "poner-dinero",
  "aportacion",
  "saldos",
  "saldo",
  "devolver",
  "que-hacemos",
  "origen-pago",
  "entre-varios",
  "sobra",
  "reservas",
  "apartar",
  "emergencia",
  "plan-pagos",
  "miembro",
  "te-han-anadido",
  "legal",
  "actualizacion-necesaria",
];

/**
 * Las pantallas de primer nivel: no tienen «atrás» (su salida es la barra de
 * pestañas o el botón de «Cambiar de casa»).
 */
const SIN_VOLVER = new Set([
  "acceso",
  "mis-casas",
  "casa",
  "cuenta",
  // La cuenta personal es una pantalla de primer nivel de la pestaña
  // «Cuenta» (como «Tu cuenta»): su salida es la barra de pestañas.
  "mis-deudas",
  "sin-deudas",
  "gastos",
  "mes",
  // «Tu cuota» es una pantalla de la casa (con la barra de la casa): no tiene
  // «atrás» (su salida es la barra de pestañas).
  "cuota",
  "te-han-anadido",
  "actualizacion-necesaria",
]);

/**
 * Las condiciones del recorrido. El modo (claro y oscuro) ya está en los seis
 * proyectos de Playwright.
 *
 * Las cuatro primeras son las del e2e de estrés (la letra del sistema al
 * 200 %, las escalas a 1,5, los 320 px de ancho y las dos cosas a la vez: un
 * móvil estrecho con la letra grande). La quinta es el móvil en horizontal:
 * con 360 px de alto las barras de abajo (las pestañas y las acciones del
 * formulario) se comen media pantalla, así que es el caso que más falla.
 */
const CONDICIONES: { nombre: string; css: string; ancho: number; alto: number }[] = [
  { nombre: "letra al 200 %", css: "html { font-size: 200%; }", ancho: 390, alto: 720 },
  {
    nombre: "escalas a 1,5",
    css: ":root { --escala-texto: 1.5; --escala-titulos: 1.5; --escala-importes: 1.5; --escala-cuerpo: 1.5; }",
    ancho: 390,
    alto: 720,
  },
  { nombre: "320 px de ancho", css: "", ancho: 320, alto: 720 },
  { nombre: "letra al 200 % a 320 px", css: "html { font-size: 200%; }", ancho: 320, alto: 720 },
  { nombre: "640 × 360 en horizontal", css: "", ancho: 640, alto: 360 },
];

/** Los ids que necesitan algunas pantallas (un gasto, un cargo, una reserva). */
interface Datos {
  /** El gasto pagado (el de «Gasto pagado» y el de la corrección del nombre). */
  luz: string;
  /** El cargo pagado de ese gasto (el de «Ha sobrado»). */
  cargoLuz: string;
  /** El gasto sin pagar (el de «Qué hacemos con este pago»). */
  agua: string;
  /** El gasto con alguien de responsable (el de «Te toca aceptar»). */
  pendientes: string;
  /** La reserva del bote. */
  reserva: string;
  /** La aportación pendiente de confirmar. */
  aportacion: string;
  /** La corrección del nombre pendiente de aprobar. */
  correccion: string;
  /** El mes en curso («YYYY-MM»). */
  periodo: string;
}

/** Lo que el recorrido necesita para llegar a cada pantalla. */
interface Contexto {
  page: Page;
  t: Textos;
  /** El id de la casa. */
  casaId: string;
  /** Los ids de los gastos, los cargos y las reservas. */
  datos: Datos;
}

/** Un diálogo de una pantalla: el botón que lo abre. */
interface Dialogo {
  /** El nombre del diálogo (para los mensajes del fallo). */
  nombre: string;
  /** El botón que lo abre. */
  abrir: (ctx: Contexto) => Locator;
  /**
   * El botón que lo cierra (el de «Cancelar», si no se dice otro).
   *
   * Los diálogos de «no puedes…» tienen un solo botón: el de «Entendido».
   */
  cerrar?: (ctx: Contexto) => string;
  /** El título del diálogo (si se dice cuál es). */
  titulo?: (ctx: Contexto) => string;
  /** El mensaje del diálogo (si se dice cuál es). */
  mensaje?: (ctx: Contexto) => string;
}

/** Una pantalla del recorrido: cómo se llega a ella y qué diálogos tiene. */
interface Pantalla {
  /** El identificador (el `data-pantalla` de su ventana). */
  id: string;
  /** El nombre, para los mensajes del fallo. */
  nombre: string;
  /** Cómo se llega (pulsando; por su ruta si no hay forma de llegar pulsando). */
  ir: (ctx: Contexto) => Promise<void>;
  /** Los diálogos que se abren en ella. */
  dialogos?: Dialogo[];
}

/**
 * Lo que hace falta para comprobar una pantalla: su identificador y su
 * nombre (para los mensajes del fallo). No hace falta «cómo se llega»: esa
 * parte solo la usa el recorrido.
 */
type PantallaAComprobar = Pick<Pantalla, "id" | "nombre">;

/** La barra de pestañas (la tienen las pantallas de la casa). */
function pestanas(page: Page, t: Textos): Locator {
  return page.getByRole("navigation", { name: t["pestanas.etiqueta"] });
}

/**
 * El recorrido: las pantallas, una por una.
 *
 * Casi todas se llegan pulsando desde la casa (que es el ancla): de ahí sale
 * todo. Las que necesitan un id (un gasto, un cargo, una reserva) se llegan
 * por su ruta, porque en la app no hay ningún enlace a ellas.
 */
const RECORRIDO: Pantalla[] = [
  {
    id: "mis-casas",
    nombre: "Mis casas",
    ir: async (ctx) => {
      // Desde la casa: el botón de «Cambiar de casa».
      await ctx.page.getByRole("button", { name: ctx.t["casas.cambiar"] }).click();
    },
  },
  {
    id: "crear-casa",
    nombre: "Crear una casa",
    ir: async (ctx) => {
      await ctx.page.getByRole("button", { name: ctx.t["casas.cambiar"] }).click();
      await ctx.page.getByRole("link", { name: ctx.t["casas.crear"] }).click();
    },
  },
  {
    id: "casa",
    nombre: "La casa",
    ir: async () => {
      // El ancla del recorrido: ya se está en la casa.
    },
  },
  {
    id: "miembros",
    nombre: "Miembros",
    ir: async (ctx) => {
      await ctx.page.getByRole("link", { name: ctx.t["casa.miembros"] }).click();
    },
  },
  {
    id: "mi-rol",
    nombre: "Mi rol",
    ir: async (ctx) => {
      // La fila de quien mira (la que lleva «Tú») lleva a «Mi rol».
      await ctx.page.getByRole("link", { name: ctx.t["casa.miembros"] }).click();
      await ctx.page
        .getByRole("link", { name: ctx.t["miembros.tu"].replace("{nombre}", "Ana") })
        .click();
    },
    dialogos: [{
      nombre: "Salir de la casa",
      abrir: (ctx) => ctx.page.getByRole("button", { name: ctx.t["salir.boton"] }),
    }],
  },
  {
    id: "salir",
    nombre: "Salir de la casa",
    ir: async (ctx) => {
      // No hay enlace a esta pantalla: se llega por su ruta.
      await ctx.page.goto(`/#/casa/${ctx.casaId}/salir`);
    },
  },
  {
    id: "editar-casa",
    nombre: "Editar la casa",
    ir: async (ctx) => {
      await ctx.page.getByRole("link", { name: ctx.t["casa.miembros"] }).click();
      // El lápiz de la barra de «Miembros» (solo lo ve quien es admin).
      await ctx.page.getByRole("link", { name: ctx.t["miembros.editar"] }).click();
    },
  },
  {
    id: "anadir",
    nombre: "Añadir a alguien",
    ir: async (ctx) => {
      await ctx.page.getByRole("link", { name: ctx.t["casa.miembros"] }).click();
      await ctx.page.getByRole("link", { name: ctx.t["miembros.editar"] }).click();
      await ctx.page.getByRole("link", { name: ctx.t["editar.anadir"] }).click();
    },
  },
  {
    id: "porcentajes",
    nombre: "Porcentajes",
    ir: async (ctx) => {
      await ctx.page.getByRole("link", { name: ctx.t["casa.miembros"] }).click();
      await ctx.page.getByRole("link", { name: ctx.t["miembros.editar"] }).click();
      await ctx.page.getByRole("link", { name: ctx.t["porcentajes.titulo"] }).click();
    },
  },
  {
    id: "cuenta",
    nombre: "Tu cuenta",
    ir: async (ctx) => {
      await pestanas(ctx.page, ctx.t).getByRole("link", { name: ctx.t["pestanas.cuenta"] }).click();
    },
    dialogos: [{
      nombre: "Borrar todo de este dispositivo",
      abrir: (ctx) => ctx.page.getByRole("button", { name: ctx.t["cuenta.borrar"] }),
    }],
  },
  {
    id: "mis-deudas",
    nombre: "Mis deudas",
    ir: async (ctx) => {
      // Sin deudas, la pantalla es el estado vacío: para llegar a «Mis deudas»
      // con algo que enseñar se apunta una deuda (la app todavía no puede).
      await apuntarDeuda(ctx.page, "Marta", 4500);
      await ctx.page.goto("/#/cuenta/deudas");
    },
  },
  {
    id: "contactos",
    nombre: "Contactos",
    ir: async (ctx) => {
      // No hay enlace a esta pantalla: se llega por su ruta. (El contacto que
      // tiene deudas lo ha apuntado el recorrido al pasar por «Mis deudas».)
      await ctx.page.goto("/#/cuenta/contactos");
    },
    // El contacto que tiene deudas no se puede borrar: sale el diálogo de un
    // solo botón («Entendido»).
    dialogos: [{
      nombre: "No se puede borrar el contacto",
      abrir: (ctx) =>
        ctx.page.getByRole("button", {
          name: ctx.t["contactos.borrar.nombreAccesible"].replace("{nombre}", "Marta"),
        }),
      cerrar: (ctx) => ctx.t["comun.entendido"],
      titulo: (ctx) => ctx.t["contactos.noBorrar.titulo"].replace("{nombre}", "Marta"),
      mensaje: (ctx) => ctx.t["contactos.noBorrar.texto"],
    }],
  },
  {
    id: "nuevo-contacto",
    nombre: "Nuevo contacto",
    ir: async (ctx) => {
      await ctx.page.goto("/#/cuenta/contactos");
      // El botón «Nuevo contacto» de «Contactos».
      await ctx.page.getByRole("link", { name: ctx.t["contactos.nuevo"] }).click();
    },
  },
  {
    id: "sin-deudas",
    nombre: "Sin deudas",
    ir: async (ctx) => {
      // Se quita la deuda: sin ninguna, la pantalla es el estado vacío.
      await quitarDeuda(ctx.page);
      await ctx.page.goto("/#/cuenta/deudas");
    },
  },
  {
    id: "gastos",
    nombre: "Gastos",
    ir: async (ctx) => {
      await pestanas(ctx.page, ctx.t).getByRole("link", { name: ctx.t["pestanas.gastos"] }).click();
    },
  },
  {
    id: "nuevo-gasto",
    nombre: "Nuevo gasto",
    ir: async (ctx) => {
      await pestanas(ctx.page, ctx.t).getByRole("link", { name: ctx.t["pestanas.gastos"] }).click();
      await ctx.page.getByRole("link", { name: ctx.t["gastos.nuevo"] }).first().click();
    },
  },
  {
    id: "reparto",
    nombre: "Responsables y reparto",
    ir: async (ctx) => {
      await pestanas(ctx.page, ctx.t).getByRole("link", { name: ctx.t["pestanas.gastos"] }).click();
      await ctx.page.getByRole("link", { name: ctx.t["gastos.nuevo"] }).first().click();
      await ctx.page.getByRole("link", { name: ctx.t["gastos.nuevo.reparto"] }).click();
    },
  },
  {
    id: "gasto",
    nombre: "Gasto",
    ir: async (ctx) => {
      await pestanas(ctx.page, ctx.t).getByRole("link", { name: ctx.t["pestanas.gastos"] }).click();
      // La fila del gasto: de ahí se llega a su detalle.
      await ctx.page.getByRole("link", { name: new RegExp("^Agua") }).click();
    },
    dialogos: [{
      nombre: "Dejar el gasto",
      abrir: (ctx) => ctx.page.getByRole("button", { name: ctx.t["gasto.dejar"] }),
    }],
  },
  {
    id: "editar-gasto",
    nombre: "Editar gasto",
    ir: async (ctx) => {
      await pestanas(ctx.page, ctx.t).getByRole("link", { name: ctx.t["pestanas.gastos"] }).click();
      await ctx.page.getByRole("link", { name: new RegExp("^Agua") }).click();
      await ctx.page.getByRole("button", { name: ctx.t["gasto.editar"] }).click();
    },
  },
  {
    id: "gasto-pagado",
    nombre: "Gasto pagado",
    ir: async (ctx) => {
      // No hay enlace a esta pantalla: se llega por su ruta.
      await ctx.page.goto(`/#/casa/${ctx.casaId}/gasto/${ctx.datos.luz}/pagado/${ctx.datos.periodo}`);
    },
  },
  {
    id: "corregir-nombre",
    nombre: "Corregir el nombre",
    ir: async (ctx) => {
      await pestanas(ctx.page, ctx.t).getByRole("link", { name: ctx.t["pestanas.gastos"] }).click();
      await ctx.page.getByRole("link", { name: new RegExp("^Luz") }).click();
      await ctx.page.getByRole("button", { name: ctx.t["gasto.editar"] }).click();
      // El interruptor de «Corregirlo también en lo pagado» lleva a ella.
      await ctx.page.getByRole("switch", { name: ctx.t["corregir.nombre.enLoPagado"] }).click();
    },
  },
  {
    id: "correccion-pendiente",
    nombre: "Corrección pendiente",
    ir: async (ctx) => {
      await ctx.page.goto(
        `/#/casa/${ctx.casaId}/gasto/${ctx.datos.luz}/corregir-nombre/pendiente`,
      );
    },
  },
  {
    id: "correccion-por-aprobar",
    nombre: "Corrección por aprobar",
    ir: async (ctx) => {
      await ctx.page.goto(`/#/casa/${ctx.casaId}/correccion/${ctx.datos.correccion}`);
    },
  },
  {
    id: "precio-sugerido",
    nombre: "Precio sugerido",
    ir: async (ctx) => {
      await ctx.page.goto(`/#/casa/${ctx.casaId}/gasto/${ctx.datos.luz}/precio-sugerido`);
    },
  },
  {
    id: "aceptar",
    nombre: "Te toca aceptar",
    ir: async (ctx) => {
      await ctx.page.goto(`/#/casa/${ctx.casaId}/gasto/${ctx.datos.pendientes}/aceptar`);
    },
    dialogos: [{
      nombre: "Rechazar el gasto",
      abrir: (ctx) => ctx.page.getByRole("button", { name: ctx.t["responsables.rechazar"] }),
    }],
  },
  {
    id: "mes",
    nombre: "Este mes",
    ir: async (ctx) => {
      await pestanas(ctx.page, ctx.t).getByRole("link", { name: ctx.t["pestanas.pagos"] }).click();
    },
  },
  {
    id: "cuota",
    nombre: "Tu cuota",
    ir: async (ctx) => {
      // No hay enlace a esta pantalla todavía: se llega por su ruta.
      await ctx.page.goto(`/#/casa/${ctx.casaId}/cuota`);
    },
  },
  {
    id: "sobre",
    nombre: "Lo que me sobre",
    ir: async (ctx) => {
      await ctx.page.goto(`/#/casa/${ctx.casaId}/cuota`);
      // El botón «Lo que me sobre» de «Tu cuota».
      await ctx.page.getByRole("link", { name: ctx.t["cuota.sobre"] }).click();
    },
  },
  {
    id: "poner-dinero",
    nombre: "Poner dinero en el bote",
    ir: async (ctx) => {
      await ctx.page.goto(`/#/casa/${ctx.casaId}/cuota`);
      // El botón «Poner dinero» de «Tu cuota».
      await ctx.page.getByRole("link", { name: ctx.t["cuota.ponerDinero"] }).click();
    },
  },
  {
    id: "aportacion",
    nombre: "Aportación por confirmar",
    ir: async (ctx) => {
      // No hay enlace a esta pantalla: se llega por su ruta.
      await ctx.page.goto(`/#/casa/${ctx.casaId}/aportacion/${ctx.datos.aportacion}`);
    },
  },
  {
    id: "saldos",
    nombre: "Saldos",
    ir: async (ctx) => {
      // La fila «Saldos» de la casa.
      await ctx.page.getByRole("link", { name: ctx.t["casa.saldos"] }).click();
    },
  },
  {
    id: "saldo",
    nombre: "Saldo de una persona",
    ir: async (ctx) => {
      // La fila de cada persona de «Saldos» lleva a su saldo.
      await ctx.page.getByRole("link", { name: ctx.t["casa.saldos"] }).click();
      await ctx.page.getByRole("listitem").filter({ hasText: ctx.t["saldos.tu"] })
        .getByRole("link").click();
    },
  },
  {
    id: "devolver",
    nombre: "Devolver lo que sobra",
    ir: async (ctx) => {
      // No hay enlace a esta pantalla: se llega por su ruta. El id de la
      // persona sale del enlace de su fila en «Saldos».
      const userId = await idDeQuienMira(ctx.page, ctx.t, ctx.casaId);
      await ctx.page.goto(`/#/casa/${ctx.casaId}/devolver/${userId}`);
    },
  },
  {
    id: "que-hacemos",
    nombre: "Qué hacemos con este pago",
    ir: async (ctx) => {
      await pestanas(ctx.page, ctx.t).getByRole("link", { name: ctx.t["pestanas.pagos"] }).click();
      // La fila del cargo: de ahí se llega a «qué hacemos con este pago».
      await ctx.page.getByRole("link", { name: new RegExp("^Agua") }).click();
    },
    dialogos: [
      {
        nombre: "Aplazar el pago",
        abrir: (ctx) => ctx.page.getByRole("button", { name: ctx.t["pago.aplazar"] }),
      },
      {
        nombre: "Eliminar el pago",
        abrir: (ctx) => ctx.page.getByRole("button", { name: ctx.t["pago.eliminar"] }),
      },
    ],
  },
  {
    id: "origen-pago",
    nombre: "¿De dónde ha salido el dinero?",
    ir: async (ctx) => {
      await pestanas(ctx.page, ctx.t).getByRole("link", { name: ctx.t["pestanas.pagos"] }).click();
      await ctx.page.getByRole("link", { name: new RegExp("^Agua") }).click();
      await ctx.page.getByRole("link", { name: new RegExp(ctx.t["pago.pagado"]) }).click();
    },
  },
  {
    id: "entre-varios",
    nombre: "Pagado entre varios",
    ir: async (ctx) => {
      await pestanas(ctx.page, ctx.t).getByRole("link", { name: ctx.t["pestanas.pagos"] }).click();
      await ctx.page.getByRole("link", { name: new RegExp("^Agua") }).click();
      await ctx.page.getByRole("link", { name: new RegExp(ctx.t["pago.pagado"]) }).click();
      // «De alguien»: el botón de «Marcar como pagado» lleva a esta pantalla.
      await ctx.page.getByRole("radio", { name: ctx.t["pago.origen.alguien"] }).check();
      await ctx.page.getByRole("button", { name: ctx.t["pago.marcar.confirmar"] }).click();
    },
  },
  {
    id: "sobra",
    nombre: "Ha sobrado",
    ir: async (ctx) => {
      await ctx.page.goto(`/#/casa/${ctx.casaId}/cargo/${ctx.datos.cargoLuz}/pagar/sobra`);
    },
  },
  {
    id: "reservas",
    nombre: "Reservas del bote",
    ir: async (ctx) => {
      await pestanas(ctx.page, ctx.t).getByRole("link", { name: ctx.t["pestanas.pagos"] }).click();
      await ctx.page.getByRole("button", { name: ctx.t["reservas.boton"], exact: true }).click();
    },
  },
  {
    id: "apartar",
    nombre: "Apartar dinero",
    ir: async (ctx) => {
      await pestanas(ctx.page, ctx.t).getByRole("link", { name: ctx.t["pestanas.pagos"] }).click();
      await ctx.page.getByRole("button", { name: ctx.t["reservas.boton"], exact: true }).click();
      await ctx.page.getByRole("button", { name: ctx.t["reservas.nueva"], exact: true }).click();
    },
  },
  {
    id: "emergencia",
    nombre: "Usar en una emergencia",
    ir: async (ctx) => {
      // No hay enlace a esta pantalla: se llega por su ruta.
      await ctx.page.goto(`/#/casa/${ctx.casaId}/reservas/${ctx.datos.reserva}/emergencia`);
    },
  },
  {
    id: "plan-pagos",
    nombre: "Plan de pagos",
    ir: async (ctx) => {
      // La fila de quien mira ya no lleva a su ficha (lleva a «Mi rol»): el
      // id de la persona sale del enlace de su fila en «Saldos».
      const userId = await idDeQuienMira(ctx.page, ctx.t, ctx.casaId);
      await ctx.page.goto(`/#/casa/${ctx.casaId}/miembro/${userId}/plan`);
    },
  },
  {
    id: "miembro",
    nombre: "Miembro",
    ir: async (ctx) => {
      // Igual que el plan de pagos: la ficha se llega por su ruta.
      const userId = await idDeQuienMira(ctx.page, ctx.t, ctx.casaId);
      await ctx.page.goto(`/#/casa/${ctx.casaId}/miembro/${userId}`);
    },
    dialogos: [{
      nombre: "Quitar de la casa",
      abrir: (ctx) => ctx.page.getByRole("button", { name: ctx.t["miembro.quitar"] }),
    }],
  },
  {
    id: "te-han-anadido",
    nombre: "Te han añadido",
    ir: async (ctx) => {
      // Es un aviso: no hay forma de llegar a él pulsando.
      await ctx.page.goto(`/#/te-han-anadido/${ctx.casaId}`);
    },
  },
  {
    id: "legal",
    nombre: "Legal",
    ir: async (ctx) => {
      await pestanas(ctx.page, ctx.t).getByRole("link", { name: ctx.t["pestanas.cuenta"] }).click();
      await ctx.page.getByRole("link", { name: ctx.t["legal.privacidad"] }).click();
    },
  },
  {
    id: "actualizacion-necesaria",
    nombre: "Actualización necesaria",
    ir: async (ctx) => {
      // No hay forma de llegar a esta pantalla pulsando: sale por encima de
      // todo cuando la versión publicada obliga a actualizar. Se sirve un
      // `version.json` que lo dice y se recarga la página.
      //
      // Solo la primera petición (la del arranque) es la de mentira: las
      // siguientes van al `version.json` de verdad (así la app vuelve a
      // funcionar para el resto del recorrido).
      await ctx.page.unroute("**/version.json*");
      let primero = true;
      await ctx.page.route("**/version.json*", async (ruta) => {
        if (!primero) {
          await ruta.continue();
          return;
        }
        primero = false;
        await ruta.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ version: "99.0.0", proto: 2, required: true, note: "" }),
        });
      });
      await ctx.page.reload();
    },
  },
];

test("se llega a todas las pantallas pulsando", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);
  // Ninguna acción se queda esperando eternamente: si algo no aparece, el
  // recorrido falla con un mensaje claro.
  page.setDefaultTimeout(20_000);
  // Las pantallas que se han visited: al final, tienen que ser todas las de
  // la lista (y solo ellas).
  const visitadas = new Set<string>();

  // Los datos: la cuenta, la casa y lo que necesitan las pantallas que
  // dependen de un gasto, de un cargo o de una reserva.
  await crearCuenta(page, t, false);
  const casaId = await crearCasa(page, t);
  const datos = await prepararDatos(page, t, casaId);
  const ctx: Contexto = { page, t, casaId, datos };

  for (const condicion of CONDICIONES) {
    // El ancho de la ventana: el de un móvil, el de 320 px y el de 640 × 360.
    await page.setViewportSize({ width: condicion.ancho, height: condicion.alto });

    // La página se recarga: el CSS de la condición anterior no se puede quitar
    // (lo que se añade con `addStyleTag` se queda), así que cada condición se
    // aplica a una página recién cargada.
    await page.reload();
    await esperarPantalla(page, "acceso", t);
    if (condicion.css !== "") await page.addStyleTag({ content: condicion.css });

    // El «acceso»: al abrir la app (con la cuenta ya creada) pide la
    // contraseña para entrar.
    await comprobarPantalla(ctx, { id: "acceso", nombre: "Acceso" });
    visitadas.add("acceso");

    // Se entra en la app.
    await desbloquear(page, t);

    // Y las demás pantallas, una por una.
    for (const pantalla of RECORRIDO) {
      // Se llega a la pantalla pulsando (o por su ruta, si no hay forma).
      await irACasa(ctx);
      await pantalla.ir(ctx);
      await esperarPantalla(page, pantalla.id, t);
      await comprobarPantalla(ctx, pantalla);
      visitadas.add(pantalla.id);

      // Los diálogos de la pantalla: se abren, se leen y se cierran.
      for (const dialogo of pantalla.dialogos ?? []) {
        await comprobarDialogo(ctx, pantalla, dialogo);
      }

      // Y se vuelve (si la pantalla no es de primer nivel).
      if (!SIN_VOLVER.has(pantalla.id)) await comprobarVolver(ctx, pantalla);
    }
  }

  // Que no se quede ninguna pantalla sin recorrer…
  expect(
    PANTALLAS.filter((p) => !visitadas.has(p)),
    "pantallas sin recorrer",
  ).toEqual([]);
  // …y que no aparezca ninguna que no esté en la lista (la que se ha añadido
  // y no se ha actualizado la lista).
  expect(
    [...visitadas].filter((p) => !PANTALLAS.includes(p)),
    "pantallas nuevas sin recorrer",
  ).toEqual([]);
  // Y que en la app no haya ninguna pantalla que el recorrido no recorra: una
  // pantalla nueva (que se pinta con su marcador) hace fallar el test.
  expect(
    [...marcadoresDeLaApp()].filter((p) => !PANTALLAS.includes(p)),
    "pantallas de la app sin recorrer",
  ).toEqual([]);

  sinErrores(errores);
});

/**
 * Los identificadores de las pantallas que hay en la app: los `pantalla="..."`
 * de sus ventanas.
 *
 * Se leen del código porque el recorrido no puede saber de antemano qué
 * pantallas hay: si se añade una (con su marcador) y no se recorre, el test
 * tiene que fallar (si no, la lista se quedaría corta y nadie se enteraría).
 */
function marcadoresDeLaApp(): Set<string> {
  const carpeta = fileURLToPath(new URL("../src/pantallas/", import.meta.url));
  const marcadores = new Set<string>();
  for (const fichero of readdirSync(carpeta)) {
    if (!fichero.endsWith(".tsx")) continue;
    const codigo = readFileSync(`${carpeta}${fichero}`, "utf8");
    for (const marca of codigo.matchAll(/pantalla="([^"]+)"/g)) marcadores.add(marca[1]);
  }
  return marcadores;
}

/** Que la pantalla que se ve sea la que se espera (y que ya ha cargado). */
async function esperarPantalla(page: Page, id: string, t: Textos): Promise<void> {
  await expect
    .poll(() => pantallaActual(page), { message: `no se ha llegado a la pantalla «${id}»` })
    .toBe(id);
  // Y que ya ha cargado: hasta entonces se ve «Cargando…».
  await expect(page.getByText(t["comun.cargando"]), `la pantalla «${id}»`).toHaveCount(0);
}

/**
 * Ir a la casa: el ancla del recorrido (de ahí se llega a todo pulsando).
 *
 * Desde una pantalla con barra de pestañas se pulsa la pestaña «Inicio». Un
 * formulario no tiene barra de pestañas: de ahí se sale con «Volver». Y si en
 * el inicio no sale la casa (porque al ir a «Mis casas» se quitó la casa
 * abierta del dispositivo), se pulsa su fila: así vuelve a quedar abierta.
 */
async function irACasa(ctx: Contexto): Promise<void> {
  const { page, t } = ctx;
  // Primero, que la app esté abierta: si está bloqueada, lo que se ve es el
  // «acceso» (y no hay barra de pestañas).
  await expect
    .poll(() => pantallaActual(page), { message: "la app no se ha abierto" })
    .not.toBe("acceso");
  const barra = pestanas(page, t);
  await expect
    .poll(async () => {
      const actual = await pantallaActual(page);
      if (actual === "casa") return actual;
      if (actual === "mis-casas") {
        // Si en el inicio no sale la casa (se quitó la casa abierta al ir a
        // «Mis casas»), se pulsa su fila: así vuelve a quedar abierta.
        const fila = page.getByRole("button", { name: new RegExp(CASA) });
        if (await fila.isVisible().catch(() => false)) {
          await fila.click({ timeout: 3000 }).catch(() => undefined);
        }
        return await pantallaActual(page);
      }
      // La pestaña «Inicio»; y si no hay barra de pestañas (un formulario), el
      // botón de «Volver».
      const inicio = barra.getByRole("link", { name: t["pestanas.inicio"] });
      if (await inicio.isVisible().catch(() => false)) {
        await inicio.click({ timeout: 3000 }).catch(() => undefined);
      } else {
        // El «Volver» se busca exacto: en «Devolver lo que sobra» el botón de
        // la barra de acciones («Devolver») también contiene esa palabra.
        const volver = page.getByRole("button", { name: t["comun.volver"], exact: true });
        if (await volver.isVisible().catch(() => false)) {
          await volver.click({ timeout: 3000 }).catch(() => undefined);
        }
      }
      return await pantallaActual(page);
    }, { message: "no se ha llegado a la casa", timeout: 30_000 })
    .toBe("casa");
}

/**
 * Las comprobaciones de una pantalla:
 *
 *   - se lee hasta el final (desplazando: al final no queda ningún texto
 *     cortado);
 *   - la acción principal se puede pulsar de verdad (el `elementFromPoint` en
 *     el centro del botón es el propio botón);
 *   - y con el teclado (el Tab) se llega a todos sus controles.
 */
async function comprobarPantalla(ctx: Contexto, pantalla: PantallaAComprobar): Promise<void> {
  const { page } = ctx;
  const donde = pantalla.nombre;

  // La app ha medido sus barras de abajo: hay que esperar a que lo haga (si
  // no, se mide con el alto viejo).
  await esperarLayout(page);

  // La pantalla se mira desde arriba…
  await page.evaluate(() => window.scrollTo(0, 0));
  await comprobarDesplazamiento(page, donde);
  await comprobarTextosCortados(page, donde);
  await comprobarBotonesTapados(page, donde, true);

  // …y desde el final (lo que estaba debajo del pliegue sale a la vista, y
  // ahí las barras fijas tienen que haber reservado su sitio).
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await comprobarDesplazamiento(page, donde);
  await comprobarTextosCortados(page, donde);
  await comprobarBotonesTapados(page, donde, false);

  // Y con el teclado se llega a todos sus controles.
  await comprobarTeclado(page, donde);
}

/**
 * Que con el teclado (el Tab) se llega a todos los controles de la pantalla.
 *
 * Se cuentan los controles que se pueden enfocar (los que se ven y no están
 * deshabilitados) y se va pulsando el Tab: cada uno tiene que recibir el foco
 * alguna vez.
 */
async function comprobarTeclado(page: Page, donde: string): Promise<void> {
  // Los controles de la pantalla, marcados para reconocerlos al enfocar.
  const total = await page.evaluate(() => {
    const pantalla = document.querySelector("[data-pantalla]");
    if (pantalla === null) return 0;
    const selector =
      "a[href], button, input, select, textarea, [tabindex]:not([tabindex='-1'])";
    const controles = new Set<HTMLElement>();
    const grupos = new Map<string, HTMLElement[]>();
    for (const el of Array.from(pantalla.querySelectorAll<HTMLElement>(selector))) {
      // Un control deshabilitado no se puede enfocar.
      if (el.matches(":disabled")) continue;
      // Los que no están en el orden del tabulador (con `tabindex="-1"`).
      if (el.tabIndex < 0) continue;
      const estilo = getComputedStyle(el);
      if (estilo.display === "none" || estilo.visibility === "hidden") continue;
      const caja = el.getBoundingClientRect();
      if (caja.width === 0 && caja.height === 0) continue;
      // De un grupo de radios solo se enfoca el elegido (o el primero, si no
      // hay ninguno elegido): los otros se eligen con las flechas.
      if (el instanceof HTMLInputElement && el.type === "radio") {
        const clave = el.form === null ? el.name : `${el.form.id}|${el.name}`;
        const grupo = grupos.get(clave) ?? [];
        grupo.push(el);
        grupos.set(clave, grupo);
        continue;
      }
      controles.add(el);
    }
    for (const grupo of grupos.values()) {
      const elegido = grupo.find((el) => (el as HTMLInputElement).checked);
      controles.add(elegido ?? grupo[0]);
    }
    let numero = 0;
    for (const el of controles) el.setAttribute("data-alcance-control", String(numero++));
    return numero;
  });
  if (total === 0) return;

  // El foco vuelve al principio del documento: al abrir la pantalla lo tiene
  // el título (o el campo que se autofoca), y desde ahí el Tab solo recorrería
  // la mitad de la pantalla (el enlace de «Saltar al contenido» está antes).
  await page.evaluate(() => {
    const activo = document.activeElement;
    if (activo instanceof HTMLElement && activo.hasAttribute("data-alcance-control")) {
      activo.setAttribute("data-alcance-visto", "1");
    }
    document.body.focus();
  });

  // Y se va pulsando el Tab: cada control tiene que recibir el foco.
  // Al final del recorrido el foco se va de la página y el siguiente Tab
  // vuelve a entrar por el principio: cuando vuelve a un control ya visitado,
  // se ha dado la vuelta y no hay nada más.
  let fuera = false;
  let alguno = false;
  for (let paso = 0; paso < 60; paso++) {
    await page.keyboard.press("Tab");
    const estado = await page.evaluate(() => {
      const el = document.activeElement;
      if (el === null || el === document.body) return { cuerpo: true, repetido: false };
      const repetido = el.hasAttribute("data-alcance-visto");
      if (el.hasAttribute("data-alcance-control")) el.setAttribute("data-alcance-visto", "1");
      return { cuerpo: false, repetido };
    });
    if (estado.cuerpo) {
      if (alguno) fuera = true;
      continue;
    }
    alguno = true;
    if (fuera && estado.repetido) break;
  }

  const faltan = await page.evaluate(() =>
    Array.from(document.querySelectorAll("[data-alcance-control]"))
      .filter((el) => !el.hasAttribute("data-alcance-visto"))
      .map((el) => el.outerHTML.slice(0, 80))
  );
  expect(faltan, `controles a los que no se llega con el teclado en «${donde}»`).toEqual([]);

  // Los marcadores se quitan: la pantalla se deja como estaba.
  await page.evaluate(() => {
    for (const el of Array.from(document.querySelectorAll("[data-alcance-control]"))) {
      el.removeAttribute("data-alcance-control");
      el.removeAttribute("data-alcance-visto");
    }
  });
}

/**
 * Un diálogo: se abre, se lee entero, sus botones están a la vista y se cierra
 * (con Escape y con su botón de «Cancelar»).
 */
async function comprobarDialogo(ctx: Contexto, pantalla: Pantalla, dialogo: Dialogo): Promise<void> {
  const { page, t } = ctx;
  const donde = `${pantalla.nombre} · ${dialogo.nombre}`;
  const abierto = page.getByRole("dialog");

  // Se abre.
  await dialogo.abrir(ctx).click();
  await expect(abierto, `el diálogo «${dialogo.nombre}»`).toBeVisible();

  // Su título y su mensaje (si se dicen cuáles son).
  if (dialogo.titulo !== undefined) {
    await expect(abierto.getByRole("heading", { name: dialogo.titulo(ctx) })).toBeVisible();
  }
  if (dialogo.mensaje !== undefined) {
    await expect(abierto.getByText(dialogo.mensaje(ctx), { exact: true })).toBeVisible();
  }

  // Se lee hasta el final: lo que está dentro del diálogo se desplaza (con
  // la letra grande, el texto es más alto que el diálogo).
  await page.evaluate(() => {
    const contenido = document.querySelector("dialog[open] .dialogo__contenido");
    if (contenido !== null) contenido.scrollTop = contenido.scrollHeight;
  });

  // Su texto no está cortado (la comprobación del texto cortado también mira
  // dentro del `<dialog>`).
  await comprobarTextosCortados(page, donde);

  // Y sus botones están a la vista: el `elementFromPoint` en el centro de cada
  // uno es el propio botón (nada lo tapa).
  const tapados = await page.evaluate(() => {
    const salida: string[] = [];
    const dialogo = document.querySelector("dialog[open]");
    if (dialogo === null) return ["el diálogo no está abierto"];
    for (const b of Array.from(dialogo.querySelectorAll("button"))) {
      const r = b.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const centro = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      const texto = (b.textContent ?? "").trim().slice(0, 40);
      if (centro === null) {
        salida.push(`${texto}: no está a la vista`);
        continue;
      }
      if (b === centro || b.contains(centro) || centro.contains(b)) continue;
      salida.push(`${texto} (lo tapa ${centro.tagName}.${centro.className})`);
    }
    return salida;
  });
  expect(tapados, `botones tapados en «${donde}»`).toEqual([]);

  // Se cierra con Escape.
  await page.keyboard.press("Escape");
  await expect(abierto, `el diálogo «${dialogo.nombre}» (con Escape)`).toHaveCount(0);

  // Y se cierra con su botón («Cancelar», o el que tenga el diálogo).
  const cerrar = dialogo.cerrar?.(ctx) ?? t["comun.cancelar"];
  await dialogo.abrir(ctx).click();
  await expect(abierto, `el diálogo «${dialogo.nombre}» (otra vez)`).toBeVisible();
  await abierto.getByRole("button", { name: cerrar }).click();
  await expect(abierto, `el diálogo «${dialogo.nombre}» (con «${cerrar}»)`).toHaveCount(0);
}

/** Que se puede volver: el botón de «Volver» está y, al pulsarlo, se vuelve. */
async function comprobarVolver(ctx: Contexto, pantalla: Pantalla): Promise<void> {
  const { page, t } = ctx;
  const antes = await pantallaActual(page);
  // El «Volver» se busca exacto: en «Devolver lo que sobra» el botón de la
  // barra de acciones («Devolver») también contiene esa palabra.
  const boton = page.getByRole("button", { name: t["comun.volver"], exact: true });
  await expect(boton, `el botón de «Volver» en «${pantalla.nombre}»`).toBeVisible();
  await boton.click();
  await expect
    .poll(() => pantallaActual(page), { message: `no se ha vuelto desde «${pantalla.nombre}»` })
    .not.toBe(antes);
}

/**
 * Los datos que necesitan algunas pantallas: un gasto pagado (con su mes ya
 * pagado), un gasto sin pagar, un gasto con alguien de responsable y una
 * reserva del bote. Con ellos se llega a las pantallas que dependen de un id.
 */
async function prepararDatos(page: Page, t: Textos, casaId: string): Promise<Datos> {
  // «Luz»: un gasto fijo de 90 €. Se paga con el bote, así hay un mes ya
  // pagado (lo necesitan «Gasto pagado», «Ha sobrado» y la corrección del
  // nombre de lo pagado).
  const luz = await crearGasto(page, t, casaId, "Luz", "90");
  await pestanas(page, t).getByRole("link", { name: t["pestanas.pagos"] }).click();
  await page.getByRole("link", { name: new RegExp("^Luz") }).click();
  const cargoLuz = page.url().split("/cargo/")[1];
  await page.getByRole("link", { name: new RegExp(t["pago.pagado"]) }).click();
  await page.getByRole("button", { name: t["pago.marcar.confirmar"] }).click();
  await expect(page).toHaveURL(/#\/pagos$/);

  // «Agua»: un gasto sin pagar (de él sale el cargo de «Qué hacemos con este
  // pago»).
  const agua = await crearGasto(page, t, casaId, "Agua", "40");

  // «Netflix»: un gasto con Ana de responsable, así alguien tiene que
  // aceptarlo (la pantalla «Te toca aceptar»).
  await page.goto(`/#/casa/${casaId}/gastos`);
  await page.getByRole("link", { name: t["gastos.nuevo"] }).first().click();
  await page.getByRole("link", { name: t["gastos.nuevo.reparto"] }).click();
  // Se apaga el interruptor de «Todos los que participan» y se marca Ana.
  await page.getByRole("switch", { name: t["responsables.todos"] }).click();
  const casilla = page.getByRole("checkbox", { name: "Ana" });
  await casilla.focus();
  await page.keyboard.press("Space");
  await expect(casilla).toBeChecked();
  await page.getByRole("button", { name: t["comun.guardar"] }).click();
  await page.getByLabel(t["gastos.nuevo.nombre"]).fill("Netflix");
  await page.getByLabel(t["gastos.nuevo.importe"]).fill("12,99");
  await page.getByRole("button", { name: t["gastos.nuevo.añadir"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${casaId}/gastos$`));
  const pendientes = await idDeGasto(page, "Netflix");

  // Una reserva del bote (para «Apartar dinero» y «Usar en una emergencia»).
  await pestanas(page, t).getByRole("link", { name: t["pestanas.pagos"] }).click();
  await page.getByRole("button", { name: t["reservas.boton"], exact: true }).click();
  await page.getByRole("button", { name: t["reservas.nueva"], exact: true }).click();
  await page.getByLabel(t["reservas.nombre"], { exact: true }).fill("IBI");
  await page.getByLabel(t["reservas.objetivo"], { exact: true }).fill("600");
  await page.getByLabel(t["reservas.importe"], { exact: true }).fill("100");
  await page.getByRole("button", { name: t["reservas.apartar.confirmar"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${casaId}/reservas/[^/]+/apartar$`));
  const reserva = page.url().split("/reservas/")[1].split("/")[0];

  // Una aportación pendiente al bote (para «Aportación por confirmar»): se
  // pone el dinero y su id sale del libro de la casa.
  await page.goto(`/#/casa/${casaId}/poner-dinero`);
  await page.getByLabel(t["aportar.importe"], { exact: true }).fill("20");
  await page.getByRole("button", { name: t["aportar.poner"], exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${casaId}/cuota$`));
  const aportacion = await idDeAportacion(page, casaId);

  // La corrección del nombre de lo pagado: la pide Ana y la aprueba otra
  // persona de la casa (aquí solo se pide).
  await page.goto(`/#/casa/${casaId}/gastos`);
  await page.getByRole("link", { name: new RegExp("^Luz") }).click();
  await page.getByRole("button", { name: t["gasto.editar"] }).click();
  await page.getByRole("switch", { name: t["corregir.nombre.enLoPagado"] }).click();
  await page.getByLabel(t["corregir.nombre"]).fill("Luz de manos");
  await page.getByRole("button", { name: t["comun.guardar"] }).click();
  await expect(page).toHaveURL(
    new RegExp(`/#/casa/${casaId}/gasto/[^/]+/corregir-nombre/pendiente$`),
  );

  return {
    luz,
    cargoLuz,
    agua,
    pendientes,
    reserva,
    aportacion,
    correccion: await idDeCorreccion(page, casaId),
    periodo: periodoEnCurso(),
  };
}

/** Crea un gasto y devuelve su id (sale del enlace de su fila). */
async function crearGasto(
  page: Page,
  t: Textos,
  casaId: string,
  nombre: string,
  importe: string,
): Promise<string> {
  await page.goto(`/#/casa/${casaId}/gastos`);
  await page.getByRole("link", { name: t["gastos.nuevo"] }).first().click();
  await page.getByLabel(t["gastos.nuevo.nombre"]).fill(nombre);
  await page.getByLabel(t["gastos.nuevo.importe"]).fill(importe);
  await page.getByRole("button", { name: t["gastos.nuevo.añadir"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${casaId}/gastos$`));
  return await idDeGasto(page, nombre);
}

/** El id de un gasto: el de la ruta de su fila en la lista de gastos. */
async function idDeGasto(page: Page, nombre: string): Promise<string> {
  const href = await page.getByRole("link", { name: new RegExp(`^${nombre}`) }).getAttribute("href");
  expect(href, `el enlace del gasto «${nombre}»`).not.toBeNull();
  return href!.split("/gasto/")[1];
}

/**
 * El id de la corrección del nombre: la app no lo enseña, pero está en el
 * libro de la casa (en el almacén del dispositivo).
 */
async function idDeCorreccion(page: Page, casaId: string): Promise<string> {
  const id = await page.evaluate(async (casa) => {
    const db = await new Promise<IDBDatabase>((resolver, rechazar) => {
      const peticion = indexedDB.open("cuentasdecasa");
      peticion.onsuccess = () => resolver(peticion.result);
      peticion.onerror = () => rechazar(peticion.error);
    });
    const eventos = await new Promise<{ kind: string; data: { correctionId?: string } }[]>(
      (resolver, rechazar) => {
        const peticion = db
          .transaction("eventos", "readonly")
          .objectStore("eventos")
          .get(`house:${casa}`);
        peticion.onsuccess = () => resolver(peticion.result ?? []);
        peticion.onerror = () => rechazar(peticion.error);
      },
    );
    db.close();
    const evento = eventos.find((e) => e.kind === "name_correction_requested");
    return evento?.data.correctionId ?? "";
  }, casaId);
  expect(id, "la corrección del nombre").not.toBe("");
  return id;
}

/**
 * El id de la aportación: la app no lo enseña, pero está en el libro de la
 * casa (en el almacén del dispositivo).
 */
async function idDeAportacion(page: Page, casaId: string): Promise<string> {
  const id = await page.evaluate(async (casa) => {
    const db = await new Promise<IDBDatabase>((resolver, rechazar) => {
      const peticion = indexedDB.open("cuentasdecasa");
      peticion.onsuccess = () => resolver(peticion.result);
      peticion.onerror = () => rechazar(peticion.error);
    });
    const eventos = await new Promise<{ kind: string; data: { contributionId?: string } }[]>(
      (resolver, rechazar) => {
        const peticion = db
          .transaction("eventos", "readonly")
          .objectStore("eventos")
          .get(`house:${casa}`);
        peticion.onsuccess = () => resolver(peticion.result ?? []);
        peticion.onerror = () => rechazar(peticion.error);
      },
    );
    db.close();
    const evento = eventos.find((e) => e.kind === "contribution_created");
    return evento?.data.contributionId ?? "";
  }, casaId);
  expect(id, "la aportación").not.toBe("");
  return id;
}

/** El periodo (YYYY-MM) del mes en curso, en el huso de la casa (Europe/Madrid). */
function periodoEnCurso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
  }).format(new Date());
}

/* ---------- La deuda del recorrido ---------- */

/** Los ids del contacto y de la deuda que apunta el recorrido. */
const CONTACTO = "contacto-del-recorrido";
const DEUDA = "deuda-del-recorrido";

/** Un suceso del libro del dispositivo (los mismos campos que los del núcleo). */
interface Suceso {
  v: 1;
  id: string;
  book: string;
  author: string;
  device: string;
  seq: number;
  lamport: number;
  at: number;
  kind: string;
  data: Record<string, unknown>;
  sig: string;
}

/** La identidad del dispositivo (lo que hay en su almacén). */
interface Identidad {
  personId: string;
  deviceId: string;
  /** La clave privada de firma, en base64url. */
  signingKey: string;
}

/**
 * Apunta una deuda con un contacto en el dispositivo, como si la hubiera
 * apuntado la app.
 *
 * La app todavía no puede apuntar deudas (eso es de la subtarea de «Apuntar
 * una deuda»), así que el recorrido escribe los sucesos en el libro propio del
 * dispositivo (`me:<personId>`) y los firma con la clave del propio
 * dispositivo (la que está en su almacén: el libro no acepta un suceso sin
 * firma).
 */
async function apuntarDeuda(page: Page, nombre: string, importeCents: number): Promise<void> {
  const { identidad, eventos } = await leerDispositivo(page);
  const libro = `me:${identidad.personId}`;
  const at = Date.now();
  const nuevos: Suceso[] = [
    suceso(
      CONTACTO,
      libro,
      identidad,
      siguienteSeq(eventos, identidad),
      siguienteLamport(eventos),
      at,
      "contact_created",
      { contactId: CONTACTO, name: nombre },
    ),
    suceso(
      DEUDA,
      libro,
      identidad,
      siguienteSeq(eventos, identidad) + 1,
      siguienteLamport(eventos) + 1,
      at + 1,
      "debt_created",
      {
        debtId: DEUDA,
        counterpartyId: CONTACTO,
        direction: "owes_me",
        amountCents: importeCents,
      },
    ),
  ];
  await escribirEventos(page, libro, [...eventos, ...nuevos]);
}

/**
 * Quita la deuda del recorrido (y su contacto): el dispositivo vuelve a estar
 * sin ninguna deuda.
 */
async function quitarDeuda(page: Page): Promise<void> {
  const { identidad, eventos } = await leerDispositivo(page);
  const libro = `me:${identidad.personId}`;
  const ids = new Set([CONTACTO, DEUDA]);
  await escribirEventos(page, libro, eventos.filter((evento) => !ids.has(evento.id)));
}

/** Lo que el dispositivo tiene guardado: su identidad y los sucesos de su libro. */
async function leerDispositivo(page: Page): Promise<{ identidad: Identidad; eventos: Suceso[] }> {
  return await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolver, rechazar) => {
      const peticion = indexedDB.open("cuentasdecasa");
      peticion.onsuccess = () => resolver(peticion.result);
      peticion.onerror = () => rechazar(peticion.error);
    });
    const leer = async (tabla: string, clave: IDBValidKey): Promise<unknown> =>
      await new Promise((resolver, rechazar) => {
        const peticion = db.transaction(tabla, "readonly").objectStore(tabla).get(clave);
        peticion.onsuccess = () => resolver(peticion.result ?? null);
        peticion.onerror = () => rechazar(peticion.error);
      });
    const identidad = (await leer("datos", "identidad")) as Identidad;
    const eventos = (await leer("eventos", `me:${identidad.personId}`) ?? []) as Suceso[];
    db.close();
    return { identidad, eventos };
  });
}

/** Escribe los sucesos de un libro en el almacén del dispositivo. */
async function escribirEventos(page: Page, libro: string, eventos: Suceso[]): Promise<void> {
  await page.evaluate(async ({ libro, eventos }) => {
    const db = await new Promise<IDBDatabase>((resolver, rechazar) => {
      const peticion = indexedDB.open("cuentasdecasa");
      peticion.onsuccess = () => resolver(peticion.result);
      peticion.onerror = () => rechazar(peticion.error);
    });
    await new Promise<void>((resolver, rechazar) => {
      const transaccion = db.transaction("eventos", "readwrite");
      transaccion.objectStore("eventos").put(eventos, libro);
      transaccion.oncomplete = () => resolver();
      transaccion.onerror = () => rechazar(transaccion.error);
    });
    db.close();
  }, { libro, eventos });
}

/** Un suceso del libro del dispositivo, firmado con la clave de su dueño. */
function suceso(
  id: string,
  libro: string,
  identidad: Identidad,
  seq: number,
  lamport: number,
  at: number,
  kind: string,
  data: Record<string, unknown>,
): Suceso {
  const sinFirma = {
    v: 1 as const,
    id,
    book: libro,
    author: identidad.personId,
    device: identidad.deviceId,
    seq,
    lamport,
    at,
    kind,
    data,
  };
  return { ...sinFirma, sig: firmar(identidad.signingKey, canonico(sinFirma)) };
}

/** El `seq` siguiente del autor y el dispositivo en el libro (sin huecos). */
function siguienteSeq(eventos: Suceso[], identidad: Identidad): number {
  const suyos = eventos
    .filter((evento) => evento.author === identidad.personId && evento.device === identidad.deviceId)
    .map((evento) => evento.seq);
  return suyos.length === 0 ? 1 : Math.max(...suyos) + 1;
}

/** El `lamport` siguiente del libro (uno más que el mayor que se ha visto). */
function siguienteLamport(eventos: Suceso[]): number {
  const lamports = eventos.map((evento) => evento.lamport);
  return lamports.length === 0 ? 1 : Math.max(...lamports) + 1;
}

/**
 * La firma Ed25519 de un texto, con la clave privada del dispositivo.
 *
 * La clave del almacén va en base64url: se pasa a los bytes que Node
 * entiende (la semilla de Ed25519) y se firma con ellos.
 */
function firmar(clavePrivada: string, texto: string): string {
  const semilla = Buffer.from(deBase64Url(clavePrivada));
  const clave = createPrivateKey({
    key: Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), semilla]),
    format: "der",
    type: "pkcs8",
  });
  return Buffer.from(firmarBytes(null, Buffer.from(texto, "utf8"), clave)).toString("base64url");
}

/** Los bytes de un texto en base64url (sin relleno). */
function deBase64Url(texto: string): Uint8Array {
  const conRelleno = texto.replace(/-/g, "+").replace(/_/g, "/");
  const relleno = (4 - (conRelleno.length % 4)) % 4;
  return new Uint8Array(Buffer.from(conRelleno + "=".repeat(relleno), "base64"));
}

/**
 * El JSON canónico: las claves ordenadas y sin espacios (lo que se firma).
 *
 * Es el mismo que el del núcleo (`core/src/local/crypto.ts`): aquí se
 * reescribe porque el recorrido no puede importar el núcleo.
 */
function canonico(valor: unknown): string {
  if (valor === null) return "null";
  if (typeof valor === "boolean") return valor ? "true" : "false";
  if (typeof valor === "number" || typeof valor === "string") return JSON.stringify(valor);
  if (Array.isArray(valor)) return `[${valor.map((elemento) => canonico(elemento)).join(",")}]`;
  if (typeof valor === "object") {
    const claves = Object.keys(valor as Record<string, unknown>).sort();
    const partes = claves.map((clave) =>
      `${JSON.stringify(clave)}:${canonico((valor as Record<string, unknown>)[clave])}`
    );
    return `{${partes.join(",")}}`;
  }
  throw new Error("el valor no se puede canonizar");
}
