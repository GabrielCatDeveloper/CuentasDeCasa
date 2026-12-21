// Las casas: la lista, crear una y la casa (lo que te queda por poner, el mes
// en curso y las secciones de la casa).
import {
  bookRequiresOf,
  type House,
  houseBookName,
  periodOf,
  unknownBooksOf,
} from "@core";
import { useState } from "react";
import { useCarga } from "../carga.ts";
import { type Idioma, useT } from "../i18n/index.tsx";
import { ir } from "../rutas.tsx";
import { useAbierta, useSesion } from "../sesion.tsx";
import {
  Aviso,
  Avatar,
  BarraPrincipal,
  BotonActualizar,
  BotonEnlace,
  BotonFlotante,
  Campo,
  DistintivoRol,
  Fila,
  Ventana,
  VentanaFormulario,
} from "../ui/componentes.tsx";
import { IconoAbajo, IconoCargando, IconoCheck, IconoMas } from "../ui/iconos.tsx";
import { Cargando, ErrorDeCarga } from "./estados.tsx";
import { textoDePlazo } from "./plan-pagos.tsx";

const CASA_ACTUAL = "cuentasdecasa.casa";

/** El `locale` de cada idioma: el mismo que usa el `Intl` de la app. */
const LOCALE: Record<Idioma, string> = { es: "es-ES", ca: "ca-ES", en: "en-GB" };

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
  const { almacen } = useSesion();
  const { t, tn } = useT();
  const [carga, recargar] = useCarga(async () => ({
    casas: await cliente.houses.list(),
    // Los libros de un tipo que esta versión no conoce: no se pueden abrir, así
    // que salen como un hueco (con lo que hay que hacer para abrirlos).
    huecos: almacen === null ? [] : unknownBooksOf(await almacen.listBooks()),
    // Los cambios por ver: lo que esta versión no puede enseñar. Si no se
    // puede mirar, no se avisa de nada (la lista se ve igual).
    porVer: (await cliente.compat.status().catch(() => null))?.pendingChanges ?? 0,
    // Si la hora de este dispositivo es sospechosa (no se fía de ella): la app
    // usa la hora buena (la del servidor), pero conviene arreglar la del
    // dispositivo.
    relojMalo: cliente.reloj.isSuspect(),
  }), [cliente, almacen]);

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

  const { casas, huecos, porVer, relojMalo } = carga.datos;
  // El aviso fijo de la hora: la del dispositivo no es buena (la app usa la
  // del servidor, pero las cuentas del dispositivo pueden verse raras).
  const avisoDelReloj = relojMalo
    ? (
      <Aviso tipo="info">
        {t("reloj.mal")}
      </Aviso>
    )
    : null;
  // El aviso de los cambios por ver: hay cambios de una versión más nueva que
  // esta versión no puede enseñar, así que dice cuántos hay y pide actualizar.
  const aviso = porVer > 0
    ? (
      <Aviso tipo="info">
        {tn("compat.porVer", porVer)}
        {/* El botón va en su propia línea (así no se parte el texto). */}
        <span style={{ display: "block", marginTop: "var(--space-2)" }}>
          <BotonActualizar tipo="secundario" />
        </span>
      </Aviso>
    )
    : null;
  if (casas.length === 0 && huecos.length === 0) {
    return (
      <Ventana barra={barra} centrado pantalla="mis-casas">
        {avisoDelReloj}
        {aviso}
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
      {avisoDelReloj}
      {aviso}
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
        {/* Los libros que esta versión no conoce: no se enseñan (su nombre es
            un id), solo que hay algo nuevo y cómo abrirlo. */}
        {huecos.map((hueco) => (
          <li key={hueco}>
            <Fila
              titulo={t("actualizar.espacio.titulo")}
              detalle={t("actualizar.espacio")}
              chevron={false}
              onClick={() => window.location.reload()}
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
  const vacio = nombre.trim() === "";
  const falta = vacio ? t("crearCasa.nombre.falta") : null;

  async function crear() {
    setEnviado(true);
    if (falta) return;
    setOcupado(true);
    setError(null);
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
      // Mientras se crea, el botón lo dice y enseña el arco girando (en el
      // diseño: «Creando…»). El texto va literal porque en i18n no hay clave
      // para él: si algún día la hay, esto pasa a ser `t("crearCasa.creando")`.
      guardar={ocupado
        ? (
          <>
            <IconoCargando />
            Creando…
          </>
        )
        : t("crearCasa.crear")}
      ocupado={ocupado}
      // Sin nombre no se puede crear: el botón sale desactivado (en el diseño).
      deshabilitado={vacio}
      pantalla="crear-casa"
    >
      {/* El error del servidor va debajo del campo, como en el diseño; mientras
          se crea, el nombre no se toca. */}
      <Campo
        etiqueta={t("crearCasa.nombre")}
        // Sin nombre, el campo avisa de lo que falta (en el diseño). Va literal
        // porque en i18n no hay clave para él.
        ayuda={vacio ? "Escribe un nombre para la casa." : undefined}
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        error={error ?? (enviado ? falta : null)}
        autoComplete="off"
        readOnly={ocupado}
        aria-disabled={ocupado || undefined}
      />
      <p className="t-pequeno t-secundario" style={{ margin: 0 }}>{t("crearCasa.nota")}</p>
    </VentanaFormulario>
  );
}

/** «Casa»: lo que te queda por poner en el bote y las secciones de la casa. */
export function Casa({ id }: { id: string }) {
  const { cliente, cuenta } = useAbierta();
  const { almacen } = useSesion();
  const { t, tn, euros, idioma } = useT();
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [carga, recargar] = useCarga(async () => {
    const libro = houseBookName(id);
    const [casa, cuota, plan, mes, eventos] = await Promise.all([
      cliente.houses.get(id),
      // La cuota del mes en curso: lo que le falta por poner a quien mira.
      cliente.quota.get(id),
      // El plan de pagos de quien mira: el de otra persona no lo ve.
      cliente.members.paymentPlan(id, cuenta.person.personId),
      // El mes en curso: es lo que dice la fila «Este mes» (los mismos datos
      // que la pantalla «Este mes»).
      cliente.balances.month(id, periodOf(new Date(cliente.reloj.now()))),
      // Los eventos del libro de la casa: el `book_requires` que dice por qué
      // hay que actualizar (el núcleo no lo enseña en `compat.status()`).
      almacen === null ? [] : almacen.loadEvents(libro),
    ]);
    // La línea de quien mira en la cuota: lo que le queda por poner este mes.
    const mio = cuota.people.find((p) => p.userId === cuenta.person.personId);
    // Lo que hay de una versión más nueva (y los libros que hay que
    // actualizar). Si no se puede mirar (una casa que no se abre), no se avisa
    // de nada: la casa se ve igual.
    const compat = await cliente.compat.status().catch(() => null);
    // El libro de la casa que necesita una versión más nueva (si lo hay).
    const pendiente = compat?.booksNeedingUpdate.find((b) => b.book === libro);
    return {
      casa,
      /** Lo que le falta por poner a quien mira este mes (la cuota). */
      falta: mio?.dueCents ?? 0,
      plan,
      mes,
      /** Si hay algo de una versión más nueva (el aviso suave). */
      nuevo: compat?.newerVersion ?? false,
      /** Los cambios por ver: los que esta versión no puede enseñar. */
      porVer: compat?.pendingChanges ?? 0,
      /** Si esta casa necesita una versión más nueva (el aviso fijo). */
      bloqueada: pendiente !== undefined,
      /** Por qué la necesita: algo nuevo (`feature`) o las cuentas (`accounts`). */
      razon: bookRequiresOf(eventos)?.reason ?? "feature",
      /** Desde cuándo la necesita (el `at` del `book_requires`). */
      desde: pendiente?.since ?? null,
    };
  }, [cliente, id, almacen]);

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
    return (
      <Ventana barra={barra} pantalla="casa">
        {/* El estado de carga se dibuja (en el diseño): la tarjeta, el botón y
            las filas. Lo que se ve no se describe; lo que se anuncia es que
            se está cargando. */}
        <p className="solo-lector" role="status" aria-live="polite">{t("comun.cargando")}</p>
        <div className="esqueleto" aria-hidden="true">
          <div className="tarjeta">
            <div className="esq esq--linea" />
            <div className="esq esq--importe" />
          </div>
          <div className="esq esq--boton" />
          <div className="esq esq--fila" />
          <div className="esq esq--fila" />
          <div className="esq esq--fila" />
        </div>
      </Ventana>
    );
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} centrado pantalla="casa">
        {/* El error va en el centro, con el botón debajo (en el diseño). */}
        <div className="estado-error">
          <ErrorDeCarga error={carga.error} onReintentar={recargar} />
        </div>
      </Ventana>
    );
  }
  const { casa, falta, plan, mes, nuevo, porVer, bloqueada, razon, desde } = carga.datos;
  const base = `/casa/${encodeURIComponent(casa.id)}`;
  // Una casa que hay que actualizar: no se puede cambiar nada de ella, así que
  // las filas que llevan a donde se cambia salen desactivadas (y avisan).
  const avisar = () => setMensaje(t("error.update_required"));
  /**
   * Las props de una fila que lleva a otra pantalla: si la casa hay que
   * actualizarla, la fila no deja ir (y dice por qué).
   */
  const propsDeFila = (a: string) =>
    bloqueada ? { onClick: avisar, deshabilitada: true, chevron: false } : { a };

  return (
    <Ventana barra={barra} pantalla="casa">
      {/* El aviso fijo de la casa que hay que actualizar: no se puede cerrar. */}
      {bloqueada && (
        <Aviso tipo="info">
          {razon === "accounts"
            ? t("actualizar.casa.cuentas", { casa: casa.name })
            : t("actualizar.casa", { casa: casa.name, fecha: textoDeFecha(desde, idioma) })}
        </Aviso>
      )}
      {/* El aviso de los cambios por ver: hay cambios de una versión más nueva
          que esta versión no puede enseñar, así que dice cuántos hay y pide
          actualizar. Si no hay cambios por ver pero sí algo de una versión más
          nueva (una casa que pide actualizar), sale el aviso suave de antes. */}
      {porVer > 0
        ? (
          <Aviso tipo="info">
            {tn("compat.porVer", porVer)}
            {/* El botón va en su propia línea (así no se parte el texto). */}
            <span style={{ display: "block", marginTop: "var(--space-2)" }}>
              <BotonActualizar tipo="secundario" />
            </span>
          </Aviso>
        )
        : nuevo && <Aviso tipo="info">{t("actualizar.aviso")}</Aviso>}
      {mensaje && <Aviso>{mensaje}</Aviso>}
      {falta > 0
        ? (
          // La tarjeta de lo que queda por poner: como en el diseño, la
          // etiqueta en gris y el importe grande (los plazos del plan debajo).
          <section className="tarjeta" aria-labelledby="casa-debe">
            <span id="casa-debe" className="t-pequeno t-secundario">{t("casa.debes")}</span>
            <span className="t-importe-grande">{euros(falta)}</span>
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
          // «Estás al día»: el ✓ en verde (es un estado, no una acción) y con
          // el texto al lado: el estado no se dice solo con el color.
          <section className="tarjeta">
            <span className="tarjeta__cabecera t-cuerpo-fuerte">
              <span style={{ color: "var(--paid)" }}><IconoCheck tam={20} /></span> {t("casa.alDia")}
            </span>
            <span className="t-cuerpo t-secundario">{t("casa.alDia.texto")}</span>
          </section>
        )}
      {/* El botón va debajo de la tarjeta y encima de las filas: no es una fila. */}
      {falta > 0 && (
        <BotonEnlace a={`${base}/poner-dinero`} tipo="primario" ancho>
          {t("cuota.ponerDinero")}
        </BotonEnlace>
      )}
      <ul className="lista">
        {/* La fila del mes en curso: lo que falta por pagar. */}
        <li>
          <Fila
            titulo={t("casa.esteMes")}
            detalle={mes.unpaidChargesCents === 0
              ? t("casa.esteMes.todoPagado")
              : t("casa.esteMes.detalle", {
                falta: euros(mes.unpaidChargesCents),
                total: euros(mes.chargedCents),
              })}
            {...propsDeFila("/pagos")}
          />
        </li>
        <li>
          <Fila titulo={t("casa.saldos")} {...propsDeFila(`${base}/saldos`)} />
        </li>
        <li>
          <Fila titulo={t("casa.reservas")} {...propsDeFila(`${base}/reservas`)} />
        </li>
        <li>
          <Fila
            titulo={t("casa.miembros")}
            detalle={tn("casas.personas", casa.memberCount)}
            {...propsDeFila(`${base}/miembros`)}
          />
        </li>
        <li>
          <Fila titulo={t("casa.reparto")} detalle={detalleReparto(casa, t)} chevron={false} />
        </li>
      </ul>
    </Ventana>
  );
}

/**
 * La fecha de un `book_requires`: el día, «de» y el mes (con el año si no es
 * este año), como la pone el prototipo.
 */
export function textoDeFecha(momento: number | null, idioma: Idioma): string {
  if (momento === null) return "";
  const fecha = new Date(momento);
  const esEsteAnyo = fecha.getFullYear() === new Date().getFullYear();
  return new Intl.DateTimeFormat(LOCALE[idioma], {
    day: "numeric",
    month: "long",
    ...(esEsteAnyo ? {} : { year: "numeric" }),
  }).format(fecha);
}

export function detalleReparto(casa: House, t: ReturnType<typeof useT>["t"]): string {
  return t("casa.reparto.detalle", {
    fijos: t(`reparto.${casa.fixedSplit}`),
    variables: t(`reparto.${casa.variableSplit}`),
  });
}

