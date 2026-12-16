// Las casas: la lista, crear una y la casa (lo que te queda por poner, el mes
// en curso y las secciones de la casa).
import { type House, periodOf } from "@core";
import { useState } from "react";
import { useCarga } from "../carga.ts";
import { useT } from "../i18n/index.tsx";
import { ir } from "../rutas.tsx";
import { useAbierta } from "../sesion.tsx";
import {
  Aviso,
  Avatar,
  BarraPrincipal,
  BotonEnlace,
  BotonFlotante,
  Campo,
  DistintivoRol,
  Fila,
  Ventana,
  VentanaFormulario,
} from "../ui/componentes.tsx";
import { IconoAbajo, IconoCheck, IconoMas } from "../ui/iconos.tsx";
import { Cargando, ErrorDeCarga } from "./estados.tsx";
import { textoDePlazo } from "./plan-pagos.tsx";

const CASA_ACTUAL = "cuentasdecasa.casa";

export function casaActual(): string | null {
  return localStorage.getItem(CASA_ACTUAL);
}

function abrirCasa(id: string) {
  localStorage.setItem(CASA_ACTUAL, id);
  ir(`/casa/${encodeURIComponent(id)}`);
}

/** «Mis casas» (o «Sin casas»). */
export function MisCasas() {
  const { cliente } = useAbierta();
  const { t, tn } = useT();
  const [carga, recargar] = useCarga(() => cliente.houses.list(), [cliente]);

  const barra = <BarraPrincipal titulo={t("casas.titulo")} />;
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="mis-casas"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="mis-casas">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }

  const casas = carga.datos;
  if (casas.length === 0) {
    return (
      <Ventana barra={barra} centrado pantalla="mis-casas">
        <div className="vacio">
          <h2 className="t-titulo-seccion">{t("casas.vacio.titulo")}</h2>
          <p className="t-cuerpo t-secundario">{t("casas.vacio.texto")}</p>
          <BotonEnlace a="/crear-casa" ancho>{t("casas.crear")}</BotonEnlace>
        </div>
      </Ventana>
    );
  }

  return (
    <Ventana
      barra={barra}
      pantalla="mis-casas"
      flotante={
        <BotonFlotante a="/crear-casa" etiqueta={t("casas.crear")}>
          <IconoMas />
        </BotonFlotante>
      }
    >
      <ul className="lista">
        {casas.map((casa) => (
          <li key={casa.id}>
            <Fila
              titulo={casa.name}
              detalle={tn("casas.personas", casa.memberCount)}
              izquierda={<Avatar letra={casa.name.trim()[0]?.toLocaleUpperCase() ?? "?"} />}
              derecha={casa.myRole === "admin" ? <DistintivoRol rol="admin" /> : undefined}
              onClick={() => abrirCasa(casa.id)}
            />
          </li>
        ))}
      </ul>
    </Ventana>
  );
}

/** «Crear una casa»: el nombre; quien la crea es admin y tesorero. */
export function CrearCasa() {
  const { cliente } = useAbierta();
  const { t, error: textoDeError } = useT();
  const [nombre, setNombre] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const falta = nombre.trim() === "" ? t("crearCasa.nombre.falta") : null;

  async function crear() {
    setEnviado(true);
    if (falta) return;
    setOcupado(true);
    try {
      const casa = await cliente.houses.create(nombre.trim());
      abrirCasa(casa.id);
    } catch (e) {
      setError(textoDeError(e));
      setOcupado(false);
    }
  }

  return (
    <VentanaFormulario
      titulo={t("crearCasa.titulo")}
      atras="/"
      onGuardar={() => void crear()}
      guardar={t("crearCasa.crear")}
      ocupado={ocupado}
      pantalla="crear-casa"
    >
      <Campo
        etiqueta={t("crearCasa.nombre")}
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        error={enviado ? falta : null}
        autoComplete="off"
      />
      <p className="t-pequeno t-secundario" style={{ margin: 0 }}>{t("crearCasa.nota")}</p>
      {error && <Aviso>{error}</Aviso>}
    </VentanaFormulario>
  );
}

/** «Casa»: lo que te queda por poner en el bote y las secciones de la casa. */
export function Casa({ id }: { id: string }) {
  const { cliente, cuenta } = useAbierta();
  const { t, tn, euros, idioma } = useT();
  const [carga, recargar] = useCarga(async () => {
    const [casa, saldo, plan, mes] = await Promise.all([
      cliente.houses.get(id),
      cliente.balances.house(id),
      // El plan de pagos de quien mira: el de otra persona no lo ve.
      cliente.members.paymentPlan(id, cuenta.person.personId),
      // El mes en curso: es lo que dice la fila «Este mes» (los mismos datos
      // que la pantalla «Este mes»).
      cliente.balances.month(id, periodOf(new Date())),
    ]);
    const mio = saldo.people.find((p) => p.userId === cuenta.person.personId);
    return { casa, debe: Math.max(0, mio?.balanceCents ?? 0), plan, mes };
  }, [cliente, id]);

  const titulo = carga.estado === "lista" ? carga.datos.casa.name : t("comun.cargando");
  const barra = (
    <BarraPrincipal
      titulo={titulo}
      accion={
        <button
          type="button"
          className="barra-superior__accion"
          aria-label={t("casas.cambiar")}
          onClick={() => {
            localStorage.removeItem(CASA_ACTUAL);
            ir("/casas");
          }}
        >
          <IconoAbajo />
        </button>
      }
    />
  );

  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="casa"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="casa">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }
  const { casa, debe, plan, mes } = carga.datos;
  const base = `/casa/${encodeURIComponent(casa.id)}`;

  return (
    <Ventana barra={barra} pantalla="casa">
      {debe > 0
        ? (
          <section className="tarjeta tarjeta--debe" aria-labelledby="casa-debe">
            <span id="casa-debe" className="t-etiqueta">{t("casa.debes")}</span>
            <span className="t-importe-grande">{euros(debe)}</span>
            {/* Los plazos del plan de quien mira: debajo del importe, uno por línea. */}
            {plan?.installments.map((plazo) => (
              <span className="t-pequeno t-secundario" key={plazo.position}>
                {t("plan.enCasa", {
                  importe: euros(plazo.amountCents),
                  fecha: textoDePlazo(plazo.dueOn, idioma),
                })}
              </span>
            ))}
          </section>
        )
        : (
          <section className="tarjeta tarjeta--al-dia">
            <span className="tarjeta__cabecera t-cuerpo-fuerte">
              <IconoCheck tam={20} /> {t("casa.alDia")}
            </span>
            <span className="t-pequeno t-secundario">{t("casa.alDia.texto")}</span>
          </section>
        )}
      <ul className="lista">
        {/* La fila del mes en curso va la primera: es lo que se viene a mirar
            (cuánto falta por pagar). */}
        <li>
          <Fila
            titulo={t("casa.esteMes")}
            detalle={mes.unpaidChargesCents === 0
              ? t("casa.esteMes.todoPagado")
              : t("casa.esteMes.detalle", {
                falta: euros(mes.unpaidChargesCents),
                total: euros(mes.chargedCents),
              })}
            a="/pagos"
          />
        </li>
        <li>
          <Fila titulo={t("casa.miembros")} detalle={tn("casas.personas", casa.memberCount)} a={`${base}/miembros`} />
        </li>
        <li>
          <Fila titulo={t("casa.reparto")} detalle={detalleReparto(casa, t)} chevron={false} />
        </li>
      </ul>
    </Ventana>
  );
}

export function detalleReparto(casa: House, t: ReturnType<typeof useT>["t"]): string {
  return t("casa.reparto.detalle", {
    fijos: t(`reparto.${casa.fixedSplit}`),
    variables: t(`reparto.${casa.variableSplit}`),
  });
}

