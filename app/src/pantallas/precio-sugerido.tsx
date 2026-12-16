// «Precio sugerido»: el gasto que ha subido de precio, con el aviso de lo que
// costó la última vez y el botón para poner ese importe.
//
// El aviso y el botón solo se pintan si el núcleo da un precio sugerido: en
// local `suggestedAmountCents` siempre es `null` (lo pone `expenseOut` en el
// núcleo), así que la pantalla sale sin ellos y es la del gasto de siempre.
import { useState } from "react";
import { useCarga } from "../carga.ts";
import { useT } from "../i18n/index.tsx";
import { ir } from "../rutas.tsx";
import { useAbierta } from "../sesion.tsx";
import { Aviso, BarraConVolver, Boton, Ventana } from "../ui/componentes.tsx";
import { Cargando, ErrorDeCarga } from "./estados.tsx";
import { DetalleGasto } from "./gasto.tsx";

/** La ruta de la lista de gastos de la casa. */
function rutaGastos(id: string): string {
  return `/casa/${encodeURIComponent(id)}/gastos`;
}

/** La ruta del detalle de un gasto. */
function rutaGasto(id: string, expenseId: string): string {
  return `/casa/${encodeURIComponent(id)}/gasto/${encodeURIComponent(expenseId)}`;
}

/**
 * «Precio sugerido»: lo que costó la última vez y el botón para ponerlo.
 *
 * Debajo va el detalle del gasto, el mismo que en la pantalla «Gasto» (de
 * UI2.9): aquí se delega en él, para que el contenido del gasto no esté en dos
 * ficheros.
 */
export function PrecioSugerido({ id, expenseId }: { id: string; expenseId: string }) {
  const { cliente } = useAbierta();
  const { t, euros, error: textoDeError } = useT();
  const [carga, recargar] = useCarga(
    async () => ({
      gasto: await cliente.expenses.get(id, expenseId),
      cargos: await cliente.charges.list(id, { expenseId }),
    }),
    [cliente, id, expenseId],
  );
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const barra = (
    <BarraConVolver
      titulo={carga.estado === "lista" ? carga.datos.gasto.name : t("comun.cargando")}
      atras={rutaGastos(id)}
    />
  );
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="precio-sugerido"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="precio-sugerido">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }

  const { gasto, cargos } = carga.datos;

  async function poner() {
    // Sin sugerencia no hay nada que poner: el botón no se pinta.
    if (gasto.suggestedAmountCents === null) return;
    setOcupado(true);
    setError(null);
    try {
      // El importe es el que da el núcleo, sin recalcularlo.
      await cliente.expenses.update(id, expenseId, { amountCents: gasto.suggestedAmountCents });
      ir(rutaGasto(id, expenseId));
    } catch (e) {
      setError(textoDeError(e));
      setOcupado(false);
    }
  }

  return (
    <Ventana barra={barra} pantalla="precio-sugerido">
      {error && <Aviso>{error}</Aviso>}

      {/* El aviso y el botón solo si el núcleo sugiere un precio (en local no
       * lo sugiere nunca: `suggestedAmountCents` siempre es `null`). */}
      {gasto.suggestedAmountCents !== null && (
        <section
          aria-label={t("precio.sugerido.titulo")}
          style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}
        >
          <Aviso tipo="info">
            {t("precio.sugerido.aviso", { importe: euros(gasto.suggestedAmountCents) })}
          </Aviso>
          <Boton
            tipo="primario"
            ancho
            disabled={ocupado}
            aria-busy={ocupado}
            onClick={() => void poner()}
          >
            {t("precio.sugerido.poner", { importe: euros(gasto.suggestedAmountCents) })}
          </Boton>
        </section>
      )}

      <DetalleGasto id={id} expenseId={expenseId} gasto={gasto} cargos={cargos} />
    </Ventana>
  );
}
