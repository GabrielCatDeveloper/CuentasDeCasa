// «Miembro»: la ficha de una persona de la casa.
//
// En F1 la ficha no edita el nombre (la duda F1-D25): solo cambia la
// participación y quita a la persona de la casa (con su confirmación). El
// reparto de la casa **no se pinta aquí** (F1-D3): lo pinta «Este mes».
import { useEffect, useState } from "react";
import { Armazon } from "../armazon";
import {
  comandos,
  type AccionDisponible,
  type ErrorDeDominio,
  type Miembro,
} from "../cliente";
import { useTextos } from "../i18n";
import { ir } from "../rutas";
import { AvisoError, Boton, Esqueleto } from "../ui/componentes";
import { PantallaQuitarDeLaCasa } from "./quitar-de-la-casa";

/// La pantalla de la ficha de una persona.
///
/// Llama a `listar_miembros`, `obtener_casa` y `acciones_disponibles`, y
/// **pinta** lo que vuelven.
export function PantallaMiembro(props: { casaId: string; personId: string }): JSX.Element {
  const { casaId, personId } = props;
  const { t } = useTextos();
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [miembro, setMiembro] = useState<Miembro | null>(null);
  const [accion, setAccion] = useState<AccionDisponible | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [errorEscritura, setErrorEscritura] = useState<string | null>(null);
  const [dialogo, setDialogo] = useState(false);

  function cargar(): void {
    setCargando(true);
    setError(null);
    Promise.all([
      comandos.listar_miembros(casaId),
      // La casa se pide también: es su pantalla (§2 del estudio, T2).
      comandos.obtener_casa(casaId),
      comandos.acciones_disponibles(casaId, `persona:${personId}`, "quitar_miembro"),
    ])
      .then(([losMiembros, , acciones]) => {
        setMiembro(losMiembros.find((m) => m.person_id === personId) ?? null);
        setAccion(acciones.find((a) => a.accion === "quitar_miembro") ?? null);
        setCargando(false);
      })
      .catch((e: ErrorDeDominio) => {
        setError(e.message);
        setCargando(false);
      });
  }

  useEffect(() => {
    cargar();
  }, [casaId, personId]);

  async function cambia(participa: boolean): Promise<void> {
    setOcupado(true);
    setErrorEscritura(null);
    try {
      const actualizado = await comandos.cambiar_participacion(casaId, personId, participa);
      setMiembro(actualizado);
      setOcupado(false);
    } catch (e) {
      setErrorEscritura((e as ErrorDeDominio).message);
      setOcupado(false);
    }
  }

  // La acción de quitar: si el backend la dice deshabilitada, el botón sale
  // deshabilitado y con su motivo (el `message` del comando si se llamara).
  const noSePuedeQuitar = accion !== null && !accion.habilitada;

  return (
    <Armazon titulo={miembro?.name} onVolver={() => ir({ pantalla: "miembros", casaId })}>
      {cargando ? (
        <>
          <p className="solo-lector" role="status" aria-live="polite">
            {t("comun.cargando")}
          </p>
          <Esqueleto filas={1} />
        </>
      ) : error !== null ? (
        <AvisoError mensaje={error} onReintentar={cargar} />
      ) : miembro === null ? (
        // La persona no está en la casa: su mensaje es el del backend (el
        // `motivo` de la acción, que es el `message` del comando).
        <AvisoError mensaje={accion?.motivo ?? t("comun.error")} onReintentar={cargar} />
      ) : (
        <>
          <section className="tarjeta">
            <label className="interruptor-fila">
              <span className="t-etiqueta">{t("miembro.participa")}</span>
              <span className="interruptor">
                <input
                  type="checkbox"
                  checked={miembro.participates}
                  disabled={ocupado}
                  aria-busy={ocupado || undefined}
                  autoFocus
                  onChange={(e) => void cambia(e.target.checked)}
                />
                <span />
              </span>
            </label>
          </section>
          {errorEscritura !== null ? <AvisoError mensaje={errorEscritura} /> : null}
          <Boton
            texto={t("miembro.quitar")}
            variante="peligro"
            deshabilitado={noSePuedeQuitar}
            motivo={noSePuedeQuitar ? accion.motivo : undefined}
            onClick={() => setDialogo(true)}
          />
          {dialogo ? (
            <PantallaQuitarDeLaCasa
              casaId={casaId}
              personId={personId}
              nombre={miembro.name}
              alCerrar={() => setDialogo(false)}
            />
          ) : null}
        </>
      )}
    </Armazon>
  );
}
