// «Casa»: el inicio de la casa.
//
// La cabecera dice lo previsto del mes (el `total` de `reparto_del_mes`, que
// lo calcula el backend) y debajo van las dos filas de F1: la de sus personas
// y la del mes. La fila de las personas enseña los **nombres**, no cuántas hay
// (F1-D22).
import { useEffect, useState } from "react";
import { Armazon } from "../armazon";
import {
  comandos,
  type Casa,
  type ErrorDeDominio,
  type Miembro,
  type RepartoDelMes,
} from "../cliente";
import { textoDelPeriodo, useTextos } from "../i18n";
import { ir } from "../rutas";
import { AvisoError, Esqueleto, FilaCasa } from "../ui/componentes";

/**
 * El mes actual, en el formato del periodo (`YYYY-MM`).
 *
 * `reparto_del_mes` pide el periodo: es el mes en el que está la persona. No
 * es una cuenta ni una regla del dominio: es la fecha de hoy. La pantalla de
 * «Este mes» (de la fase siguiente) es la que **pregunta** el periodo; estas
 * pantallas no lo necesitan.
 */
function periodoActual(): string {
  const hoy = new Date();
  const mes = `${hoy.getMonth() + 1}`.padStart(2, "0");
  return `${hoy.getFullYear()}-${mes}`;
}

/// La pantalla de la casa.
///
/// Llama a `obtener_casa`, `listar_miembros`, `listar_gastos` y
/// `reparto_del_mes`, y **pinta** lo que vuelve.
export function PantallaCasa(props: { casaId: string }): JSX.Element {
  const { casaId } = props;
  const { t, idioma } = useTextos();
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [casa, setCasa] = useState<Casa | null>(null);
  const [miembros, setMiembros] = useState<Miembro[] | null>(null);
  const [reparto, setReparto] = useState<RepartoDelMes | null>(null);

  function cargar(): void {
    setCargando(true);
    setError(null);
    Promise.all([
      comandos.obtener_casa(casaId),
      comandos.listar_miembros(casaId),
      // Los gastos de la casa se piden también: en F1 esta pantalla no los
      // enseña (son de la fase siguiente), pero el comando es suyo (§2).
      comandos.listar_gastos(casaId),
      comandos.reparto_del_mes(casaId, periodoActual()),
    ])
      .then(([laCasa, losMiembros, , elReparto]) => {
        setCasa(laCasa);
        setMiembros(losMiembros);
        setReparto(elReparto);
        setCargando(false);
      })
      .catch((e: ErrorDeDominio) => {
        setError(e.message);
        setCargando(false);
      });
  }

  useEffect(() => {
    cargar();
  }, [casaId]);

  // Los nombres de las personas de la casa (no cuántas hay: la duda F1-D22).
  const nombres = (miembros ?? []).map((m) => m.name).join(" · ");
  // Lo previsto del mes: la cifra **pintada** por el backend.
  const previsto = reparto?.total ?? null;
  // El mes del reparto: el texto sale del catálogo, no de la pantalla.
  const mes = textoDelPeriodo(idioma, reparto?.period);

  return (
    <Armazon titulo={casa?.name}>
      {cargando ? (
        <>
          <p className="solo-lector" role="status" aria-live="polite">
            {t("comun.cargando")}
          </p>
          {/* El esqueleto de la cabecera y el de las filas. */}
          <div className="tarjeta-importe" aria-hidden="true">
            <span className="esq esq--linea" />
            <span className="esq esq--importe" />
          </div>
          <Esqueleto filas={3} />
        </>
      ) : error !== null ? (
        <AvisoError mensaje={error} onReintentar={cargar} />
      ) : previsto === null ? (
        /* El vacío **sustituye todo el contenido**: solo está el texto del
           vacío (el marco «Pantalla · Casa · Vacío» del prototipo). */
        <div className="estado-vacio">
          <p className="estado-vacio__texto">{t("casa.vacio.texto")}</p>
        </div>
      ) : (
        <>
          <section className="tarjeta-importe">
            <span className="tarjeta-importe__etiqueta">{t("mes.previsto")}</span>
            <span className="tarjeta-importe__importe">{previsto.text}</span>
            {mes !== "" ? <span className="tarjeta-importe__apoyo">{mes}</span> : null}
          </section>
          <FilaCasa
            titulo={t("casa.miembros")}
            detalle={nombres}
            avatar={false}
            autoFoco
            onClick={() => ir({ pantalla: "miembros", casaId })}
          />
          <FilaCasa
            titulo={t("casa.esteMes")}
            detalle={t("casa.esteMes.detalle", { importe: previsto.text })}
            avatar={false}
            onClick={() => ir({ pantalla: "pagos" })}
          />
        </>
      )}
    </Armazon>
  );
}
