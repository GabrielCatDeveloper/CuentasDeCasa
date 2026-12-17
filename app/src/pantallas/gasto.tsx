// Las pantallas de «cambiar un gasto» (el recorrido 10 del prototipo): el
// detalle del gasto, su edición, el diálogo de dejarlo y el mes ya pagado.
//
// El detalle del gasto (el resumen, sus responsables y sus meses) vive aquí: las
// pantallas de «Gasto por aceptar» (de UI2.8) y de «Precio sugerido» (de
// UI2.14) delegan en esta, para que el contenido del gasto no esté en dos
// ficheros.
import {
  type Category,
  type Charge,
  type Expense,
  type Frequency,
  parseEuros,
  parsePeriod,
  periodOf,
} from "@core";
import { type ReactNode, useState } from "react";
import { useCarga } from "../carga.ts";
import { type Clave, type Idioma, useT } from "../i18n/index.tsx";
import { ir, volver } from "../rutas.tsx";
import { useAbierta } from "../sesion.tsx";
import {
  Aviso,
  BarraConVolver,
  Boton,
  Campo,
  Dialogo,
  DistintivoEstado,
  FilaMes,
  FilaPersona,
  Interruptor,
  SelectorOpciones,
  Ventana,
  VentanaFormulario,
} from "../ui/componentes.tsx";
import { IconoPendiente } from "../ui/iconos.tsx";
import { Cargando, ErrorDeCarga } from "./estados.tsx";

/** El `locale` de cada idioma: el mismo que usa el `Intl` de la app. */
const LOCALE: Record<Idioma, string> = { es: "es-ES", ca: "ca-ES", en: "en-GB" };

/**
 * El tipo del gasto, con el texto que le pone el prototipo («Fijo», «Variable»
 * o «Puntual»).
 */
const CATEGORIAS: Record<Category, Clave> = {
  fixed: "gastos.nuevo.tipo.fijo",
  variable: "gastos.nuevo.tipo.variable",
  assigned: "gastos.nuevo.tipo.puntual",
};

/** Las cinco frecuencias del desplegable «¿Cada cuánto?». */
const FRECUENCIAS: Frequency[] = ["monthly", "bimonthly", "quarterly", "semiannual", "yearly"];

/** La ruta de la lista de gastos de la casa. */
function rutaGastos(id: string): string {
  return `/casa/${encodeURIComponent(id)}/gastos`;
}

/** La ruta del detalle de un gasto. */
function rutaGasto(id: string, expenseId: string): string {
  return `/casa/${encodeURIComponent(id)}/gasto/${encodeURIComponent(expenseId)}`;
}

/** La ruta del formulario de editar un gasto. */
function rutaEditarGasto(id: string, expenseId: string): string {
  return `${rutaGasto(id, expenseId)}/editar`;
}

/**
 * La ruta del formulario de corregir el nombre de lo pagado.
 *
 * El interruptor de «Editar gasto» lleva allí: lo pagado no lo cambia quien
 * lo pide (otra persona de la casa tiene que aprobarlo), así que corregirlo
 * tiene su propia pantalla.
 */
function rutaCorregirNombre(id: string, expenseId: string): string {
  return `${rutaGasto(id, expenseId)}/corregir-nombre`;
}

/**
 * «Gasto»: el detalle de un gasto —su resumen, sus responsables con lo que les
 * toca y sus meses— con los botones de editarlo y de dejarlo.
 */
export function Gasto({ id, expenseId }: { id: string; expenseId: string }) {
  const { cliente } = useAbierta();
  const { t } = useT();
  const [carga, recargar] = useCarga(
    async () => ({
      gasto: await cliente.expenses.get(id, expenseId),
      cargos: await cliente.charges.list(id, { expenseId }),
    }),
    [cliente, id, expenseId],
  );

  const barra = (
    <BarraConVolver
      titulo={carga.estado === "lista" ? carga.datos.gasto.name : t("comun.cargando")}
      atras={rutaGastos(id)}
    />
  );
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="gasto"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="gasto">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }

  return (
    <Ventana barra={barra} pantalla="gasto">
      <DetalleGasto
        id={id}
        expenseId={expenseId}
        gasto={carga.datos.gasto}
        cargos={carga.datos.cargos}
      />
    </Ventana>
  );
}

/**
 * El detalle del gasto: su resumen, sus responsables con lo que les toca, sus
 * meses y los botones de editarlo y de dejarlo.
 *
 * Lo pintan dos pantallas: «Gasto» (de UI2.9) y «Precio sugerido» (de UI2.14).
 * Vive aquí para que el contenido del gasto no esté en dos ficheros.
 */
export function DetalleGasto(
  { id, expenseId, gasto, cargos }: {
    id: string;
    expenseId: string;
    gasto: Expense;
    cargos: Charge[];
  },
) {
  const { cliente, cuenta } = useAbierta();
  const { t, euros, idioma, error: textoDeError } = useT();
  const [dejando, setDejando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const locale = LOCALE[idioma];
  const yo = cuenta.person.personId;
  // El cargo de este mes: el que dice lo que le toca a cada uno (lo reparte el
  // núcleo, no la interfaz).
  // El mes en curso: el de la **hora buena** (la del servidor), no el del reloj
  // del dispositivo (que puede estar muy mal).
  const cargoDelMes = cargos.find((cargo) =>
    cargo.period === periodOf(new Date(cliente.reloj.now()))
  );
  // El primero que falta por aceptar (si lo hay): lo dice el aviso.
  const pendiente = gasto.responsibles.find((responsable) => responsable.status === "pending");

  async function dejar() {
    setOcupado(true);
    setError(null);
    try {
      // Dejar el gasto: deja de previzarse, pero lo ya pagado se queda como
      // está (lo dice el núcleo).
      await cliente.expenses.update(id, expenseId, { active: false });
      // A la lista de gastos: se va allí y no hacia atrás (atrás podría ser el
      // propio gasto que se acaba de dejar).
      ir(rutaGastos(id));
    } catch (e) {
      setError(textoDeError(e));
      setOcupado(false);
      setDejando(false);
    }
  }

  return (
    <>
      {error && <Aviso>{error}</Aviso>}

      <p className="t-cuerpo t-cuerpo-fuerte" style={{ margin: 0 }}>
        {resumen(gasto, t, euros)}
      </p>

      <h2 className="t-titulo-seccion seccion">{t("gasto.seccion.responsables")}</h2>
      {gasto.responsibles.length === 0
        ? (
          <div className="vacio">
            <p className="t-cuerpo t-secundario">{t("responsables.explicacion")}</p>
          </div>
        )
        : gasto.responsibles.map((responsable) => (
          <FilaPersona
            key={responsable.userId}
            nombre={nombreDeResponsable(responsable, yo, cuenta, t)}
            // Lo que le toca: la parte que da el núcleo para el cargo de este
            // mes. Si el gasto todavía no tiene cargo, no se pinta la parte.
            estado={parteDe(responsable.userId, cargoDelMes, euros)}
          />
        ))}

      {/* El que falta por aceptar: el gasto ya cuenta, pero aún se puede
       * rechazar (y entonces sale del reparto). */}
      {pendiente !== undefined && (
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
          <span className="distintivo distintivo--pendiente">
            <IconoPendiente />
            {t("responsables.porAceptar")}
          </span>
          <p className="t-pequeno t-secundario" style={{ margin: 0 }}>
            {t("responsables.aviso", { nombre: nombreDeResponsable(pendiente, yo, cuenta, t) })}
          </p>
        </div>
      )}

      {cargos.length > 0 && (
        <>
          <h2 className="t-titulo-seccion seccion">{t("gasto.seccion.meses")}</h2>
          {cargos.map((cargo) => (
            <FilaMes
              key={cargo.id}
              mes={textoDelMes(cargo.period, locale)}
              importe={euros(cargo.amountCents)}
              estado={distintivoDeCargo(cargo, t)}
            />
          ))}
        </>
      )}

      <div className="fila-reparto">
        <Boton tipo="secundario" ancho onClick={() => ir(rutaEditarGasto(id, expenseId))}>
          {t("gasto.editar")}
        </Boton>
        <Boton
          tipo="fantasma"
          ancho
          disabled={ocupado}
          onClick={() => setDejando(true)}
        >
          {t("gasto.dejar")}
        </Boton>
      </div>

      <Dialogo
        abierto={dejando}
        titulo={t("gasto.dejar.titulo", { nombre: gasto.name })}
        confirmar={t("gasto.dejar.confirmar")}
        peligro
        onConfirmar={() => void dejar()}
        onCancelar={() => setDejando(false)}
      >
        <p>{t("gasto.dejar.mensaje")}</p>
      </Dialogo>
    </>
  );
}

/**
 * «Editar gasto»: el formulario para cambiar un gasto, con el aviso de arriba
 * que dice qué va a cambiar (lo pagado no cambia nunca).
 */
export function EditarGasto({ id, expenseId }: { id: string; expenseId: string }) {
  const { cliente } = useAbierta();
  const { t } = useT();
  const [carga, recargar] = useCarga(
    async () => ({
      gasto: await cliente.expenses.get(id, expenseId),
      cargos: await cliente.charges.list(id, { expenseId }),
    }),
    [cliente, id, expenseId],
  );

  const barra = (
    <BarraConVolver titulo={t("comun.cargando")} atras={rutaGasto(id, expenseId)} />
  );
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="editar-gasto"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="editar-gasto">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }

  return <FormularioEditarGasto id={id} gasto={carga.datos.gasto} cargos={carga.datos.cargos} />;
}

/** El formulario de «Editar gasto»: los campos del gasto, con sus avisos. */
function FormularioEditarGasto(
  { id, gasto, cargos }: { id: string; gasto: Expense; cargos: Charge[] },
) {
  const { cliente } = useAbierta();
  const { t, euros, idioma, error: textoDeError } = useT();

  const [nombre, setNombre] = useState(gasto.name);
  // El importe del gasto. En un variable, el importe y lo que se prevé son la
  // misma cifra (el núcleo guarda un solo importe), así que los dos campos
  // escriben el mismo valor.
  const [importe, setImporte] = useState(euros(gasto.amountCents));
  const [frecuencia, setFrecuencia] = useState<Frequency>(gasto.frequency);
  const [desde, setDesde] = useState(gasto.startPeriod);
  const [rangoMin, setRangoMin] = useState(
    gasto.estimateMinCents === null ? "" : euros(gasto.estimateMinCents),
  );
  const [rangoMax, setRangoMax] = useState(
    gasto.estimateMaxCents === null ? "" : euros(gasto.estimateMaxCents),
  );
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const esVariable = gasto.category === "variable";
  // El rango solo lo tienen los variables que lo tienen.
  const tieneRango = esVariable && gasto.estimateMinCents !== null && gasto.estimateMaxCents !== null;

  // Los importes: lo que hay en los campos, en céntimos enteros.
  const importeCents = parseEuros(importe);
  const minCents = parseEuros(rangoMin);
  const maxCents = parseEuros(rangoMax);
  // Lo que se guarda: en un variable, lo que se prevé (y, si el campo está
  // vacío, el tope del rango, como en «Nuevo gasto»); en los demás, el importe.
  const amountCents = esVariable ? (importeCents ?? maxCents) : importeCents;

  // Los errores: cada uno debajo de su campo, y solo cuando se ha intentado
  // guardar (al abrir el formulario no estorban).
  const faltaNombre = nombre.trim() === "";
  const faltaImporte = esVariable
    ? importe.trim() !== "" && importeCents === null
    : importeCents === null;
  const faltaDesde = desde.trim() === "";
  const faltaRangoMin = tieneRango && minCents === null;
  const faltaRangoMax = tieneRango &&
    (maxCents === null || (minCents !== null && minCents > maxCents));

  // El aviso de arriba: lo pagado no cambia; lo previsto, desde el mes en
  // curso, pasa al importe nuevo.
  const cambiaElImporte = amountCents !== null && amountCents !== gasto.amountCents;
  const textoAviso = cambiaElImporte
    ? t("gasto.editar.aviso", {
      mes: textoDelMes(primerMesSinPagar(cargos), LOCALE[idioma]),
      importe: euros(amountCents ?? gasto.amountCents),
    })
    : t("gasto.editar.aviso.soloPagado");

  /**
   * El importe de un campo, tal y como se ve al dejar de escribir: «60,00 €»
   * (como en el prototipo). Mientras se escribe, el texto es el que se está
   * escribiendo.
   */
  function importeFormateado(texto: string): string {
    const cents = parseEuros(texto);
    return cents === null ? texto : euros(cents);
  }

  async function guardar() {
    setEnviado(true);
    setError(null);
    if (faltaNombre || faltaImporte || faltaDesde || faltaRangoMin || faltaRangoMax) return;
    if (amountCents === null) return;
    setOcupado(true);
    try {
      // El nombre se manda tal cual: si el gasto tiene cargos pagados, el
      // núcleo no cambia lo pagado (la corrección de lo pagado es de UI2.12).
      await cliente.expenses.update(id, gasto.id, {
        name: nombre.trim(),
        amountCents,
        frequency: frecuencia,
        startPeriod: desde.trim(),
        // El margen: solo lo llevan los variables (y solo si tienen rango).
        ...(tieneRango && minCents !== null && maxCents !== null
          ? { estimateMinCents: minCents, estimateMaxCents: maxCents }
          : {}),
      });
      volver(rutaGasto(id, gasto.id));
    } catch (e) {
      setError(textoDeError(e));
      setOcupado(false);
    }
  }

  return (
    <VentanaFormulario
      titulo={t("gasto.editar.titulo", { nombre: gasto.name })}
      atras={rutaGasto(id, gasto.id)}
      onGuardar={() => void guardar()}
      ocupado={ocupado}
      pantalla="editar-gasto"
    >
      {error && <Aviso>{error}</Aviso>}

      {/* El aviso va arriba: dice qué va a cambiar antes de que se cambie nada. */}
      <Aviso tipo="info">{textoAviso}</Aviso>

      <Campo
        etiqueta={t("gastos.nuevo.nombre")}
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        error={enviado && faltaNombre ? t("gastos.nuevo.nombre.falta") : null}
        autoComplete="off"
      />

      {/* Lo pagado no lo cambia quien edita el gasto (otra persona de la casa
       * tiene que aprobarlo), así que corregirlo tiene su propia pantalla:
       * este interruptor lleva a ella. */}
      <Interruptor
        etiqueta={t("corregir.nombre.enLoPagado")}
        valor={false}
        onCambio={() => ir(rutaCorregirNombre(id, gasto.id))}
      />

      <Campo
        etiqueta={t("gastos.nuevo.importe")}
        inputMode="decimal"
        value={importe}
        onChange={(e) => setImporte(e.target.value)}
        onBlur={() => setImporte(importeFormateado(importe))}
        error={enviado && faltaImporte ? t("gastos.nuevo.importe.falta") : null}
      />

      {tieneRango && (
        <>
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
        </>
      )}

      {esVariable && (
        <Campo
          etiqueta={t("gastos.nuevo.preve")}
          inputMode="decimal"
          value={importe}
          onChange={(e) => setImporte(e.target.value)}
          onBlur={() => setImporte(importeFormateado(importe))}
          ayuda={t("gastos.nuevo.preve.ayuda")}
        />
      )}

      {/* El puntual ocurre una vez: no tiene desplegable de frecuencia. */}
      {frecuencia !== "once" && (
        <SelectorOpciones
          etiqueta={t("gastos.nuevo.cadaCuanto")}
          valor={t(`gastos.frecuencia.${frecuencia}`)}
          opciones={FRECUENCIAS.map((f) => ({ valor: f, texto: t(`gastos.frecuencia.${f}`) }))}
          onCambio={(valor) => {
            const opcion = FRECUENCIAS.find((f) => f === valor);
            if (opcion !== undefined) setFrecuencia(opcion);
          }}
        />
      )}

      <Campo
        etiqueta={t("gastos.nuevo.desde")}
        type="month"
        value={desde}
        onChange={(e) => setDesde(e.target.value)}
        error={enviado && faltaDesde ? t("gastos.nuevo.desde.falta") : null}
      />
    </VentanaFormulario>
  );
}

/**
 * «Gasto pagado»: un mes ya pagado, que ya no se puede cambiar (por eso no
 * lleva botones).
 */
export function GastoPagado(
  { id, expenseId, periodo }: { id: string; expenseId: string; periodo: string },
) {
  const { cliente, cuenta } = useAbierta();
  const { t, euros, idioma } = useT();
  const [carga, recargar] = useCarga(
    async () => ({
      gasto: await cliente.expenses.get(id, expenseId),
      cargos: await cliente.charges.list(id, { expenseId }),
      pagos: await cliente.payments.list(id, { expenseId }),
    }),
    [cliente, id, expenseId],
  );

  const barra = (
    <BarraConVolver
      titulo={carga.estado === "lista"
        ? t("gasto.pagado.titulo", {
          gasto: carga.datos.gasto.name,
          mes: textoDelMes(periodo, LOCALE[idioma]),
        })
        : t("comun.cargando")}
      atras={rutaGasto(id, expenseId)}
    />
  );
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="gasto-pagado"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="gasto-pagado">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }

  const { gasto, cargos, pagos } = carga.datos;
  const locale = LOCALE[idioma];
  const yo = cuenta.person.personId;
  // El cargo de ese mes y el pago que lo cubre.
  const cargo = cargos.find((c) => c.period === periodo);
  const pago = cargo?.paymentId === null || cargo?.paymentId === undefined
    ? undefined
    : pagos.find((p) => p.id === cargo.paymentId);
  // Si el pago salió del bote, lo dice el texto (el bote es el pagador sin
  // persona).
  const delBote = pago?.payers.some((pagador) => pagador.userId === null) ?? false;

  return (
    <Ventana barra={barra} pantalla="gasto-pagado">
      {cargo !== undefined && (
        <p className="t-cuerpo t-cuerpo-fuerte" style={{ margin: 0 }}>
          {euros(cargo.amountCents)}
        </p>
      )}

      {pago !== undefined && (
        <p className="t-pequeno t-secundario" style={{ margin: 0 }}>
          {delBote
            ? t("gasto.pagado.conBote", { fecha: textoDeFecha(pago.paidAt, locale) })
            : t("gasto.pagado.sinBote", { fecha: textoDeFecha(pago.paidAt, locale) })}
        </p>
      )}

      <h2 className="t-titulo-seccion seccion">{t("gasto.seccion.responsables")}</h2>
      {gasto.responsibles.length === 0
        ? (
          <div className="vacio">
            <p className="t-cuerpo t-secundario">{t("responsables.explicacion")}</p>
          </div>
        )
        : gasto.responsibles.map((responsable) => (
          <FilaPersona
            key={responsable.userId}
            nombre={nombreDeResponsable(responsable, yo, cuenta, t)}
            estado={parteDe(responsable.userId, cargo, euros)}
          />
        ))}

      <Aviso tipo="info">{t("gasto.pagado.aviso")}</Aviso>
    </Ventana>
  );
}

/**
 * La parte que le toca a una persona en un cargo (la dice el núcleo) o `null`
 * si todavía no hay cargo (o si esa persona no paga de ese cargo).
 */
function parteDe(
  userId: string,
  cargo: Charge | undefined,
  euros: (centimos: number) => string,
): string | undefined {
  const parte = cargo?.shares.find((s) => s.userId === userId);
  if (parte === undefined) return undefined;
  return euros(parte.amountCents);
}

/**
 * El distintivo de un cargo: previsto, pagado o no se paga.
 *
 * El `DistintivoEstado` no tiene el texto «Previsto», así que ese distintivo se
 * pinta aquí (con su icono, para que el estado no se diga solo con el color).
 */
function distintivoDeCargo(cargo: Charge, t: ReturnType<typeof useT>["t"]): ReactNode {
  if (cargo.status === "paid") return <DistintivoEstado estado="pagado" />;
  if (cargo.status === "skipped") return <DistintivoEstado estado="noSePaga" />;
  return (
    <span className="distintivo distintivo--pendiente">
      <IconoPendiente />
      {t("gasto.estado.previsto")}
    </span>
  );
}

/**
 * El primer mes que no está pagado: el aviso dice desde cuándo cambia lo
 * previsto, y lo pagado no cambia nunca.
 *
 * Los cargos vienen del mes más reciente al más antiguo: el primero que no
 * está pagado es el último de los que quedan.
 */
function primerMesSinPagar(cargos: Charge[]): string {
  const sinPagar = cargos.filter((cargo) => cargo.status !== "paid");
  const primero = sinPagar[sinPagar.length - 1];
  return primero?.period ?? periodOf(new Date());
}

/**
 * El nombre de un mes, en minúscula y con el año («diciembre de 2026»).
 *
 * Lo escribe el `Intl` del idioma de la pasada, así que cada idioma dice el
 * mes como lo dice él.
 */
function textoDelMes(periodo: string, locale: string): string {
  const partes = parsePeriod(periodo);
  if (partes === null) return periodo;
  // El primer día del mes: así el texto no depende del huso del equipo.
  const fecha = new Date(partes.year, partes.month - 1, 1);
  return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" })
    .format(fecha)
    .toLocaleLowerCase();
}

/**
 * La fecha de un pago, tal y como la pone el prototipo («3 de noviembre de
 * 2026»).
 */
function textoDeFecha(fecha: string, locale: string): string {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  if (partes === null) return fecha;
  // La fecha se construye con sus partes: así no depende del huso del equipo.
  const dia = new Date(Number(partes[1]), Number(partes[2]) - 1, Number(partes[3]));
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" })
    .format(dia);
}

/** El resumen del gasto: el importe, cada cuánto se paga y de qué tipo es. */
export function resumen(
  gasto: Expense,
  t: ReturnType<typeof useT>["t"],
  euros: ReturnType<typeof useT>["euros"],
): string {
  return [
    euros(gasto.amountCents),
    t(`gastos.frecuencia.${gasto.frequency}`),
    t(CATEGORIAS[gasto.category]),
  ].join(" · ");
}

/**
 * El nombre de un responsable.
 *
 * En local la casa todavía no guarda el nombre de quien la crea: el mío lo sé
 * yo (como en «Miembros»).
 */
export function nombreDeResponsable(
  responsable: { userId: string; name: string },
  yo: string,
  cuenta: { person: { personId: string }; name: string },
  t: ReturnType<typeof useT>["t"],
): string {
  if (responsable.name) return responsable.name;
  return responsable.userId === yo ? cuenta.name : t("comun.sinNombre");
}
