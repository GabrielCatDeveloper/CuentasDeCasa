// La pestaña «Pagos»: el mes de la casa actual —lo previsto, lo pagado y lo
// que falta— con los cargos del mes en tres secciones: por pagar, pagado y no
// se paga.
import { type Charge, type ExpensePayment, type Month, addMonths, parsePeriod, periodOf } from "@core";
import { type ReactNode, useId, useState } from "react";
import { useCarga } from "../carga.ts";
import { type Idioma, useT } from "../i18n/index.tsx";
import { Enlace, ir } from "../rutas.tsx";
import { useAbierta } from "../sesion.tsx";
import {
  BarraPrincipal,
  Boton,
  BotonEnlace,
  DistintivoEstado,
  FilaGasto,
  TarjetaImporte,
  Ventana,
} from "../ui/componentes.tsx";
import { IconoCheck, IconoChevron, IconoPendiente } from "../ui/iconos.tsx";
import { casaActual } from "./casas.tsx";
import { Cargando, ErrorDeCarga } from "./estados.tsx";

/** El `locale` de cada idioma: el mismo que usa el `Intl` de la app. */
const LOCALE: Record<Idioma, string> = { es: "es-ES", ca: "ca-ES", en: "en-GB" };

/** Lo que se pide al núcleo para pintar el mes. */
interface DatosDelMes {
  /** Los cargos del mes. */
  cargos: Charge[];
  /** Las cifras del mes: lo previsto, lo pagado y lo que falta. */
  resumen: Month;
  /** Los pagos de la casa: dicen si lo pagado salió del bote. */
  pagos: ExpensePayment[];
}

/**
 * «Este mes»: lo previsto, lo pagado y lo que falta, con los cargos del mes en
 * tres secciones (por pagar, pagado y no se paga).
 */
export function EsteMes() {
  const { cliente } = useAbierta();
  const { t, euros, idioma } = useT();
  // La casa de la que se ve el mes: la que está abierta. Sin `id` se mira en
  // cada render, así la pantalla se entera si la casa abierta cambia.
  const casaId = casaActual();
  // El mes que se ve: el de ahora, y el que se elige con las dos flechas.
  // El mes en curso: el de la **hora buena** (la del servidor), no el del reloj
  // del dispositivo (que puede estar muy mal).
  const [mes, setMes] = useState(periodOf(new Date(cliente.reloj.now())));
  const [carga, recargar] = useCarga<DatosDelMes | null>(async () => {
    // Sin casa no hay nada que pedirle al núcleo.
    if (casaId === null) return null;
    const [cargos, resumen, pagos] = await Promise.all([
      cliente.charges.list(casaId, { period: mes }),
      cliente.balances.month(casaId, mes),
      cliente.payments.list(casaId),
    ]);
    return { cargos, resumen, pagos };
  }, [cliente, casaId, mes]);

  const barra = <BarraPrincipal titulo={t("pestanas.pagos")} />;

  // Sin casa: el estado vacío de «Mis casas».
  if (casaId === null) {
    return <Ventana barra={barra} centrado pantalla="mes"><SinCasa /></Ventana>;
  }
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="mes"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="mes">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }
  const datos = carga.datos;
  if (datos === null) {
    return <Ventana barra={barra} centrado pantalla="mes"><SinCasa /></Ventana>;
  }

  const locale = LOCALE[idioma];
  const porPagar = datos.cargos.filter((cargo) => cargo.status === "planned");
  const pagados = datos.cargos.filter((cargo) => cargo.status === "paid");
  const noSePagan = datos.cargos.filter((cargo) => cargo.status === "skipped");

  /** El mes de al lado: el que se elige con las flechas. */
  function mover(n: number) {
    setMes((mesActual) => addMonths(mesActual, n) ?? mesActual);
  }

  return (
    <Ventana barra={barra} pantalla="mes">
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
        <CabeceraMes
          texto={textoDelMes(mes, locale)}
          anterior={t("mes.anterior")}
          siguiente={t("mes.siguiente")}
          onAnterior={() => mover(-1)}
          onSiguiente={() => mover(1)}
        />
        <div
          role="group"
          aria-label={t("mes.titulo")}
          /* Las tres cifras caben en una fila, pero con la letra grande no:
           * si no caben, cada una baja a otra fila (nunca se salen de ancho). */
          className="fila-reparto"
        >
          <TarjetaImporte
            etiqueta={t("mes.previsto")}
            importe={euros(datos.resumen.chargedCents)}
            tamano="pequeno"
          />
          <TarjetaImporte
            etiqueta={t("mes.pagado")}
            importe={euros(datos.resumen.paidCents)}
            tamano="pequeno"
          />
          <TarjetaImporte
            etiqueta={t("mes.falta")}
            importe={euros(datos.resumen.unpaidChargesCents)}
            tamano="pequeno"
          />
        </div>
        {porPagar.length > 0 && (
          <Seccion titulo={t("mes.porPagar")}>
            <ul className="lista">
              {porPagar.map((cargo) => (
                <li key={cargo.id}>
                  {/* La fila lleva al cargo: es como se llega a «qué hacemos con
                   * este pago». El enlace no se pinta (si no, el color y el
                   * subrayado los pondría el navegador): la fila se ve igual que
                   * las de los otros meses. */}
                  <Enlace
                    a={`/casa/${encodeURIComponent(casaId)}/cargo/${encodeURIComponent(cargo.id)}`}
                    style={{ display: "block", color: "inherit", textDecoration: "none" }}
                  >
                    <FilaGasto
                      titulo={cargo.name}
                      importe={euros(cargo.amountCents)}
                      estado={distintivoDe(cargo, datos.pagos, locale, t)}
                    />
                  </Enlace>
                </li>
              ))}
            </ul>
          </Seccion>
        )}
        {pagados.length > 0 && (
          <Seccion titulo={t("mes.pagado")}>
            <ul className="lista">
              {pagados.map((cargo) => (
                <li key={cargo.id}>
                  <FilaGasto
                    titulo={cargo.name}
                    importe={euros(cargo.amountCents)}
                    estado={distintivoDe(cargo, datos.pagos, locale, t)}
                  />
                </li>
              ))}
            </ul>
          </Seccion>
        )}
        {noSePagan.length > 0 && (
          <Seccion titulo={t("mes.noSePaga")}>
            <ul className="lista">
              {noSePagan.map((cargo) => (
                <li key={cargo.id}>
                  <FilaGasto
                    titulo={cargo.name}
                    importe={euros(cargo.amountCents)}
                    estado={distintivoDe(cargo, datos.pagos, locale, t)}
                  />
                </li>
              ))}
            </ul>
          </Seccion>
        )}
        {/* Las reservas del bote: lo que se aparta para los gastos grandes. */}
        <Boton ancho onClick={() => ir(`/casa/${encodeURIComponent(casaId)}/reservas`)}>
          {t("reservas.boton")}
        </Boton>
      </div>
    </Ventana>
  );
}

/** El estado vacío de «Mis casas»: sin casa no hay mes que enseñar. */
function SinCasa() {
  const { t } = useT();
  return (
    <div className="vacio">
      <h2 className="t-titulo-seccion">{t("casas.vacio.titulo")}</h2>
      <p className="t-cuerpo t-secundario">{t("casas.vacio.texto")}</p>
      <BotonEnlace a="/crear-casa" ancho>{t("casas.crear")}</BotonEnlace>
    </div>
  );
}

/** La cabecera del mes: el mes y las dos flechas para cambiarlo. */
function CabeceraMes(
  { texto, anterior, siguiente, onAnterior, onSiguiente }: {
    /** El mes, en minúscula y con el año. */
    texto: string;
    /** El nombre accesible de la flecha del mes anterior. */
    anterior: string;
    /** El nombre accesible de la flecha del mes siguiente. */
    siguiente: string;
    onAnterior: () => void;
    onSiguiente: () => void;
  },
) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "var(--space-2)",
      }}
    >
      <button
        type="button"
        className="barra-superior__accion"
        style={{ margin: 0, color: "var(--text-secondary)" }}
        aria-label={anterior}
        onClick={onAnterior}
      >
        {/* El chevron apunta a la derecha: para el mes anterior se gira. */}
        <span style={{ display: "flex", transform: "rotate(180deg)" }}><IconoChevron /></span>
      </button>
      <p className="t-cuerpo-fuerte" style={{ flex: 1, textAlign: "center", margin: 0 }}>{texto}</p>
      <button
        type="button"
        className="barra-superior__accion"
        style={{ margin: 0, color: "var(--text-secondary)" }}
        aria-label={siguiente}
        onClick={onSiguiente}
      >
        <IconoChevron />
      </button>
    </div>
  );
}

/** Una sección del mes: su título y lo que hay debajo. */
function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="t-titulo-seccion">{titulo}</h2>
      {children}
    </section>
  );
}

/**
 * El distintivo de un cargo: su icono y su texto.
 *
 * Los previstos y los aplazados no llevan el texto del estado genérico
 * («Previsto» no es «Pendiente»), así que su distintivo se pinta aquí, con el
 * mismo icono y el mismo color que los del prototipo.
 */
function DistintivoTexto(
  { clase, icono, texto }: { clase: string; icono: ReactNode; texto: string },
) {
  return (
    <span className={`distintivo distintivo--${clase}`}>
      {icono}
      {texto}
    </span>
  );
}

/**
 * El distintivo que lleva el cargo, según su estado.
 *
 * Lo pagado con el bote lo dice el pago que lo cubre: si tiene un pagador sin
 * persona (el bote), el dinero salió del bote.
 */
function distintivoDe(
  cargo: Charge,
  pagos: ExpensePayment[],
  locale: string,
  t: ReturnType<typeof useT>["t"],
): ReactNode {
  if (cargo.status === "skipped") return <DistintivoEstado estado="noSePaga" />;
  if (cargo.status === "paid") {
    const delBote = pagos.some((pago) =>
      pago.payers.some((pagador) => pagador.userId === null) &&
      pago.charges.some((cubierto) => cubierto.id === cargo.id)
    );
    if (delBote) {
      return <DistintivoTexto clase="pagado" icono={<IconoCheck />} texto={t("mes.pagado.conBote")} />;
    }
    return <DistintivoEstado estado="pagado" />;
  }
  // Previsto: si el cargo está aplazado, se dice a qué mes se aplazó.
  if (cargo.postponedTo !== null) {
    return (
      <DistintivoTexto
        clase="aplazado"
        icono={<IconoChevron />}
        texto={t("mes.aplazado", { mes: textoDelMes(cargo.postponedTo, locale) })}
      />
    );
  }
  return <DistintivoTexto clase="pendiente" icono={<IconoPendiente />} texto={t("mes.previsto.estado")} />;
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
