// La cuenta personal: «Mis deudas» (lo que te deben, lo que debes y lo que está
// por aceptar) y «Sin deudas» (el estado vacío).
//
// Los totales y el desglose los dicen el núcleo (`account.summary()` y
// `debts.list()`): aquí no se suma ni se calcula ni un céntimo. Y la cuenta
// personal es privada: solo la ve quien la lleva (nadie más la pide).
import { type Debt } from "@core";
import { useState } from "react";
import { useCarga } from "../carga.ts";
import { useT } from "../i18n/index.tsx";
import { ir } from "../rutas.tsx";
import { useAbierta } from "../sesion.tsx";
import {
  Avatar,
  Aviso,
  BarraPrincipal,
  BotonEnlace,
  BotonPequeno,
  EstadoVacio,
  Fila,
  TarjetaImporte,
  Ventana,
} from "../ui/componentes.tsx";
import { Cargando, ErrorDeCarga } from "./estados.tsx";

/** La inicial de una persona: la primera letra de su nombre. */
function inicial(nombre: string): string {
  return nombre.trim()[0]?.toLocaleUpperCase() ?? "?";
}

/**
 * «Mis deudas»: lo que te deben, lo que debes, lo que está por aceptar y las
 * deudas abiertas.
 *
 * La barra es la de la cuenta (el título y nada más): la cuenta personal no es
 * una casa, así que no lleva el selector de casa.
 */
export function MisDeudas() {
  const { cliente } = useAbierta();
  const { t, euros, error: textoDeError } = useT();
  const [carga, recargar] = useCarga(async () => {
    // El resumen (los dos totales) y las deudas: los dos los dice el núcleo.
    const [resumen, deudas] = await Promise.all([
      cliente.account.summary(),
      cliente.debts.list(),
    ]);
    return { resumen, deudas };
  }, [cliente]);
  // La deuda que se está decidiendo (para no pulsarlo dos veces) y el error si
  // el núcleo no deja decidirla.
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const barra = <BarraPrincipal titulo={t("deudas.titulo")} />;
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="mis-deudas"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="mis-deudas">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }
  const { resumen, deudas } = carga.datos;
  // Sin ninguna deuda no hay nada que enseñar: se pinta el estado vacío.
  if (deudas.length === 0) return <SinDeudas />;

  const porAceptar = deudas.filter((deuda) => deuda.status === "pending_acceptance");
  const abiertas = deudas.filter((deuda) => deuda.status === "open");
  // El apoyo de «Te deben»: de cuánto era la deuda antes de las devoluciones
  // (el mismo dato que va en el detalle de la fila). Es el de la primera deuda
  // de las que te deben que ya tiene devoluciones.
  const conDevoluciones = deudas.find(
    (deuda) =>
      deuda.direction === "owes_me" &&
      deuda.status === "open" &&
      deuda.amountCents > deuda.remainingCents,
  );

  /** Acepta o rechaza una deuda: la decide la otra parte y se recarga todo. */
  async function decidir(deuda: Debt, aceptar: boolean) {
    setOcupado(deuda.id);
    setError(null);
    try {
      if (aceptar) await cliente.debts.accept(deuda.id);
      else await cliente.debts.reject(deuda.id);
      // Decidida: la deuda sale de «Por aceptar» (o entra en «Abiertas»).
      recargar();
    } catch (e) {
      setError(textoDeError(e));
    }
    setOcupado(null);
  }

  /**
   * El detalle de una deuda abierta: su nota y, si ya se ha devuelto algo, de
   * cuánto era.
   *
   * Los dos textos van separados por « · » para que no se lean como uno solo.
   */
  function detalleDe(deuda: Debt): string | undefined {
    const partes: string[] = [];
    if (deuda.note !== null && deuda.note !== "") partes.push(deuda.note);
    // Solo si lo que queda es menos que el importe original: es que ya se ha
    // devuelto algo.
    if (deuda.amountCents > deuda.remainingCents) {
      partes.push(t("deudas.de", { importe: euros(deuda.amountCents) }));
    }
    return partes.length === 0 ? undefined : partes.join(" · ");
  }

  return (
    <Ventana barra={barra} pantalla="mis-deudas">
      {error && <Aviso>{error}</Aviso>}

      {/* Los dos totales: lo que te deben y lo que debes. */}
      <div className="fila-reparto">
        <TarjetaImporte
          etiqueta={t("deudas.teDeben")}
          importe={euros(resumen.owedToMeCents)}
          apoyo={conDevoluciones
            ? t("deudas.de", { importe: euros(conDevoluciones.amountCents) })
            : undefined}
          tono="aFavor"
          tamano="pequeno"
        />
        {/* Lo que debes va en tono neutro: deber no es un error. */}
        <TarjetaImporte
          etiqueta={t("deudas.debes")}
          importe={euros(resumen.iOweCents)}
          tono="neutro"
          tamano="pequeno"
        />
      </div>

      {/* Esto es privado: solo lo ve quien lo lleva. */}
      <p className="t-pequeno t-secundario" style={{ margin: 0 }}>{t("deudas.privado")}</p>

      {/* Lo que está por aceptar (solo si hay algo). */}
      {porAceptar.length > 0 && (
        <>
          <h2 className="t-titulo-seccion">{t("deudas.porAceptar")}</h2>
          <ul className="lista">
            {porAceptar.map((deuda) => (
              <li key={deuda.id}>
                <div className="tarjeta">
                  <Fila
                    titulo={deuda.direction === "owes_me"
                      ? t("deudas.diceQueTeDebe", {
                        nombre: deuda.counterparty.name,
                        importe: euros(deuda.remainingCents),
                      })
                      : t("deudas.diceQueTeDebes", {
                        nombre: deuda.counterparty.name,
                        importe: euros(deuda.remainingCents),
                      })}
                    detalle={deuda.note !== null && deuda.note !== "" ? deuda.note : undefined}
                    izquierda={<Avatar letra={inicial(deuda.counterparty.name)} />}
                  />
                  <div className="fila-reparto">
                    <BotonPequeno
                      disabled={ocupado !== null}
                      onClick={() => void decidir(deuda, true)}
                    >
                      {t("deudas.aceptar")}
                    </BotonPequeno>
                    {/* Rechazar no destruye nada todavía: por eso va en peligro
                        secundario, con borde y texto rojos. */}
                    <BotonPequeno
                      tipo="peligro-secundario"
                      disabled={ocupado !== null}
                      onClick={() => void decidir(deuda, false)}
                    >
                      {t("deudas.rechazar")}
                    </BotonPequeno>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {/* Las deudas abiertas (solo si hay alguna). */}
      {abiertas.length > 0 && (
        <>
          <h2 className="t-titulo-seccion">{t("deudas.abiertas")}</h2>
          <ul className="lista">
            {abiertas.map((deuda) => (
              <li key={deuda.id}>
                <Fila
                  titulo={deuda.direction === "owes_me"
                    ? t("deudas.teDebe", { nombre: deuda.counterparty.name })
                    : t("deudas.debesA", { nombre: deuda.counterparty.name })}
                  detalle={detalleDe(deuda)}
                  derecha={<span className="t-cuerpo-fuerte">{euros(deuda.remainingCents)}</span>}
                  izquierda={<Avatar letra={inicial(deuda.counterparty.name)} />}
                />
              </li>
            ))}
          </ul>
        </>
      )}

      {/* Las dos acciones: apuntar una deuda y ver los contactos. */}
      <div className="fila-reparto">
        <BotonEnlace a="/cuenta/deudas/nueva" tipo="primario" ancho>
          {t("deudas.apuntar")}
        </BotonEnlace>
        <BotonEnlace a="/cuenta/contactos" tipo="fantasma" ancho>
          {t("deudas.contactos")}
        </BotonEnlace>
      </div>
    </Ventana>
  );
}

/**
 * «Sin deudas»: no hay ni lo que debes ni lo que te deben.
 *
 * No carga nada del núcleo (es el estado vacío): se pinta directamente.
 */
export function SinDeudas() {
  const { t } = useT();
  return (
    <Ventana barra={<BarraPrincipal titulo={t("deudas.titulo")} />} centrado pantalla="sin-deudas">
      <EstadoVacio
        icono="hecho"
        titulo={t("deudas.sinDeudas.titulo")}
        texto={t("deudas.sinDeudas.texto")}
        accion={{ texto: t("deudas.apuntar"), onClick: () => ir("/cuenta/deudas/nueva") }}
      />
    </Ventana>
  );
}
