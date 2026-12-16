// Qué hacer con un cargo del mes: marcarlo pagado, aplazarlo o eliminarlo.
//
// Son las tres pantallas del recorrido «9 · El mes» que son de un cargo:
// «Qué hacemos con este pago» y los dos diálogos de confirmar (aplazar y
// eliminar). El dinero de dónde sale lo pregunta «¿De dónde ha salido el
// dinero?» (de UI2.11, en `origen-pago.tsx`).
import { type Charge, type SkipScope, addMonths, parsePeriod } from "@core";
import { useState } from "react";
import { useCarga } from "../carga.ts";
import { type Idioma, useT } from "../i18n/index.tsx";
import { ir } from "../rutas.tsx";
import { useAbierta } from "../sesion.tsx";
import {
  Aviso,
  BarraConVolver,
  Boton,
  Dialogo,
  DistintivoEstado,
  Fila,
  Ventana,
} from "../ui/componentes.tsx";
import { Cargando, ErrorDeCarga } from "./estados.tsx";

/** El `locale` de cada idioma: el mismo que usa el `Intl` de la app. */
const LOCALE: Record<Idioma, string> = { es: "es-ES", ca: "ca-ES", en: "en-GB" };

/** La ruta de un cargo: la pantalla de «qué hacemos con este pago». */
function rutaCargo(id: string, chargeId: string): string {
  return `/casa/${encodeURIComponent(id)}/cargo/${encodeURIComponent(chargeId)}`;
}

/** La ruta de «¿de dónde ha salido el dinero?». */
function rutaOrigen(id: string, chargeId: string): string {
  return `${rutaCargo(id, chargeId)}/pagar/origen`;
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
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="que-hacemos"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="que-hacemos">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }
  const cargo = carga.datos;

  // El cargo ya está resuelto (pagado o no se paga): no hay nada que decidir
  // con él (lo pagado no se deshace, lo dice el núcleo).
  if (cargo.status !== "planned") {
    return (
      <Ventana barra={barra} centrado pantalla="que-hacemos">
        <div className="vacio">
          <DistintivoEstado estado={cargo.status === "paid" ? "pagado" : "noSePaga"} />
        </div>
      </Ventana>
    );
  }

  return (
    <Ventana barra={barra} pantalla="que-hacemos">
      <p className="t-cuerpo t-cuerpo-fuerte" style={{ margin: 0 }}>
        {t("pago.previsto", { importe: euros(cargo.amountCents) })}
      </p>

      <ul className="lista" aria-label={t("pago.titulo")}>
        <li>
          <Fila
            titulo={t("pago.pagado")}
            detalle={t("pago.pagado.detalle")}
            a={rutaOrigen(id, chargeId)}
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
