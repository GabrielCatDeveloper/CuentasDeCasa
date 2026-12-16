// Los saldos de la casa: el saldo de cada persona de la casa y el de quien
// mira la pantalla.
//
// Los saldos los dice el núcleo (`balances.house`): aquí no se suma ni se
// calcula ni un céntimo. La interfaz solo los enseña, con el signo delante
// (como en el prototipo: el que está a favor lleva «+»).
import { useCarga } from "../carga.ts";
import { type Traductor, useT } from "../i18n/index.tsx";
import { useAbierta } from "../sesion.tsx";
import {
  BarraConVolver,
  FilaSaldo,
  TarjetaImporte,
  Ventana,
} from "../ui/componentes.tsx";
import { Cargando, ErrorDeCarga } from "./estados.tsx";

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
      {/* Las filas de las personas: en el orden del núcleo (sin reordenarlas). */}
      <ul className="lista">
        {saldo.people.map((persona) => (
          <li key={persona.userId}>
            <FilaSaldo
              nombre={nombreDe(persona)}
              saldo={saldoConSigno(persona.balanceCents, euros)}
              detalle={persona.userId === cuenta.person.personId ? t("saldos.tu") : undefined}
            />
          </li>
        ))}
      </ul>
      {/* Qué es esto: el texto pequeño del prototipo. */}
      <p className="t-pequeno t-secundario" style={{ margin: 0 }}>{t("saldos.explicacion")}</p>
    </Ventana>
  );
}
