// «Gastos»: la lista de los gastos de la casa, con el filtro por **tipo**
// (Todos · Fijos · Variables · Puntuales), no por estado (la duda F1-D11).
//
// «Catálogo» es **la misma pantalla** (la duda F1-D12): lo único que cambia es
// que su ruta («/gastos») no lleva la casa, así que se pintan los gastos de la
// casa que hay en el dispositivo.
import { useEffect, useState } from "react";
import { Armazon } from "../armazon";
import { comandos, type ErrorDeDominio, type Gasto } from "../cliente";
import { useTextos } from "../i18n";
import { ir } from "../rutas";
import { AvisoError, Boton, Esqueleto, FilaCasa, Segmentado } from "../ui/componentes";
import { borradorVacio, guardarBorrador } from "./nuevo-gasto";

/// El tipo de gasto del filtro: el del catálogo.
type Tipo = "todos" | "fijos" | "variables" | "puntuales";

/// Las opciones del filtro, con la clave de su texto.
const TIPOS: { valor: Tipo; clave: string }[] = [
  { valor: "todos", clave: "gastos.filtro.todos" },
  { valor: "fijos", clave: "gastos.filtro.fijos" },
  { valor: "variables", clave: "gastos.filtro.variables" },
  { valor: "puntuales", clave: "gastos.filtro.puntuales" },
];

/**
 * El tipo de un gasto, sin el «Todos»: el que dice el catálogo.
 *
 * Un gasto de una sola vez (`frequency: "once"`) es **puntual**; los demás son
 * fijos o variables según su categoría. No se calcula nada: se mira lo que
 * devuelve el backend.
 */
function tipoDe(gasto: Gasto): "fijos" | "variables" | "puntuales" {
  if (gasto.frequency === "once") return "puntuales";
  return gasto.category === "variable" ? "variables" : "fijos";
}

/// El texto del tipo de un gasto (el del catálogo, en singular).
function textoDelTipo(
  tipo: "fijos" | "variables" | "puntuales",
  t: (clave: string) => string,
): string {
  if (tipo === "variables") return t("gastos.nuevo.tipo.variable");
  if (tipo === "puntuales") return t("gastos.nuevo.tipo.puntual");
  return t("gastos.nuevo.tipo.fijo");
}

/// La pantalla de los gastos de una casa.
///
/// Llama a `listar_gastos` y **pinta** lo que vuelve.
export function PantallaGastos(props: { casaId: string }): JSX.Element {
  const { casaId } = props;
  const { t } = useTextos();
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [gastos, setGastos] = useState<Gasto[] | null>(null);
  const [filtro, setFiltro] = useState<Tipo>("todos");

  function cargar(): void {
    setCargando(true);
    setError(null);
    comandos.listar_gastos(casaId)
      .then((losGastos) => {
        setGastos(losGastos);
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

  // La lista que llega vacía **es** el estado vacío: no hay dos estados.
  const lista = gastos ?? [];
  const vacio = gastos !== null && lista.length === 0;
  // Los gastos del filtro elegido: el tipo es del dato, no se calcula.
  const visibles = lista.filter((gasto) => filtro === "todos" || tipoDe(gasto) === filtro);
  // El filtro puede dejar la lista sin nada aunque **haya** gastos: eso no es el
  // estado vacío (el de la lista que llega vacía), es otro aviso. La lista no
  // se queda en blanco sin explicación.
  const sinCoincidencias = !vacio && visibles.length === 0;
  // En el estado vacío, el título de la barra es el del vacío.
  const titulo = vacio ? t("gastos.vacio.titulo") : t("gastos.titulo");

  /** Un gasto nuevo empieza con el borrador vacío. */
  function nuevoGasto(): void {
    guardarBorrador(borradorVacio());
    ir({ pantalla: "gastoNuevo", casaId });
  }

  return (
    <Armazon titulo={titulo}>
      {cargando ? (
        <>
          <p className="solo-lector" role="status" aria-live="polite">
            {t("comun.cargando")}
          </p>
          <Esqueleto filas={3} />
        </>
      ) : error !== null ? (
        <AvisoError mensaje={error} onReintentar={cargar} />
      ) : vacio ? (
        <>
          <div className="estado-vacio">
            <p className="estado-vacio__texto">{t("gastos.vacio.texto")}</p>
            <Boton texto={t("gastos.nuevo")} autoFoco onClick={nuevoGasto} />
          </div>
          <BotonNuevoGasto onNuevo={nuevoGasto} />
        </>
      ) : (
        <>
          {/* El filtro de tipo: el control segmentado del catálogo. */}
          <div role="group" aria-label={t("gastos.filtro")}>
            <Segmentado
              opciones={TIPOS.map((tipo) => ({ valor: tipo.valor, texto: t(tipo.clave) }))}
              valor={filtro}
              onChange={(valor) => setFiltro(valor as Tipo)}
            />
          </div>
          {sinCoincidencias ? (
            /* Hay gastos, pero ninguno del tipo elegido: no es el estado vacío,
               es otro aviso (y el filtro se ve). */
            <div className="estado-vacio">
              <p className="estado-vacio__texto">{t("gastos.filtro.sin")}</p>
            </div>
          ) : (
            <ul className="lista">
              {visibles.map((gasto) => (
                <li key={gasto.expense_id}>
                  <FilaCasa
                    titulo={gasto.name}
                    detalle={textoDelTipo(tipoDe(gasto), t)}
                    importe={gasto.amount.text}
                    avatar={false}
                    onClick={() =>
                      ir({ pantalla: "gasto", casaId, expenseId: gasto.expense_id })
                    }
                  />
                </li>
              ))}
            </ul>
          )}
          <BotonNuevoGasto onNuevo={nuevoGasto} autoFoco />
        </>
      )}
    </Armazon>
  );
}

/// El «+» flotante: el botón que abre el formulario de un gasto nuevo.
///
/// Es de la pantalla de gastos, no del armazón (la tarea F1.18 lo dejó así).
function BotonNuevoGasto(props: {
  onNuevo: () => void;
  autoFoco?: boolean;
}): JSX.Element {
  const { onNuevo, autoFoco = false } = props;
  const { t } = useTextos();
  return (
    <button
      type="button"
      className="boton-flotante"
      aria-label={t("gastos.nuevo")}
      autoFocus={autoFoco}
      onClick={onNuevo}
    >
      +
    </button>
  );
}

/// «Catálogo»: la misma pantalla que «Gastos», sin la casa en la ruta.
///
/// La ruta («/gastos») no lleva ninguna casa: se pide la lista de casas y se
/// pintan los gastos de la primera de ellas.
export function PantallaCatalogo(): JSX.Element {
  const { t } = useTextos();
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [casaId, setCasaId] = useState<string | null>(null);

  function cargar(): void {
    setCargando(true);
    setError(null);
    comandos.listar_casas()
      .then((casas) => {
        setCasaId(casas[0]?.house_id ?? null);
        setCargando(false);
      })
      .catch((e: ErrorDeDominio) => {
        setError(e.message);
        setCargando(false);
      });
  }

  useEffect(() => {
    cargar();
  }, []);

  if (cargando) {
    return (
      <Armazon titulo={t("gastos.titulo")}>
        <p className="solo-lector" role="status" aria-live="polite">
          {t("comun.cargando")}
        </p>
        <Esqueleto filas={3} />
      </Armazon>
    );
  }
  if (error !== null) {
    return (
      <Armazon titulo={t("gastos.titulo")}>
        <AvisoError mensaje={error} onReintentar={cargar} />
      </Armazon>
    );
  }
  if (casaId === null) {
    // Sin casas no hay gastos que enseñar: el estado vacío.
    return (
      <Armazon titulo={t("gastos.vacio.titulo")}>
        <div className="estado-vacio">
          <p className="estado-vacio__texto">{t("gastos.vacio.texto")}</p>
        </div>
      </Armazon>
    );
  }
  return <PantallaGastos casaId={casaId} />;
}
