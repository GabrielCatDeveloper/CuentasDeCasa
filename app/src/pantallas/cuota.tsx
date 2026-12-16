// La cuota del mes: lo que le toca poner a quien mira, con el desglose de los
// cargos del mes, y qué hacer con el dinero que sobra en el bote.
//
// Son las dos primeras pantallas del recorrido «11 · Lo que te toca y los
// saldos»: «Tu cuota» y «Lo que me sobre». Las cifras las dice el núcleo
// (`quota.get`): aquí no se suma ni se reparte ni un céntimo.
import { type SurplusMode } from "@core";
import { useState } from "react";
import { useCarga } from "../carga.ts";
import { useT } from "../i18n/index.tsx";
import { ir } from "../rutas.tsx";
import { useAbierta } from "../sesion.tsx";
import {
  Aviso,
  BarraConVolver,
  BarraPrincipal,
  BotonEnlace,
  FilaGasto,
  Opcion,
  TarjetaImporte,
  Ventana,
  VentanaFormulario,
} from "../ui/componentes.tsx";
import { Cargando, ErrorDeCarga } from "./estados.tsx";

/** La ruta de «Tu cuota» de una casa. */
function rutaCuota(id: string): string {
  return `/casa/${encodeURIComponent(id)}/cuota`;
}

/** La ruta de «Lo que me sobre». */
function rutaSobre(id: string): string {
  return `${rutaCuota(id)}/sobre`;
}

/**
 * La ruta de «Poner dinero».
 *
 * La pantalla es de otra subtarea (UI3.3): la ruta ya se crea aquí, aunque la
 * pantalla todavía no exista.
 */
function rutaPonerDinero(id: string): string {
  return `/casa/${encodeURIComponent(id)}/poner-dinero`;
}

/**
 * «Tu cuota»: lo que le toca poner este mes a quien mira.
 *
 * La cuota entera la dice el núcleo (lo previsto, lo pagado y lo que ya
 * tenía a favor); aquí solo se enseña, con el desglose de los cargos del mes:
 * una fila por cargo, con la parte que le toca a quien mira.
 */
export function TuCuota({ id }: { id: string }) {
  const { cliente, cuenta } = useAbierta();
  const { t, euros } = useT();
  const [carga, recargar] = useCarga(async () => {
    const [casa, cuota] = await Promise.all([
      cliente.houses.get(id),
      // La cuota del mes en curso (sin periodo, el núcleo usa el de ahora).
      cliente.quota.get(id),
    ]);
    // Los cargos de ese mes: los que la cuota desglosa.
    const cargos = await cliente.charges.list(id, { period: cuota.period });
    return { casa, cuota, cargos };
  }, [cliente, id]);

  // El título de la barra es el nombre de la casa; hasta que se sabe, la
  // barra dice cómo se llama la pantalla.
  const titulo = carga.estado === "lista" ? carga.datos.casa.name : t("cuota.titulo");
  const barra = <BarraPrincipal titulo={titulo} />;

  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="cuota"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="cuota">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }
  const { cuota, cargos } = carga.datos;
  // La línea de quien mira: la cuota es de cada persona de la casa.
  const mia = cuota.people.find((persona) => persona.userId === cuenta.person.personId);
  if (mia === undefined) {
    // No debería pasar (quien mira es de la casa): si no, no hay cuota que
    // enseñar y se dice con el aviso de error.
    return (
      <Ventana barra={barra} pantalla="cuota">
        <ErrorDeCarga error={new Error("sin cuota para quien mira")} onReintentar={recargar} />
      </Ventana>
    );
  }

  return (
    <Ventana barra={barra} pantalla="cuota">
      {/* La cuota no es una deuda: lo que no se ha pagado no ha pasado, así que
          la tarjeta va en tono neutro (el rojo es para lo que de verdad se
          debe). */}
      <TarjetaImporte
        etiqueta={t("cuota.tarjeta")}
        importe={euros(mia.dueCents)}
        apoyo={mia.creditCents > 0
          ? t("cuota.descontado", { importe: euros(mia.creditCents) })
          : undefined}
      />
      {/* Los cargos del mes, en el orden en que los da el núcleo. */}
      <ul className="lista">
        {cargos.map((cargo) => {
          // La parte del cargo que le toca a quien mira (la dice el núcleo).
          const parte = cargo.shares.find((s) => s.userId === mia.userId);
          // Si no tiene parte, el importe es una raya y el detalle dice por qué.
          let detalle: string | undefined = undefined;
          let importe = "—";
          if (parte !== undefined) {
            importe = euros(parte.amountCents);
          } else if (cargo.shares.length > 0) {
            // El cargo tiene partes, pero no la suya: no es responsable de él.
            detalle = t("cuota.noResponsable");
          } else {
            // El cargo no tiene ninguna parte: lo va apartando el bote.
            detalle = t("cuota.apartandoBote");
          }
          return (
            <li key={cargo.id}>
              <FilaGasto titulo={cargo.name} detalle={detalle} importe={importe} />
            </li>
          );
        })}
      </ul>
      <div className="fila-reparto">
        <BotonEnlace a={rutaPonerDinero(id)} tipo="primario" ancho>
          {t("cuota.ponerDinero")}
        </BotonEnlace>
        <BotonEnlace a={rutaSobre(id)} tipo="fantasma" ancho>
          {t("cuota.sobre")}
        </BotonEnlace>
      </div>
    </Ventana>
  );
}

/**
 * «Lo que me sobre»: qué hacer con el dinero que sobra en el bote.
 *
 * El modo de excedente es de cada persona (lo elige ella): se guarda con
 * `members.setSurplus` y es una preferencia, no algo que se cree.
 */
export function LoQueMeSobre({ id }: { id: string }) {
  const { cliente, cuenta } = useAbierta();
  const { t, error: textoDeError } = useT();
  const [carga, recargar] = useCarga(async () => {
    // Los miembros de la casa: de aquí sale el modo de excedente de quien mira.
    const miembros = await cliente.members.list(id);
    const mio = miembros.find((miembro) => miembro.userId === cuenta.person.personId);
    // Si no está en la lista, el modo es el de por defecto.
    return { modo: mio?.surplus ?? "carry" };
  }, [cliente, id, cuenta.person.personId]);
  // Lo que se ha elegido en la pantalla; si no se ha elegido nada, el modo que
  // dice el núcleo.
  const [elegido, setElegido] = useState<SurplusMode | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);

  const modo: SurplusMode = elegido ?? (carga.estado === "lista" ? carga.datos.modo : "carry");
  const barra = <BarraConVolver titulo={t("cuota.sobre")} atras={rutaCuota(id)} />;

  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="sobre"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="sobre">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }

  async function guardar() {
    setOcupado(true);
    setErrorGuardado(null);
    try {
      await cliente.members.setSurplus(id, modo);
      // Guardado: se vuelve a «Tu cuota», que es de donde se vino.
      ir(rutaCuota(id));
    } catch (e) {
      setErrorGuardado(textoDeError(e));
      setOcupado(false);
    }
  }

  return (
    <VentanaFormulario
      titulo={t("cuota.sobre")}
      atras={rutaCuota(id)}
      onGuardar={() => void guardar()}
      ocupado={ocupado}
      pantalla="sobre"
    >
      <p className="t-cuerpo">{t("cuota.sobre.explicacion")}</p>
      {/* Las dos opciones: la marcada es la del modo de quien mira. */}
      <Opcion
        marcada={modo === "carry"}
        onCambio={() => setElegido("carry")}
        etiqueta={t("cuota.sobre.descontarlo")}
      >
        {t("cuota.sobre.descontarlo")}
      </Opcion>
      <Opcion
        marcada={modo === "refund"}
        onCambio={() => setElegido("refund")}
        etiqueta={t("cuota.sobre.devolverlo")}
      >
        {t("cuota.sobre.devolverlo")}
      </Opcion>
      {errorGuardado && <Aviso>{errorGuardado}</Aviso>}
    </VentanaFormulario>
  );
}
