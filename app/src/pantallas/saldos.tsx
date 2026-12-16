// Los saldos de la casa: el saldo de cada persona de la casa, el de quien
// mira la pantalla y el detalle de una persona (de dónde sale su saldo).
//
// Los saldos los dice el núcleo (`balances.house` y `balances.person`): aquí no
// se suma ni se calcula ni un céntimo. La interfaz solo los enseña, con el
// signo delante (como en el prototipo: el que está a favor lleva «+»).
import { parsePeriod } from "@core";
import { useCarga } from "../carga.ts";
import { type Idioma, type Traductor, useT } from "../i18n/index.tsx";
import { useAbierta } from "../sesion.tsx";
import {
  BarraConVolver,
  Fila,
  FilaSaldo,
  TarjetaImporte,
  Ventana,
} from "../ui/componentes.tsx";
import { Cargando, ErrorDeCarga } from "./estados.tsx";
import { nombreDeResponsable } from "./gasto.tsx";

/** El `locale` de cada idioma: el mismo que usa el `Intl` de la app. */
const LOCALE: Record<Idioma, string> = { es: "es-ES", ca: "ca-ES", en: "en-GB" };

/**
 * El saldo con su signo.
 *
 * El núcleo dice positivo = debe y negativo = está a favor; la interfaz lo
 * enseña al revés (como el prototipo): el que está a favor lleva «+» y el
 * que debe el signo menos (U+2212, no un guion). El signo va pegado al
 * importe.
 */
function saldoConSigno(centimos: number, euros: Traductor["euros"]): string {
  if (centimos < 0) return `+${euros(-centimos)}`;
  if (centimos > 0) return `−${euros(centimos)}`;
  return euros(0);
}

/**
 * «Saldos»: el saldo de cada persona de la casa y el de quien mira.
 *
 * Con «cada uno ve solo lo suyo» el núcleo da solo las líneas que puede ver
 * quien mira: aquí no se calcula nada con lo de los demás.
 */
export function Saldos({ id }: { id: string }) {
  const { cliente, cuenta } = useAbierta();
  const { t, euros } = useT();
  const [carga, recargar] = useCarga(async () => {
    // Los saldos de la casa y sus miembros: los saldos los dice el núcleo y
    // los nombres, la lista de miembros.
    const [saldo, miembros] = await Promise.all([
      cliente.balances.house(id),
      cliente.members.list(id),
    ]);
    return { saldo, miembros };
  }, [cliente, id]);

  const barra = (
    <BarraConVolver
      titulo={t("saldos.titulo")}
      atras={`/casa/${encodeURIComponent(id)}`}
    />
  );
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="saldos"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="saldos">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }
  const { saldo, miembros } = carga.datos;
  // El saldo de quien mira: el de la tarjeta de arriba.
  const mio = saldo.people.find((persona) => persona.userId === cuenta.person.personId);
  const mioCents = mio?.balanceCents ?? 0;
  /**
   * El nombre de una persona: el de su línea de saldo y, si no lo hay, el de
   * la lista de miembros (y, si tampoco, «Sin nombre»).
   */
  const nombreDe = (persona: { userId: string; name: string }): string => {
    if (persona.name.trim() !== "") return persona.name;
    const miembro = miembros.find((m) => m.userId === persona.userId);
    if (miembro !== undefined && miembro.name.trim() !== "") return miembro.name;
    return t("comun.sinNombre");
  };

  return (
    <Ventana barra={barra} pantalla="saldos">
      {/* La tarjeta de tu saldo: el tono va con el signo (a favor o neutro),
          nunca el de debe: el saldo de la casa no es un error. */}
      <TarjetaImporte
        etiqueta={t("saldos.tuSaldo")}
        importe={saldoConSigno(mioCents, euros)}
        apoyo={mioCents < 0 ? t("saldos.aFavor") : undefined}
        tono={mioCents < 0 ? "aFavor" : "neutro"}
      />
      {/* Las filas de las personas: en el orden del núcleo (sin reordenarlas).
          Cada fila lleva al saldo de esa persona: de ahí se ve de dónde sale. */}
      <ul className="lista">
        {saldo.people.map((persona) => (
          <li key={persona.userId}>
            <FilaSaldo
              nombre={nombreDe(persona)}
              saldo={saldoConSigno(persona.balanceCents, euros)}
              detalle={persona.userId === cuenta.person.personId ? t("saldos.tu") : undefined}
              a={`/casa/${encodeURIComponent(id)}/saldo/${encodeURIComponent(persona.userId)}`}
            />
          </li>
        ))}
      </ul>
      {/* Qué es esto: el texto pequeño del prototipo. */}
      <p className="t-pequeno t-secundario" style={{ margin: 0 }}>{t("saldos.explicacion")}</p>
    </Ventana>
  );
}

/**
 * «Saldo de una persona»: de dónde sale el saldo de una persona de la casa.
 *
 * Lo que ha puesto (sus aportaciones al bote) y su parte de lo pagado (sus
 * partes de los cargos pagados): los dos listados los dice el núcleo, en su
 * orden. Aquí no se suma ni se calcula nada.
 */
export function SaldoDeUnaPersona({ id, userId }: { id: string; userId: string }) {
  const { cliente, cuenta } = useAbierta();
  const { t, euros, idioma } = useT();
  const [carga, recargar] = useCarga(async () => {
    // El detalle del saldo de esa persona: su línea y sus tres listas.
    const detalle = await cliente.balances.person(id, userId);
    // Quien nunca estuvo en la casa no tiene detalle: no hay saldo que enseñar.
    if (detalle === null) throw new Error("no está");
    return detalle;
  }, [cliente, id, userId]);

  // El título de la ventana: el nombre de la persona (en local, el de quien
  // mira lo sé yo, como en «Miembros»).
  const nombre = carga.estado === "lista"
    ? nombreDeResponsable(carga.datos, cuenta.person.personId, cuenta, t)
    : "";
  const barra = (
    <BarraConVolver
      titulo={nombre || t("comun.cargando")}
      atras={`/casa/${encodeURIComponent(id)}/saldos`}
    />
  );
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="saldo"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="saldo">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }
  const detalle = carga.datos;
  const locale = LOCALE[idioma];

  return (
    <Ventana barra={barra} pantalla="saldo">
      {/* La tarjeta del saldo: sin etiqueta (el importe ya lleva el signo) y sin
          apoyo. El tono va con el signo (a favor o neutro), nunca el de debe:
          el saldo de la casa no es un error. */}
      <TarjetaImporte
        etiqueta=""
        importe={saldoConSigno(detalle.balanceCents, euros)}
        tono={detalle.balanceCents < 0 ? "aFavor" : "neutro"}
      />

      {/* Lo que ha puesto: sus aportaciones al bote, en el orden del núcleo. */}
      <h2 className="t-titulo-seccion">{t("saldo.haPuesto")}</h2>
      <ul className="lista">
        {detalle.contributions.map((aportacion) => (
          <li key={aportacion.id}>
            <Fila
              // La aportación siempre va al bote: por eso el título no dice
              // más (la fecha dice cuándo se puso).
              titulo={t("saldo.bote")}
              detalle={textoDeFecha(aportacion.createdAt, locale)}
              derecha={<span className="t-cuerpo-fuerte">{euros(aportacion.amountCents)}</span>}
            />
          </li>
        ))}
      </ul>

      {/* Su parte de lo pagado: las partes de sus cargos pagados (las que el
          núcleo da ya son las pagadas), en el orden del núcleo. */}
      <h2 className="t-titulo-seccion">{t("saldo.suParte")}</h2>
      <ul className="lista">
        {detalle.shares.map((parte) => (
          <li key={parte.chargeId}>
            <Fila
              titulo={parte.name}
              detalle={textoDelMes(parte.period, locale)}
              derecha={<span className="t-cuerpo-fuerte">{euros(parte.amountCents)}</span>}
            />
          </li>
        ))}
      </ul>
    </Ventana>
  );
}

/**
 * La fecha de una aportación: «1 de diciembre» (con el año si no es este año).
 *
 * El año solo sale cuando no es el de ahora: si es de este año, el mes ya lo
 * dice y el texto se queda corto.
 */
function textoDeFecha(creada: string, locale: string): string {
  const fecha = new Date(creada);
  const opciones: Intl.DateTimeFormatOptions = { day: "numeric", month: "long" };
  if (fecha.getFullYear() !== new Date().getFullYear()) opciones.year = "numeric";
  return new Intl.DateTimeFormat(locale, opciones).format(fecha);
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
