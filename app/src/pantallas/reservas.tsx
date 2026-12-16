// Las reservas del bote: la lista de lo que hay apartado para los gastos
// grandes, el formulario para apartar dinero en una reserva y el de usarlo en
// una emergencia.
import { type HouseBalance, type Reserve, parseEuros } from "@core";
import { useState } from "react";
import { useCarga } from "../carga.ts";
import { useT } from "../i18n/index.tsx";
import { Enlace, ir } from "../rutas.tsx";
import { useAbierta } from "../sesion.tsx";
import {
  Aviso,
  BarraConVolver,
  Boton,
  Campo,
  FilaGasto,
  TarjetaImporte,
  Ventana,
  VentanaFormulario,
} from "../ui/componentes.tsx";
import { Cargando, ErrorDeCarga } from "./estados.tsx";

/** La ruta de la lista de las reservas del bote. */
function rutaReservas(id: string): string {
  return `/casa/${encodeURIComponent(id)}/reservas`;
}

/** La ruta de apartar dinero en una reserva. */
function rutaApartar(id: string, reserveId: string): string {
  return `${rutaReservas(id)}/${encodeURIComponent(reserveId)}/apartar`;
}

/** La reserva de la lista, si está. */
function reservaDe(reservas: Reserve[], reserveId: string | undefined): Reserve | undefined {
  if (reserveId === undefined) return undefined;
  return reservas.find((reserva) => reserva.id === reserveId);
}

/**
 * «Reservas del bote»: lo que hay apartado para los gastos grandes y cuánto
 * falta para cada reserva.
 */
export function Reservas({ id }: { id: string }) {
  const { cliente } = useAbierta();
  const { t, euros } = useT();
  const [carga, recargar] = useCarga(async () => {
    // Las reservas y la caja del bote: lo apartado y lo que hay en el bote.
    const [reservas, saldo] = await Promise.all([
      cliente.reserves.list(id),
      cliente.balances.house(id),
    ]);
    return { reservas, saldo };
  }, [cliente, id]);

  const barra = <BarraConVolver titulo={t("reservas.titulo")} atras="/pagos" />;
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="reservas"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="reservas">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }
  const { reservas, saldo } = carga.datos;

  return (
    <Ventana barra={barra} pantalla="reservas">
      <p className="t-cuerpo t-secundario" style={{ margin: 0 }}>{t("reservas.explicacion")}</p>

      <TarjetaImporte
        etiqueta={t("reservas.apartado")}
        importe={euros(saldo.potReservedCents)}
        apoyo={t("reservas.apartado.de", { importe: euros(saldo.potCents) })}
      />

      <ul className="lista">
        {reservas.map((reserva) => (
          <li key={reserva.id}>
            {/* La fila lleva a apartar dinero en esa reserva. El enlace no se
             * pinta (si no, el navegador lo subrayaría): la fila se ve igual
             * que las de los otros meses. */}
            <Enlace
              a={rutaApartar(id, reserva.id)}
              style={{ display: "block", color: "inherit", textDecoration: "none" }}
            >
              <FilaGasto
                titulo={reserva.name}
                detalle={t("reservas.detalle", {
                  apartado: euros(reserva.reservedCents),
                  objetivo: euros(reserva.targetCents),
                })}
                importe={t("reservas.faltan", { importe: euros(reserva.missingCents) })}
              />
            </Enlace>
            {/* Lo que se usó en una emergencia es un préstamo: sale debajo de
             * la fila de su reserva, no al final de la lista. */}
            {reserva.toReplenishCents > 0 && (
              <p className="t-pequeno" style={{ margin: 0, color: "var(--pending)" }}>
                {t("reservas.porReponer", { importe: euros(reserva.toReplenishCents) })}
              </p>
            )}
          </li>
        ))}
      </ul>

      <Boton ancho onClick={() => ir(`${rutaReservas(id)}/nueva`)}>{t("reservas.nueva")}</Boton>
    </Ventana>
  );
}

/**
 * «Apartar dinero»: cuánto se aparta del bote para una reserva.
 *
 * Si la reserva es nueva, primero se pide su nombre y su objetivo; el botón
 * «Guardar» la crea y pasa a esta misma pantalla, ya con la reserva.
 */
export function ApartarDinero({ id, reserveId }: { id: string; reserveId?: string }) {
  const { cliente } = useAbierta();
  const { t } = useT();
  const [carga, recargar] = useCarga(async () => {
    // Las reservas: para saber el nombre de la reserva y cuánto falta en ella.
    // Y la caja del bote: lo que queda libre para apartar.
    const [reservas, saldo] = await Promise.all([
      cliente.reserves.list(id),
      cliente.balances.house(id),
    ]);
    return { reservas, saldo };
  }, [cliente, id]);

  const reserva = carga.estado === "lista" ? reservaDe(carga.datos.reservas, reserveId) : undefined;
  const titulo = carga.estado === "lista"
    ? (reserveId === undefined
      ? t("reservas.apartar.nueva")
      : t("reservas.apartar.titulo", { nombre: reserva?.name ?? t("comun.sinNombre") }))
    : t("comun.cargando");

  const barra = <BarraConVolver titulo={titulo} atras={rutaReservas(id)} />;
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="apartar"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="apartar">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }
  const { reservas, saldo } = carga.datos;

  return (
    <FormularioApartar
      id={id}
      reserveId={reserveId}
      reserva={reserva}
      saldo={saldo}
      // Si alguna reserva tiene algo por reponer, antes de apartar más se
      // repone lo que se usó en una emergencia.
      hayQueReponer={reservas.some((r) => r.toReplenishCents > 0)}
    />
  );
}

/** El formulario de «Apartar dinero». */
function FormularioApartar(
  { id, reserveId, reserva, saldo, hayQueReponer }: {
    id: string;
    reserveId: string | undefined;
    reserva: Reserve | undefined;
    saldo: HouseBalance;
    hayQueReponer: boolean;
  },
) {
  const { cliente } = useAbierta();
  const { t, euros, error: textoDeError } = useT();
  const nueva = reserveId === undefined;
  const [nombre, setNombre] = useState("");
  const [objetivo, setObjetivo] = useState("");
  // Lo que se aparta: si la reserva ya existe, lo que falta en ella.
  const [importe, setImporte] = useState(() => euros(reserva?.missingCents ?? 0));
  const [nota, setNota] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  // Los importes: lo que escribe la persona, en céntimos enteros. El objetivo
  // solo se pide si la reserva es nueva (en las que ya existe no se cambia
  // desde aquí).
  const importeCents = parseEuros(importe);
  const objetivoCents = nueva ? parseEuros(objetivo) : 0;
  const faltaImporte = importeCents === null;
  const faltaObjetivo = nueva && objetivoCents === null;

  async function guardar() {
    setEnviado(true);
    setError(null);
    if (faltaImporte || faltaObjetivo) return;
    if (importeCents === null || objetivoCents === null) return;
    setOcupado(true);
    try {
      if (reserveId === undefined) {
        // La reserva es nueva: primero se crea y luego se aparta el dinero en
        // ella (en la misma pantalla, ya con su id).
        const creada = await cliente.reserves.create(id, {
          name: nombre.trim(),
          targetCents: objetivoCents,
        });
        ir(rutaApartar(id, creada.id));
        return;
      }
      await cliente.reserves.deposit(id, reserveId, {
        amountCents: importeCents,
        // La nota es opcional: si no hay, no se manda.
        ...(nota.trim() !== "" ? { note: nota.trim() } : {}),
      });
      ir(rutaReservas(id));
    } catch (e) {
      setError(textoDeError(e));
      setOcupado(false);
    }
  }

  return (
    <VentanaFormulario
      titulo={nueva
        ? t("reservas.apartar.nueva")
        : t("reservas.apartar.titulo", { nombre: reserva?.name ?? t("comun.sinNombre") })}
      atras={rutaReservas(id)}
      onGuardar={() => void guardar()}
      // El botón dice lo que hace (no «Guardar»): lo que se hace es apartar
      // dinero del bote.
      guardar={t("reservas.apartar.confirmar")}
      ocupado={ocupado}
      pantalla="apartar"
    >
      {error && <Aviso>{error}</Aviso>}

      {nueva && (
        <>
          <Campo
            etiqueta={t("reservas.nombre")}
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            autoComplete="off"
          />
          <Campo
            etiqueta={t("reservas.objetivo")}
            inputMode="decimal"
            value={objetivo}
            onChange={(e) => setObjetivo(e.target.value)}
            error={enviado && faltaObjetivo ? t("reservas.importe.falta") : null}
          />
        </>
      )}

      <Campo
        etiqueta={t("reservas.importe")}
        inputMode="decimal"
        value={importe}
        onChange={(e) => setImporte(e.target.value)}
        error={enviado && faltaImporte ? t("reservas.importe.falta") : null}
      />

      <p className="t-pequeno t-secundario" style={{ margin: 0 }}>
        {t("reservas.libre", { importe: euros(saldo.potFreeCents) })}
      </p>

      <Campo
        etiqueta={t("reservas.nota")}
        value={nota}
        onChange={(e) => setNota(e.target.value)}
        autoComplete="off"
      />

      {hayQueReponer && (
        <p className="t-pequeno t-secundario" style={{ margin: 0 }}>{t("reservas.reponerPrimero")}</p>
      )}
    </VentanaFormulario>
  );
}

/**
 * «Usar en una emergencia»: cuánto se usa de una reserva y para qué.
 *
 * No se puede usar más de lo que hay apartado en la reserva: el botón «Guardar»
 * queda deshabilitado y el error sale debajo del campo del importe.
 */
export function UsarEnUnaEmergencia({ id, reserveId }: { id: string; reserveId: string }) {
  const { cliente } = useAbierta();
  const { t } = useT();
  const [carga, recargar] = useCarga(() => cliente.reserves.list(id), [cliente, id]);

  const reserva = carga.estado === "lista" ? reservaDe(carga.datos, reserveId) : undefined;
  const titulo = carga.estado === "lista"
    ? t("reservas.emergencia.titulo", { nombre: reserva?.name ?? t("comun.sinNombre") })
    : t("comun.cargando");

  const barra = <BarraConVolver titulo={titulo} atras={rutaReservas(id)} />;
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="emergencia"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="emergencia">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }

  return (
    <FormularioEmergencia id={id} reserveId={reserveId} reserva={reserva} />
  );
}

/** El formulario de «Usar en una emergencia». */
function FormularioEmergencia(
  { id, reserveId, reserva }: { id: string; reserveId: string; reserva: Reserve | undefined },
) {
  const { cliente } = useAbierta();
  const { t, euros, error: textoDeError } = useT();
  const [importe, setImporte] = useState(() => euros(0));
  const [paraQue, setParaQue] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  // El importe, en céntimos enteros: lo que escribe la persona.
  const importeCents = parseEuros(importe);
  const faltaImporte = importeCents === null;
  // Lo apartado en la reserva: de eso no se puede pasar.
  const excede = importeCents !== null && importeCents > (reserva?.reservedCents ?? 0);
  const faltaParaQue = paraQue.trim() === "";

  async function guardar() {
    setEnviado(true);
    setError(null);
    if (faltaImporte || faltaParaQue || excede) return;
    if (importeCents === null) return;
    setOcupado(true);
    try {
      await cliente.reserves.emergency(id, reserveId, {
        amountCents: importeCents,
        // Para qué se usó es obligatorio: el núcleo lo pide siempre.
        note: paraQue.trim(),
      });
      ir(rutaReservas(id));
    } catch (e) {
      setError(textoDeError(e));
      setOcupado(false);
    }
  }

  return (
    <VentanaFormulario
      titulo={t("reservas.emergencia.titulo", { nombre: reserva?.name ?? t("comun.sinNombre") })}
      atras={rutaReservas(id)}
      onGuardar={() => void guardar()}
      // El botón dice lo que hace (no «Guardar»): lo que se hace es usar la
      // reserva.
      guardar={t("reservas.emergencia.confirmar")}
      // Mientras el importe no quepa en la reserva no se puede guardar: por
      // eso el botón va deshabilitado (el componente solo deshabilita con
      // `ocupado`).
      ocupado={ocupado || excede}
      pantalla="emergencia"
    >
      {error && <Aviso>{error}</Aviso>}

      <Campo
        etiqueta={t("reservas.emergencia.importe")}
        inputMode="decimal"
        value={importe}
        onChange={(e) => setImporte(e.target.value)}
        error={excede
          ? t("reservas.importe.excede")
          : (enviado && faltaImporte ? t("reservas.importe.falta") : null)}
      />

      <Campo
        etiqueta={t("reservas.emergencia.paraQue")}
        value={paraQue}
        onChange={(e) => setParaQue(e.target.value)}
        error={enviado && faltaParaQue ? t("reservas.emergencia.paraQue.falta") : null}
        autoComplete="off"
      />

      <Aviso tipo="info">{t("reservas.emergencia.aviso")}</Aviso>
    </VentanaFormulario>
  );
}
