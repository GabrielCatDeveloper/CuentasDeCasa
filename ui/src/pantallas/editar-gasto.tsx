// «Editar gasto»: el formulario para cambiar un gasto del catálogo.
//
// El formulario lleva los datos del gasto (a diferencia del de «Nuevo gasto»,
// que va vacío) y el aviso de lo que va a cambiar («Lo previsto, desde {mes},
// pasa a {importe}»). El botón de guardar es `comun.guardar` (la duda
// F1-D24).
import { useEffect, useState } from "react";
import { Armazon } from "../armazon";
import {
  comandos,
  type AccionDisponible,
  type Cargo,
  type ErrorDeDominio,
  type Gasto,
  type NuevoGasto,
} from "../cliente";
import { textoDelPeriodo, useTextos } from "../i18n";
import { ir } from "../rutas";
import { AvisoError, Boton, Campo } from "../ui/componentes";

/// Las frecuencias con las que se puede repetir un gasto.
const FRECUENCIAS = ["monthly", "bimonthly", "quarterly", "semiannual", "yearly"];

/**
 * Los campos del backend con los de esta pantalla.
 *
 * El backend señala el campo del dominio (`name`, `amount`, `startPeriod`);
 * aquí esos campos tienen otro nombre.
 */
const CAMPOS: Record<string, string> = {
  name: "nombre",
  amount: "importe",
  startPeriod: "mes",
  frequency: "frecuencia",
};

/// Los errores de un formulario, campo por campo: el `message` del backend,
/// **literal**, en el campo que lo provocó.
function erroresDeCampos(e: ErrorDeDominio): Record<string, string> {
  const porCampo: Record<string, string> = {};
  for (const campo of e.campos ?? []) {
    const nombre = CAMPOS[campo.campo];
    if (nombre !== undefined) porCampo[nombre] = campo.mensaje;
  }
  return porCampo;
}

/// La pantalla de «Editar gasto».
///
/// Llama a `obtener_gasto`, `listar_cargos` y `actualizar_gasto`, y **pinta**
/// lo que vuelven.
export function PantallaEditarGasto(props: { casaId: string; expenseId: string }): JSX.Element {
  const { casaId, expenseId } = props;
  const { t, idioma } = useTextos();
  const [cargando, setCargando] = useState(true);
  const [errorLectura, setErrorLectura] = useState<string | null>(null);
  const [errorEscritura, setErrorEscritura] = useState<string | null>(null);
  const [gasto, setGasto] = useState<Gasto | null>(null);
  const [cargos, setCargos] = useState<Cargo[] | null>(null);
  const [acciones, setAcciones] = useState<AccionDisponible[] | null>(null);
  const [nombre, setNombre] = useState("");
  const [importe, setImporte] = useState("");
  const [mes, setMes] = useState("");
  const [frecuencia, setFrecuencia] = useState("monthly");
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [ocupado, setOcupado] = useState(false);

  async function cargar(): Promise<void> {
    setCargando(true);
    setErrorLectura(null);
    try {
      const elGasto = await comandos.obtener_gasto(casaId, expenseId);
      setGasto(elGasto);
      setNombre(elGasto.name);
      // El importe se escribe **tal cual** lo trae el backend (lo parsea él).
      setImporte(elGasto.amount.text);
      setMes(elGasto.start_period);
      setFrecuencia(elGasto.frequency);
      const [losCargos, lasAcciones] = await Promise.all([
        comandos.listar_cargos(casaId, elGasto.start_period),
        comandos.acciones_disponibles(casaId, `gasto:${expenseId}`, "obtener_gasto"),
      ]);
      setCargos(losCargos);
      setAcciones(lasAcciones);
      setCargando(false);
    } catch (e) {
      setErrorLectura((e as ErrorDeDominio).message);
      setCargando(false);
    }
  }

  useEffect(() => {
    void cargar();
  }, [casaId, expenseId]);

  /// La acción que dice si se puede hacer algo con el gasto, y por qué no.
  function accion(nombreAccion: string): AccionDisponible | null {
    return (acciones ?? []).find((a) => a.accion === nombreAccion) ?? null;
  }

  /** Manda el gasto cambiado y vuelve a su ficha. */
  async function guardar(): Promise<void> {
    const elGasto = gasto;
    if (elGasto === null) return;
    // Sin nombre, sin importe o sin mes no se guarda (el botón sale
    // deshabilitado, con su motivo).
    if (nombre.trim() === "" || importe.trim() === "" || mes === "") return;
    setOcupado(true);
    setErrorEscritura(null);
    setErrores({});
    const guardado: NuevoGasto = {
      category: elGasto.category,
      name: nombre,
      importe,
      frequency: frecuencia,
      startPeriod: mes,
      split: elGasto.split,
      allocations: elGasto.allocations.map((a) => ({
        personId: a.person_id,
        weight: a.weight,
      })),
      responsibles: elGasto.responsibles.map((r) => ({
        personId: r.person_id,
        name: r.name,
      })),
    };
    // El backend manda `null` cuando el gasto no tiene rango (no `undefined`):
    // se mira que **haya** rango, no que la clave falte.
    if (elGasto.estimate_min) guardado.estimateMin = elGasto.estimate_min.text;
    if (elGasto.estimate_max) guardado.estimateMax = elGasto.estimate_max.text;
    try {
      await comandos.actualizar_gasto(casaId, expenseId, guardado);
      setOcupado(false);
      ir({ pantalla: "gasto", casaId, expenseId });
    } catch (e) {
      const deDominio = e as ErrorDeDominio;
      const porCampo = erroresDeCampos(deDominio);
      setErrores(porCampo);
      // El error va en el campo que lo provocó. Si el backend no señala un
      // campo de esta pantalla, va en un aviso con su `message`, literal.
      if (Object.keys(porCampo).length === 0) setErrorEscritura(deDominio.message);
      setOcupado(false);
    }
  }

  // Los meses del gasto: el mes desde el que aplica lo previsto.
  const meses = (cargos ?? []).filter((cargo) => cargo.expense_id === expenseId);
  const desde = meses.length > 0 ? meses[0].period : (gasto?.start_period ?? "");
  // Sin nombre, sin importe o sin mes no se puede guardar: el botón sale
  // deshabilitado, con su motivo (§8.3).
  const motivos: string[] = [];
  if (nombre.trim() === "") motivos.push(t("gastos.nuevo.nombre.falta"));
  if (importe.trim() === "") motivos.push(t("gastos.nuevo.importe.falta"));
  if (mes === "") motivos.push(t("gastos.nuevo.desde.falta"));
  const falta = motivos.length > 0;
  // Si el backend dice que la acción no se puede hacer, el botón sale
  // deshabilitado con su motivo.
  const noSePuedeGuardar = accion("obtener_gasto")?.habilitada === false;

  return (
    <Armazon
      titulo={t("gasto.editar.titulo", { nombre: gasto?.name ?? "" })}
      onVolver={() => ir({ pantalla: "gasto", casaId, expenseId })}
      conPestanas={false}
    >
      {cargando ? (
        <>
          <p className="solo-lector" role="status" aria-live="polite">
            {t("comun.cargando")}
          </p>
          {/* El esqueleto con la forma real del formulario. */}
          <div className="esqueleto" aria-hidden="true">
            <span className="esq esq--linea" />
            <span className="esq esq--linea" />
            <span className="esq esq--linea" />
            <span className="esq esq--linea" />
          </div>
        </>
      ) : errorLectura !== null ? (
        <AvisoError mensaje={errorLectura} onReintentar={() => void cargar()} />
      ) : (
        <>
          {/* El aviso de lo que va a cambiar. */}
          <p className="aviso aviso--info">
            {t("gasto.editar.aviso", {
              mes: textoDelPeriodo(idioma, desde),
              importe,
            })}
          </p>
          <Campo
            etiqueta={t("gastos.nuevo.nombre")}
            valor={nombre}
            onChange={setNombre}
            error={errores.nombre}
            autoFoco
          />
          <Campo
            etiqueta={t("gastos.nuevo.importe")}
            valor={importe}
            onChange={setImporte}
            error={errores.importe}
          />
          <Campo
            etiqueta={t("gastos.nuevo.desde")}
            valor={mes}
            onChange={setMes}
            error={errores.mes}
            tipo="month"
          />
          <SelectorFrecuencia
            etiqueta={t("gastos.nuevo.cadaCuanto")}
            valor={frecuencia}
            error={errores.frecuencia}
            onChange={setFrecuencia}
          />
          {errorEscritura !== null ? <AvisoError mensaje={errorEscritura} /> : null}
          <div className="acciones">
            <button
              type="button"
              className="boton boton--secundario"
              onClick={() => ir({ pantalla: "gasto", casaId, expenseId })}
            >
              {t("comun.cancelar")}
            </button>
            <Boton
              texto={t("comun.guardar")}
              ocupado={ocupado}
              deshabilitado={falta || noSePuedeGuardar}
              motivo={
                falta
                  ? motivos.join(" · ")
                  : noSePuedeGuardar
                    ? accion("obtener_gasto")?.motivo
                    : undefined
              }
              onClick={() => void guardar()}
            />
          </div>
        </>
      )}
    </Armazon>
  );
}

/// El selector de la frecuencia («¿Cada cuánto?»).
function SelectorFrecuencia(props: {
  etiqueta: string;
  valor: string;
  error?: string;
  onChange: (valor: string) => void;
}): JSX.Element {
  const { etiqueta, valor, error, onChange } = props;
  const { t } = useTextos();
  const id = `frecuencia-${etiqueta}`;
  const idError = `${id}-error`;
  // Un gasto de una sola vez solo puede ser de una vez: su opción sale.
  const opciones = valor === "once" ? [...FRECUENCIAS, "once"] : FRECUENCIAS;
  return (
    <div className={`campo${error ? " campo--error" : ""}`}>
      <label className="t-etiqueta" htmlFor={id}>
        {etiqueta}
      </label>
      <select
        id={id}
        className="campo__entrada"
        value={valor}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? idError : undefined}
        onChange={(e) => onChange(e.target.value)}
      >
        {opciones.map((frecuencia) => (
          <option key={frecuencia} value={frecuencia}>
            {t(`gastos.frecuencia.${frecuencia}`)}
          </option>
        ))}
      </select>
      {error ? (
        <span className="campo__error" id={idError}>
          {error}
        </span>
      ) : null}
    </div>
  );
}
