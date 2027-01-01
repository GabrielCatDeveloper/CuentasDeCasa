// «Gasto»: la ficha de un gasto del catálogo.
//
// La ficha **no tiene campo de nombre ni botón de guardar**: es un gasto que ya
// existe. Lo que tiene son las dos acciones («Editar» y «Dejar el gasto») y
// las dos secciones («Responsables» y «Meses»), que pueden estar vacías.
import { useEffect, useId, useState } from "react";
import { Armazon } from "../armazon";
import {
  comandos,
  type AccionDisponible,
  type Cargo,
  type ErrorDeDominio,
  type Gasto,
} from "../cliente";
import { textoDelPeriodo, useTextos } from "../i18n";
import { ir } from "../rutas";
import { AvisoError, Boton } from "../ui/componentes";
import { PantallaDejarElGasto } from "./dejar-el-gasto";
import { PantallaEliminarUnGasto } from "./eliminar-un-gasto";

/// El tipo de un gasto: el que dice el catálogo.
///
/// Un gasto de una sola vez (`frequency: "once"`) es **puntual**; los demás son
/// fijos o variables según su categoría. No se calcula nada: se mira lo que
/// devuelve el backend.
function tipoDe(gasto: Gasto): "fijo" | "variable" | "puntual" {
  if (gasto.frequency === "once") return "puntual";
  return gasto.category === "variable" ? "variable" : "fijo";
}

/// El texto del tipo de un gasto (el del catálogo, en singular).
function textoDelTipo(
  tipo: "fijo" | "variable" | "puntual",
  t: (clave: string) => string,
): string {
  if (tipo === "variable") return t("gastos.nuevo.tipo.variable");
  if (tipo === "puntual") return t("gastos.nuevo.tipo.puntual");
  return t("gastos.nuevo.tipo.fijo");
}

/// La pantalla de la ficha de un gasto.
///
/// Llama a `obtener_gasto`, `listar_cargos` y `acciones_disponibles`, y
/// **pinta** lo que vuelven.
export function PantallaGasto(props: { casaId: string; expenseId: string }): JSX.Element {
  const { casaId, expenseId } = props;
  const { t, idioma } = useTextos();
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [gasto, setGasto] = useState<Gasto | null>(null);
  const [cargos, setCargos] = useState<Cargo[] | null>(null);
  const [acciones, setAcciones] = useState<AccionDisponible[] | null>(null);
  const [dialogo, setDialogo] = useState<"ninguno" | "dejar" | "quitar">("ninguno");

  /**
   * Repinta la ficha: el gasto, sus meses y **las acciones** (lo que se puede
   * hacer con él ahora, y por qué no).
   *
   * Se vuelve a llamar después de dejar el gasto: entonces el backend vuelve a
   * decir qué se puede hacer con él (y el botón sale deshabilitado, con su
   * motivo, si ya no se puede).
   */
  async function cargar(): Promise<void> {
    setCargando(true);
    setError(null);
    try {
      const elGasto = await comandos.obtener_gasto(casaId, expenseId);
      setGasto(elGasto);
      // Los meses del gasto: los cargos del mes en el que empieza. Y las
      // acciones que se pueden hacer con él (y por qué no).
      const [losCargos, lasAcciones] = await Promise.all([
        comandos.listar_cargos(casaId, elGasto.start_period),
        comandos.acciones_disponibles(casaId, `gasto:${expenseId}`, "obtener_gasto"),
      ]);
      setCargos(losCargos);
      setAcciones(lasAcciones);
      setCargando(false);
    } catch (e) {
      setError((e as ErrorDeDominio).message);
      setCargando(false);
    }
  }

  useEffect(() => {
    void cargar();
  }, [casaId, expenseId]);

  /// La acción que dice si se puede hacer algo con el gasto, y por qué no.
  function accion(nombre: string): AccionDisponible | null {
    return (acciones ?? []).find((a) => a.accion === nombre) ?? null;
  }

  // Los meses: los cargos de este gasto en el mes en el que empieza.
  const meses = (cargos ?? []).filter((cargo) => cargo.expense_id === expenseId);
  // Los responsables: los que tiene el gasto.
  const responsibles = (gasto?.responsibles ?? []).filter((r) => r.name !== undefined);
  // Si el backend dice que las acciones no se pueden hacer, los botones salen
  // deshabilitados, con su motivo (el `message` del comando si se llamara).
  const noSePuedeEditar = accion("obtener_gasto")?.habilitada === false;
  const noSePuedeDejar = accion("dejar_gasto")?.habilitada === false;
  const idMotivo = useId();

  return (
    <Armazon
      titulo={gasto?.name}
      onVolver={() => ir({ pantalla: "gastos", casaId })}
    >
      {cargando ? (
        <>
          <p className="solo-lector" role="status" aria-live="polite">
            {t("comun.cargando")}
          </p>
          {/* El esqueleto de la ficha. */}
          <div className="esqueleto" aria-hidden="true">
            <span className="esq esq--importe" />
            <span className="esq esq--fila" />
            <span className="esq esq--fila" />
          </div>
        </>
      ) : error !== null ? (
        <AvisoError mensaje={error} onReintentar={() => void cargar()} />
      ) : gasto === null ? (
        <AvisoError mensaje={t("comun.error")} onReintentar={() => void cargar()} />
      ) : (
        <>
          <section className="tarjeta-importe">
            <span className="tarjeta-importe__etiqueta">{t("gastos.nuevo.importe")}</span>
            <span className="tarjeta-importe__importe">{gasto.amount.text}</span>
            <span className="tarjeta-importe__apoyo">
              {[
                textoDelTipo(tipoDe(gasto), t),
                t(`gastos.frecuencia.${gasto.frequency}`),
                `${t("gastos.nuevo.desde")} ${textoDelPeriodo(idioma, gasto.start_period)}`,
              ].join(" · ")}
            </span>
          </section>
          <div className="fila-reparto">
            {/* «Editar» es un botón secundario: el que hay en el catálogo de
                los componentes no lo es, así que va con su clase. */}
            <button
              type="button"
              className="boton boton--secundario"
              disabled={noSePuedeEditar}
              aria-describedby={noSePuedeEditar ? idMotivo : undefined}
              autoFocus
              onClick={() => ir({ pantalla: "gastoEditar", casaId, expenseId })}
            >
              {t("gasto.editar")}
            </button>
            {noSePuedeEditar ? (
              <span className="boton__motivo" id={idMotivo}>
                {accion("obtener_gasto")?.motivo}
              </span>
            ) : null}
            <Boton
              texto={t("gasto.dejar")}
              variante="peligro"
              deshabilitado={noSePuedeDejar}
              motivo={noSePuedeDejar ? accion("dejar_gasto")?.motivo : undefined}
              onClick={() => setDialogo("dejar")}
            />
          </div>
          {/* Los responsables del gasto. */}
          <section className="tarjeta">
            <span className="t-titulo-seccion">{t("gasto.seccion.responsables")}</span>
            {responsibles.length === 0 ? (
              <span className="fila__detalle">{t("gasto.seccion.responsables.vacio")}</span>
            ) : (
              responsibles.map((responsable) => (
                <span key={responsable.person_id}>{responsable.name}</span>
              ))
            )}
          </section>
          {/* Los meses en los que se reparte. */}
          <section className="tarjeta">
            <span className="t-titulo-seccion">{t("gasto.seccion.meses")}</span>
            {meses.length === 0 ? (
              <span className="fila__detalle">{t("gasto.seccion.meses.vacio")}</span>
            ) : (
              meses.map((cargo) => (
                <span key={cargo.charge_id}>
                  {textoDelPeriodo(idioma, cargo.period)} · {cargo.amount.text}
                </span>
              ))
            )}
          </section>
          {/* «Quitarlo» es un botón de texto: **abre** el diálogo, no quita
              nada (la duda F1-D33). */}
          <Boton
            texto={t("gasto.quitar.confirmar")}
            variante="texto"
            onClick={() => setDialogo("quitar")}
          />
          {dialogo === "dejar" ? (
            <PantallaDejarElGasto
              casaId={casaId}
              expenseId={expenseId}
              nombre={gasto.name}
              accion={accion("dejar_gasto")}
              alCerrar={() => setDialogo("ninguno")}
              alConfirmar={async () => {
                setDialogo("ninguno");
                // El gasto ya no se prevé: la ficha se repinta con él inactivo
                // y **las acciones se vuelven a pedir** (el backend vuelve a
                // decir qué se puede hacer con él).
                await cargar();
              }}
            />
          ) : null}
          {dialogo === "quitar" ? (
            <PantallaEliminarUnGasto
              casaId={casaId}
              expenseId={expenseId}
              nombre={gasto.name}
              accion={accion("quitar_gasto")}
              alCerrar={() => setDialogo("ninguno")}
            />
          ) : null}
        </>
      )}
    </Armazon>
  );
}
