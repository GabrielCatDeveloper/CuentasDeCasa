// La app: según el estado del dispositivo (sin cuenta, bloqueado, abierto), el
// acceso o las pantallas de dentro; y dentro, la pantalla de la ruta.
import { type ReactNode, useState } from "react";
import { useT } from "./i18n/index.tsx";
import { CrearCuenta, Entrar, GuardaTuArchivo } from "./pantallas/acceso.tsx";
import { AportacionPorConfirmar, PonerDinero } from "./pantallas/aportar.tsx";
import { Casa, casaActual, CrearCasa, MisCasas } from "./pantallas/casas.tsx";
import {
  CorregirElNombre,
  CorreccionPendiente,
  CorreccionPorAprobar,
} from "./pantallas/corregir-nombre.tsx";
import { TuCuenta } from "./pantallas/cuenta.tsx";
import { MisDeudas } from "./pantallas/cuenta-personal.tsx";
import { Contactos, NuevoContacto } from "./pantallas/contactos.tsx";
import { LoQueMeSobre, TuCuota } from "./pantallas/cuota.tsx";
import { DevolverLoQueSobra } from "./pantallas/devolver.tsx";
import { Cargando, Pronto } from "./pantallas/estados.tsx";
import { EditarGasto, Gasto, GastoPagado } from "./pantallas/gasto.tsx";
import { Gastos } from "./pantallas/gastos.tsx";
import { EsteMes } from "./pantallas/mes.tsx";
import { AnadirAlguien, FichaMiembro, Miembros } from "./pantallas/miembros.tsx";
import { type DocumentoLegal, PaginaLegal } from "./pantallas/legal.tsx";
import { NuevoGasto } from "./pantallas/nuevo-gasto.tsx";
import {
  DeDondeHaSalidoElDinero,
  HaSobrado,
  PagadoEntreVarios,
} from "./pantallas/origen-pago.tsx";
import { QueHacemosConElPago } from "./pantallas/pago.tsx";
import { PlanDePagos } from "./pantallas/plan-pagos.tsx";
import { EditarCasa, Porcentajes } from "./pantallas/porcentajes.tsx";
import { PrecioSugerido } from "./pantallas/precio-sugerido.tsx";
import { RepartoDelGasto, TeTocaAceptar } from "./pantallas/responsables.tsx";
import { ApartarDinero, Reservas, UsarEnUnaEmergencia } from "./pantallas/reservas.tsx";
import { MiRol, SalirDeLaCasa } from "./pantallas/roles.tsx";
import { SaldoDeUnaPersona, Saldos } from "./pantallas/saldos.tsx";
import { TeHanAnadido } from "./pantallas/te-han-anadido.tsx";
import { ActualizacionNecesaria } from "./pantallas/versiones.tsx";
import { encaja, useRuta } from "./rutas.tsx";
import { useSesion } from "./sesion.tsx";
import { BarraConVolver, Ventana } from "./ui/componentes.tsx";
import { LimiteDeError } from "./ui/limite-error.tsx";

export function App() {
  const { estado, actualizacionRequerida } = useSesion();
  const [creando, setCreando] = useState(false);
  const ruta = useRuta();

  // La versión publicada obliga a actualizar: esa pantalla sale por encima de
  // todo (no se ve la app, ni siquiera sin cuenta).
  if (actualizacionRequerida !== null) return <ActualizacionNecesaria />;

  // Los textos legales se leen también sin cuenta (desde el registro).
  const legal = encaja("/legal/:doc", ruta);
  if (legal && ["privacidad", "aviso-legal", "terminos"].includes(legal.doc)) {
    return <PaginaLegal doc={legal.doc as DocumentoLegal} />;
  }

  switch (estado.tipo) {
    case "cargando":
      return <main className="ventana ventana--acceso"><Cargando /></main>;
    case "sinCuenta":
      return <CrearCuenta />;
    case "bloqueada":
      return creando
        ? <CrearCuenta onEntrar={() => setCreando(false)} />
        : <Entrar nombre={estado.nombre} onCrear={() => setCreando(true)} />;
    case "archivo":
      return <GuardaTuArchivo archivo={estado.archivo} nombre={estado.cuenta.name} />;
    case "abierta":
      return <Dentro />;
  }
}

function Dentro() {
  const ruta = useRuta();
  // La red de seguridad de cada pantalla: si la que se pinta falla, sale su
  // aviso (con salida: volver al inicio) en vez de quedarse en blanco.
  return <LimiteDeError>{pantallaDe(ruta)}</LimiteDeError>;
}

/**
 * La pantalla de la ruta de la cuenta personal que todavía no está (la de
 * «Apuntar una deuda»): se avisa de que aún no está y se puede volver a «Mis
 * deudas».
 */
function AunNo({ clave }: { clave: "deudas.apuntar" }) {
  const { t } = useT();
  return (
    <Ventana barra={<BarraConVolver titulo={t(clave)} atras="/cuenta/deudas" />}>
      <Pronto />
    </Ventana>
  );
}

/** La pantalla de la ruta. */
function pantallaDe(ruta: string): ReactNode {
  if (ruta === "/") {
    // Inicio: la casa en la que estabas, o la lista de casas.
    const id = casaActual();
    return id ? <Casa key={id} id={id} /> : <MisCasas />;
  }
  if (ruta === "/casas") return <MisCasas />;
  if (ruta === "/crear-casa") return <CrearCasa />;
  if (ruta === "/cuenta") return <TuCuenta />;
  // La cuenta personal: «Mis deudas» (o «Sin deudas», si no hay ninguna).
  if (ruta === "/cuenta/deudas") return <MisDeudas />;
  // Los contactos: la lista y el alta de uno nuevo.
  if (ruta === "/cuenta/contactos") return <Contactos />;
  if (ruta === "/cuenta/contactos/nuevo") return <NuevoContacto />;
  // La ruta de la cuenta personal que todavía no tiene pantalla (la crean las
  // subtareas que vienen): se avisa de que aún no está.
  if (ruta === "/cuenta/deudas/nueva") return <AunNo clave="deudas.apuntar" />;
  if (ruta === "/gastos") return <Gastos />;
  // La pestaña «Pagos» es el mes de la casa actual.
  if (ruta === "/pagos") return <EsteMes />;

  let p;
  // El aviso de que te han añadido a una casa: la casa en la que te han
  // añadido (su nombre y el de quien la creó).
  if ((p = encaja("/te-han-anadido/:id", ruta))) return <TeHanAnadido id={p.id} />;
  if ((p = encaja("/casa/:id", ruta))) return <Casa key={p.id} id={p.id} />;
  // La cuota del mes (lo que le toca poner) y qué hacer con lo que sobra: la
  // de lo que sobra tiene más partes en la ruta, así que va antes.
  if ((p = encaja("/casa/:id/cuota/sobre", ruta))) return <LoQueMeSobre id={p.id} />;
  if ((p = encaja("/casa/:id/cuota", ruta))) return <TuCuota id={p.id} />;
  // Los saldos de la casa: el saldo de cada persona y el de quien mira.
  if ((p = encaja("/casa/:id/saldos", ruta))) return <Saldos id={p.id} />;
  // El saldo de una persona (de dónde sale su saldo) y la devolución de lo que
  // le sobra: las dos tienen el id de la persona en la ruta.
  if ((p = encaja("/casa/:id/saldo/:userId", ruta))) {
    return <SaldoDeUnaPersona id={p.id} userId={p.userId} />;
  }
  if ((p = encaja("/casa/:id/devolver/:userId", ruta))) {
    return <DevolverLoQueSobra id={p.id} userId={p.userId} />;
  }
  // Poner dinero en el bote y la aportación que el tesorero tiene que decidir.
  if ((p = encaja("/casa/:id/poner-dinero", ruta))) return <PonerDinero id={p.id} />;
  if ((p = encaja("/casa/:id/aportacion/:contributionId", ruta))) {
    return <AportacionPorConfirmar id={p.id} contributionId={p.contributionId} />;
  }
  if ((p = encaja("/casa/:id/gastos", ruta))) return <Gastos id={p.id} />;
  // Las rutas del gasto nuevo van antes que las del gasto: «nuevo» y el id de
  // un gasto tienen el mismo número de partes.
  if ((p = encaja("/casa/:id/gasto/nuevo/reparto", ruta))) {
    return <RepartoDelGasto id={p.id} />;
  }
  if ((p = encaja("/casa/:id/gasto/nuevo", ruta))) return <NuevoGasto id={p.id} />;
  if ((p = encaja("/casa/:id/gasto/:expenseId/aceptar", ruta))) {
    return <TeTocaAceptar id={p.id} expenseId={p.expenseId} />;
  }
  // Las pantallas de cambiar un gasto: su edición y su mes ya pagado van antes
  // que el detalle (tienen más partes en la ruta).
  if ((p = encaja("/casa/:id/gasto/:expenseId/editar", ruta))) {
    return <EditarGasto id={p.id} expenseId={p.expenseId} />;
  }
  if ((p = encaja("/casa/:id/gasto/:expenseId/pagado/:periodo", ruta))) {
    return <GastoPagado id={p.id} expenseId={p.expenseId} periodo={p.periodo} />;
  }
  // Las pantallas de corregir el nombre de algo pagado: el formulario, la
  // corrección pendiente (la ve quien la pidió) y la que otra persona aprueba.
  if ((p = encaja("/casa/:id/gasto/:expenseId/corregir-nombre/pendiente", ruta))) {
    return <CorreccionPendiente id={p.id} expenseId={p.expenseId} />;
  }
  if ((p = encaja("/casa/:id/gasto/:expenseId/corregir-nombre", ruta))) {
    return <CorregirElNombre id={p.id} expenseId={p.expenseId} />;
  }
  if ((p = encaja("/casa/:id/correccion/:correctionId", ruta))) {
    return <CorreccionPorAprobar id={p.id} correctionId={p.correctionId} />;
  }
  // El precio sugerido: el aviso de lo que costó la última vez y el botón para
  // ponerlo (va antes que el detalle, que tiene menos partes en la ruta).
  if ((p = encaja("/casa/:id/gasto/:expenseId/precio-sugerido", ruta))) {
    return <PrecioSugerido id={p.id} expenseId={p.expenseId} />;
  }
  if ((p = encaja("/casa/:id/gasto/:expenseId", ruta))) {
    return <Gasto id={p.id} expenseId={p.expenseId} />;
  }
  // Las pantallas del cargo: «qué hacemos con este pago» y las del pago (de
  // dónde sale el dinero, entre varios y lo que sobra) van antes que el cargo
  // (tienen más partes en la ruta).
  if ((p = encaja("/casa/:id/cargo/:chargeId/pagar/origen", ruta))) {
    return <DeDondeHaSalidoElDinero key={p.chargeId} id={p.id} chargeId={p.chargeId} />;
  }
  if ((p = encaja("/casa/:id/cargo/:chargeId/pagar/entre-varios", ruta))) {
    return <PagadoEntreVarios key={p.chargeId} id={p.id} chargeId={p.chargeId} />;
  }
  if ((p = encaja("/casa/:id/cargo/:chargeId/pagar/sobra", ruta))) {
    return <HaSobrado key={p.chargeId} id={p.id} chargeId={p.chargeId} />;
  }
  // «Marcar como pagado» es ahora «¿De dónde ha salido el dinero?».
  if ((p = encaja("/casa/:id/cargo/:chargeId/pagar", ruta))) {
    return <DeDondeHaSalidoElDinero key={p.chargeId} id={p.id} chargeId={p.chargeId} />;
  }
  if ((p = encaja("/casa/:id/cargo/:chargeId", ruta))) {
    return <QueHacemosConElPago id={p.id} chargeId={p.chargeId} />;
  }
  // Las reservas del bote: la lista, apartar dinero (en una reserva nueva o en
  // una que ya existe) y usar una reserva en una emergencia.
  if ((p = encaja("/casa/:id/reservas", ruta))) return <Reservas id={p.id} />;
  if ((p = encaja("/casa/:id/reservas/nueva", ruta))) return <ApartarDinero id={p.id} />;
  // La «key» cambia con la reserva: si no, al pasar de «nueva» a una reserva
  // que ya existe, el formulario conservaría lo que se había escrito.
  if ((p = encaja("/casa/:id/reservas/:reserveId/apartar", ruta))) {
    return <ApartarDinero key={p.reserveId} id={p.id} reserveId={p.reserveId} />;
  }
  if ((p = encaja("/casa/:id/reservas/:reserveId/emergencia", ruta))) {
    return <UsarEnUnaEmergencia id={p.id} reserveId={p.reserveId} />;
  }
  if ((p = encaja("/casa/:id/miembros", ruta))) return <Miembros id={p.id} />;
  // El rol de quien mira («Mi rol») y salir de la casa.
  if ((p = encaja("/casa/:id/mi-rol", ruta))) return <MiRol id={p.id} />;
  if ((p = encaja("/casa/:id/salir", ruta))) return <SalirDeLaCasa id={p.id} />;
  if ((p = encaja("/casa/:id/porcentajes", ruta))) return <Porcentajes id={p.id} />;
  if ((p = encaja("/casa/:id/editar", ruta))) return <EditarCasa id={p.id} />;
  if ((p = encaja("/casa/:id/anadir", ruta))) return <AnadirAlguien id={p.id} />;
  if ((p = encaja("/casa/:id/miembro/:userId/plan", ruta))) {
    return <PlanDePagos id={p.id} userId={p.userId} />;
  }
  if ((p = encaja("/casa/:id/miembro/:userId", ruta))) {
    return <FichaMiembro id={p.id} userId={p.userId} />;
  }
  return <MisCasas />;
}
