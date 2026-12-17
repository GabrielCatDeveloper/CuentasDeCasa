// De dónde sale el dinero de un pago: del bote o de alguien, lo que ha puesto
// cada quien de su bolsillo y lo que ha sobrado de lo previsto.
//
// Son las tres pantallas del recorrido «9 · El mes» que son de la forma del
// pago.
import { type ChargeShare, parseEuros, parsePeriod } from "@core";
import { useState } from "react";
import { useCarga } from "../carga.ts";
import { type Idioma, useT } from "../i18n/index.tsx";
import { reparteSobra } from "../reparto/sobra.ts";
import { ir } from "../rutas.tsx";
import { useAbierta } from "../sesion.tsx";
import {
  Aviso,
  Avatar,
  BarraConVolver,
  Boton,
  Campo,
  ControlSegmentado,
  DistintivoEstado,
  FilaPersona,
  TarjetaImporte,
  Ventana,
  VentanaFormulario,
} from "../ui/componentes.tsx";
import { Cargando, ErrorDeCarga } from "./estados.tsx";
import { nombreDeResponsable } from "./gasto.tsx";

/** La ruta de un cargo: la pantalla de «qué hacemos con este pago». */
function rutaCargo(id: string, chargeId: string): string {
  return `/casa/${encodeURIComponent(id)}/cargo/${encodeURIComponent(chargeId)}`;
}

/** La ruta de «¿de dónde ha salido el dinero?». */
function rutaOrigen(id: string, chargeId: string): string {
  return `${rutaCargo(id, chargeId)}/pagar/origen`;
}

/** La ruta de «pagado entre varios». */
function rutaEntreVarios(id: string, chargeId: string): string {
  return `${rutaCargo(id, chargeId)}/pagar/entre-varios`;
}

/**
 * «¿De dónde ha salido el dinero?»: si el dinero sale del bote o de alguien.
 *
 * Del bote solo puede pagar el tesorero: quien no lo es ve el aviso que lo
 * dice y no puede pagar desde ahí (el núcleo tampoco lo dejaría).
 */
export function DeDondeHaSalidoElDinero({ id, chargeId }: { id: string; chargeId: string }) {
  const { cliente } = useAbierta();
  const { t, euros, error: textoDeError } = useT();
  const [carga, recargar] = useCarga(async () => {
    const [cargo, saldo, casa] = await Promise.all([
      cliente.charges.get(id, chargeId),
      cliente.balances.house(id),
      cliente.houses.get(id),
    ]);
    return { cargo, saldo, casa };
  }, [cliente, id, chargeId]);
  // De dónde sale el dinero: del bote (lo de siempre) o de alguien.
  const [origen, setOrigen] = useState<"bote" | "alguien">("bote");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const barra = (
    <BarraConVolver
      titulo={carga.estado === "lista"
        ? t("pago.marcar.titulo", { nombre: carga.datos.cargo.name })
        : t("comun.cargando")}
      atras={`${rutaCargo(id, chargeId)}/pagar`}
    />
  );
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="origen-pago"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="origen-pago">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }
  const { cargo, saldo, casa } = carga.datos;

  // El cargo ya está resuelto: no hay nada que decidir de dónde sale el dinero.
  if (cargo.status !== "planned") {
    return (
      <Ventana barra={barra} centrado pantalla="origen-pago">
        <div className="vacio">
          <DistintivoEstado estado={cargo.status === "paid" ? "pagado" : "noSePaga"} />
        </div>
      </Ventana>
    );
  }

  const delBote = origen === "bote";
  const esTesorero = casa.isTreasurer;

  async function guardar() {
    if (ocupado) return;
    // De alguien: el dinero lo pone cada uno y eso se dice en la pantalla
    // siguiente (aquí no se guarda nada).
    if (!delBote) {
      ir(rutaEntreVarios(id, chargeId));
      return;
    }
    setOcupado(true);
    setError(null);
    try {
      await cliente.payments.create(id, {
        chargeIds: [cargo.id],
        // El pagador sin persona es el bote.
        payers: [{ userId: null, amountCents: cargo.amountCents }],
        paidAt: hoy(cliente.reloj.now()),
      });
      // Al mes: el cargo ya está pagado y allí se ve.
      ir("/pagos");
    } catch (e) {
      setError(textoDeError(e));
      setOcupado(false);
    }
  }

  const contenido = (
    <>
      {error && <Aviso>{error}</Aviso>}

      {/* El título de la sección se pinta encima: el control segmentado solo lo
          lleva en su nombre accesible y la pregunta tiene que verse. */}
      <h2 className="t-titulo-seccion">{t("pago.origen.titulo")}</h2>
      <ControlSegmentado
        etiqueta={t("pago.origen.titulo")}
        valor={origen}
        opciones={[
          { valor: "bote", texto: t("pago.origen.bote") },
          { valor: "alguien", texto: t("pago.origen.alguien") },
        ]}
        onCambio={setOrigen}
      />

      {delBote && (
        <>
          <TarjetaImporte
            etiqueta={t("pago.origen.enElBote")}
            importe={euros(saldo.potCents)}
            apoyo={t("pago.origen.libre", { importe: euros(saldo.potFreeCents) })}
          />
          {esTesorero
            ? <Aviso tipo="info">{t("pago.origen.aviso")}</Aviso>
            : <Aviso>{t("pago.origen.avisoError")}</Aviso>}
        </>
      )}
    </>
  );

  // Quien no es tesorero no puede pagar desde el bote: no hay botón «Guardar».
  if (delBote && !esTesorero) {
    return <Ventana barra={barra} pantalla="origen-pago">{contenido}</Ventana>;
  }

  return (
    <VentanaFormulario
      titulo={t("pago.marcar.titulo", { nombre: cargo.name })}
      atras={`${rutaCargo(id, chargeId)}/pagar`}
      onGuardar={() => void guardar()}
      // El botón dice lo que hace (no «Guardar»): lo que se hace es marcar el
      // cargo como pagado.
      guardar={t("pago.marcar.confirmar")}
      ocupado={ocupado}
      pantalla="origen-pago"
    >
      {contenido}
    </VentanaFormulario>
  );
}

/**
 * «Pagado entre varios»: lo que ha puesto cada quien de su bolsillo.
 *
 * El nombre de quien paga es la etiqueta de su campo (así el campo se lee
 * solo) y lo que falta para llegar al total se dice debajo, no en cada campo.
 */
export function PagadoEntreVarios({ id, chargeId }: { id: string; chargeId: string }) {
  const { cliente, cuenta } = useAbierta();
  const { t, euros, error: textoDeError } = useT();
  const [carga, recargar] = useCarga(async () => {
    const [cargo, miembros] = await Promise.all([
      cliente.charges.get(id, chargeId),
      cliente.members.list(id),
    ]);
    return { cargo, miembros };
  }, [cliente, id, chargeId]);
  // Lo que ha puesto cada quien: el texto que hay en su campo.
  const [importes, setImportes] = useState<Record<string, string>>({});
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const barra = (
    <BarraConVolver
      titulo={carga.estado === "lista"
        ? t("pago.marcar.titulo", { nombre: carga.datos.cargo.name })
        : t("comun.cargando")}
      atras={rutaOrigen(id, chargeId)}
    />
  );
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="entre-varios"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="entre-varios">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }
  const { cargo, miembros } = carga.datos;

  // El cargo ya está resuelto: no hay nada que pagar entre varios.
  if (cargo.status !== "planned") {
    return (
      <Ventana barra={barra} centrado pantalla="entre-varios">
        <div className="vacio">
          <DistintivoEstado estado={cargo.status === "paid" ? "pagado" : "noSePaga"} />
        </div>
      </Ventana>
    );
  }

  // Las personas que tienen parte en el cargo: las partes las dice el núcleo.
  const partes = cargo.shares;
  // Lo que se ha escrito, en céntimos enteros (lo que no se entiende, cero).
  const centimos = (userId: string): number => parseEuros(importes[userId] ?? "") ?? 0;
  const suma = partes.reduce((total, parte) => total + centimos(parte.userId), 0);
  // Lo que tiene que sumar: lo previsto del cargo.
  const previsto = cargo.amountCents;
  const cuadra = suma === previsto;

  /** El nombre de quien paga: el de la casa, o el de su cuenta si es quien mira. */
  function nombreDeParte(parte: ChargeShare): string {
    const miembro = miembros.find((m) => m.userId === parte.userId);
    return nombreDeResponsable(
      { userId: parte.userId, name: miembro?.name ?? parte.name },
      cuenta.person.personId,
      cuenta,
      t,
    );
  }

  /** Las partes del núcleo, en los campos de cada uno. */
  function aPartesIguales() {
    setImportes(Object.fromEntries(partes.map((parte) => [parte.userId, euros(parte.amountCents)])));
  }

  async function guardar() {
    if (ocupado || !cuadra) return;
    setOcupado(true);
    setError(null);
    try {
      await cliente.payments.create(id, {
        chargeIds: [cargo.id],
        // Un pagador por persona. Quien no pone nada no es pagador: el núcleo
        // no acepta un pagador de cero.
        payers: partes
          .map((parte) => ({ userId: parte.userId, amountCents: centimos(parte.userId) }))
          .filter((pagador) => pagador.amountCents > 0),
        paidAt: hoy(cliente.reloj.now()),
      });
      // Al mes: el cargo ya está pagado (a la espera de que lo confirme el
      // tesorero) y allí se ve.
      ir("/pagos");
    } catch (e) {
      setError(textoDeError(e));
      setOcupado(false);
    }
  }

  return (
    <VentanaFormulario
      titulo={t("pago.marcar.titulo", { nombre: cargo.name })}
      atras={rutaOrigen(id, chargeId)}
      onGuardar={() => void guardar()}
      // El botón dice lo que hace (no «Guardar»): lo que se hace es marcar el
      // cargo como pagado (entre varios).
      guardar={t("pago.marcar.confirmar")}
      // Mientras lo escrito no suma lo previsto no se puede guardar: por eso el
      // botón va deshabilitado (el componente solo deshabilita con `ocupado`).
      ocupado={ocupado || !cuadra}
      pantalla="entre-varios"
    >
      {error && <Aviso>{error}</Aviso>}

      <ControlSegmentado
        etiqueta={t("pago.origen.titulo")}
        valor="alguien"
        opciones={[
          { valor: "bote", texto: t("pago.origen.bote") },
          { valor: "alguien", texto: t("pago.origen.alguien") },
        ]}
        onCambio={() => ir(rutaOrigen(id, chargeId))}
      />

      {partes.map((parte) => (
        <div className="fila-persona" key={parte.userId}>
          <Avatar letra={nombreDeParte(parte).trim()[0]?.toLocaleUpperCase() ?? "?"} />
          <div style={{ flex: 1 }}>
            <Campo
              etiqueta={nombreDeParte(parte)}
              inputMode="decimal"
              value={importes[parte.userId] ?? ""}
              onChange={(e) =>
                setImportes((anteriores) => ({ ...anteriores, [parte.userId]: e.target.value }))}
            />
          </div>
        </div>
      ))}

      <Boton tipo="fantasma" ancho onClick={aPartesIguales}>
        {t("pago.varios.aPartesIguales")}
      </Boton>

      <p className="t-pequeno t-secundario" style={{ margin: 0, color: cuadra ? undefined : "var(--danger)" }}>
        {t("pago.varios.sumando", { importe: euros(previsto) })}
      </p>
    </VentanaFormulario>
  );
}

/**
 * «Ha sobrado»: lo que ha sobrado de lo previsto, a favor de cada quien.
 *
 * Lo que sobra es la diferencia entre lo previsto y lo pagado, y su parte de
 * cada uno la reparte la lógica pura (`reparteSobra`): la interfaz no reparte
 * dinero.
 */
export function HaSobrado({ id, chargeId }: { id: string; chargeId: string }) {
  const { cliente, cuenta } = useAbierta();
  const { t, euros, idioma } = useT();
  const [carga, recargar] = useCarga(async () => {
    const cargo = await cliente.charges.get(id, chargeId);
    // Los pagos del gasto del cargo (o todos, si el cargo es suelto): el que
    // lo cubre es el que tiene su id en el cargo.
    const pagos = await cliente.payments.list(
      id,
      cargo.expenseId === null ? {} : { expenseId: cargo.expenseId },
    );
    return { cargo, pagos };
  }, [cliente, id, chargeId]);

  const barra = (
    <BarraConVolver
      titulo={carga.estado === "lista"
        ? `${carga.datos.cargo.name} · ${textoDelMes(carga.datos.cargo.period, LOCALE[idioma])}`
        : t("comun.cargando")}
      atras="/pagos"
    />
  );
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="sobra"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="sobra">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }
  const { cargo, pagos } = carga.datos;
  const pago = pagos.find((p) => p.id === cargo.paymentId);

  // El cargo no está pagado: no hay nada que haya sobrado.
  if (pago === undefined) {
    return (
      <Ventana barra={barra} centrado pantalla="sobra">
        <div className="vacio">
          <DistintivoEstado estado="pendiente" />
        </div>
      </Ventana>
    );
  }

  // Lo previsto (lo que se había pensado) y lo pagado (lo que ha sido).
  const previsto = cargo.plannedAmountCents ?? cargo.amountCents;
  const pagado = pago.amountCents;
  const sobra = previsto - pagado;
  // La parte de cada uno del sobrante: la reparte la lógica pura, con el peso
  // de la parte de cada uno en el cargo (quien tiene más parte, tiene más
  // peso). El total de cada uno es su parte en el cargo más su trozo del
  // sobrante.
  const partes = reparteSobra(sobra, cargo.shares.map((parte) => parte.amountCents));

  return (
    <Ventana barra={barra} pantalla="sobra">
      <Aviso tipo="info">{t("pago.sobra.aviso", { importe: euros(pagado) })}</Aviso>

      {sobra > 0 && (
        <p className="t-cuerpo" style={{ margin: 0 }}>
          {t("pago.sobra.texto", {
            previsto: euros(previsto),
            pagado: euros(pagado),
            sobra: euros(sobra),
          })}
        </p>
      )}

      <ul className="lista">
        {cargo.shares.map((parte, i) => (
          <li key={parte.userId}>
            <FilaPersona
              nombre={nombreDeResponsable(
                { userId: parte.userId, name: parte.name },
                cuenta.person.personId,
                cuenta,
                t,
              )}
              estado={`+${euros(parte.amountCents + partes[i])}`}
            />
          </li>
        ))}
      </ul>

      <p className="t-pequeno t-secundario" style={{ margin: 0 }}>{t("pago.sobra.final")}</p>
    </Ventana>
  );
}

/** El `locale` de cada idioma: el mismo que usa el `Intl` de la app. */
const LOCALE: Record<Idioma, string> = { es: "es-ES", ca: "ca-ES", en: "en-GB" };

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
