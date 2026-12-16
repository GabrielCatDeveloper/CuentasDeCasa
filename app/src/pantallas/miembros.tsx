// Los miembros de la casa: la lista (con el lápiz de editar la casa, solo para
// los admins), añadir a alguien con su código de persona y la ficha de cada uno
// (rol, tesorero, si participa y quitarlo de la casa).
//
// «Editar la casa» vive en `porcentajes.tsx`, junto con los porcentajes.
import type { Member, Role } from "@core";
import { useState } from "react";
import { useCarga } from "../carga.ts";
import { useT } from "../i18n/index.tsx";
import { Enlace, volver } from "../rutas.tsx";
import { useAbierta } from "../sesion.tsx";
import {
  Aviso,
  Avatar,
  BarraConVolver,
  Boton,
  Campo,
  ControlSegmentado,
  Dialogo,
  DistintivoRol,
  Fila,
  Interruptor,
  Segmentos,
  Ventana,
  VentanaFormulario,
} from "../ui/componentes.tsx";
import { IconoLapiz } from "../ui/iconos.tsx";
import { Cargando, ErrorDeCarga } from "./estados.tsx";

const ruta = (id: string) => `/casa/${encodeURIComponent(id)}`;

/** «Miembros»: la lista de la casa con el rol de cada uno. */
export function Miembros({ id }: { id: string }) {
  const { cliente, cuenta } = useAbierta();
  const { t } = useT();
  const [carga, recargar] = useCarga(
    async () => ({ casa: await cliente.houses.get(id), miembros: await cliente.members.list(id) }),
    [cliente, id],
  );
  const esAdmin = carga.estado === "lista" && carga.datos.casa.myRole === "admin";
  const barra = (
    <BarraConVolver
      titulo={t("miembros.titulo")}
      atras={ruta(id)}
      accion={esAdmin && (
        <Enlace a={`${ruta(id)}/editar`} className="barra-superior__accion" aria-label={t("miembros.editar")}>
          <IconoLapiz />
        </Enlace>
      )}
    />
  );

  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="miembros"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="miembros">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }

  const yo = cuenta.person.personId;
  return (
    <Ventana barra={barra} pantalla="miembros">
      <ul className="lista">
        {carga.datos.miembros.map((m) => (
          <li key={m.userId}>
            <FilaMiembro
              // En local, la casa aún no guarda el nombre de quien la crea: el mío lo sé yo.
              miembro={m.userId === yo && !m.name ? { ...m, name: cuenta.name } : m}
              soyYo={m.userId === yo}
              a={enlaceDe(m, esAdmin, m.userId === yo, id)}
            />
          </li>
        ))}
      </ul>
    </Ventana>
  );
}

/**
 * La fila de un miembro: a dónde lleva.
 *
 * La de quien mira lleva a «Mi rol» (su rol y lo único que puede cancelar);
 * las de los demás, a su ficha (solo si quien mira es admin: los demás no
 * pueden cambiar a nadie).
 */
function enlaceDe(miembro: Member, esAdmin: boolean, soyYo: boolean, id: string): string | undefined {
  if (soyYo) return `${ruta(id)}/mi-rol`;
  if (!esAdmin) return undefined;
  return `${ruta(id)}/miembro/${encodeURIComponent(miembro.userId)}`;
}

function FilaMiembro({ miembro, soyYo, a }: { miembro: Member; soyYo: boolean; a?: string }) {
  const { t } = useT();
  const nombre = miembro.name || t("comun.sinNombre");
  const baja = miembro.pendingDemotion
    ? (miembro.demotionRequestedBy && miembro.demotionRequestedBy.userId === miembro.userId
      ? t("miembros.bajaAdmin.propia", { quien: nombre })
      : t("miembros.bajaAdmin"))
    : undefined;
  return (
    <Fila
      titulo={soyYo ? t("miembros.tu", { nombre }) : nombre}
      detalle={
        // La fila de quien mira lleva «Tú»: dice de un vistazo cuál es su
        // fila, sin tener que leer el rol.
        soyYo
          ? t("responsables.tu")
          : [miembro.isTreasurer ? t("rol.tesorero") : null, baja].filter(Boolean).join(" · ") || undefined
      }
      izquierda={<Avatar letra={nombre.trim()[0]?.toLocaleUpperCase() ?? "?"} />}
      derecha={<DistintivoRol rol={miembro.role} />}
      a={a}
    />
  );
}

function opcionesDeRol(t: ReturnType<typeof useT>["t"]) {
  return (["member", "editor", "admin"] as const).map((r) => ({ valor: r, texto: t(`rol.${r}`) }));
}

/** «Añadir a alguien»: su código de persona y el rol que se le da. */
export function AnadirAlguien({ id }: { id: string }) {
  const { cliente } = useAbierta();
  const { t, error: textoDeError } = useT();
  const [codigo, setCodigo] = useState("");
  const [rol, setRol] = useState<Role>("member");
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function anadir() {
    setOcupado(true);
    setError(null);
    try {
      const miembro = await cliente.members.addByPersonCode(id, codigo.trim());
      if (rol !== "member") await cliente.members.update(id, miembro.userId, { role: rol });
      volver(`${ruta(id)}/miembros`);
    } catch (e) {
      setError(textoDeError(e));
      setOcupado(false);
    }
  }

  return (
    <VentanaFormulario
      titulo={t("anadir.titulo")}
      atras={`${ruta(id)}/editar`}
      onGuardar={() => void anadir()}
      // El botón dice lo que hace (no «Guardar»): lo que se hace es añadir a
      // alguien a la casa.
      guardar={t("anadir.aLaCasa")}
      ocupado={ocupado}
      pantalla="anadir"
    >
      <Campo
        etiqueta={t("anadir.codigo")}
        ayuda={t("anadir.codigo.ayuda")}
        value={codigo}
        onChange={(e) => setCodigo(e.target.value)}
        error={error}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        className="campo__entrada codigo"
      />
      {/* La etiqueta se pinta encima: el control segmentado solo la lleva en su
          nombre accesible y el rol tiene que verse. */}
      <p className="t-etiqueta">{t("anadir.rol")}</p>
      <ControlSegmentado
        etiqueta={t("anadir.rol")}
        valor={rol}
        opciones={opcionesDeRol(t)}
        onCambio={setRol}
      />
    </VentanaFormulario>
  );
}

/** «Miembro»: la ficha de una persona de la casa (la ve un admin). */
export function FichaMiembro({ id, userId }: { id: string; userId: string }) {
  const { cliente } = useAbierta();
  const { t, euros, error: textoDeError } = useT();
  const [carga, recargar] = useCarga(async () => {
    const [miembros, casa] = await Promise.all([
      cliente.members.list(id),
      cliente.houses.get(id),
    ]);
    const m = miembros.find((x) => x.userId === userId);
    if (!m) throw new Error("no está");
    const esAdmin = casa.myRole === "admin";
    // El plan de otra persona solo lo ven los admins: si quien mira no lo es,
    // no se pregunta (el núcleo lo negaría).
    const plan = esAdmin ? await cliente.members.paymentPlan(id, userId) : null;
    return { m, esAdmin, plan };
  }, [cliente, id, userId]);
  const [error, setError] = useState<string | null>(null);
  const [quitar, setQuitar] = useState(false);

  const nombre = carga.estado === "lista" ? carga.datos.m.name || t("comun.sinNombre") : "";
  const barra = <BarraConVolver titulo={nombre || t("comun.cargando")} atras={`${ruta(id)}/miembros`} />;
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="miembro"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="miembro">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }
  const m = carga.datos.m;

  async function cambia(patch: { role?: Role; isTreasurer?: boolean; participates?: boolean }) {
    setError(null);
    try {
      await cliente.members.update(id, userId, patch);
      recargar();
    } catch (e) {
      setError(textoDeError(e));
    }
  }

  async function quitarDeLaCasa() {
    setQuitar(false);
    try {
      await cliente.members.remove(id, userId);
      volver(`${ruta(id)}/miembros`);
    } catch (e) {
      setError(textoDeError(e));
    }
  }

  return (
    <Ventana barra={barra} pantalla="miembro">
      <Segmentos
        etiqueta={t("miembro.rol")}
        valor={m.role}
        opciones={opcionesDeRol(t)}
        onCambio={(role) => void cambia({ role })}
      />
      <Interruptor
        etiqueta={t("miembro.tesorero")}
        valor={m.isTreasurer}
        onCambio={(isTreasurer) => void cambia({ isTreasurer })}
      />
      <Interruptor
        etiqueta={t("miembro.participa")}
        valor={m.participates}
        onCambio={(participates) => void cambia({ participates })}
      />
      {/* La fila del plan de pagos: solo la ven los admins (el plan de otra
          persona no lo ve nadie más). */}
      {carga.datos.esAdmin && (
        <ul className="lista">
          <li>
            <Fila
              titulo={t("plan.titulo")}
              detalle={carga.datos.plan === null
                ? t("plan.sinPlan")
                : t("plan.detalle", {
                  importe: euros(carga.datos.plan.totalCents),
                  n: carga.datos.plan.installments.length,
                })}
              a={`${ruta(id)}/miembro/${encodeURIComponent(userId)}/plan`}
            />
          </li>
        </ul>
      )}
      {error && <Aviso>{error}</Aviso>}
      {/* Quitar de la casa no destruye nada todavía (solo abre el diálogo):
          por eso va en peligro secundario, con borde y texto rojos. */}
      <Boton
        tipo="peligro-secundario"
        ancho
        onClick={() => setQuitar(true)}
      >
        {t("miembro.quitar")}
      </Boton>
      <Dialogo
        abierto={quitar}
        titulo={t("miembro.quitar.titulo")}
        confirmar={t("miembro.quitar")}
        peligro
        onConfirmar={() => void quitarDeLaCasa()}
        onCancelar={() => setQuitar(false)}
      >
        <p>{m.role === "admin" ? t("miembro.quitar.textoAdmin") : t("miembro.quitar.texto", { nombre })}</p>
      </Dialogo>
    </Ventana>
  );
}
