// «Devolver lo que sobra»: cuánto se le devuelve a una persona de la casa y de
// dónde sale el dinero.
//
// La devolución la registra el **tesorero** (el núcleo no deja que otro lo
// haga): por eso, quien no es tesorero ve el formulario pero sin el botón de
// devolver (como en «¿De dónde ha salido el dinero?»).
import { parseEuros } from "@core";
import { useState } from "react";
import { useCarga } from "../carga.ts";
import { useT } from "../i18n/index.tsx";
import { ir } from "../rutas.tsx";
import { useAbierta } from "../sesion.tsx";
import {
  Aviso,
  BarraConVolver,
  Campo,
  Ventana,
  VentanaFormulario,
} from "../ui/componentes.tsx";
import { Cargando, ErrorDeCarga } from "./estados.tsx";
import { nombreDeResponsable } from "./gasto.tsx";

/** La ruta del saldo de una persona de la casa (de donde se viene). */
function rutaSaldo(id: string, userId: string): string {
  return `/casa/${encodeURIComponent(id)}/saldo/${encodeURIComponent(userId)}`;
}

/**
 * «Devolver lo que sobra»: cuánto se le devuelve a una persona de la casa.
 *
 * El importe sale de lo que tiene a favor (el saldo del núcleo, que es
 * negativo cuando está a favor) y el dinero sale del bote.
 */
export function DevolverLoQueSobra({ id, userId }: { id: string; userId: string }) {
  const { cliente, cuenta } = useAbierta();
  const { t, euros } = useT();
  const [carga, recargar] = useCarga(async () => {
    // El saldo de la persona: lo que tiene a favor (lo que se le devuelve). Y
    // los miembros de la casa: para saber si quien mira es el tesorero (el
    // único que puede devolver dinero del bote).
    const [detalle, miembros] = await Promise.all([
      cliente.balances.person(id, userId),
      cliente.members.list(id),
    ]);
    // Quien nunca estuvo en la casa no tiene detalle: no hay nada que devolver.
    if (detalle === null) throw new Error("no está");
    const esTesorero = miembros.some((miembro) =>
      miembro.userId === cuenta.person.personId && miembro.isTreasurer
    );
    return { detalle, esTesorero };
  }, [cliente, id, userId]);

  // El título lleva el nombre de la persona (en local, el de quien mira lo sé
  // yo, como en «Miembros»).
  const nombre = carga.estado === "lista"
    ? nombreDeResponsable(carga.datos.detalle, cuenta.person.personId, cuenta, t)
    : "";
  const titulo = nombre ? t("devolver.titulo", { nombre }) : t("comun.cargando");
  const barra = <BarraConVolver titulo={titulo} atras={rutaSaldo(id, userId)} />;
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="devolver"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="devolver">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }
  const { detalle, esTesorero } = carga.datos;
  // Lo que tiene a favor: el saldo del núcleo es negativo cuando está a favor.
  const aFavor = detalle.balanceCents < 0 ? -detalle.balanceCents : 0;

  return (
    <FormularioDevolver
      id={id}
      userId={userId}
      titulo={titulo}
      aFavor={aFavor}
      esTesorero={esTesorero}
      euros={euros}
    />
  );
}

/** El formulario de «Devolver lo que sobra». */
function FormularioDevolver(
  { id, userId, titulo, aFavor, esTesorero, euros }: {
    id: string;
    userId: string;
    /** El título de la ventana («Devolver a Bea»). */
    titulo: string;
    /** Lo que tiene a favor (en céntimos): 0 si no tiene nada a favor. */
    aFavor: number;
    /** Si quien mira es el tesorero de la casa. */
    esTesorero: boolean;
    euros: ReturnType<typeof useT>["euros"];
  },
) {
  const { cliente } = useAbierta();
  const { t, error: textoDeError } = useT();
  // El importe: lo que tiene a favor, escrito en euros (con coma y sin «€»).
  // Si no tiene nada a favor, el campo sale vacío (lo escribe quien lo hace).
  const [importe, setImporte] = useState(() => (aFavor > 0 ? eurosEnCampo(aFavor) : ""));
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  // El importe, en céntimos enteros: lo que escribe la persona.
  const importeCents = parseEuros(importe);
  // Un importe que no se entiende (o que no es dinero) no se puede devolver.
  const faltaImporte = importeCents === null || importeCents <= 0;

  async function guardar() {
    setError(null);
    if (faltaImporte || importeCents === null) return;
    setOcupado(true);
    try {
      await cliente.refunds.create(id, { userId, amountCents: importeCents });
      // Devuelto el dinero: se vuelve al saldo de esa persona, que ya lo dice.
      ir(rutaSaldo(id, userId));
    } catch (e) {
      setError(textoDeError(e));
      setOcupado(false);
    }
  }

  const contenido = (
    <>
      {error && <Aviso>{error}</Aviso>}

      <Campo
        etiqueta={t("devolver.importe")}
        importe
        inputMode="decimal"
        value={importe}
        onChange={(e) => setImporte(e.target.value)}
        ayuda={aFavor > 0 ? t("devolver.aFavor", { importe: euros(aFavor) }) : undefined}
      />

      {/* De dónde sale el dinero: la caja del bote baja. */}
      <p className="t-pequeno t-secundario" style={{ margin: 0 }}>{t("devolver.delBote")}</p>
    </>
  );

  // Quien no es tesorero no puede devolver dinero del bote: no hay botón
  // «Devolver» (el núcleo lo negaría con «not_treasurer»).
  if (!esTesorero) {
    return (
      <Ventana
        barra={<BarraConVolver titulo={titulo} atras={rutaSaldo(id, userId)} />}
        pantalla="devolver"
      >
        {contenido}
      </Ventana>
    );
  }

  return (
    <VentanaFormulario
      titulo={titulo}
      atras={rutaSaldo(id, userId)}
      onGuardar={() => void guardar()}
      // El botón dice lo que hace (no «Guardar»): lo que se hace es devolver.
      guardar={t("devolver.devolver")}
      // Sin un importe válido no se puede devolver: por eso el botón va
      // deshabilitado (el componente solo deshabilita con `ocupado`).
      ocupado={ocupado || faltaImporte}
      pantalla="devolver"
    >
      {contenido}
    </VentanaFormulario>
  );
}

/**
 * Los céntimos como euros para el campo: «38,94».
 *
 * El campo **no** lleva el símbolo del euro (el importe se escribe solo) y la
 * coma es la decimal, como se escribe en castellano.
 */
function eurosEnCampo(centimos: number): string {
  const entero = Math.trunc(centimos / 100);
  const resto = centimos % 100;
  return `${entero},${String(resto).padStart(2, "0")}`;
}
