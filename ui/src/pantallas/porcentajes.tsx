// «Porcentajes»: el porcentaje de cada persona de la casa.
//
// En F1 cada contador **se escribe y se envía tal cual** (la duda F1-D21): ni
// se reparte la diferencia, ni se calcula la suma, ni se enseña el 34 · 33 ·
// 33. Cuando la casa no tiene porcentajes, los contadores quedan vacíos y la
// pantalla dice «A partes iguales».
import { useEffect, useState } from "react";
import { Armazon } from "../armazon";
import {
  comandos,
  type Casa,
  type ErrorDeDominio,
  type Miembro,
  type PorcentajeDeEntrada,
  type Porcentaje,
} from "../cliente";
import { useTextos } from "../i18n";
import { ir } from "../rutas";
import { AvisoError, Boton } from "../ui/componentes";

/// Los errores de un formulario, campo por campo: el `message` del backend,
/// **literal**, en la fila que lo provocó.
function erroresDeCampos(e: ErrorDeDominio): Record<string, string> {
  const porCampo: Record<string, string> = {};
  for (const campo of e.campos ?? []) porCampo[campo.campo] = campo.mensaje;
  return porCampo;
}

/**
 * La fila que señaló el backend, o `null` si el error no es de una fila.
 *
 * El backend señala la fila con `shares[<n>]`, contando desde 0 (`shares` es
 * el error de la lista entera: ese va al aviso del formulario). El número es
 * el del backend: la interfaz **no** deduce la fila, la pinta donde la
 * señala.
 */
function filaDelError(porCampo: Record<string, string>): number | null {
  for (const campo of Object.keys(porCampo)) {
    const casamiento = /^shares\[(\d+)\]$/.exec(campo);
    if (casamiento !== null) return Number(casamiento[1]);
  }
  return null;
}

/// Los contadores de la casa: el porcentaje que tiene cada persona, tal cual
/// lo devuelve el backend.
function contadoresDe(shares: Porcentaje[] | null): Record<string, string> {
  const contadores: Record<string, string> = {};
  for (const share of shares ?? []) contadores[share.person_id] = String(share.percent);
  return contadores;
}

/// La pantalla de «Porcentajes».
///
/// Llama a `obtener_casa`, `listar_miembros` y `cambiar_porcentajes_casa`, y
/// **pinta** lo que vuelven.
export function PantallaPorcentajes(props: { casaId: string }): JSX.Element {
  const { casaId } = props;
  const { t } = useTextos();
  const [cargando, setCargando] = useState(true);
  const [errorLectura, setErrorLectura] = useState<string | null>(null);
  const [errorEscritura, setErrorEscritura] = useState<string | null>(null);
  const [casa, setCasa] = useState<Casa | null>(null);
  const [miembros, setMiembros] = useState<Miembro[] | null>(null);
  const [valores, setValores] = useState<Record<string, string>>({});
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [ocupado, setOcupado] = useState(false);

  function cargar(): void {
    setCargando(true);
    setOcupado(false);
    setErrorLectura(null);
    Promise.all([comandos.obtener_casa(casaId), comandos.listar_miembros(casaId)])
      .then(([laCasa, losMiembros]) => {
        setCasa(laCasa);
        setMiembros(losMiembros);
        // Los contadores se llenan con los porcentajes que tiene la casa; si
        // no los tiene, quedan vacíos.
        setValores(contadoresDe(laCasa.shares));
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

  // Las personas que participan: las que pueden tener un porcentaje.
  const participantes = (miembros ?? []).filter((m) => m.participates);
  const vacio = miembros !== null && participantes.length === 0;
  // La casa reparte a partes iguales: no hay porcentajes que enseñar.
  const aPartesIguales = casa !== null && casa.shares === null;

  /**
   * Los porcentajes que se mandan: los contadores, **tal cual** están
   * escritos, y los de los que no participan, tal como están (para no
   * borrarlos en silencio: la lista de la casa es completa).
   */
  function porcentajesAMandar(): PorcentajeDeEntrada[] | null {
    const shares = casa?.shares ?? null;
    const porcentajes: PorcentajeDeEntrada[] = participantes.map((m) => ({
      personId: m.person_id,
      percent: Number(valores[m.person_id] ?? ""),
    }));
    // Los que no participan no se tocan: su porcentaje se manda tal como
    // está, para no borrarlo en silencio.
    for (const share of shares ?? []) {
      if (!participantes.some((m) => m.person_id === share.person_id)) {
        porcentajes.push({ personId: share.person_id, percent: share.percent });
      }
    }
    // Sin nada que mandar, la casa se queda como está.
    return porcentajes.length === 0 ? null : porcentajes;
  }

  /**
   * Manda los porcentajes y **pinta** lo que vuelve.
   *
   * Devuelve la casa ya guardada, o `null` si ha habido error: entonces el
   * `message` del backend está en la fila que señala, o en el aviso del
   * formulario.
   */
  async function guarda(porcentajes: PorcentajeDeEntrada[] | null): Promise<Casa | null> {
    setOcupado(true);
    setErrorEscritura(null);
    setErrores({});
    try {
      const actualizada = await comandos.cambiar_porcentajes_casa(casaId, porcentajes);
      setCasa(actualizada);
      setValores(contadoresDe(actualizada.shares));
      setOcupado(false);
      return actualizada;
    } catch (e) {
      const deDominio = e as ErrorDeDominio;
      const porCampo = erroresDeCampos(deDominio);
      setErrores(porCampo);
      // El error va en la fila que lo provocó. Si el backend no señala una
      // fila pintada (el error es de la lista entera), va en un aviso del
      // formulario.
      const fila = filaDelError(porCampo);
      if (fila === null || fila >= participantes.length) {
        setErrorEscritura(deDominio.message);
      }
      setOcupado(false);
      return null;
    }
  }

  async function guardar(): Promise<void> {
    const guardada = await guarda(porcentajesAMandar());
    // Guardados, se vuelve a «Editar la casa», que es quien enseña el reparto.
    if (guardada !== null) ir({ pantalla: "editarCasa", casaId });
  }

  /**
   * Repartir por igual: el comando con `shares: null`.
   *
   * Solo se pinta cuando la casa **tiene** porcentajes: si no los tiene, ya
   * reparte a partes iguales (§8.4).
   */
  async function repartirPorIgual(): Promise<void> {
    await guarda(null);
  }

  /**
   * El error de una fila: el `message` del backend, **literal**.
   *
   * La fila la dice el backend (`shares[<n>]`); si no dice ninguna, el error
   * va al aviso del formulario.
   */
  function errorDeLaFila(indice: number): string | undefined {
    if (filaDelError(errores) !== indice) return undefined;
    return errores[`shares[${indice}]`];
  }

  return (
    <Armazon
      titulo={t("porcentajes.titulo")}
      onVolver={() => ir({ pantalla: "editarCasa", casaId })}
      conPestanas={false}
    >
      {cargando ? (
        <>
          <p className="solo-lector" role="status" aria-live="polite">
            {t("comun.cargando")}
          </p>
          {/* El esqueleto con la forma real del formulario: una fila por cada
              persona y el botón de repartir por igual. */}
          <div className="esqueleto" aria-hidden="true">
            <span className="esq esq--fila" />
            <span className="esq esq--fila" />
            <span className="esq esq--fila" />
            <span className="esq esq--boton" />
          </div>
        </>
      ) : errorLectura !== null ? (
        <AvisoError mensaje={errorLectura} onReintentar={cargar} />
      ) : vacio ? (
        <>
          <div className="estado-vacio">
            <p className="estado-vacio__texto">{t("porcentajes.vacio.texto")}</p>
            <Boton
              texto={t("comun.irAMiembros")}
              autoFoco
              onClick={() => ir({ pantalla: "miembros", casaId })}
            />
          </div>
          {/* La barra de acciones no «baila» entre estados: el vacío también
              la lleva (el marco «Porcentajes · Vacío» del prototipo). */}
          <div className="acciones">
            <button
              type="button"
              className="boton boton--secundario"
              onClick={() => ir({ pantalla: "editarCasa", casaId })}
            >
              {t("comun.cancelar")}
            </button>
            <Boton texto={t("comun.guardar")} ocupado={ocupado} onClick={() => void guardar()} />
          </div>
        </>
      ) : (
        <>
          {participantes.map((miembro, i) => (
            <FilaPorcentaje
              key={miembro.person_id}
              personId={miembro.person_id}
              nombre={miembro.name}
              valor={valores[miembro.person_id] ?? ""}
              error={errorDeLaFila(i)}
              autoFoco={i === 0}
              onChange={(valor) =>
                setValores((losValores) => ({ ...losValores, [miembro.person_id]: valor }))
              }
            />
          ))}
          {aPartesIguales ? (
            <p className="fila__detalle">{t("reparto.aPartesIguales")}</p>
          ) : (
            <button
              type="button"
              className="boton boton--secundario boton--ancho"
              disabled={ocupado}
              aria-busy={ocupado || undefined}
              onClick={() => void repartirPorIgual()}
            >
              {t("porcentajes.porIgual")}
            </button>
          )}
          {errorEscritura !== null ? <AvisoError mensaje={errorEscritura} /> : null}
          <div className="acciones">
            <button
              type="button"
              className="boton boton--secundario"
              onClick={() => ir({ pantalla: "editarCasa", casaId })}
            >
              {t("comun.cancelar")}
            </button>
            <Boton texto={t("comun.guardar")} ocupado={ocupado} onClick={() => void guardar()} />
          </div>
        </>
      )}
    </Armazon>
  );
}

/// La fila de una persona: su nombre y su contador.
function FilaPorcentaje(props: {
  personId: string;
  nombre: string;
  valor: string;
  error?: string;
  autoFoco?: boolean;
  onChange: (valor: string) => void;
}): JSX.Element {
  const { personId, nombre, valor, error, autoFoco = false, onChange } = props;
  const id = `porcentaje-${personId}`;
  return (
    <div className="fila fila--contador">
      <span className="avatar" aria-hidden="true">
        {nombre.trim().charAt(0).toUpperCase()}
      </span>
      <label className="fila__texto" htmlFor={id}>
        {nombre}
      </label>
      <span className="fila--contador__numero">
        <input
          id={id}
          className="contador__valor"
          type="number"
          inputMode="numeric"
          value={valor}
          autoFocus={autoFoco}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
        <span>%</span>
      </span>
      {error ? (
        <span className="campo__error" id={`${id}-error`}>
          {error}
        </span>
      ) : null}
    </div>
  );
}
