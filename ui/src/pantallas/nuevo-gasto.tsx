// «Nuevo gasto»: el **primer paso** del formulario (el concepto del gasto).
//
// El formulario es de dos pasos: este y el de «Responsables del gasto». Al
// pulsar «Continuar» se guarda lo escrito aquí y se pasa al segundo paso, que
// es el que llama a `crear_gasto`.
//
// El importe **se envía como texto**: lo que la persona escribió, tal cual (la
// duda F1-D30). El backend lo parsea.
import { useEffect, useState } from "react";
import { Armazon } from "../armazon";
import {
  comandos,
  type Casa,
  type ErrorDeDominio,
  type Miembro,
} from "../cliente";
import { useTextos } from "../i18n";
import { ir } from "../rutas";
import { AvisoError, Boton, Campo, Segmentado } from "../ui/componentes";
import { IconoChevron } from "../ui/iconos";

/// El tipo de gasto del formulario.
export type TipoGasto = "fijo" | "variable" | "puntual";

/// Lo que se escribe en el primer paso del formulario.
export interface Borrador {
  tipo: TipoGasto;
  nombre: string;
  importe: string;
  /** El mes: el «Desde» de los que se repiten, el «¿Cuándo?» de los puntuales. */
  mes: string;
  /** Con qué se repite (los que se repiten; un puntual es de una vez). */
  frecuencia: string;
  /** El rango orientativo de los variables (el mínimo y el máximo). */
  minimo: string;
  maximo: string;
  /** Los errores del backend, campo por campo (los de esta pantalla). */
  errores: Record<string, string>;
}

/**
 * El gasto a medio hacer: lo escrito en el primer paso.
 *
 * Los dos pasos son dos rutas: este los guarda aquí y «Responsables del
 * gasto» los lee para mandarlos con `crear_gasto`. Vive **en memoria**: no se
 * escribe nada en el disco.
 */
let borrador: Borrador = borradorVacio();

/// Un borrador vacío: el principio de un gasto nuevo.
export function borradorVacio(): Borrador {
  return {
    tipo: "fijo",
    nombre: "",
    importe: "",
    mes: "",
    frecuencia: "monthly",
    minimo: "",
    maximo: "",
    errores: {},
  };
}

/** Guarda lo escrito en el primer paso (lo lee el segundo). */
export function guardarBorrador(loEscrito: Borrador): void {
  borrador = loEscrito;
}

/// Lo escrito en el primer paso (lo que el segundo manda con `crear_gasto`).
export function leerBorrador(): Borrador {
  return borrador;
}

/// Las frecuencias con las que se puede repetir un gasto.
const FRECUENCIAS = ["monthly", "bimonthly", "quarterly", "semiannual", "yearly"];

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

/// La pantalla de «Nuevo gasto» (el primer paso del formulario).
///
/// Llama a `obtener_casa` y `listar_miembros`, y **pinta** lo que vuelven.
export function PantallaNuevoGasto(props: { casaId: string }): JSX.Element {
  const { casaId } = props;
  const { t } = useTextos();
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [casa, setCasa] = useState<Casa | null>(null);
  const [miembros, setMiembros] = useState<Miembro[] | null>(null);
  const [form, setForm] = useState<Borrador>(leerBorrador());

  function cargar(): void {
    setCargando(true);
    setError(null);
    Promise.all([comandos.obtener_casa(casaId), comandos.listar_miembros(casaId)])
      .then(([laCasa, losMiembros]) => {
        setCasa(laCasa);
        setMiembros(losMiembros);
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

  function cambia(cambio: Partial<Borrador>): void {
    setForm((loEscrito) => {
      // El error de un campo desaparece cuando se toca ese campo.
      const errores = { ...loEscrito.errores };
      for (const campo of Object.keys(cambio)) delete errores[campo];
      return { ...loEscrito, ...cambio, errores };
    });
  }

  /** El paso 2: los responsables y el reparto. */
  function continuar(): void {
    guardarBorrador(form);
    ir({ pantalla: "gastoReparto", casaId });
  }

  // Los motivos de obligatoriedad (§8.3): los que faltan, en el orden de los
  // campos. Solo se pintan con el botón deshabilitado.
  const motivos: string[] = [];
  if (form.nombre.trim() === "") motivos.push(t("gastos.nuevo.nombre.falta"));
  if (form.importe.trim() === "") motivos.push(t("gastos.nuevo.importe.falta"));
  if (form.mes === "") {
    motivos.push(
      form.tipo === "puntual"
        ? t("gastos.nuevo.cuando.falta")
        : t("gastos.nuevo.desde.falta"),
    );
  }
  if (form.tipo === "variable" && (form.minimo.trim() === "" || form.maximo.trim() === "")) {
    motivos.push(t("gastos.nuevo.rango.falta"));
  }
  const falta = motivos.length > 0;

  // El reparto de la casa: el modo y los porcentajes.
  const aPartesIguales = casa !== null && casa.shares === null;
  const modo = aPartesIguales ? t("reparto.aPartesIguales") : t("reparto.shares.opcion");
  const porcentajes = porcentajesDe(casa, miembros ?? [], t);
  // La línea del reparto: con porcentajes, quién participa y cómo se reparte;
  // a partes iguales, solo el modo (la duda F1-D21).
  const detalleReparto = aPartesIguales
    ? modo
    : `${t("responsables.todos")} · ${modo}`;

  return (
    <Armazon
      titulo={t("gastos.nuevo.titulo")}
      onVolver={() => ir({ pantalla: "gastos", casaId })}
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
            <span className="esq esq--fila" />
          </div>
          <BarraAcciones
            casaId={casaId}
            ocupado
            deshabilitado={false}
            motivo={undefined}
            onContinuar={continuar}
          />
        </>
      ) : error !== null ? (
        <AvisoError mensaje={error} onReintentar={cargar} />
      ) : (
        <>
          {/* El tipo de gasto: el control segmentado. */}
          <div role="group" aria-label={t("gastos.nuevo.tipo")}>
            <Segmentado
              opciones={[
                { valor: "fijo", texto: t("gastos.nuevo.tipo.fijo") },
                { valor: "variable", texto: t("gastos.nuevo.tipo.variable") },
                { valor: "puntual", texto: t("gastos.nuevo.tipo.puntual") },
              ]}
              valor={form.tipo}
              onChange={(valor) => cambia({ tipo: valor as TipoGasto })}
            />
          </div>
          <Campo
            etiqueta={t("gastos.nuevo.nombre")}
            valor={form.nombre}
            onChange={(valor) => cambia({ nombre: valor })}
            error={form.errores.nombre}
            autoFoco
          />
          <Campo
            etiqueta={t("gastos.nuevo.importe")}
            valor={form.importe}
            onChange={(valor) => cambia({ importe: valor })}
            error={form.errores.importe}
          />
          {form.tipo === "puntual" ? (
            <>
              <Campo
                etiqueta={t("gastos.nuevo.cuando")}
                valor={form.mes}
                onChange={(valor) => cambia({ mes: valor })}
                error={form.errores.mes}
                tipo="month"
              />
              {/* Un puntual no se repite: el interruptor lo dice. */}
              <label className="interruptor-fila">
                <span className="t-etiqueta">{t("gastos.nuevo.unaVez")}</span>
                <span className="interruptor">
                  <input type="checkbox" checked disabled readOnly />
                  <span />
                </span>
              </label>
            </>
          ) : (
            <>
              <Campo
                etiqueta={t("gastos.nuevo.desde")}
                valor={form.mes}
                onChange={(valor) => cambia({ mes: valor })}
                error={form.errores.mes}
                tipo="month"
              />
              <SelectorFrecuencia
                etiqueta={t("gastos.nuevo.cadaCuanto")}
                valor={form.frecuencia}
                error={form.errores.frecuencia}
                onChange={(valor) => cambia({ frecuencia: valor })}
              />
              {form.tipo === "variable" ? (
                <>
                  <Campo
                    etiqueta={t("gastos.nuevo.rango")}
                    valor={form.minimo}
                    onChange={(valor) => cambia({ minimo: valor })}
                  />
                  <Campo
                    etiqueta={t("gastos.nuevo.hasta")}
                    valor={form.maximo}
                    onChange={(valor) => cambia({ maximo: valor })}
                  />
                  <p className="campo__ayuda">
                    {t("gastos.nuevo.preve")} · {t("gastos.nuevo.preve.ayuda")}
                  </p>
                </>
              ) : null}
            </>
          )}
          {/* El reparto de la casa: lleva al segundo paso. */}
          <FilaReparto
            detalle={detalleReparto}
            porcentajes={porcentajes}
            onClick={() => ir({ pantalla: "gastoReparto", casaId })}
          />
          <BarraAcciones
            casaId={casaId}
            ocupado={false}
            deshabilitado={falta}
            motivo={falta ? motivos.join(" · ") : undefined}
            onContinuar={continuar}
          />
        </>
      )}
    </Armazon>
  );
}

/// La barra de acciones del formulario: «Cancelar» y «Continuar».
function BarraAcciones(props: {
  casaId: string;
  ocupado: boolean;
  deshabilitado: boolean;
  motivo?: string;
  onContinuar: () => void;
}): JSX.Element {
  const { casaId, ocupado, deshabilitado, motivo, onContinuar } = props;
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
        texto={t("gastos.nuevo.continuar")}
        ocupado={ocupado}
        deshabilitado={deshabilitado}
        motivo={motivo}
        onClick={onContinuar}
      />
    </div>
  );
}

/// La fila del reparto de la casa: el modo y los porcentajes.
function FilaReparto(props: {
  detalle: string;
  porcentajes: string;
  onClick: () => void;
}): JSX.Element {
  const { detalle, porcentajes, onClick } = props;
  const { t } = useTextos();
  return (
    <button type="button" className="fila" onClick={onClick}>
      <span className="fila__texto">
        <span className="fila__titulo">{t("gastos.nuevo.reparto")}</span>
        <span className="fila__detalle">{detalle}</span>
        {porcentajes !== "" ? <span className="fila__detalle">{porcentajes}</span> : null}
      </span>
      <span className="fila__chevron">
        <IconoChevron />
      </span>
    </button>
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
        {FRECUENCIAS.map((frecuencia) => (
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
