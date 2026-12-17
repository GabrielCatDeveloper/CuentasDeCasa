// El plan de pagos de una persona: el formulario donde un admin parte en
// plazos lo que esa persona tiene que poner en el bote; y, si ya hay un plan,
// el plan que hay (con el botón para quitarlo).
import { type Account, type Member, parseEuros } from "@core";
import { useState } from "react";
import { useCarga } from "../carga.ts";
import { type Idioma, useT } from "../i18n/index.tsx";
import { volver } from "../rutas.tsx";
import { useAbierta } from "../sesion.tsx";
import {
  Aviso,
  BarraConVolver,
  Boton,
  Campo,
  Fila,
  Ventana,
  VentanaFormulario,
} from "../ui/componentes.tsx";
import { Cargando, ErrorDeCarga } from "./estados.tsx";

/** El `locale` de cada idioma: el mismo que usa el `Intl` de la app. */
const LOCALE: Record<Idioma, string> = { es: "es-ES", ca: "ca-ES", en: "en-GB" };

/** Un plazo del formulario: lo que se ha escrito y el día hasta el que se pone. */
interface Plazo {
  /** Lo escrito en el campo del importe (aún puede no ser un importe válido). */
  texto: string;
  /** El día hasta el que se puede poner este plazo («YYYY-MM-DD»). */
  dueOn: string;
}

/**
 * El plan de pagos de una persona: el formulario donde se parte en plazos lo
 * que esa persona tiene que poner en el bote.
 */
export function PlanDePagos({ id, userId }: { id: string; userId: string }) {
  const { cliente, cuenta } = useAbierta();
  const { t, euros, idioma, error: textoDeError } = useT();
  const [carga, recargar] = useCarga(async () => {
    const [cuota, plan, miembros] = await Promise.all([
      // Lo que tiene que poner es su cuota del mes en curso: lo dice el núcleo.
      cliente.quota.get(id),
      // El plan que ya hay, si lo hay.
      cliente.members.paymentPlan(id, userId),
      cliente.members.list(id),
    ]);
    return { cuota, plan, miembros };
  }, [cliente, id, userId]);
  /* Los plazos que se están escribiendo: hasta que se toca algo, el primero
   * lleva todo lo que hay que poner y la fecha de hoy. */
  const [plazos, setPlazos] = useState<Plazo[] | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nombre = carga.estado === "lista"
    ? nombreDe(carga.datos.miembros, userId, cuenta, t)
    : "";
  const titulo = carga.estado === "lista" ? t("plan.titulo.de", { nombre }) : t("comun.cargando");
  const atras = rutaMiembro(id, userId);
  const barra = <BarraConVolver titulo={titulo} atras={atras} />;

  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="plan-pagos"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="plan-pagos">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }

  const { cuota, plan } = carga.datos;
  // Lo que tiene que poner: su línea de la cuota del mes en curso.
  const debe = cuota.people.find((p) => p.userId === userId)?.dueCents ?? 0;
  const lista = plazos ?? [{ texto: euros(debe), dueOn: hoy(cliente.reloj.now()) }];
  // Los plazos, en céntimos enteros: lo que no se entiende no cuenta.
  const suma = lista.reduce((total, p) => total + (parseEuros(p.texto) ?? 0), 0);
  // Los plazos tienen que sumar exactamente lo que tiene que poner.
  const cuadra = suma === debe;

  function cambia(i: number, patch: Partial<Plazo>) {
    setPlazos(lista.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  }

  function anadir() {
    // El plazo nuevo viene vacío: a cero y con la fecha de hoy.
    setPlazos([...lista, { texto: euros(0), dueOn: hoy(cliente.reloj.now()) }]);
  }

  async function guardar() {
    if (ocupado || !cuadra) return;
    setOcupado(true);
    setError(null);
    try {
      await cliente.members.setPaymentPlan(
        id,
        userId,
        lista.map((p) => ({ amountCents: parseEuros(p.texto) ?? 0, dueOn: p.dueOn })),
      );
      // A la ficha de la persona: allí se ve el plan.
      volver(atras);
    } catch (e) {
      setError(textoDeError(e));
      setOcupado(false);
    }
  }

  async function quitar() {
    setOcupado(true);
    setError(null);
    try {
      await cliente.members.cancelPaymentPlan(id, userId);
      volver(atras);
    } catch (e) {
      setError(textoDeError(e));
      setOcupado(false);
    }
  }

  // El plan que ya hay: el formulario no se pinta (el núcleo no deja poner otro).
  if (plan !== null) {
    return (
      <Ventana barra={barra} pantalla="plan-pagos">
        {error && <Aviso>{error}</Aviso>}
        <ul className="lista">
          {plan.installments.map((plazo) => (
            <li key={plazo.position}>
              <Fila
                titulo={t("plan.plazo", { n: plazo.position })}
                detalle={t("plan.enCasa", {
                  importe: euros(plazo.amountCents),
                  fecha: textoDePlazo(plazo.dueOn, idioma),
                })}
              />
            </li>
          ))}
        </ul>
        <Boton tipo="peligro" ancho disabled={ocupado} onClick={() => void quitar()}>
          {t("plan.quitar")}
        </Boton>
      </Ventana>
    );
  }

  // Sin nada que poner no hay nada que repartir en plazos: la pantalla no se pinta.
  if (debe === 0) return <Ventana barra={barra} pantalla="plan-pagos">{null}</Ventana>;

  return (
    <VentanaFormulario
      titulo={titulo}
      atras={atras}
      onGuardar={() => void guardar()}
      // Mientras lo escrito no suma lo que tiene que poner no se puede guardar.
      ocupado={ocupado || !cuadra}
      pantalla="plan-pagos"
    >
      {error && <Aviso>{error}</Aviso>}

      <p className="t-cuerpo" style={{ margin: 0 }}>
        {t("plan.resumen", { nombre, importe: euros(debe) })}
      </p>

      {lista.map((plazo, i) => (
        <div key={i}>
          <h2 className="t-titulo-seccion seccion">{t("plan.plazo", { n: i + 1 })}</h2>
          {/* Los dos campos del plazo van en una fila, como en el prototipo
              (si no caben, con la letra grande, cada uno baja a su fila). */}
          <div className="fila-campos">
            <Campo
              etiqueta={t("plan.importe")}
              inputMode="decimal"
              value={plazo.texto}
              onChange={(e) => cambia(i, { texto: e.target.value })}
            />
            <Campo
              etiqueta={t("plan.antesDel")}
              type="date"
              value={plazo.dueOn}
              onChange={(e) => cambia(i, { dueOn: e.target.value })}
            />
          </div>
        </div>
      ))}

      <Boton tipo="fantasma" ancho onClick={anadir}>{t("plan.añadir")}</Boton>

      <p
        className="t-pequeno t-secundario"
        style={{ margin: 0, color: cuadra ? undefined : "var(--danger)" }}
      >
        {t("plan.sumando", { importe: euros(debe) })}
      </p>
    </VentanaFormulario>
  );
}

/** La ruta de la ficha de una persona de la casa. */
function rutaMiembro(id: string, userId: string): string {
  return `/casa/${encodeURIComponent(id)}/miembro/${encodeURIComponent(userId)}`;
}

/**
 * El nombre de la persona del plan: el que tiene en la casa o, si no lo tiene
 * (en local la casa aún no guarda el de quien la crea), el de mi cuenta.
 */
function nombreDe(
  miembros: Member[],
  userId: string,
  cuenta: Account,
  t: ReturnType<typeof useT>["t"],
): string {
  const nombre = miembros.find((m) => m.userId === userId)?.name ?? "";
  if (nombre !== "") return nombre;
  return userId === cuenta.person.personId ? cuenta.name : t("comun.sinNombre");
}

/**
 * La fecha de un plazo, tal y como la pone el prototipo («10 de diciembre»).
 * El año solo sale cuando no es este año.
 */
export function textoDePlazo(dueOn: string, idioma: Idioma): string {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dueOn);
  if (partes === null) return dueOn;
  // La fecha se construye con sus partes: así no depende del huso del equipo.
  const dia = new Date(Number(partes[1]), Number(partes[2]) - 1, Number(partes[3]));
  const esEsteAnyo = Number(partes[1]) === new Date().getFullYear();
  return new Intl.DateTimeFormat(LOCALE[idioma], {
    day: "numeric",
    month: "long",
    ...(esEsteAnyo ? {} : { year: "numeric" }),
  }).format(dia);
}

/**
 * La fecha de hoy («YYYY-MM-DD»), con la **hora buena** (la del servidor): la
 * del reloj del dispositivo puede estar muy mal.
 */
function hoy(momento: number): string {
  const fecha = new Date(momento);
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}
