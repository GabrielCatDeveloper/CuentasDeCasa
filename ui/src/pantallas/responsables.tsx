// «Responsables del gasto»: el **segundo paso** del formulario de un gasto
// nuevo (y el que confirma).
//
// Aquí se elige quién se hace responsable. Los responsables **se eligen pero no
// se aceptan**: el `status` lo pone el backend (en F1, `pending`).
//
// El concepto del gasto lo escribió el primer paso («Nuevo gasto»): este lo
// lee del borrador y lo manda con `crear_gasto`.
import { useEffect, useState } from "react";
import { Armazon } from "../armazon";
import {
  comandos,
  type Casa,
  type ErrorDeDominio,
  type Miembro,
  type NuevoGasto,
  type ResponsableDeEntrada,
} from "../cliente";
import { useTextos } from "../i18n";
import { ir } from "../rutas";
import { AvisoError, Boton } from "../ui/componentes";
import { leerBorrador, guardarBorrador, type Borrador } from "./nuevo-gasto";

/**
 * Los porcentajes de la casa: los que devuelve `obtener_casa`.
 *
 * El nombre de cada persona, el de `listar_miembros`. **No se calcula nada**:
 * se pintan. Si la casa no tiene porcentajes, no hay línea que pintar: el
 * reparto es a partes iguales.
 */
function porcentajesDe(
  casa: Casa | null,
  miembros: Miembro[],
  t: (clave: string, variables?: Record<string, string | number>) => string,
): string {
  if (casa === null || casa.shares === null) return "";
  const nombreDe = (personId: string): string =>
    miembros.find((m) => m.person_id === personId)?.name ?? "";
  const personas = casa.shares
    .map((s) => t("porcentajes.detallePersona", { nombre: nombreDe(s.person_id), percent: s.percent }))
    .join(" · ");
  return t("porcentajes.detalle", { personas });
}

/**
 * Los campos del backend con los de esta pantalla.
 *
 * El backend señala el campo del dominio (`name`, `amount`, `startPeriod`,
 * `frequency`); aquí esos campos tienen otro nombre. Solo se avisa de los que
 * son del **primer** paso: los de los responsables se quedan en el aviso.
 */
const CAMPOS: Record<string, string> = {
  name: "nombre",
  amount: "importe",
  startPeriod: "mes",
  frequency: "frecuencia",
};

/**
 * Los errores de un campo del primer paso, con su `message` **literal**.
 *
 * Si el backend no señala ninguno de esos campos, se devuelve un objeto
 * vacío: entonces el error va en un aviso de esta pantalla.
 */
function erroresDelPrimerPaso(e: ErrorDeDominio): Record<string, string> {
  const errores: Record<string, string> = {};
  for (const campo of e.campos ?? []) {
    const nombre = CAMPOS[campo.campo];
    if (nombre !== undefined) errores[nombre] = campo.mensaje;
  }
  return errores;
}

/**
 * El gasto que se manda: lo escrito en el primer paso, más los responsables.
 *
 * El tipo decide la categoría y la frecuencia: un puntual es de una vez y los
 * que se repiten llevan la frecuencia que eligió la persona. El importe va
 * **tal cual** se escribió (lo parsea el backend).
 */
function gastoAMandar(
  borrador: Borrador,
  responsibles: ResponsableDeEntrada[] | undefined,
): NuevoGasto {
  const gasto: NuevoGasto = {
    category: borrador.tipo === "variable" ? "variable" : "fixed",
    name: borrador.nombre,
    importe: borrador.importe,
    frequency: borrador.tipo === "puntual" ? "once" : borrador.frecuencia,
    startPeriod: borrador.mes,
  };
  if (borrador.tipo === "variable") {
    gasto.estimateMin = borrador.minimo;
    gasto.estimateMax = borrador.maximo;
  }
  if (responsibles !== undefined) gasto.responsibles = responsibles;
  return gasto;
}

/// La pantalla de «Responsables del gasto» (el segundo paso del formulario).
///
/// Llama a `listar_miembros`, `obtener_casa` y `crear_gasto`, y **pinta** lo
/// que vuelven.
export function PantallaResponsables(props: { casaId: string }): JSX.Element {
  const { casaId } = props;
  const { t } = useTextos();
  const [cargando, setCargando] = useState(true);
  const [errorLectura, setErrorLectura] = useState<string | null>(null);
  const [errorEscritura, setErrorEscritura] = useState<string | null>(null);
  const [casa, setCasa] = useState<Casa | null>(null);
  const [miembros, setMiembros] = useState<Miembro[] | null>(null);
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [todos, setTodos] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  function cargar(): void {
    setCargando(true);
    setErrorLectura(null);
    Promise.all([comandos.listar_miembros(casaId), comandos.obtener_casa(casaId)])
      .then(([losMiembros, laCasa]) => {
        setMiembros(losMiembros);
        setCasa(laCasa);
        setCargando(false);
      })
      .catch((e: ErrorDeDominio) => {
        setErrorLectura(e.message);
        setCargando(false);
      });
  }

  useEffect(() => {
    cargar();
  }, [casaId]);

  /** Elige o deselige a una persona. */
  function elige(personId: string): void {
    setElegidos((losElegidos) =>
      losElegidos.includes(personId)
        ? losElegidos.filter((otro) => otro !== personId)
        : [...losElegidos, personId],
    );
  }

  /** Manda el gasto y vuelve al catálogo. */
  async function anadir(): Promise<void> {
    setOcupado(true);
    setErrorEscritura(null);
    const responsables: ResponsableDeEntrada[] | undefined = todos
      ? undefined
      : elegidos.map((personId) => ({
          personId,
          name: miembros?.find((m) => m.person_id === personId)?.name,
        }));
    try {
      await comandos.crear_gasto(casaId, gastoAMandar(leerBorrador(), responsables));
      setOcupado(false);
      ir({ pantalla: "gastos", casaId });
    } catch (e) {
      const deDominio = e as ErrorDeDominio;
      setOcupado(false);
      // Los errores de un campo del primer paso se llevan allí: es donde está
      // el campo que lo provocó.
      const errores = erroresDelPrimerPaso(deDominio);
      if (Object.keys(errores).length > 0) {
        guardarBorrador({ ...leerBorrador(), errores });
        ir({ pantalla: "gastoNuevo", casaId });
        return;
      }
      // Los demás: el `message` del backend, literal, en un aviso.
      setErrorEscritura(deDominio.message);
    }
  }

  // Las personas que participan: las que pueden ser responsables.
  const participantes = (miembros ?? []).filter((m) => m.participates);
  const vacio = miembros !== null && participantes.length === 0;
  // El reparto de la casa: el modo y los porcentajes.
  const aPartesIguales = casa !== null && casa.shares === null;
  const modo = aPartesIguales ? t("reparto.aPartesIguales") : t("reparto.shares.opcion");
  const porcentajes = porcentajesDe(casa, miembros ?? [], t);
  // Sin nadie elegido (y sin el interruptor de «todos»), no se puede añadir.
  const falta = vacio || (!todos && elegidos.length === 0);

  return (
    <Armazon
      titulo={t("responsables.seccion")}
      onVolver={() => ir({ pantalla: "gastoNuevo", casaId })}
      conPestanas={false}
    >
      {cargando ? (
        <>
          <p className="solo-lector" role="status" aria-live="polite">
            {t("comun.cargando")}
          </p>
          {/* El esqueleto de las casillas. */}
          <div className="esqueleto" aria-hidden="true">
            <span className="esq esq--linea" />
            <span className="esq esq--fila" />
            <span className="esq esq--fila" />
            <span className="esq esq--fila" />
          </div>
          <BarraAcciones
            casaId={casaId}
            ocupado
            deshabilitado={false}
            motivo={undefined}
            onAnadir={() => void anadir()}
          />
        </>
      ) : errorLectura !== null ? (
        <AvisoError mensaje={errorLectura} onReintentar={cargar} />
      ) : vacio ? (
        <>
          <div className="estado-vacio">
            <p className="estado-vacio__texto">{t("responsables.vacio.texto")}</p>
            <Boton
              texto={t("comun.irAMiembros")}
              autoFoco
              onClick={() => ir({ pantalla: "miembros", casaId })}
            />
          </div>
          <BarraAcciones
            casaId={casaId}
            ocupado={false}
            deshabilitado
            motivo={t("responsables.falta")}
            onAnadir={() => void anadir()}
          />
        </>
      ) : (
        <>
          {/* El interruptor: con él, son responsables todas las personas que
              participan (el campo de las casillas no aplica). */}
          <section className="tarjeta">
            <label className="interruptor-fila">
              <span className="t-etiqueta">{t("responsables.todos")}</span>
              <span className="interruptor">
                <input
                  type="checkbox"
                  checked={todos}
                  disabled={ocupado}
                  aria-busy={ocupado || undefined}
                  onChange={(e) => setTodos(e.target.checked)}
                />
                <span />
              </span>
            </label>
          </section>
          {/* Cómo se reparte el gasto: el reparto de la casa. */}
          <section className="tarjeta">
            <span className="t-titulo-seccion">{t("responsables.comoSeReparte")}</span>
            <span className="fila__detalle">{modo}</span>
            {porcentajes !== "" ? <span className="fila__detalle">{porcentajes}</span> : null}
          </section>
          {/* Las personas: se elige quién se hace responsable. */}
          {participantes.map((miembro, i) => {
            const marcado = elegidos.includes(miembro.person_id);
            return (
              <label className="fila" key={miembro.person_id}>
                <span className={`casilla${marcado ? " casilla--marcada" : ""}`}>
                  <input
                    type="checkbox"
                    className="casilla__entrada"
                    checked={marcado}
                    disabled={todos || ocupado}
                    autoFocus={i === 0}
                    onChange={() => elige(miembro.person_id)}
                  />
                  {/* La marca es un texto: el glifo `✓` (el prototipo). */}
                  <span className="casilla__marca">{marcado ? "✓" : ""}</span>
                </span>
                <span className="fila__texto">
                  <span className="fila__titulo">{miembro.name}</span>
                </span>
              </label>
            );
          })}
          {errorEscritura !== null ? <AvisoError mensaje={errorEscritura} /> : null}
          <BarraAcciones
            casaId={casaId}
            ocupado={ocupado}
            deshabilitado={falta}
            motivo={falta ? t("responsables.falta") : undefined}
            onAnadir={() => void anadir()}
          />
        </>
      )}
    </Armazon>
  );
}

/// La barra de acciones del formulario: «Cancelar» y «Añadir gasto».
function BarraAcciones(props: {
  casaId: string;
  ocupado: boolean;
  deshabilitado: boolean;
  motivo?: string;
  onAnadir: () => void;
}): JSX.Element {
  const { casaId, ocupado, deshabilitado, motivo, onAnadir } = props;
  const { t } = useTextos();
  return (
    <div className="acciones">
      <button
        type="button"
        className="boton boton--secundario"
        onClick={() => ir({ pantalla: "gastos", casaId })}
      >
        {t("comun.cancelar")}
      </button>
      <Boton
        texto={t("gastos.nuevo.añadir")}
        ocupado={ocupado}
        deshabilitado={deshabilitado}
        motivo={motivo}
        onClick={onAnadir}
      />
    </div>
  );
}
