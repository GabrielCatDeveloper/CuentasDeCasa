// Los miembros de la casa: la lista (con el lápiz de editar la casa, solo para
// los admins), editar la casa, añadir a alguien con su código de persona y la
// ficha de cada uno (rol, tesorero, si participa y quitarlo de la casa).
import type { Member, Role, SplitMode } from "@core";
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

  if (carga.estado === "cargando") return <Ventana barra={barra}><Cargando /></Ventana>;
  if (carga.estado === "error") {
    return <Ventana barra={barra}><ErrorDeCarga error={carga.error} onReintentar={recargar} /></Ventana>;
  }

  const yo = cuenta.person.personId;
  return (
    <Ventana barra={barra}>
      <ul className="lista">
        {carga.datos.miembros.map((m) => (
          <li key={m.userId}>
            <FilaMiembro
              // En local, la casa aún no guarda el nombre de quien la crea: el mío lo sé yo.
              miembro={m.userId === yo && !m.name ? { ...m, name: cuenta.name } : m}
              soyYo={m.userId === yo}
              a={esAdmin ? `${ruta(id)}/miembro/${encodeURIComponent(m.userId)}` : undefined}
            />
          </li>
        ))}
      </ul>
    </Ventana>
  );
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
      detalle={[miembro.isTreasurer ? t("rol.tesorero") : null, baja].filter(Boolean).join(" · ") || undefined}
      izquierda={<Avatar letra={nombre.trim()[0]?.toLocaleUpperCase() ?? "?"} />}
      derecha={<DistintivoRol rol={miembro.role} />}
      a={a}
    />
  );
}

/** «Editar la casa»: el nombre, el reparto y añadir a alguien. */
export function EditarCasa({ id }: { id: string }) {
  const { cliente } = useAbierta();
  const { t } = useT();
  const [carga, recargar] = useCarga(() => cliente.houses.get(id), [cliente, id]);
  if (carga.estado !== "lista") {
    return (
      <Ventana barra={<BarraConVolver titulo={t("editar.titulo")} atras={`${ruta(id)}/miembros`} />}>
        {carga.estado === "cargando" ? <Cargando /> : <ErrorDeCarga error={carga.error} onReintentar={recargar} />}
      </Ventana>
    );
  }
  return <FormularioCasa casa={carga.datos} />;
}

function FormularioCasa(
  { casa }: { casa: { id: string; name: string; fixedSplit: SplitMode; variableSplit: SplitMode } },
) {
  const { cliente } = useAbierta();
  const { t, error: textoDeError } = useT();
  const [nombre, setNombre] = useState(casa.name);
  const [fijos, setFijos] = useState(casa.fixedSplit);
  const [variables, setVariables] = useState(casa.variableSplit);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const opciones = (["shares", "income"] as const).map((v) => ({ valor: v, texto: t(`reparto.${v}.opcion`) }));
  const falta = nombre.trim() === "" ? t("crearCasa.nombre.falta") : null;

  async function guardar() {
    if (falta) return;
    const cambios: { name?: string; fixedSplit?: SplitMode; variableSplit?: SplitMode } = {};
    if (nombre.trim() !== casa.name) cambios.name = nombre.trim();
    if (fijos !== casa.fixedSplit) cambios.fixedSplit = fijos;
    if (variables !== casa.variableSplit) cambios.variableSplit = variables;
    if (Object.keys(cambios).length === 0) {
      volver(`${ruta(casa.id)}/miembros`);
      return;
    }
    setOcupado(true);
    try {
      await cliente.houses.update(casa.id, cambios);
      volver(`${ruta(casa.id)}/miembros`);
    } catch (e) {
      setError(textoDeError(e));
      setOcupado(false);
    }
  }

  return (
    <VentanaFormulario
      titulo={t("editar.titulo")}
      atras={`${ruta(casa.id)}/miembros`}
      onGuardar={() => void guardar()}
      ocupado={ocupado}
    >
      <Campo
        etiqueta={t("crearCasa.nombre")}
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        error={falta}
        autoComplete="off"
      />
      <h2 className="t-etiqueta seccion">{t("casa.reparto")}</h2>
      <Segmentos etiqueta={t("editar.fijos")} valor={fijos} opciones={opciones} onCambio={setFijos} />
      <Segmentos etiqueta={t("editar.variables")} valor={variables} opciones={opciones} onCambio={setVariables} />
      {(fijos === "income" || variables === "income") && <Aviso tipo="info">{t("editar.ingresos.aviso")}</Aviso>}
      <p className="t-pequeno t-secundario" style={{ margin: 0 }}>{t("editar.porcentajes")}</p>
      <h2 className="t-etiqueta seccion">{t("casa.miembros")}</h2>
      <Enlace a={`${ruta(casa.id)}/anadir`} className="boton boton--secundario boton--ancho">
        {t("editar.anadir")}
      </Enlace>
      <p className="t-pequeno t-secundario" style={{ margin: 0 }}>{t("editar.nota")}</p>
      {error && <Aviso>{error}</Aviso>}
    </VentanaFormulario>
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
      guardar={t("anadir.anadir")}
      ocupado={ocupado}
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
      <Segmentos etiqueta={t("anadir.rol")} valor={rol} opciones={opcionesDeRol(t)} onCambio={setRol} />
    </VentanaFormulario>
  );
}

/** «Miembro»: la ficha de una persona de la casa (la ve un admin). */
export function FichaMiembro({ id, userId }: { id: string; userId: string }) {
  const { cliente } = useAbierta();
  const { t, error: textoDeError } = useT();
  const [carga, recargar] = useCarga(async () => {
    const miembros = await cliente.members.list(id);
    const m = miembros.find((x) => x.userId === userId);
    if (!m) throw new Error("no está");
    return m;
  }, [cliente, id, userId]);
  const [error, setError] = useState<string | null>(null);
  const [quitar, setQuitar] = useState(false);

  const nombre = carga.estado === "lista" ? carga.datos.name || t("comun.sinNombre") : "";
  const barra = <BarraConVolver titulo={nombre || t("comun.cargando")} atras={`${ruta(id)}/miembros`} />;
  if (carga.estado === "cargando") return <Ventana barra={barra}><Cargando /></Ventana>;
  if (carga.estado === "error") {
    return <Ventana barra={barra}><ErrorDeCarga error={carga.error} onReintentar={recargar} /></Ventana>;
  }
  const m = carga.datos;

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
    <Ventana barra={barra}>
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
      {error && <Aviso>{error}</Aviso>}
      <Boton tipo="peligro" ancho onClick={() => setQuitar(true)}>{t("miembro.quitar")}</Boton>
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
