// Qué hacer con un cargo del mes: marcarlo pagado, aplazarlo o eliminarlo.
//
// Son las cuatro pantallas del recorrido «9 · El mes» que son de un cargo:
// «Qué hacemos con este pago», «Marcar como pagado» y los dos diálogos de
// confirmar (aplazar y eliminar).
import { type Charge, type SkipScope, addMonths, parseEuros, parsePeriod } from "@core";
import { useState } from "react";
import { useCarga } from "../carga.ts";
import { type Idioma, useT } from "../i18n/index.tsx";
import { ir } from "../rutas.tsx";
import { useAbierta } from "../sesion.tsx";
import {
  Aviso,
  BarraConVolver,
  Boton,
  Campo,
  Dialogo,
  DistintivoEstado,
  Fila,
  Ventana,
  VentanaFormulario,
} from "../ui/componentes.tsx";
import { Cargando, ErrorDeCarga } from "./estados.tsx";

/** El `locale` de cada idioma: el mismo que usa el `Intl` de la app. */
const LOCALE: Record<Idioma, string> = { es: "es-ES", ca: "ca-ES", en: "en-GB" };

/** La ruta de un cargo: la pantalla de «qué hacemos con este pago». */
function rutaCargo(id: string, chargeId: string): string {
  return `/casa/${encodeURIComponent(id)}/cargo/${encodeURIComponent(chargeId)}`;
}

/** La ruta de «marcar como pagado». */
function rutaPagar(id: string, chargeId: string): string {
  return `${rutaCargo(id, chargeId)}/pagar`;
}

/**
 * «Qué hacemos con este pago»: las tres opciones de un cargo del mes (pagado,
 * aplazar y eliminar).
 *
 * Lo que no se ha pagado no ha pasado: por eso el texto de arriba dice lo que
 * se previó y no lo que se debe. Las tres opciones dicen cada una qué pasa con
 * ese cargo.
 */
export function QueHacemosConElPago({ id, chargeId }: { id: string; chargeId: string }) {
  const { cliente } = useAbierta();
  const { t, euros, idioma } = useT();
  const [carga, recargar] = useCarga(() => cliente.charges.get(id, chargeId), [cliente, id, chargeId]);
  const [aplazando, setAplazando] = useState(false);
  const [eliminando, setEliminando] = useState(false);

  const locale = LOCALE[idioma];
  const barra = (
    <BarraConVolver
      titulo={carga.estado === "lista"
        ? `${carga.datos.name} · ${textoDelMes(carga.datos.period, locale)}`
        : t("comun.cargando")}
      atras="/pagos"
    />
  );
  if (carga.estado === "cargando") return <Ventana barra={barra}><Cargando /></Ventana>;
  if (carga.estado === "error") {
    return <Ventana barra={barra}><ErrorDeCarga error={carga.error} onReintentar={recargar} /></Ventana>;
  }
  const cargo = carga.datos;

  // El cargo ya está resuelto (pagado o no se paga): no hay nada que decidir
  // con él (lo pagado no se deshace, lo dice el núcleo).
  if (cargo.status !== "planned") {
    return (
      <Ventana barra={barra} centrado>
        <div className="vacio">
          <DistintivoEstado estado={cargo.status === "paid" ? "pagado" : "noSePaga"} />
        </div>
      </Ventana>
    );
  }

  return (
    <Ventana barra={barra}>
      <p className="t-cuerpo t-cuerpo-fuerte" style={{ margin: 0 }}>
        {t("pago.previsto", { importe: euros(cargo.amountCents) })}
      </p>

      <ul className="lista" aria-label={t("pago.titulo")}>
        <li>
          <Fila
            titulo={t("pago.pagado")}
            detalle={t("pago.pagado.detalle")}
            a={rutaPagar(id, chargeId)}
          />
        </li>
        <li>
          <Fila
            titulo={t("pago.aplazar")}
            detalle={t("pago.aplazar.detalle")}
            onClick={() => setAplazando(true)}
          />
        </li>
        <li>
          <Fila
            titulo={t("pago.eliminar")}
            detalle={t("pago.eliminar.detalle")}
            onClick={() => setEliminando(true)}
          />
        </li>
      </ul>

      <AplazarElPago
        id={id}
        cargo={cargo}
        abierto={aplazando}
        onCancelar={() => setAplazando(false)}
      />
      <EliminarElPago
        id={id}
        cargo={cargo}
        abierto={eliminando}
        onCancelar={() => setEliminando(false)}
      />
    </Ventana>
  );
}

/**
 * «Marcar como pagado»: lo que ha costado de verdad y cuándo se ha pagado.
 *
 * El resumen va arriba, con lo previsto, para que se vea de golpe la diferencia
 * entre lo que se previó y lo que ha sido.
 */
export function MarcarComoPagado({ id, chargeId }: { id: string; chargeId: string }) {
  const { cliente } = useAbierta();
  const { t } = useT();
  const [carga, recargar] = useCarga(async () => {
    const [cargo, casa] = await Promise.all([
      cliente.charges.get(id, chargeId),
      cliente.houses.get(id),
    ]);
    return { cargo, casa };
  }, [cliente, id, chargeId]);

  const barra = (
    <BarraConVolver
      titulo={carga.estado === "lista"
        ? t("pago.marcar.titulo", { nombre: carga.datos.cargo.name })
        : t("comun.cargando")}
      atras={rutaCargo(id, chargeId)}
    />
  );
  if (carga.estado === "cargando") return <Ventana barra={barra}><Cargando /></Ventana>;
  if (carga.estado === "error") {
    return <Ventana barra={barra}><ErrorDeCarga error={carga.error} onReintentar={recargar} /></Ventana>;
  }
  const { cargo, casa } = carga.datos;

  // El cargo ya está resuelto: no hay nada que pagar.
  if (cargo.status !== "planned") {
    return (
      <Ventana barra={barra} centrado>
        <div className="vacio">
          <DistintivoEstado estado={cargo.status === "paid" ? "pagado" : "noSePaga"} />
        </div>
      </Ventana>
    );
  }

  // Pagar desde el bote es cosa del tesorero: quien no lo es no ve el
  // formulario (la pantalla de «¿De dónde ha salido el dinero?», que es la que
  // pregunta de dónde sale el dinero, es de UI2.11).
  if (!casa.isTreasurer) {
    return (
      <Ventana barra={barra} centrado>
        <div className="vacio">
          <p className="t-cuerpo t-secundario">{t("error.forbidden")}</p>
        </div>
      </Ventana>
    );
  }

  return <FormularioPago id={id} cargo={cargo} />;
}

/**
 * El formulario de «marcar como pagado»: el importe de verdad y el día en que
 * se pagó.
 *
 * El pagador es el bote (el que no es persona): solo un tesorero puede pagar
 * desde el bote, y quien mira la pantalla lo es (si no, el formulario no se
 * pinta).
 */
function FormularioPago({ id, cargo }: { id: string; cargo: Charge }) {
  const { cliente } = useAbierta();
  const { t, euros, idioma, error: textoDeError } = useT();
  const locale = LOCALE[idioma];

  // El importe: lo que ha costado de verdad. Empieza con lo previsto.
  const [importe, setImporte] = useState(euros(cargo.amountCents));
  // La fecha: hoy (la del navegador).
  const [fecha, setFecha] = useState(hoy());
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  // El importe, en céntimos enteros: lo que va al núcleo.
  const amountCents = parseEuros(importe);
  const faltaImporte = amountCents === null;
  const faltaFecha = fecha.trim() === "";

  async function guardar() {
    setEnviado(true);
    setError(null);
    if (faltaImporte || faltaFecha || amountCents === null) return;
    setOcupado(true);
    try {
      await cliente.payments.create(id, {
        chargeIds: [cargo.id],
        // El pagador sin persona es el bote.
        payers: [{ userId: null, amountCents }],
        paidAt: fecha.trim(),
      });
      // Al mes: el cargo ya está pagado y allí se ve.
      ir("/pagos");
    } catch (e) {
      setError(textoDeError(e));
      setOcupado(false);
    }
  }

  return (
    <VentanaFormulario
      titulo={t("pago.marcar.titulo", { nombre: cargo.name })}
      atras={rutaCargo(id, cargo.id)}
      onGuardar={() => void guardar()}
      ocupado={ocupado}
    >
      {error && <Aviso>{error}</Aviso>}

      <p className="t-cuerpo t-cuerpo-fuerte" style={{ margin: 0 }}>
        {t("pago.marcar.resumen", {
          nombre: cargo.name,
          mes: textoDelMes(cargo.period, locale),
          importe: euros(cargo.amountCents),
        })}
      </p>

      <Campo
        etiqueta={t("pago.marcar.importe")}
        inputMode="decimal"
        value={importe}
        onChange={(e) => setImporte(e.target.value)}
        error={enviado && faltaImporte ? t("pago.importe.falta") : null}
      />

      <Campo
        etiqueta={t("pago.marcar.fecha")}
        type="date"
        value={fecha}
        onChange={(e) => setFecha(e.target.value)}
        error={enviado && faltaFecha ? t("pago.fecha.falta") : null}
      />
    </VentanaFormulario>
  );
}

/**
 * «Aplazar el pago»: el diálogo que dice qué pasa con el cargo si se aplaza.
 *
 * El cargo se aplaza al mes siguiente: sigue pendiente y sale en ese mes junto
 * a lo de ese mes.
 */
export function AplazarElPago(
  { id, cargo, abierto, onCancelar }: {
    id: string;
    cargo: Charge;
    abierto: boolean;
    onCancelar: () => void;
  },
) {
  const { cliente } = useAbierta();
  const { t, idioma, error: textoDeError } = useT();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const locale = LOCALE[idioma];
  // El mes al que se aplaza: el siguiente al del cargo.
  const periodo = addMonths(cargo.period, 1);
  const mes = periodo === null ? cargo.period : textoDelMes(periodo, locale);

  async function aplazar() {
    if (ocupado || periodo === null) return;
    setOcupado(true);
    setError(null);
    try {
      await cliente.charges.postpone(id, cargo.id, periodo);
      // Al mes: el cargo ya no está en este.
      ir("/pagos");
    } catch (e) {
      setError(textoDeError(e));
      setOcupado(false);
    }
  }

  return (
    <Dialogo
      abierto={abierto}
      titulo={t("pago.aplazar.titulo", { nombre: cargo.name, mes })}
      confirmar={t("pago.aplazar.confirmar")}
      onConfirmar={() => void aplazar()}
      onCancelar={onCancelar}
    >
      {error && <Aviso>{error}</Aviso>}
      <p>{t("pago.aplazar.mensaje", { mes })}</p>
    </Dialogo>
  );
}

/**
 * «Eliminar el pago»: el diálogo que pregunta si se elimina solo este mes o
 * también los siguientes.
 *
 * Hay dos maneras de confirmar: «Solo este mes» (el cargo no se paga este mes) y
 * «Este y los siguientes» (el gasto deja de preverse).
 */
export function EliminarElPago(
  { id, cargo, abierto, onCancelar }: {
    id: string;
    cargo: Charge;
    abierto: boolean;
    onCancelar: () => void;
  },
) {
  const { cliente } = useAbierta();
  const { t, idioma, error: textoDeError } = useT();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const locale = LOCALE[idioma];

  async function eliminar(scope: SkipScope) {
    if (ocupado) return;
    setOcupado(true);
    setError(null);
    try {
      await cliente.charges.skip(id, cargo.id, scope);
      // Al mes: el cargo ya no está entre los que hay que pagar.
      ir("/pagos");
    } catch (e) {
      setError(textoDeError(e));
      setOcupado(false);
    }
  }

  return (
    <Dialogo
      abierto={abierto}
      titulo={t("pago.eliminar.titulo", {
        nombre: cargo.name,
        mes: textoDelMes(cargo.period, locale),
      })}
      confirmar={t("pago.eliminar.confirmar")}
      peligro
      onConfirmar={() => void eliminar("cancel_recurring")}
      onCancelar={onCancelar}
    >
      {error && <Aviso>{error}</Aviso>}
      <p>{t("pago.eliminar.mensaje")}</p>
      {/* El botón de «Solo este mes» va debajo del mensaje: es la otra manera
       * de confirmar (el gasto sigue previéndose los meses siguientes). */}
      <Boton
        tipo="secundario"
        ancho
        disabled={ocupado}
        onClick={() => void eliminar("this_month")}
      >
        {t("pago.eliminar.soloEsteMes")}
      </Boton>
    </Dialogo>
  );
}

/**
 * El nombre de un mes, en minúscula y con el año («diciembre de 2026»).
 *
 * Lo escribe el `Intl` del idioma de la pasada, así que cada idioma dice el
 * mes como lo dice él.
 */
function textoDelMes(periodo: string, locale: string): string {
  const partes = parsePeriod(periodo);
  if (partes === null) return periodo;
  // El primer día del mes: así el texto no depende del huso del equipo.
  const fecha = new Date(partes.year, partes.month - 1, 1);
  return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" })
    .format(fecha)
    .toLocaleLowerCase();
}

/** La fecha de hoy, como la pone el navegador («YYYY-MM-DD»). */
function hoy(): string {
  const fecha = new Date();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}
