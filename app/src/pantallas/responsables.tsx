// Las tres pantallas de los responsables de un gasto: quién se hace responsable
// y cómo se reparte (el gasto que se está creando), el gasto que ya cuenta (y
// quién falta por aceptarlo) y lo que ve la persona a la que lo han puesto (con
// su rechazo).
//
// El reparto se elige **antes** de que el gasto exista: se guarda en el
// `localStorage` y «Nuevo gasto» lo lee cuando guarda el gasto.
import { type Category, type Expense, type ExpenseSplit, type Member, periodOf } from "@core";
import { useState } from "react";
import { useCarga } from "../carga.ts";
import { type Clave, useT } from "../i18n/index.tsx";
import { volver } from "../rutas.tsx";
import { useAbierta } from "../sesion.tsx";
import {
  Aviso,
  Avatar,
  BarraConVolver,
  Boton,
  Dialogo,
  FilaPersona,
  Interruptor,
  Segmentos,
  TarjetaImporte,
  Ventana,
  VentanaFormulario,
} from "../ui/componentes.tsx";
import { IconoCheck, IconoPendiente } from "../ui/iconos.tsx";
import { Cargando, ErrorDeCarga } from "./estados.tsx";

/** La clave del `localStorage` donde se guarda el reparto que se ha elegido. */
const CLAVE_REPARTO = "cuentasdecasa.reparto";

/**
 * El tipo del gasto, con el texto que le pone el prototipo («Fijo», «Variable»
 * o «Puntual»).
 */
const CATEGORIAS: Record<Category, Clave> = {
  fixed: "gastos.nuevo.tipo.fijo",
  variable: "gastos.nuevo.tipo.variable",
  assigned: "gastos.nuevo.tipo.puntual",
};

/** El reparto elegido: cómo se reparte el gasto y quién responde de él. */
export interface RepartoElegido {
  /** Cómo se reparte. */
  split: ExpenseSplit;
  /**
   * Los responsables (sus ids). `null` si el gasto es de todos los que
   * participan (lo pone el núcleo cuando no hay lista).
   */
  responsibles: string[] | null;
}

/**
 * Lee el reparto elegido (o `null` si no hay ninguno).
 *
 * Es el puente entre las dos pantallas: «Nuevo gasto» deja aquí el reparto por
 * defecto de la casa (para su tipo de gasto) y la pantalla de repartos deja el
 * que elige la persona.
 */
export function leeReparto(): RepartoElegido | null {
  const texto = localStorage.getItem(CLAVE_REPARTO);
  if (texto === null) return null;
  try {
    const dato = JSON.parse(texto) as Partial<RepartoElegido>;
    if (dato.split !== "income" && dato.split !== "shares") return null;
    if (dato.responsibles !== null && !Array.isArray(dato.responsibles)) return null;
    return { split: dato.split, responsibles: dato.responsibles ?? null };
  } catch {
    // Una clave que no se puede leer no vale: se empieza por el de la casa.
    return null;
  }
}

/** Guarda el reparto elegido. */
export function guardaReparto(reparto: RepartoElegido): void {
  localStorage.setItem(CLAVE_REPARTO, JSON.stringify(reparto));
}

/** Borra el reparto elegido (cuando el gasto ya está creado con él). */
export function borraReparto(): void {
  localStorage.removeItem(CLAVE_REPARTO);
}

/** La ruta del formulario de «Nuevo gasto». */
function rutaNuevoGasto(id: string): string {
  return `/casa/${encodeURIComponent(id)}/gasto/nuevo`;
}

/** La ruta de la lista de gastos de la casa. */
function rutaGastos(id: string): string {
  return `/casa/${encodeURIComponent(id)}/gastos`;
}

/**
 * «Responsables y reparto»: quién se hace responsable del gasto que se está
 * creando y cómo se reparte.
 *
 * El gasto todavía no existe (lo guarda «Nuevo gasto»), así que lo que se elige
 * aquí se guarda en el `localStorage` y «Nuevo gasto» lo manda al crear el
 * gasto.
 */
export function RepartoDelGasto({ id }: { id: string }) {
  const { cliente, cuenta } = useAbierta();
  const { t, error: textoDeError } = useT();
  const [carga, recargar] = useCarga(
    async () => ({
      miembros: await cliente.members.list(id),
      casa: await cliente.houses.get(id),
    }),
    [cliente, id],
  );
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  // Lo que ya estaba elegido (si se vuelve a esta pantalla): el interruptor sale
  // apagado si alguien está marcado y el reparto es el que se eligió.
  const [inicial] = useState(() => leeReparto());
  const [todos, setTodos] = useState(
    inicial === null || inicial.responsibles === null || inicial.responsibles.length === 0,
  );
  const [elegidos, setElegidos] = useState<string[]>(inicial?.responsibles ?? []);
  const [split, setSplit] = useState<ExpenseSplit | null>(inicial?.split ?? null);

  const barra = <BarraConVolver titulo={t("gastos.nuevo.reparto")} atras={rutaNuevoGasto(id)} />;
  if (carga.estado === "cargando") return <Ventana barra={barra}><Cargando /></Ventana>;
  if (carga.estado === "error") {
    return <Ventana barra={barra}><ErrorDeCarga error={carga.error} onReintentar={recargar} /></Ventana>;
  }

  const { casa, miembros } = carga.datos;
  const yo = cuenta.person.personId;
  // Las personas que participan: solo ellas reparten el gasto de la casa.
  const personas = miembros.filter((miembro) => miembro.participates);

  // Nadie participa en la casa: no hay a quién ponerlo de responsable.
  if (personas.length === 0) {
    return (
      <Ventana barra={barra}>
        <div className="vacio">
          <p className="t-cuerpo t-secundario">{t("responsables.explicacion")}</p>
        </div>
      </Ventana>
    );
  }

  /** Marca o desmarca a alguien (el interruptor apagado es el que deja elegir). */
  function alterna(userId: string, marcada: boolean) {
    setElegidos((previos) =>
      marcada ? [...previos, userId] : previos.filter((otro) => otro !== userId)
    );
  }

  async function guardar() {
    setOcupado(true);
    setError(null);
    try {
      // El gasto aún no existe: aquí solo se guarda lo elegido, y «Nuevo
      // gasto» lo manda al crear el gasto.
      guardaReparto({
        split: split ?? casa.fixedSplit,
        // Con el interruptor encendido el gasto es de todos los que participan.
        // Y si no se ha marcado a nadie, también: el gasto es de todos.
        responsibles: todos || elegidos.length === 0 ? null : elegidos,
      });
      volver(rutaNuevoGasto(id));
    } catch (e) {
      setError(textoDeError(e));
      setOcupado(false);
    }
  }

  return (
    <VentanaFormulario
      titulo={t("gastos.nuevo.reparto")}
      atras={rutaNuevoGasto(id)}
      onGuardar={() => void guardar()}
      ocupado={ocupado}
    >
      {error && <Aviso>{error}</Aviso>}

      <p className="t-cuerpo" style={{ margin: 0 }}>{t("responsables.explicacion")}</p>

      <Interruptor
        etiqueta={t("responsables.todos")}
        valor={todos}
        onCambio={(encendido) => setTodos(encendido)}
      />

      {personas.map((miembro) => (
        <FilaPersona
          key={miembro.userId}
          nombre={nombreDe(miembro, yo, cuenta.name, t)}
          estado={miembro.userId === yo ? t("responsables.tu") : undefined}
          // Encendido, el gasto es de todos: no hay a quién elegir.
          casilla={!todos}
          marcada={elegidos.includes(miembro.userId)}
          onCambio={(marcada) => alterna(miembro.userId, marcada)}
        />
      ))}

      <Segmentos
        etiqueta={t("responsables.comoSeReparte")}
        valor={split ?? casa.fixedSplit}
        opciones={[
          { valor: "shares", texto: t("reparto.shares.opcion") },
          { valor: "income", texto: t("reparto.income.opcion") },
        ]}
        onCambio={(valor) => setSplit(valor)}
      />
    </VentanaFormulario>
  );
}

/**
 * «Gasto por aceptar»: el gasto que ya cuenta y quién falta por aceptarlo.
 *
 * Los botones de «Editar» y «Dejar el gasto» son de UI2.9: hasta que esa
 * pantalla exista no llevan a ningún sitio.
 */
export function GastoPorAceptar({ id, expenseId }: { id: string; expenseId: string }) {
  const { cliente, cuenta } = useAbierta();
  const { t, euros } = useT();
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
  if (carga.estado === "cargando") return <Ventana barra={barra}><Cargando /></Ventana>;
  if (carga.estado === "error") {
    return <Ventana barra={barra}><ErrorDeCarga error={carga.error} onReintentar={recargar} /></Ventana>;
  }

  const { gasto } = carga.datos;
  const yo = cuenta.person.personId;
  // El primero que falta por aceptar (si lo hay): es quien puede rechazarlo.
  const pendiente = gasto.responsibles.find((responsable) => responsable.status === "pending");

  return (
    <Ventana barra={barra}>
      <p className="t-cuerpo t-cuerpo-fuerte" style={{ margin: 0 }}>
        {resumen(gasto, t, euros)}
      </p>

      <h2 className="t-titulo-seccion seccion">{t("responsables.seccion")}</h2>
      {gasto.responsibles.length === 0
        ? (
          <div className="vacio">
            <p className="t-cuerpo t-secundario">{t("responsables.explicacion")}</p>
          </div>
        )
        : gasto.responsibles.map((responsable) => (
          <FilaResponsable
            key={responsable.userId}
            nombre={nombreDeResponsable(responsable, yo, cuenta, t)}
            status={responsable.status}
          />
        ))}

      {pendiente !== undefined && (
        <p className="t-pequeno t-secundario" style={{ margin: 0 }}>
          {t("responsables.aviso", { nombre: nombreDeResponsable(pendiente, yo, cuenta, t) })}
        </p>
      )}

      <div style={{ display: "flex", gap: "var(--space-2)" }}>
        {/* Los dos botones son de UI2.9: mientras no exista esa pantalla no hacen nada. */}
        <Boton tipo="secundario" ancho>{t("gasto.editar")}</Boton>
        <Boton tipo="fantasma" ancho>{t("gasto.dejar")}</Boton>
      </div>
    </Ventana>
  );
}

/**
 * «Te toca aceptar»: lo que ve la persona a la que han puesto de responsable.
 *
 * Si no lo tiene pendiente (ya lo aceptó o lo rechazó), no sale ni el aviso ni
 * los botones: solo el resumen y la lista de responsables.
 */
export function TeTocaAceptar({ id, expenseId }: { id: string; expenseId: string }) {
  const { cliente, cuenta } = useAbierta();
  const { t, euros, error: textoDeError } = useT();
  const [carga, recargar] = useCarga(
    async () => ({
      gasto: await cliente.expenses.get(id, expenseId),
      cargos: await cliente.charges.list(id, { expenseId }),
    }),
    [cliente, id, expenseId],
  );
  const [rechazando, setRechazando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const barra = <BarraConVolver titulo={t("responsables.titulo")} atras={rutaGastos(id)} />;
  if (carga.estado === "cargando") return <Ventana barra={barra}><Cargando /></Ventana>;
  if (carga.estado === "error") {
    return <Ventana barra={barra}><ErrorDeCarga error={carga.error} onReintentar={recargar} /></Ventana>;
  }

  const { gasto, cargos } = carga.datos;
  const yo = cuenta.person.personId;
  // Lo que le toca a quien mira: solo si lo tiene pendiente de aceptar.
  const mio = gasto.responsibles.find((responsable) =>
    responsable.userId === yo && responsable.status === "pending"
  );
  // La parte del mes en curso: la dice el núcleo (el cargo y sus partes), no la
  // interfaz. Si el gasto aún no tiene cargo, no hay nada que enseñar.
  const cargo = cargos.find((c) => c.period === periodOf(new Date()));
  const parte = cargo?.shares.find((s) => s.userId === yo) ?? null;

  async function contesta(acepta: boolean) {
    setOcupado(true);
    setError(null);
    try {
      if (acepta) await cliente.expenses.accept(id, expenseId);
      else await cliente.expenses.reject(id, expenseId);
      volver(rutaGastos(id));
    } catch (e) {
      setError(textoDeError(e));
      setOcupado(false);
      setRechazando(false);
    }
  }

  return (
    <Ventana barra={barra}>
      {error && <Aviso>{error}</Aviso>}

      <p className="t-cuerpo t-cuerpo-fuerte" style={{ margin: 0 }}>
        {resumen(gasto, t, euros)}
      </p>

      {mio !== undefined && (
        <p className="t-cuerpo" style={{ margin: 0 }}>
          {t("responsables.teToca", { gasto: gasto.name })}
        </p>
      )}

      {/* La tarjeta solo si lo tiene pendiente de aceptar: si ya lo aceptó o lo
       * rechazó, quien mira solo ve el resumen y los responsables. */}
      {mio !== undefined && parte !== null && (
        <TarjetaImporte
          etiqueta={t("responsables.teToca.importe")}
          importe={euros(parte.amountCents)}
          apoyo={t("responsables.teToca.apoyo", { importe: euros(gasto.amountCents) })}
        />
      )}

      <h2 className="t-titulo-seccion seccion">{t("responsables.seccion")}</h2>
      {gasto.responsibles.length === 0
        ? (
          <div className="vacio">
            <p className="t-cuerpo t-secundario">{t("responsables.explicacion")}</p>
          </div>
        )
        : gasto.responsibles.map((responsable) => (
          <FilaResponsable
            key={responsable.userId}
            nombre={nombreDeResponsable(responsable, yo, cuenta, t)}
            status={responsable.status}
          />
        ))}

      {mio !== undefined && (
        <>
          <div style={{ display: "flex", gap: "var(--space-2)" }}>
            <Boton ancho disabled={ocupado} onClick={() => void contesta(true)}>
              {t("responsables.aceptar")}
            </Boton>
            <Boton
              tipo="peligro"
              ancho
              disabled={ocupado}
              onClick={() => setRechazando(true)}
            >
              {t("responsables.rechazar")}
            </Boton>
          </div>

          <Dialogo
            abierto={rechazando}
            titulo={t("responsables.rechazar")}
            confirmar={t("responsables.rechazar")}
            peligro
            onConfirmar={() => void contesta(false)}
            onCancelar={() => setRechazando(false)}
          >
            <p>{t("responsables.rechazar.mensaje")}</p>
          </Dialogo>
        </>
      )}
    </Ventana>
  );
}

/**
 * La fila de un responsable: su avatar, su nombre y su estado.
 *
 * El `FilaPersona` no admite un distintivo en su estado (es un texto), así que
 * la fila se pinta aquí, con las mismas clases.
 */
function FilaResponsable(
  { nombre, status }: {
    nombre: string;
    status: "pending" | "accepted" | "rejected";
  },
) {
  const letra = nombre.trim()[0]?.toLocaleUpperCase() ?? "?";
  return (
    <div className="fila-persona">
      <Avatar letra={letra} />
      <span className="fila-persona__texto">
        <span className="fila-persona__nombre">{nombre}</span>
      </span>
      <span className="fila-persona__derecha">
        <DistintivoResponsable status={status} />
      </span>
    </div>
  );
}

/**
 * El estado de un responsable: con su icono y su texto, para que el estado no
 * se diga solo con el color.
 *
 * El `DistintivoEstado` no admite un texto propio y los componentes de `ui/` no
 * se tocan, así que el distintivo se pinta aquí.
 */
function DistintivoResponsable({ status }: { status: "pending" | "accepted" | "rejected" }) {
  const { t } = useT();
  if (status === "accepted") {
    return (
      <span className="distintivo distintivo--pagado">
        <IconoCheck />
        {t("responsables.aceptado")}
      </span>
    );
  }
  if (status === "rejected") {
    return (
      <span className="distintivo distintivo--pendiente">
        <IconoPendiente />
        {t("responsables.rechazado")}
      </span>
    );
  }
  return (
    <span className="distintivo distintivo--pendiente">
      <IconoPendiente />
      {t("responsables.porAceptar")}
    </span>
  );
}

/** El resumen del gasto: el importe, cada cuánto se paga y de qué tipo es. */
function resumen(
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
 * El nombre de una persona de la casa.
 *
 * En local la casa todavía no guarda el nombre de quien la crea: el mío lo sé
 * yo (como en «Miembros»).
 */
function nombreDe(
  miembro: Member,
  yo: string,
  miNombre: string,
  t: ReturnType<typeof useT>["t"],
): string {
  if (miembro.name) return miembro.name;
  return miembro.userId === yo ? miNombre : t("comun.sinNombre");
}

/**
 * El nombre de un responsable.
 *
 * En local la casa todavía no guarda el nombre de quien la crea: el mío lo sé
 * yo (como en «Miembros»).
 */
function nombreDeResponsable(
  responsable: { userId: string; name: string },
  yo: string,
  cuenta: { person: { personId: string }; name: string },
  t: ReturnType<typeof useT>["t"],
): string {
  if (responsable.name) return responsable.name;
  return responsable.userId === yo ? cuenta.name : t("comun.sinNombre");
}
