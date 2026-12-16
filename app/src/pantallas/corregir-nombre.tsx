// Las tres pantallas de corregir el nombre de algo ya pagado: el formulario
// (el nombre nuevo y si se corrige también en lo pagado), lo que ve quien pidió
// la corrección (que queda pendiente de que otra persona la apruebe) y lo que
// ve esa otra persona, que la aprueba o la rechaza.
//
// Lo ya pagado no se cambia (regla 12), pero **el nombre sí**: por eso la
// corrección nace pendiente y otra persona de la casa tiene que decidir sobre
// ella.
import { type Charge, type Expense, parsePeriod } from "@core";
import { type ReactNode, useState } from "react";
import { useCarga } from "../carga.ts";
import { type Idioma, useT } from "../i18n/index.tsx";
import { ir } from "../rutas.tsx";
import { useAbierta } from "../sesion.tsx";
import {
  Aviso,
  Avatar,
  BarraConVolver,
  Boton,
  Campo,
  DistintivoEstado,
  FilaMes,
  Interruptor,
  Ventana,
  VentanaFormulario,
} from "../ui/componentes.tsx";
import { IconoPendiente } from "../ui/iconos.tsx";
import { Cargando, ErrorDeCarga } from "./estados.tsx";

/** El `locale` de cada idioma: el mismo que usa el `Intl` de la app. */
const LOCALE: Record<Idioma, string> = { es: "es-ES", ca: "ca-ES", en: "en-GB" };

/** La ruta del detalle de un gasto. */
function rutaGasto(id: string, expenseId: string): string {
  return `/casa/${encodeURIComponent(id)}/gasto/${encodeURIComponent(expenseId)}`;
}

/** La ruta del formulario de «Corregir el nombre». */
function rutaCorregirNombre(id: string, expenseId: string): string {
  return `${rutaGasto(id, expenseId)}/corregir-nombre`;
}

/** La ruta de la corrección pendiente (la ve quien la pidió). */
function rutaCorreccionPendiente(id: string, expenseId: string): string {
  return `${rutaCorregirNombre(id, expenseId)}/pendiente`;
}

/** La ruta de la lista de gastos de la casa. */
function rutaGastos(id: string): string {
  return `/casa/${encodeURIComponent(id)}/gastos`;
}

/**
 * «Corregir el nombre»: el nombre nuevo del gasto y si se corrige también en
 * lo ya pagado.
 *
 * Lo pagado no lo cambia quien lo pide: el núcleo deja la corrección pendiente
 * y otra persona de la casa tiene que aprobarla.
 */
export function CorregirElNombre({ id, expenseId }: { id: string; expenseId: string }) {
  const { cliente } = useAbierta();
  const { t } = useT();
  const [carga, recargar] = useCarga(
    async () => ({
      gasto: await cliente.expenses.get(id, expenseId),
      cargos: await cliente.charges.list(id, { expenseId }),
    }),
    [cliente, id, expenseId],
  );

  const barra = <BarraConVolver titulo={t("comun.cargando")} atras={rutaGasto(id, expenseId)} />;
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="corregir-nombre"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="corregir-nombre">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }

  return (
    <FormularioCorregirNombre id={id} gasto={carga.datos.gasto} cargos={carga.datos.cargos} />
  );
}

/**
 * El formulario de «Corregir el nombre»: el nombre nuevo y el interruptor de
 * corregirlo también en lo pagado.
 *
 * El formulario se pinta aparte (con los datos ya cargados) para que el
 * nombre y el interruptor salgan con el valor que tenían al abrirlo.
 */
function FormularioCorregirNombre(
  { id, gasto, cargos }: { id: string; gasto: Expense; cargos: Charge[] },
) {
  const { cliente } = useAbierta();
  const { t, error: textoDeError } = useT();
  // El nombre nuevo: el que tenía el gasto, para corregirlo (no para
  // escribirlo de cero).
  const [nombre, setNombre] = useState(gasto.name);
  // El interruptor sale encendido: corregir lo pagado es lo que se viene a
  // hacer aquí.
  const [corregirEnLoPagado, setCorregirEnLoPagado] = useState(true);
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  // Los meses ya pagados: los que siguen con el nombre viejo y necesitan que
  // otra persona de la casa apruebe el nombre nuevo.
  const pagados = cargos.filter((cargo) => cargo.status === "paid");
  const faltaNombre = nombre.trim() === "";

  async function guardar() {
    setEnviado(true);
    setError(null);
    if (faltaNombre) return;
    setOcupado(true);
    try {
      await cliente.expenses.update(id, gasto.id, {
        name: nombre.trim(),
        // Con el interruptor encendido, el nombre nuevo se pide también para
        // lo pagado (otra persona de la casa tiene que aprobarlo).
        correctPaid: corregirEnLoPagado,
      });
      // Con meses pagados, lo pagado no cambia todavía: se va a la corrección
      // pendiente (la ve quien la pidió). Sin ellos, el nombre ya está
      // cambiado y se vuelve al gasto.
      if (pagados.length > 0) ir(rutaCorreccionPendiente(id, gasto.id));
      else ir(rutaGasto(id, gasto.id));
    } catch (e) {
      setError(textoDeError(e));
      setOcupado(false);
    }
  }

  return (
    <VentanaFormulario
      titulo={t("corregir.nombre.titulo", { nombre: gasto.name })}
      atras={rutaGasto(id, gasto.id)}
      onGuardar={() => void guardar()}
      ocupado={ocupado}
      pantalla="corregir-nombre"
    >
      {error && <Aviso>{error}</Aviso>}

      <Campo
        etiqueta={t("corregir.nombre")}
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        error={enviado && faltaNombre ? t("corregir.nombre.falta") : null}
        autoComplete="off"
      />

      {/* El aviso va debajo del campo: dice que lo pagado no lo cambia quien lo
       * pide (otra persona de la casa tiene que aprobarlo). Sin meses pagados
       * no hay nada que avisar. */}
      {pagados.length > 0 && (
        <Aviso tipo="info">
          {t("corregir.nombre.aviso", { n: pagados.length, nombre: gasto.name })}
        </Aviso>
      )}

      <Interruptor
        etiqueta={t("corregir.nombre.enLoPagado")}
        valor={corregirEnLoPagado}
        onCambio={setCorregirEnLoPagado}
      />
    </VentanaFormulario>
  );
}

/**
 * «Corrección pendiente»: lo que ve quien pidió la corrección.
 *
 * El gasto ya se llama como se pidió, pero los meses ya pagados siguen con el
 * nombre viejo hasta que otra persona de la casa apruebe la corrección.
 */
export function CorreccionPendiente({ id, expenseId }: { id: string; expenseId: string }) {
  const { cliente } = useAbierta();
  const { t, euros, idioma } = useT();
  const [carga, recargar] = useCarga(
    async () => ({
      gasto: await cliente.expenses.get(id, expenseId),
      cargos: await cliente.charges.list(id, { expenseId }),
      // El nombre viejo de lo pagado solo está en las correcciones: el gasto
      // solo dice que tiene una pendiente.
      correcciones: await cliente.nameCorrections.list(id, { status: "pending" }),
    }),
    [cliente, id, expenseId],
  );

  const barra = (
    <BarraConVolver
      titulo={carga.estado === "lista" ? carga.datos.gasto.name : t("comun.cargando")}
      atras={rutaGasto(id, expenseId)}
    />
  );
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="correccion-pendiente"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="correccion-pendiente">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }

  const { gasto, cargos, correcciones } = carga.datos;
  const locale = LOCALE[idioma];
  // La corrección pendiente de este gasto: la que otra persona tiene que
  // aprobar. Si ya la han aprobado, no está y no sale ni el distintivo ni el
  // texto.
  const pendienteId = gasto.pendingNameCorrection?.id ?? null;
  const pendiente = pendienteId === null
    ? undefined
    : correcciones.find((correccion) => correccion.id === pendienteId);

  return (
    <Ventana barra={barra} pantalla="correccion-pendiente">
      {pendiente !== undefined && (
        <>
          {/* El distintivo del estado de la corrección. El `DistintivoEstado`
           * no admite un texto propio y los componentes de `ui/` no se tocan,
           * así que se pinta aquí (con su icono, para que el estado no se diga
           * solo con el color). */}
          <span className="distintivo distintivo--pendiente">
            <IconoPendiente />
            {t("corregir.pendiente.titulo")}
          </span>
          <p className="t-cuerpo" style={{ margin: 0 }}>
            {t("corregir.pendiente.texto", { nombre: pendiente.oldName })}
          </p>
        </>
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
    </Ventana>
  );
}

/**
 * «Corrección por aprobar»: lo que ve otra persona de la casa.
 *
 * Quien pidió la corrección no puede aprobarla (el núcleo lo rechaza): a esa
 * persona solo se le enseña «Rechazar» (así retira lo que pidió).
 */
export function CorreccionPorAprobar({ id, correctionId }: { id: string; correctionId: string }) {
  const { cliente, cuenta } = useAbierta();
  const { t, tn, error: textoDeError } = useT();
  const [carga, recargar] = useCarga(
    async () => {
      const correcciones = await cliente.nameCorrections.list(id, { status: "pending" });
      const correccion = correcciones.find((c) => c.id === correctionId);
      // La corrección no está pendiente (ya se decidió, o no existe): el
      // núcleo dice por qué. Preguntárselo al núcleo no cambia nada (el suceso
      // se rechaza antes de guardarse) y su error es el que se enseña.
      if (correccion === undefined) return await cliente.nameCorrections.approve(id, correctionId);
      return correccion;
    },
    [cliente, id, correctionId],
  );
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const barra = <BarraConVolver titulo={t("corregir.porAprobar.titulo")} atras={rutaGastos(id)} />;
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="correccion-por-aprobar"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="correccion-por-aprobar">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }

  const correccion = carga.datos;
  // Quien la pidió: su nombre (o «Sin nombre» si no lo tiene).
  const nombre = correccion.requestedBy.name || t("comun.sinNombre");
  const letra = nombre.trim()[0]?.toLocaleUpperCase() ?? "?";
  // Quien mira: si la pidió, no puede aprobarla.
  const esMia = correccion.requestedBy.userId === cuenta.person.personId;

  /**
   * Lo que dice la corrección: el nombre de quien la pidió, el nombre viejo y
   * el nuevo, y a cuántos meses ya pagados afecta.
   *
   * `tn` elige la forma del plural y pone el número («1 mes» o «3 meses»); los
   * nombres los pone la propia clave.
   */
  const texto = tn("corregir.texto", correccion.chargesCount)
    .replaceAll("{nombre}", nombre)
    .replaceAll("{antiguo}", correccion.oldName)
    .replaceAll("{nuevo}", correccion.newName);

  async function decide(aprobar: boolean) {
    setOcupado(true);
    setError(null);
    try {
      if (aprobar) await cliente.nameCorrections.approve(id, correctionId);
      else await cliente.nameCorrections.reject(id, correctionId);
      // Se va a la lista de gastos (y no hacia atrás: atrás está la
      // corrección, que ya no existe).
      ir(rutaGastos(id));
    } catch (e) {
      setError(textoDeError(e));
      setOcupado(false);
    }
  }

  return (
    <Ventana barra={barra} pantalla="correccion-por-aprobar">
      {error && <Aviso>{error}</Aviso>}

      <div className="tarjeta">
        <div className="tarjeta__cabecera">
          <Avatar letra={letra} />
          <p className="t-cuerpo" style={{ margin: 0 }}>{texto}</p>
        </div>

        <div className="fila-reparto">
          {/* Quien pidió la corrección no puede aprobarla: no se le enseña el
           * botón (el núcleo lo rechazaría). */}
          {!esMia && (
            <Boton ancho disabled={ocupado} onClick={() => void decide(true)}>
              {t("corregir.aprobar")}
            </Boton>
          )}
          {/* Rechazar la corrección no destruye nada (solo la rechaza): por
              eso va en peligro secundario, con borde y texto rojos. */}
          <Boton
            tipo="peligro-secundario"
            ancho
            disabled={ocupado}
            onClick={() => void decide(false)}
          >
            {t("corregir.rechazar")}
          </Boton>
        </div>
      </div>
    </Ventana>
  );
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
