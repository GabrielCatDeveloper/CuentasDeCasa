// Los porcentajes de la casa: la pantalla para verlos y cambiarlos, y «Editar
// la casa» (que lleva a ella).
//
// La lógica del reparto no está aquí: la usan las funciones de
// `../reparto/porcentajes.ts`, que ya saben repartir la diferencia entre los
// demás sin mover a quien está fijado.
import type { Account, House, Member, SplitMode } from "@core";
import { useEffect, useMemo, useState } from "react";
import { useCarga } from "../carga.ts";
import { useT } from "../i18n/index.tsx";
import { Enlace, volver } from "../rutas.tsx";
import { cambiar, maximo, porIgual, sePuedeCambiar } from "../reparto/porcentajes.ts";
import { useAbierta } from "../sesion.tsx";
import {
  Aviso,
  BarraConVolver,
  Boton,
  Campo,
  Contador,
  Fila,
  Interruptor,
  Segmentos,
  Ventana,
  VentanaFormulario,
} from "../ui/componentes.tsx";
import { Cargando, ErrorDeCarga } from "./estados.tsx";

const ruta = (id: string) => `/casa/${encodeURIComponent(id)}`;

/**
 * Los miembros que participan en el reparto, ordenados por `userId`: el mismo
 * orden en que el núcleo da los pesos, así los números que se ven son los del
 * reparto.
 */
function losQueParticipan(miembros: Member[]): Member[] {
  return miembros
    .filter((m) => m.participates)
    .sort((a, b) => (a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0));
}

/**
 * El nombre de una persona: el que tiene en la casa; si no lo ha firmado, el
 * mío (en local, la casa aún no guarda el nombre de quien la crea).
 */
function nombreDe(miembro: Member, cuenta: Account, sinNombre: string): string {
  if (miembro.name !== "") return miembro.name;
  if (miembro.userId === cuenta.person.personId) return cuenta.name;
  return sinNombre;
}

/**
 * Los porcentajes que se ven: los de la casa, o los de `porIgual` si nadie los
 * ha cambiado todavía.
 */
function porcentajesQueSeVen(casa: House, personas: Member[]): number[] {
  if (casa.shares === null) return porIgual(personas.length);
  const deLaCasa = new Map(casa.shares.map((s) => [s.userId, s.percent]));
  return personas.map((p) => deLaCasa.get(p.userId) ?? 0);
}

/** Si las dos listas de porcentajes son las mismas. */
function mismosPorcentajes(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

/** «Porcentajes»: el porcentaje de cada persona de la casa. */
export function Porcentajes({ id }: { id: string }) {
  const { cliente } = useAbierta();
  const { t } = useT();
  const [carga, recargar] = useCarga(async () => {
    const [casa, miembros] = await Promise.all([cliente.houses.get(id), cliente.members.list(id)]);
    return { casa, miembros };
  }, [cliente, id]);

  const barra = <BarraConVolver titulo={t("porcentajes.titulo")} atras={`${ruta(id)}/editar`} />;
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="porcentajes"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="porcentajes">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }
  return <FormularioPorcentajes id={id} casa={carga.datos.casa} miembros={carga.datos.miembros} />;
}

/** Los porcentajes que se pueden cambiar: los que ve y, si es admin, edita. */
function FormularioPorcentajes(
  { id, casa, miembros }: { id: string; casa: House; miembros: Member[] },
) {
  const { cliente, cuenta } = useAbierta();
  const { t, error: textoDeError } = useT();
  const personas = useMemo(() => losQueParticipan(miembros), [miembros]);
  const [porcentajes, setPorcentajes] = useState<number[]>(() => porcentajesQueSeVen(casa, personas));
  const [fijados, setFijados] = useState<boolean[]>(() => personas.map(() => false));
  // Los porcentajes que ya tiene la casa: si los que se ven son los mismos, no
  // hay nada que guardar. Importa, porque mientras la casa no tenga porcentajes
  // (`shares === null`) el núcleo reparte a partes iguales exactas (pesos 1 · 1 ·
  // 1): mandar la lista de `porIgual` (34 · 33 · 33) cambiaría el reparto de los
  // cargos nuevos sin que nadie haya tocado un número.
  const deLaCasa = useMemo(() => porcentajesQueSeVen(casa, personas), [casa, personas]);
  const guardado = useMemo(() => mismosPorcentajes(porcentajes, deLaCasa), [porcentajes, deLaCasa]);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const esAdmin = casa.myRole === "admin";
  const atras = `${ruta(id)}/editar`;

  /** El porcentaje de alguien cambia: la diferencia la reparten los demás. */
  function cambia(i: number, nuevo: number) {
    // Sin nadie libre que absorba la diferencia, el número no se mueve.
    if (!sePuedeCambiar(fijados, i)) return;
    setPorcentajes(cambiar(porcentajes, fijados, i, nuevo));
  }

  /** «Fijar»: quien está fijado no se mueve. Solo una persona a la vez. */
  function fija(i: number) {
    // Fijar no cambia ningún porcentaje: la casa sigue como estaba.
    setFijados(fijados.map((f, j) => (j === i ? !f : false)));
  }

  /** «Repartir por igual»: todos el mismo porcentaje. */
  function repartePorIgual() {
    setPorcentajes(porIgual(personas.length));
    setFijados(personas.map(() => false));
  }

  async function guardar() {
    // Lo que se ve es lo que ya tiene la casa: no hay nada que mandar.
    if (guardado) {
      volver(atras);
      return;
    }
    setOcupado(true);
    setError(null);
    try {
      await cliente.houses.update(id, {
        shares: porcentajes.map((percent, i) => ({ userId: personas[i].userId, percent })),
      });
      volver(atras);
    } catch (e) {
      // Los porcentajes no se pierden: se siguen viendo para poder corregirlos.
      setError(textoDeError(e));
      setOcupado(false);
    }
  }

  const contenido = (
    <>
      <p className="t-pequeno t-secundario" style={{ margin: 0 }}>{t("porcentajes.ayuda")}</p>
      <ul className="lista">
        {personas.map((persona, i) => {
          const nombre = nombreDe(persona, cuenta, t("comun.sinNombre"));
          return (
            <li key={persona.userId}>
              <div className="fila fila--contador">
                <span className="fila__texto">
                  <span className="fila__titulo">{nombre}</span>
                </span>
                {/* El contador y su «%» van juntos: si no caben en una línea,
                 * bajan los dos (el «%» solo, sin el número, no se entiende). */}
                <span className="fila--contador__numero">
                  <Contador
                    valor={porcentajes[i]}
                    onCambio={(nuevo) => cambia(i, nuevo)}
                    etiqueta={nombre}
                    min={0}
                    max={maximo(porcentajes, fijados, i)}
                  />
                  <span className="t-cuerpo-fuerte">%</span>
                </span>
                <Boton
                  tipo={fijados[i] ? "secundario" : "fantasma"}
                  onClick={() => fija(i)}
                  disabled={!esAdmin}
                >
                  {fijados[i] ? t("porcentajes.fijado") : t("porcentajes.fijar")}
                </Boton>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="t-cuerpo-fuerte" style={{ margin: 0 }}>{t("porcentajes.suma")}</p>
      <Boton tipo="fantasma" ancho onClick={repartePorIgual} disabled={!esAdmin}>
        {t("porcentajes.porIgual")}
      </Boton>
      {error && <Aviso>{error}</Aviso>}
    </>
  );

  // Nadie participa en el reparto: no hay porcentajes que enseñar.
  if (personas.length === 0) {
    return (
      <Ventana barra={<BarraConVolver titulo={t("porcentajes.titulo")} atras={atras} />} pantalla="porcentajes">
        <div className="vacio">
          <p className="t-cuerpo t-secundario">{t("porcentajes.ayuda")}</p>
        </div>
      </Ventana>
    );
  }

  // Quien no es admin los ve, pero no los cambia: los controles van deshabilitados
  // y no hay botón de guardar.
  if (!esAdmin) {
    return (
      <Ventana
        barra={<BarraConVolver titulo={t("porcentajes.titulo")} atras={atras} />}
        pantalla="porcentajes"
      >
        <fieldset disabled style={{ border: 0, margin: 0, padding: 0 }}>{contenido}</fieldset>
      </Ventana>
    );
  }

  return (
    <VentanaFormulario
      titulo={t("porcentajes.titulo")}
      atras={atras}
      onGuardar={() => void guardar()}
      ocupado={ocupado}
      pantalla="porcentajes"
    >
      {contenido}
    </VentanaFormulario>
  );
}

/** «Editar la casa»: el nombre, el reparto, los porcentajes y añadir a alguien. */
export function EditarCasa({ id }: { id: string }) {
  const { cliente } = useAbierta();
  const { t } = useT();
  const [carga, recargar] = useCarga(async () => {
    const [casa, miembros] = await Promise.all([cliente.houses.get(id), cliente.members.list(id)]);
    return { casa, miembros };
  }, [cliente, id]);
  if (carga.estado !== "lista") {
    return (
      <Ventana
        barra={<BarraConVolver titulo={t("editar.titulo")} atras={`${ruta(id)}/miembros`} />}
        pantalla="editar-casa"
      >
        {carga.estado === "cargando"
          ? <Cargando />
          : <ErrorDeCarga error={carga.error} onReintentar={recargar} />}
      </Ventana>
    );
  }
  return (
    <FormularioCasa
      casa={carga.datos.casa}
      miembros={carga.datos.miembros}
      recargar={recargar}
    />
  );
}

/** El formulario de «Editar la casa». */
function FormularioCasa(
  { casa, miembros, recargar }: {
    casa: House;
    miembros: Member[];
    recargar: () => void;
  },
) {
  const { cliente, cuenta } = useAbierta();
  const { t, error: textoDeError } = useT();
  const [nombre, setNombre] = useState(casa.name);
  const [fijos, setFijos] = useState(casa.fixedSplit);
  const [variables, setVariables] = useState(casa.variableSplit);
  const [ownOnly, setOwnOnly] = useState(casa.ownOnly);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const opciones = (["shares", "income"] as const).map((v) => ({ valor: v, texto: t(`reparto.${v}.opcion`) }));
  const falta = nombre.trim() === "" ? t("crearCasa.nombre.falta") : null;
  const personas = useMemo(() => losQueParticipan(miembros), [miembros]);

  /* El detalle de la fila «Porcentajes»: los porcentajes de cada persona, con
   * los nombres del núcleo. */
  const detallePorcentajes = useMemo(() => {
    const porcentajes = porcentajesQueSeVen(casa, personas);
    return t("porcentajes.detalle", {
      personas: personas
        .map((p, i) =>
          t("porcentajes.detallePersona", {
            nombre: nombreDe(p, cuenta, t("comun.sinNombre")),
            percent: porcentajes[i],
          })
        )
        .join(" · "),
    });
  }, [casa, personas, cuenta, t]);

  // La casa se recarga al cambiar el interruptor: su valor es el de la casa.
  useEffect(() => setOwnOnly(casa.ownOnly), [casa.ownOnly]);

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

  /** «Cada uno ve solo lo suyo»: se guarda en la casa, y se recarga. */
  async function cambiaSoloLoSuyo(nuevo: boolean) {
    setOcupado(true);
    setError(null);
    try {
      await cliente.houses.update(casa.id, { ownOnly: nuevo });
      setOwnOnly(nuevo);
      recargar();
    } catch (e) {
      setError(textoDeError(e));
    }
    setOcupado(false);
  }

  return (
    <VentanaFormulario
      titulo={t("editar.titulo")}
      atras={`${ruta(casa.id)}/miembros`}
      onGuardar={() => void guardar()}
      ocupado={ocupado}
      pantalla="editar-casa"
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
      <Fila
        titulo={t("porcentajes.titulo")}
        detalle={detallePorcentajes}
        a={`${ruta(casa.id)}/porcentajes`}
      />
      <Interruptor
        etiqueta={t("editar.soloLoSuyo")}
        valor={ownOnly}
        onCambio={(nuevo) => void cambiaSoloLoSuyo(nuevo)}
      />
      <p className="t-pequeno t-secundario" style={{ margin: 0 }}>{t("editar.soloLoSuyo.ayuda")}</p>
      <h2 className="t-etiqueta seccion">{t("casa.miembros")}</h2>
      <Enlace a={`${ruta(casa.id)}/anadir`} className="boton boton--secundario boton--ancho">
        {t("editar.anadir")}
      </Enlace>
      <p className="t-pequeno t-secundario" style={{ margin: 0 }}>{t("editar.nota")}</p>
      {error && <Aviso>{error}</Aviso>}
    </VentanaFormulario>
  );
}
