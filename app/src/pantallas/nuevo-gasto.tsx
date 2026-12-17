// La pantalla de «Nuevo gasto»: un solo formulario para los tres tipos de
// gasto (fijo, variable y puntual). El tipo de arriba decide qué campos salen.
import {
  type Category,
  type ExpenseSplit,
  type Frequency,
  type House,
  type Member,
  parseEuros,
  periodOf,
} from "@core";
import { useEffect, useRef, useState } from "react";
import { useCarga } from "../carga.ts";
import { type Clave, useT } from "../i18n/index.tsx";
import { volver } from "../rutas.tsx";
import { useAbierta } from "../sesion.tsx";
import {
  Aviso,
  BarraConVolver,
  Campo,
  ControlSegmentado,
  Fila,
  SelectorOpciones,
  Ventana,
  VentanaFormulario,
} from "../ui/componentes.tsx";
import { Cargando, ErrorDeCarga } from "./estados.tsx";
import { borraReparto, guardaReparto, leeReparto, type RepartoElegido } from "./responsables.tsx";

// La pantalla de «Responsables y reparto» es de UI2.8 y vive en
// `responsables.tsx`: aquí se re-exporta para no romper lo que la importen.
export { RepartoDelGasto } from "./responsables.tsx";

/**
 * Las cinco frecuencias del desplegable «¿Cada cuánto?». La sexta (la de una
 * vez) es la del puntual, que no lo muestra.
 */
const FRECUENCIAS: { valor: Frequency; texto: Clave }[] = [
  { valor: "monthly", texto: "gastos.frecuencia.monthly" },
  { valor: "bimonthly", texto: "gastos.frecuencia.bimonthly" },
  { valor: "quarterly", texto: "gastos.frecuencia.quarterly" },
  { valor: "semiannual", texto: "gastos.frecuencia.semiannual" },
  { valor: "yearly", texto: "gastos.frecuencia.yearly" },
];

/** La ruta de la lista de gastos de la casa (la de UI2.5). */
function rutaGastos(id: string): string {
  return `/casa/${encodeURIComponent(id)}/gastos`;
}

/** La ruta de la pantalla de «Responsables y reparto» (la de UI2.8). */
function rutaReparto(id: string): string {
  return `/casa/${encodeURIComponent(id)}/gasto/nuevo/reparto`;
}

/**
 * El reparto por defecto de la casa para un tipo de gasto.
 *
 * Los puntuales llevan su propio reparto (el de sus pesos), así que el suyo es
 * siempre por porcentajes.
 */
function repartoPorDefecto(casa: House, tipo: Category): ExpenseSplit {
  if (tipo === "assigned") return "shares";
  return tipo === "variable" ? casa.variableSplit : casa.fixedSplit;
}

/** «Nuevo gasto»: el formulario, con el tipo de arriba. */
export function NuevoGasto({ id }: { id: string }) {
  const { cliente } = useAbierta();
  const { t } = useT();
  // La casa: de ella sale el reparto por defecto de cada tipo de gasto, el que
  // se ve en la fila de «Responsables y reparto». Y los miembros: para poner el
  // nombre de los responsables que se eligen en esa fila.
  const [carga, recargar] = useCarga(
    async () => ({
      casa: await cliente.houses.get(id),
      miembros: await cliente.members.list(id),
    }),
    [cliente, id],
  );

  const barra = <BarraConVolver titulo={t("gastos.nuevo.titulo")} atras={rutaGastos(id)} />;
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="nuevo-gasto"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="nuevo-gasto">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }
  return (
    <FormularioNuevoGasto
      id={id}
      casa={carga.datos.casa}
      miembros={carga.datos.miembros}
    />
  );
}

/** El formulario de «Nuevo gasto»: el mismo para los tres tipos de gasto. */
function FormularioNuevoGasto(
  { id, casa, miembros }: { id: string; casa: House; miembros: Member[] },
) {
  const { cliente, cuenta } = useAbierta();
  const { t, euros, error: textoDeError } = useT();

  const [tipo, setTipo] = useState<Category>("fixed");
  const [frecuencia, setFrecuencia] = useState<Frequency>("monthly");
  const [nombre, setNombre] = useState("");
  const [importe, setImporte] = useState("");
  // El mes que propone el formulario: el de la **hora buena** (la del
  // servidor), no el del reloj del dispositivo (que puede estar muy mal).
  const mesDeAhora = periodOf(new Date(cliente.reloj.now()));
  const [desde, setDesde] = useState(() => mesDeAhora);
  const [cuando, setCuando] = useState(() => mesDeAhora);
  const [rangoMin, setRangoMin] = useState("");
  const [rangoMax, setRangoMax] = useState("");
  const [preve, setPreve] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  // El reparto elegido en la pantalla de «Responsables y reparto» (si se ha
  // elegido); si no, el de la casa para el tipo del gasto.
  const [reparto, setReparto] = useState<RepartoElegido | null>(() => leeReparto());

  const esVariable = tipo === "variable";
  const esPuntual = tipo === "assigned";

  /**
   * El reparto por defecto de la casa para el tipo del gasto, guardado en el
   * `localStorage`: la pantalla de «Responsables y reparto» lo lee para saber
   * con qué valor empezar (el gasto todavía no existe).
   *
   * Si lo que hay guardado es el que se puso por defecto (nadie lo ha
   * cambiado), se cambia con el tipo; si no, se respeta lo que se eligió.
   *
   * El estado se actualiza con lo guardado: así lo que se ve en la fila y lo
   * que se manda al crear el gasto son lo mismo.
   */
  const tipoPrevio = useRef(tipo);
  useEffect(() => {
    const guardado = leeReparto();
    if (guardado === null || guardado.split === repartoPorDefecto(casa, tipoPrevio.current)) {
      const nuevo = {
        split: repartoPorDefecto(casa, tipo),
        responsibles: guardado?.responsibles ?? null,
      };
      guardaReparto(nuevo);
      setReparto(nuevo);
    }
    tipoPrevio.current = tipo;
  }, [casa, tipo]);

  // Los importes: lo que escribe la persona, en céntimos enteros.
  const importeCents = parseEuros(importe);
  const minCents = parseEuros(rangoMin);
  const maxCents = parseEuros(rangoMax);
  // Lo que se prevé: lo que hay en su campo, y, si está vacío, el máximo del
  // rango (con margen: lo que sobra se descuenta el mes siguiente).
  const preveCents = preve.trim() !== "" ? parseEuros(preve) : null;
  const previstoCents = preve.trim() !== "" ? preveCents : maxCents;

  // Los errores: cada uno debajo de su campo, y solo cuando se ha intentado
  // guardar (al abrir el formulario no estorban).
  const faltaNombre = nombre.trim() === "";
  const faltaImporte = importeCents === null;
  const faltaDesde = !esPuntual && desde.trim() === "";
  const faltaCuando = esPuntual && cuando.trim() === "";
  const faltaRangoMin = esVariable && minCents === null;
  const faltaRangoMax = esVariable &&
    (maxCents === null || (minCents !== null && minCents > maxCents));
  // Lo que se prevé tiene que ser un importe que se entienda: si no, no se
  // guarda nada (si está vacío, vale el máximo del rango).
  const faltaPreve = esVariable && preve.trim() !== "" && preveCents === null;

  // El importe del variable es lo que se prevé (el máximo del rango, con
  // margen); en los demás tipos, el del campo «Importe».
  const amountCents = esVariable ? previstoCents : importeCents;

  // El reparto del gasto: el que se ha elegido en su pantalla o, si no, el de
  // la casa para su categoría (el puntual lo lleva siempre por porcentajes, lo
  // pone el núcleo).
  const split: ExpenseSplit = esPuntual
    ? "shares"
    : reparto?.split ?? repartoPorDefecto(casa, tipo);

  // El detalle de la fila de «Responsables y reparto»: quién responde y cómo se
  // reparte.
  const detalleReparto = `${
    quienResponde(reparto, miembros, cuenta, t)
  } · ${t(`reparto.${split}.opcion`)}`;

  /**
   * El importe de un campo del rango, tal y como se ve al dejar de escribir:
   * «60,00 €» (como en el prototipo). Mientras se escribe, el texto es el que
   * se está escribiendo.
   */
  function importeFormateado(texto: string): string {
    const cents = parseEuros(texto);
    return cents === null ? texto : euros(cents);
  }

  async function guardar() {
    setEnviado(true);
    setError(null);
    if (
      faltaNombre || faltaImporte || faltaDesde || faltaCuando || faltaRangoMin ||
      faltaRangoMax || faltaPreve
    ) return;
    if (amountCents === null) return;
    setOcupado(true);
    try {
      // El margen: solo lo llevan los variables (y solo si hay rango).
      const estimados = esVariable && minCents !== null && maxCents !== null
        ? { estimateMinCents: minCents, estimateMaxCents: maxCents }
        : {};
      // Lo que se manda es lo que hay en el `localStorage` (lo mismo que se ve
      // en la fila de «Responsables y reparto»): así el gasto se crea con el
      // reparto que se ha elegido.
      const elegido = leeReparto() ?? reparto;
      const splitCreado: ExpenseSplit = esPuntual
        ? "shares"
        : elegido?.split ?? repartoPorDefecto(casa, tipo);
      // Los responsables: los que se marcaron; si no se ha marcado a nadie, el
      // gasto es de todos los que participan (lo pone el núcleo sin la lista).
      const responsibles = elegido?.responsibles ?? null;
      await cliente.expenses.create(id, {
        category: tipo,
        name: nombre.trim(),
        amountCents,
        // El puntual ocurre una vez: no tiene desplegable de frecuencia.
        frequency: esPuntual ? "once" : frecuencia,
        // El mes en el que empieza: el del campo «Desde» o, en el puntual, el de
        // «¿Cuándo?».
        startPeriod: esPuntual ? cuando.trim() : desde.trim(),
        ...estimados,
        split: splitCreado,
        // Los puntuales llevan su propio reparto: el núcleo no les admite
        // responsables.
        ...(esPuntual || responsibles === null ? {} : { responsibles }),
      });
      // El gasto ya está creado con su reparto: la clave ya no hace falta.
      borraReparto();
      volver(rutaGastos(id));
    } catch (e) {
      setError(textoDeError(e));
      setOcupado(false);
    }
  }

  return (
    <VentanaFormulario
      titulo={t("gastos.nuevo.titulo")}
      atras={rutaGastos(id)}
      onGuardar={() => void guardar()}
      // El botón dice lo que hace (no «Guardar»): lo que se hace aquí es
      // añadir un gasto.
      guardar={t("gastos.nuevo.añadir")}
      ocupado={ocupado}
      pantalla="nuevo-gasto"
    >
      {error && <Aviso>{error}</Aviso>}

      <ControlSegmentado
        etiqueta={t("gastos.nuevo.tipo")}
        valor={tipo}
        opciones={[
          { valor: "fixed", texto: t("gastos.nuevo.tipo.fijo") },
          { valor: "variable", texto: t("gastos.nuevo.tipo.variable") },
          { valor: "assigned", texto: t("gastos.nuevo.tipo.puntual") },
        ]}
        onCambio={setTipo}
      />

      <Campo
        etiqueta={t("gastos.nuevo.nombre")}
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        error={enviado && faltaNombre ? t("gastos.nuevo.nombre.falta") : null}
        autoComplete="off"
      />

      <Campo
        etiqueta={t("gastos.nuevo.importe")}
        inputMode="decimal"
        value={importe}
        onChange={(e) => setImporte(e.target.value)}
        error={enviado && faltaImporte ? t("gastos.nuevo.importe.falta") : null}
      />

      {esVariable && (
        <>
          <h2 className="t-titulo-seccion seccion">{t("gastos.nuevo.rango")}</h2>
          <Campo
            etiqueta={t("gastos.nuevo.desde")}
            inputMode="decimal"
            value={rangoMin}
            onChange={(e) => setRangoMin(e.target.value)}
            onBlur={() => setRangoMin(importeFormateado(rangoMin))}
            error={enviado && faltaRangoMin ? t("gastos.nuevo.rango.falta") : null}
          />
          <Campo
            etiqueta={t("gastos.nuevo.hasta")}
            inputMode="decimal"
            value={rangoMax}
            onChange={(e) => setRangoMax(e.target.value)}
            onBlur={() => setRangoMax(importeFormateado(rangoMax))}
            error={enviado && faltaRangoMax ? t("gastos.nuevo.rango.falta") : null}
          />
          <Campo
            etiqueta={t("gastos.nuevo.preve")}
            inputMode="decimal"
            value={preve.trim() !== "" ? preve : maxCents === null ? "" : euros(maxCents)}
            onChange={(e) => setPreve(e.target.value)}
            ayuda={t("gastos.nuevo.preve.ayuda")}
            error={enviado && faltaPreve ? t("gastos.nuevo.importe.falta") : null}
          />
        </>
      )}

      {!esPuntual && (
        <>
          <SelectorOpciones
            etiqueta={t("gastos.nuevo.cadaCuanto")}
            valor={t(`gastos.frecuencia.${frecuencia}`)}
            opciones={FRECUENCIAS.map((o) => ({ valor: o.valor, texto: t(o.texto) }))}
            onCambio={(valor) => {
              const opcion = FRECUENCIAS.find((o) => o.valor === valor);
              if (opcion !== undefined) setFrecuencia(opcion.valor);
            }}
          />
          <Campo
            etiqueta={t("gastos.nuevo.desde")}
            type="month"
            value={desde}
            onChange={(e) => setDesde(e.target.value)}
            error={enviado && faltaDesde ? t("gastos.nuevo.desde.falta") : null}
          />
        </>
      )}

      {esPuntual && (
        <Campo
          etiqueta={t("gastos.nuevo.cuando")}
          type="month"
          value={cuando}
          onChange={(e) => setCuando(e.target.value)}
          error={enviado && faltaCuando ? t("gastos.nuevo.cuando.falta") : null}
        />
      )}

      <Fila titulo={t("gastos.nuevo.reparto")} detalle={detalleReparto} a={rutaReparto(id)} />

      {esPuntual && (
        <p className="t-pequeno t-secundario" style={{ margin: 0 }}>{t("gastos.nuevo.unaVez")}</p>
      )}
    </VentanaFormulario>
  );
}

/**
 * Quién responde del gasto: los que se marcaron en la pantalla de
 * «Responsables y reparto», o todos los que participan (si el interruptor de
 * esa pantalla está encendido).
 */
function quienResponde(
  reparto: RepartoElegido | null,
  miembros: Member[],
  cuenta: { person: { personId: string }; name: string },
  t: ReturnType<typeof useT>["t"],
): string {
  const ids = reparto?.responsibles ?? null;
  if (ids === null || ids.length === 0) return t("gastos.nuevo.reparto.todos");
  const nombres = ids
    .map((id) => {
      const miembro = miembros.find((m) => m.userId === id);
      if (miembro === undefined) return null;
      if (miembro.name) return miembro.name;
      // En local, la casa aún no guarda el nombre de quien la crea: el mío lo sé yo.
      return miembro.userId === cuenta.person.personId ? cuenta.name : null;
    })
    .filter((nombre): nombre is string => nombre !== null);
  return nombres.length === 0 ? t("gastos.nuevo.reparto.todos") : nombres.join(", ");
}

