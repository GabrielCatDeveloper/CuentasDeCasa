// El rol de quien mira («Mi rol») y salir de la casa.
//
// «Mi rol» es lo que quien mira ve de sí mismo: su rol, la baja de admin que
// tiene pendiente (si es suya, la puede cancelar) y el botón de salir de la
// casa. «Salir de la casa» es la misma acción, pero como pantalla (para poder
// llegar a ella por su ruta).
//
// Los tres diálogos de «no puedes…» («No puedes dejar de ser admin», «No
// puedes salir» y «No puedes salir con saldo») tienen un solo botón
// («Entendido») y el `Dialogo` de la app siempre trae «Cancelar»: por eso se
// pintan a mano, con la misma estructura.
import { isApiError, type Member, type Role } from "@core";
import { type ReactNode, useId, useState } from "react";
import { useCarga } from "../carga.ts";
import { type Traductor, useT } from "../i18n/index.tsx";
import { volver } from "../rutas.tsx";
import { useAbierta } from "../sesion.tsx";
import {
  Aviso,
  BarraConVolver,
  Boton,
  Dialogo,
  DistintivoRol,
  Segmentos,
  Ventana,
} from "../ui/componentes.tsx";
import { Cargando, ErrorDeCarga } from "./estados.tsx";

const ruta = (id: string) => `/casa/${encodeURIComponent(id)}`;

/** Los roles de la casa, en el orden en que los ofrece el prototipo. */
const ROLES = ["member", "editor", "admin"] as const;

/** El diálogo de «no puedes…» que está abierto (si lo hay). */
type NoPuede = "salir" | "conSaldo" | "bajaAdmin";

/**
 * El título y el texto del diálogo de «no puedes…».
 *
 * El del saldo pendiente usa el texto del error del núcleo: es el mismo que
 * el del prototipo (`error.member_has_balance`).
 */
function textoDeNoPuede(
  t: Traductor["t"],
  cual: NoPuede,
): { titulo: string; mensaje: string } {
  if (cual === "salir") {
    return { titulo: t("salir.noPuedes.titulo"), mensaje: t("salir.noPuedes.texto") };
  }
  if (cual === "conSaldo") {
    return { titulo: t("salir.conSaldo.titulo"), mensaje: t("error.member_has_balance") };
  }
  return { titulo: t("bajaAdmin.noPuedes.titulo"), mensaje: t("bajaAdmin.noPuedes.texto") };
}

/**
 * El diálogo de un solo botón: el de los tres «no puedes…».
 *
 * Es el `Dialogo` de la app, pero con un solo botón («Entendido»): el de
 * cancelar se esconde, como en el prototipo. Por eso no se puede usar el
 * componente `Dialogo` (que siempre trae los dos botones).
 */
function DialogoEntendido(
  { abierto, titulo, children, onCerrar }: {
    abierto: boolean;
    titulo: string;
    children: ReactNode;
    onCerrar: () => void;
  },
) {
  const id = useId();
  const { t } = useT();
  return (
    <dialog
      className="dialogo"
      aria-labelledby={id}
      ref={(d) => {
        if (!d) return;
        if (abierto && !d.open) d.showModal();
        if (!abierto && d.open) d.close();
      }}
      onCancel={(e) => {
        e.preventDefault();
        onCerrar();
      }}
    >
      <h2 id={id} className="t-titulo-seccion">{titulo}</h2>
      <div className="dialogo__contenido">{children}</div>
      <div className="dialogo__botones">
        <Boton onClick={onCerrar}>{t("comun.entendido")}</Boton>
      </div>
    </dialog>
  );
}

/**
 * Salir de la casa: la acción y lo que contesta el núcleo.
 *
 * Si la casa se quedaría sin admins, o quien sale tiene saldo pendiente, el
 * núcleo lo dice con su código y aquí se abre el diálogo de «no puedes…» que
 * lo explica (y no se sale de la casa).
 */
function useSalir(id: string) {
  const { cliente } = useAbierta();
  const { error: textoDeError } = useT();
  const [noPuede, setNoPuede] = useState<NoPuede | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function salir() {
    setOcupado(true);
    setError(null);
    try {
      await cliente.members.leave(id);
      // Quien sale ya no está en la lista de la casa: se vuelve a «Miembros».
      volver(`${ruta(id)}/miembros`);
    } catch (e) {
      if (isApiError(e, "last_admin")) {
        setNoPuede("salir");
      } else if (isApiError(e, "member_has_balance")) {
        setNoPuede("conSaldo");
      } else {
        setError(textoDeError(e));
      }
      setOcupado(false);
    }
  }

  return {
    salir,
    /** El diálogo de «no puedes…» que está abierto (si lo hay). */
    noPuede,
    /** Cerrar ese diálogo. */
    cerrar: () => setNoPuede(null),
    /** El error que se enseña (si lo hay). */
    error,
    /** Poner el error de otro botón de la pantalla. */
    setError,
    /** Si se está guardando. */
    ocupado,
  };
}

/**
 * El texto de la baja de admin pendiente de un miembro.
 *
 * Si la decidió otra persona, se dice quién (en local los nombres de la casa
 * no se guardan: entonces sale el texto corto).
 */
function textoDeLaBaja(t: Traductor["t"], miembro: Member): string {
  const quien = miembro.demotionRequestedBy?.name ?? "";
  return quien === ""
    ? t("miembros.bajaAdmin")
    : t("miembros.bajaAdmin.propia", { quien });
}

/** «Mi rol»: el rol de quien mira y lo único que puede cancelar. */
export function MiRol({ id }: { id: string }) {
  const { cliente, cuenta } = useAbierta();
  const { t, error: textoDeError } = useT();
  const [carga, recargar] = useCarga(async () => {
    const [miembros, casa] = await Promise.all([
      cliente.members.list(id),
      cliente.houses.get(id),
    ]);
    const mio = miembros.find((m) => m.userId === cuenta.person.personId);
    // Quien mira es miembro de su casa: si no sale en la lista, algo va mal y
    // la pantalla lo dice (en vez de enseñar un rol que no es el suyo).
    if (mio === undefined) throw new Error("no está");
    return { mio, esAdmin: casa.myRole === "admin" };
  }, [cliente, id, cuenta.person.personId]);
  const { salir, noPuede: noPuedeSalir, cerrar: cerrarSalir, error, setError, ocupado } = useSalir(id);
  const [confirmar, setConfirmar] = useState(false);
  const [bajaAdmin, setBajaAdmin] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const barra = (
    <BarraConVolver titulo={t("miRol.titulo")} atras={`${ruta(id)}/miembros`} />
  );
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="mi-rol"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="mi-rol">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }
  const { mio, esAdmin } = carga.datos;
  // Si la baja la pidió la propia persona, solo ella puede cancelarla (el
  // núcleo no deja que otro la cancele).
  const bajaPropia = mio.pendingDemotion !== null &&
    mio.demotionRequestedBy?.userId === mio.userId;

  async function cambiaRol(rol: Role) {
    setError(null);
    try {
      await cliente.members.update(id, mio.userId, { role: rol });
      recargar();
    } catch (e) {
      // La casa necesita al menos un admin: si quien mira es el único, no
      // puede dejar de serlo y el diálogo lo dice.
      if (isApiError(e, "last_admin")) {
        setBajaAdmin(true);
      } else {
        setError(textoDeError(e));
      }
    }
  }

  async function seguirComoAdmin() {
    setGuardando(true);
    setError(null);
    try {
      await cliente.members.cancelDemotion(id, mio.userId);
      recargar();
    } catch (e) {
      // Si la baja la decidió otra persona, el núcleo no la deja cancelar:
      // el aviso dice su texto.
      setError(textoDeError(e));
    }
    setGuardando(false);
  }

  async function confirmarSalir() {
    // El diálogo de confirmación se cierra antes de que el núcleo conteste:
    // no puede haber dos diálogos abiertos a la vez.
    setConfirmar(false);
    await salir();
  }

  // Un solo diálogo de un solo botón: el que el núcleo ha pedido.
  const cual = bajaAdmin ? "bajaAdmin" : noPuedeSalir;
  const texto = cual === null ? null : textoDeNoPuede(t, cual);

  return (
    <Ventana barra={barra} pantalla="mi-rol">
      {/* El distintivo va a la izquierda y sin estirar: dice el rol de un
          vistazo. */}
      <div style={{ alignSelf: "flex-start" }}>
        <DistintivoRol rol={mio.role} />
      </div>

      {/* El rol de quien mira. Solo un admin puede cambiar roles (ni el
          núcleo ni la ficha de un miembro lo dejan a los demás). */}
      {esAdmin && (
        <Segmentos
          etiqueta={t("miembro.rol")}
          valor={mio.role}
          opciones={ROLES.map((r) => ({ valor: r, texto: t(`rol.${r}`) }))}
          onCambio={(rol) => void cambiaRol(rol)}
        />
      )}

      {/* La baja de admin pendiente: si la decidió quien mira, la puede
          cancelar; si la decidió otra persona, no (solo ella puede). */}
      {mio.pendingDemotion !== null && (
        <Aviso tipo="info">
          {bajaPropia ? t("miRol.aviso") : textoDeLaBaja(t, mio)}
        </Aviso>
      )}
      {bajaPropia && (
        <Boton
          tipo="secundario"
          ancho
          disabled={guardando}
          onClick={() => void seguirComoAdmin()}
        >
          {t("miRol.seguirComoAdmin")}
        </Boton>
      )}

      {error && <Aviso>{error}</Aviso>}

      {/* Salir de la casa: no tiene vuelta atrás, así que va en peligro
          secundario (con borde y texto rojos). */}
      <Boton
        tipo="peligro-secundario"
        ancho
        disabled={ocupado}
        onClick={() => setConfirmar(true)}
      >
        {t("salir.boton")}
      </Boton>

      <Dialogo
        abierto={confirmar}
        titulo={t("salir.titulo")}
        confirmar={t("salir.boton")}
        peligro
        onConfirmar={() => void confirmarSalir()}
        onCancelar={() => setConfirmar(false)}
      >
        <p>{esAdmin ? t("salir.avisoAdmin") : t("salir.aviso")}</p>
      </Dialogo>

      {/* El diálogo de un solo botón («Entendido»): el del error del núcleo. */}
      <DialogoEntendido
        abierto={texto !== null}
        titulo={texto?.titulo ?? ""}
        onCerrar={() => {
          setBajaAdmin(false);
          cerrarSalir();
        }}
      >
        <p>{texto?.mensaje ?? ""}</p>
      </DialogoEntendido>
    </Ventana>
  );
}

/** «Salir de la casa»: la misma acción que el diálogo de «Mi rol». */
export function SalirDeLaCasa({ id }: { id: string }) {
  const { cliente, cuenta } = useAbierta();
  const { t } = useT();
  const [carga, recargar] = useCarga(async () => {
    const [miembros, casa] = await Promise.all([
      cliente.members.list(id),
      cliente.houses.get(id),
    ]);
    const mio = miembros.find((m) => m.userId === cuenta.person.personId);
    if (mio === undefined) throw new Error("no está");
    return { esAdmin: casa.myRole === "admin" };
  }, [cliente, id, cuenta.person.personId]);
  const { salir, noPuede, cerrar, error, ocupado } = useSalir(id);

  const barra = (
    <BarraConVolver titulo={t("salir.pantalla")} atras={`${ruta(id)}/miembros`} />
  );
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="salir"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="salir">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }
  const texto = noPuede === null ? null : textoDeNoPuede(t, noPuede);

  return (
    <Ventana barra={barra} pantalla="salir">
      <p>{carga.datos.esAdmin ? t("salir.avisoAdmin") : t("salir.aviso")}</p>
      {error && <Aviso>{error}</Aviso>}
      <Boton tipo="peligro" ancho disabled={ocupado} onClick={() => void salir()}>
        {t("salir.boton")}
      </Boton>

      {/* El diálogo de un solo botón («Entendido»): el del error del núcleo. */}
      <DialogoEntendido
        abierto={texto !== null}
        titulo={texto?.titulo ?? ""}
        onCerrar={cerrar}
      >
        <p>{texto?.mensaje ?? ""}</p>
      </DialogoEntendido>
    </Ventana>
  );
}
