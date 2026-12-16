// La pestaña «Gastos»: los gastos de la casa, con el filtro por tipo, y el
// estado vacío (el de «Mis casas», cuando todavía no hay casa).
import type { Category, Expense } from "@core";
import { type ReactNode, useState } from "react";
import { useCarga } from "../carga.ts";
import { useT } from "../i18n/index.tsx";
import { useAbierta } from "../sesion.tsx";
import {
  BarraPrincipal,
  BotonEnlace,
  BotonFlotante,
  ControlSegmentado,
  Fila,
  Ventana,
} from "../ui/componentes.tsx";
import { IconoMas, IconoPendiente } from "../ui/iconos.tsx";
import { casaActual } from "./casas.tsx";
import { Cargando, ErrorDeCarga } from "./estados.tsx";

/** Los tipos de gasto por los que se puede filtrar la lista. */
export type TipoFiltro = "todos" | "fixed" | "variable" | "assigned";

/** La pantalla de «Gastos»: la lista de los gastos de la casa, con su filtro. */
export function Gastos({ id }: { id?: string }) {
  const { cliente, cuenta } = useAbierta();
  const { t, euros } = useT();
  // La casa de la que se ven los gastos: la que se pasa o, si no, la que está
  // abierta. Sin `id` se mira en cada render, así la pantalla se entera si la
  // casa abierta cambia.
  const casaId = id ?? casaActual();
  const [filtro, setFiltro] = useState<TipoFiltro>("todos");
  const [carga, recargar] = useCarga(async () => {
    // Sin casa no hay nada que pedirle al núcleo.
    if (casaId === null) return null;
    // Solo los gastos que siguen vivos: los que se han dejado ya no previenen
    // nada, así que no salen en la lista.
    return await cliente.expenses.list(casaId, { active: true });
  }, [cliente, casaId]);

  const barra = <BarraPrincipal titulo={t("pestanas.gastos")} />;

  // Sin casa: el estado vacío de «Mis casas».
  if (casaId === null) {
    return (
      <Ventana barra={barra} centrado pantalla="gastos">
        <div className="vacio">
          <h2 className="t-titulo-seccion">{t("casas.vacio.titulo")}</h2>
          <p className="t-cuerpo t-secundario">{t("casas.vacio.texto")}</p>
          <BotonEnlace a="/crear-casa" ancho>{t("casas.crear")}</BotonEnlace>
        </div>
      </Ventana>
    );
  }
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="gastos"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="gastos">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }

  const gastos = carga.datos ?? [];
  // La casa todavía no tiene gastos: el estado vacío.
  if (gastos.length === 0) return <SinGastos id={casaId} />;

  // El filtro es de la vista: «Todos» no es una categoría, así que el núcleo
  // no puede filtrar por él.
  const categoria = categoriaDelFiltro(filtro);
  const visibles = gastos.filter((gasto) => categoria === null || gasto.category === categoria);
  const nuevo = urlDeNuevoGasto(casaId);

  return (
    <Ventana
      barra={barra}
      pantalla="gastos"
      flotante={
        <BotonFlotante a={nuevo} etiqueta={t("gastos.nuevo")}>
          <IconoMas />
        </BotonFlotante>
      }
    >
      <FiltroTipo valor={filtro} onCambio={setFiltro} />
      <ul className="lista">
        {visibles.map((gasto) => (
          <li key={gasto.id}>
            {/* La fila lleva al gasto (la pantalla de «Gasto por aceptar», la de
             * UI2.8): es como se llega a verlo. */}
            <Fila
              titulo={gasto.name}
              detalle={detalleDelGasto(gasto, t, euros)}
              derecha={
                <span className="fila-gasto__derecha">
                  <span className="fila-gasto__importe">{euros(gasto.amountCents)}</span>
                  {estadoDelGasto(gasto, t, cuenta.person.personId, cuenta.name)}
                </span>
              }
              a={`/casa/${encodeURIComponent(casaId)}/gasto/${encodeURIComponent(gasto.id)}`}
              chevron={false}
            />
          </li>
        ))}
      </ul>
      <BotonEnlace a={nuevo} ancho>{t("gastos.nuevo")}</BotonEnlace>
    </Ventana>
  );
}

/**
 * El estado vacío: la casa todavía no tiene ningún gasto.
 *
 * El filtro sale también aquí, encima del estado vacío: es el mismo control
 * de la pantalla y así se ve de qué tipos se puede filtrar.
 */
export function SinGastos({ id }: { id?: string }) {
  const { t } = useT();
  const [filtro, setFiltro] = useState<TipoFiltro>("todos");
  const casaId = id ?? casaActual();
  const nuevo = casaId === null ? null : urlDeNuevoGasto(casaId);
  return (
    <Ventana
      barra={<BarraPrincipal titulo={t("pestanas.gastos")} />}
      centrado
      pantalla="gastos"
    >
      <FiltroTipo valor={filtro} onCambio={setFiltro} />
      <div className="vacio">
        <h2 className="t-titulo-seccion">{t("gastos.vacio.titulo")}</h2>
        <p className="t-cuerpo t-secundario">{t("gastos.vacio.texto")}</p>
        {nuevo !== null && <BotonEnlace a={nuevo} ancho>{t("gastos.nuevo")}</BotonEnlace>}
      </div>
    </Ventana>
  );
}

/** El filtro por tipo: el control segmentado con los cuatro tipos de gasto. */
function FiltroTipo(
  { valor, onCambio }: {
    valor: TipoFiltro;
    onCambio: (valor: TipoFiltro) => void;
  },
) {
  const { t } = useT();
  return (
    <ControlSegmentado
      etiqueta={t("gastos.filtro")}
      valor={valor}
      opciones={[
        { valor: "todos", texto: t("gastos.filtro.todos") },
        { valor: "fixed", texto: t("gastos.filtro.fijos") },
        { valor: "variable", texto: t("gastos.filtro.variables") },
        { valor: "assigned", texto: t("gastos.filtro.puntuales") },
      ]}
      onCambio={onCambio}
    />
  );
}

/**
 * La categoría que filtra la lista (o `null` si el filtro es «Todos»).
 *
 * «Todos» no es una categoría: por eso el filtro es de la vista y no del
 * núcleo.
 */
function categoriaDelFiltro(filtro: TipoFiltro): Category | null {
  if (filtro === "fixed" || filtro === "variable" || filtro === "assigned") return filtro;
  return null;
}

/**
 * El detalle de la fila: cada cuánto se paga el gasto y, si lo tiene, su
 * margen (solo los variables pueden tener uno).
 */
function detalleDelGasto(
  gasto: Expense,
  t: ReturnType<typeof useT>["t"],
  euros: ReturnType<typeof useT>["euros"],
): string {
  const frecuencia = t(`gastos.frecuencia.${gasto.frequency}`);
  if (gasto.category !== "variable") return frecuencia;
  if (gasto.estimateMinCents === null || gasto.estimateMaxCents === null) return frecuencia;
  return t("gastos.detalle.rango", {
    frecuencia,
    minimo: euros(gasto.estimateMinCents),
    maximo: euros(gasto.estimateMaxCents),
  });
}

/**
 * El distintivo de la fila: solo sale si alguien tiene que aceptar el gasto,
 * y dice quién es (si hay más de uno, el primero que da el núcleo).
 *
 * En local, la casa todavía no guarda el nombre de quien la crea: el mío lo sé
 * yo (como en «Miembros»).
 */
function estadoDelGasto(
  gasto: Expense,
  t: ReturnType<typeof useT>["t"],
  yo: string,
  miNombre: string,
): ReactNode {
  const pendiente = gasto.responsibles.find((responsable) => responsable.status === "pending");
  if (pendiente === undefined) return null;
  const nombre = pendiente.name || (pendiente.userId === yo ? miNombre : t("comun.sinNombre"));
  return (
    <span className="distintivo distintivo--pendiente">
      <IconoPendiente />
      {t("gastos.pendiente", { nombre })}
    </span>
  );
}

/** La ruta de «Nuevo gasto». */
function urlDeNuevoGasto(casaId: string): string {
  return `/casa/${encodeURIComponent(casaId)}/gasto/nuevo`;
}

