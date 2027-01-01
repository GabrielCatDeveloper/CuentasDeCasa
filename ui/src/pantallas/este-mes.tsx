// «Este mes»: lo que le toca a cada persona este mes, con el desglose por
// concepto.
//
// El mes **lo elige la persona** (duda F1-D32): hay un selector de mes (el
// mismo control que «Desde») y los botones «Mes anterior» y «Mes siguiente».
// La pantalla **no decide** si hay mes siguiente.
//
// La cabecera tiene **una sola cifra**: el previsto, que trae el backend ya
// calculado (el `total` de `reparto_del_mes`). «Pagado» y «Falta» no se
// pintan: no hay pagos ni cuota.
import { useEffect, useState } from "react";
import { Armazon } from "../armazon";
import { comandos, type ErrorDeDominio, type RepartoDelMes } from "../cliente";
import { textoDelPeriodo, useTextos } from "../i18n";
import { AvisoError, Boton, Esqueleto } from "../ui/componentes";

/**
 * El mes actual, en el formato del periodo (`YYYY-MM`).
 *
 * `reparto_del_mes` pide el periodo: es el mes en el que se mira. No es una
 * cuenta ni una regla del dominio: es la fecha de hoy.
 */
function periodoActual(): string {
  const hoy = new Date();
  const mes = `${hoy.getMonth() + 1}`.padStart(2, "0");
  return `${hoy.getFullYear()}-${mes}`;
}

/// El mes anterior de un periodo (`YYYY-MM`).
function mesAnterior(periodo: string): string {
  const [anio, mes] = periodo.split("-");
  const numero = Number(mes);
  if (numero <= 1) return `${Number(anio) - 1}-12`;
  return `${anio}-${String(numero - 1).padStart(2, "0")}`;
}

/// El mes siguiente de un periodo (`YYYY-MM`).
function mesSiguiente(periodo: string): string {
  const [anio, mes] = periodo.split("-");
  const numero = Number(mes);
  if (numero >= 12) return `${Number(anio) + 1}-01`;
  return `${anio}-${String(numero + 1).padStart(2, "0")}`;
}

/// La pantalla de «Este mes».
///
/// Llama a `reparto_del_mes` y **pinta** lo que vuelve.
export function PantallaEsteMes(): JSX.Element {
  const { t, idioma } = useTextos();
  const [casaId, setCasaId] = useState<string | null>(null);
  // El aparato no tiene ninguna casa: no hay mes que repartir. No es un error:
  // es el estado vacío, y no se apaga con ninguna llamada.
  const [sinCasa, setSinCasa] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [periodo, setPeriodo] = useState(periodoActual());
  const [reparto, setReparto] = useState<RepartoDelMes | null>(null);
  // El contador que hace que el aviso de error pueda volver a pedir los datos.
  const [recarga, setRecarga] = useState(0);

  /**
   * La casa del mes.
   *
   * La ruta («/pagos») no lleva casa: se pide la lista de casas y se usa la
   * primera, que es la que la app tiene. El «Reintentar» del aviso de error
   * vuelve a pedirla (por si lo que falló fue justo esto).
   */
  useEffect(() => {
    setCargando(true);
    setError(null);
    comandos.listar_casas()
      .then((casas) => {
        const laCasa = casas[0]?.house_id ?? null;
        setCasaId(laCasa);
        setSinCasa(laCasa === null);
        // Sin casa no hay mes que repartir: el estado vacío, no el esqueleto
        // para siempre.
        if (laCasa === null) setCargando(false);
      })
      .catch((e: ErrorDeDominio) => {
        setError(e.message);
        setCargando(false);
      });
  }, [recarga]);

  /**
   * Cambia el mes que se está mirando.
   *
   * Lo que se ve es **siempre** lo del mes elegido: el reparto del anterior se
   * va en el mismo momento (y el esqueleto tapa el hueco), así que no se ve el
   * mes viejo mientras llega el nuevo.
   */
  function cambiaPeriodo(nuevo: string): void {
    setPeriodo(nuevo);
    setReparto(null);
    // Sin casa no hay mes que repartir: la pantalla se queda en su estado
    // vacío. (El esqueleto no se pone: no hay llamada que lo apague, y se
    // quedaría para siempre.)
    if (!sinCasa) setCargando(true);
  }

  // El reparto del mes elegido.
  useEffect(() => {
    // Sin casa no hay reparto que pedir: la pantalla se queda en su estado
    // vacío (lo apaga la pantalla, no esta llamada).
    if (casaId === null) return;
    setCargando(true);
    setError(null);
    // Lo que se ve es **siempre** lo del periodo elegido: al pedir otro mes, el
    // reparto del anterior se va (y no se queda debajo del aviso de error).
    setReparto(null);
    comandos.reparto_del_mes(casaId, periodo)
      .then((elReparto) => {
        setReparto(elReparto);
        setCargando(false);
      })
      .catch((e: ErrorDeDominio) => {
        setError(e.message);
        setCargando(false);
      });
  }, [casaId, periodo, recarga]);

  // El vacío lo decide el **backend**: sin cargos no hay total (y la lista de
  // personas llega vacía). La cabecera y el vacío nunca se contradicen: sin
  // total, la cabecera no lleva cifra.
  const vacio = reparto === null || (reparto.total ?? null) === null;
  // Lo previsto: la cifra **pintada** por el backend.
  const previsto = reparto?.total ?? null;

  return (
    <Armazon titulo={t("mes.titulo")}>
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
        <AvisoError mensaje={error} onReintentar={() => setRecarga((r) => r + 1)} />
      ) : (
        <>
          {/* La cabecera: el mes que se está mirando y lo previsto. */}
          <section className="tarjeta-importe">
            <label className="t-etiqueta" htmlFor="mes">
              {textoDelPeriodo(idioma, reparto?.period ?? periodo)}
            </label>
            <input
              id="mes"
              className="campo__entrada"
              type="month"
              value={periodo}
              onChange={(e) => cambiaPeriodo(e.target.value)}
            />
            {previsto !== null ? (
              <>
                <span className="tarjeta-importe__importe">{previsto.text}</span>
                <span className="tarjeta-importe__etiqueta">{t("mes.previsto")}</span>
              </>
            ) : null}
            <div className="fila-reparto">
              <Boton
                texto={t("mes.mesAnterior")}
                variante="texto"
                onClick={() => cambiaPeriodo(mesAnterior(periodo))}
              />
              <Boton
                texto={t("mes.mesSiguiente")}
                variante="texto"
                onClick={() => cambiaPeriodo(mesSiguiente(periodo))}
              />
            </div>
          </section>
          {vacio ? (
            <div className="estado-vacio">
              <p className="estado-vacio__texto">{t("mes.vacio.texto")}</p>
            </div>
          ) : (
            <ul className="lista">
              {(reparto?.personas ?? []).map((persona, i) => (
                <li key={persona.person_id}>
                  <div
                    className="fila-persona"
                    tabIndex={i === 0 ? -1 : undefined}
                    autoFocus={i === 0}
                  >
                    <span className="avatar" aria-hidden="true">
                      {persona.name.trim().charAt(0).toUpperCase()}
                    </span>
                    <span className="fila-persona__texto">
                      <span className="fila-persona__nombre">{persona.name}</span>
                      {persona.conceptos.map((concepto) => (
                        <span className="fila-persona__estado" key={concepto.expense_id}>
                          {concepto.name} · {concepto.amount.text}
                        </span>
                      ))}
                    </span>
                    <span className="fila-persona__derecha">
                      <span className="fila-mes__importe">{persona.total.text}</span>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Armazon>
  );
}
