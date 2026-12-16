// Las dos pantallas de las aportaciones al bote: cuánto pone quien mira en el
// bote («Poner dinero en el bote») y lo que el tesorero tiene que confirmar o
// rechazar («Aportación por confirmar»).
//
// Son las dos pantallas siguientes del recorrido «11 · Lo que te toca y los
// saldos». Las cifras las dice el núcleo (`quota.get`, `contributions`): aquí
// no se suma ni se reparte ni un céntimo.
import { parseEuros } from "@core";
import { useState } from "react";
import { useCarga } from "../carga.ts";
import { type Idioma, useT } from "../i18n/index.tsx";
import { ir } from "../rutas.tsx";
import { useAbierta } from "../sesion.tsx";
import {
  Aviso,
  BarraConVolver,
  Boton,
  Campo,
  DistintivoEstado,
  Ventana,
  VentanaFormulario,
} from "../ui/componentes.tsx";
import { Cargando, ErrorDeCarga } from "./estados.tsx";
import { nombreDeResponsable } from "./gasto.tsx";

/** El `locale` de cada idioma: el mismo que usa el `Intl` de la app. */
const LOCALE: Record<Idioma, string> = { es: "es-ES", ca: "ca-ES", en: "en-GB" };

/** La ruta de «Tu cuota» (de donde se viene y a donde se vuelve). */
function rutaCuota(id: string): string {
  return `/casa/${encodeURIComponent(id)}/cuota`;
}

/**
 * «Poner dinero en el bote»: cuánto pone quien mira y la nota que lo explica.
 *
 * Una aportación no cuenta hasta que el tesorero la confirma: por eso el
 * aviso (sin él, quien pone el dinero creería que ya está en el bote).
 */
export function PonerDinero({ id }: { id: string }) {
  const { cliente, cuenta } = useAbierta();
  const { t } = useT();
  const [carga, recargar] = useCarga(async () => {
    // La cuota del mes: lo que le toca poner a quien mira. Y la caja del bote:
    // el dinero que hay en la casa (lo que ya se ha puesto).
    const [cuota, caja] = await Promise.all([
      cliente.quota.get(id),
      cliente.balances.house(id),
    ]);
    return { cuota, caja };
  }, [cliente, id]);

  const barra = <BarraConVolver titulo={t("aportar.titulo")} atras={rutaCuota(id)} />;
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="poner-dinero"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="poner-dinero">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }
  // La línea de quien mira: la cuota es de cada persona de la casa.
  const mia = carga.datos.cuota.people.find((persona) => persona.userId === cuenta.person.personId);

  return <FormularioPonerDinero id={id} dueCents={mia?.dueCents ?? 0} />;
}

/** El formulario de «Poner dinero en el bote». */
function FormularioPonerDinero({ id, dueCents }: { id: string; dueCents: number }) {
  const { cliente } = useAbierta();
  const { t, error: textoDeError } = useT();
  // El importe: lo que le toca poner a quien mira (si no le toca nada, vacío).
  const [importeTexto, setImporteTexto] = useState(() =>
    dueCents > 0 ? eurosEnCampo(dueCents) : ""
  );
  const [nota, setNota] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  // El importe, en céntimos enteros: lo que escribe la persona.
  const importeCents = parseEuros(importeTexto);
  // Un importe que no se entiende (o que no es dinero) no se puede poner.
  const faltaImporte = importeCents === null || importeCents <= 0;

  async function guardar() {
    setError(null);
    if (faltaImporte || importeCents === null) return;
    setOcupado(true);
    try {
      await cliente.contributions.create(id, {
        amountCents: importeCents,
        // La nota es opcional: si no hay, no se manda (así la aportación no
        // lleva una nota vacía).
        ...(nota.trim() !== "" ? { note: nota.trim() } : {}),
      });
      // Puesto el dinero: se vuelve a «Tu cuota», de donde se vino.
      ir(rutaCuota(id));
    } catch (e) {
      setError(textoDeError(e));
      setOcupado(false);
    }
  }

  return (
    <VentanaFormulario
      titulo={t("aportar.titulo")}
      atras={rutaCuota(id)}
      onGuardar={() => void guardar()}
      // El botón dice lo que hace (no «Guardar»): lo que se hace es poner dinero.
      guardar={t("aportar.poner")}
      // Sin un importe válido no se puede poner dinero: por eso el botón va
      // deshabilitado (el componente solo deshabilita con `ocupado`).
      ocupado={ocupado || faltaImporte}
      pantalla="poner-dinero"
    >
      {error && <Aviso>{error}</Aviso>}

      <Campo
        etiqueta={t("aportar.importe")}
        importe
        inputMode="decimal"
        value={importeTexto}
        onChange={(e) => setImporteTexto(e.target.value)}
      />

      <Campo
        etiqueta={t("aportar.nota")}
        value={nota}
        onChange={(e) => setNota(e.target.value)}
        autoComplete="off"
      />

      <Aviso tipo="info">{t("aportar.aviso")}</Aviso>
    </VentanaFormulario>
  );
}

/**
 * «Aportación por confirmar»: lo que el tesorero tiene que confirmar o
 * rechazar.
 *
 * Solo el tesorero decide: quien no lo es ve el mismo contenido, pero sin los
 * dos botones.
 */
export function AportacionPorConfirmar(
  { id, contributionId }: { id: string; contributionId: string },
) {
  const { cliente, cuenta } = useAbierta();
  const { t, euros, idioma, error: textoDeError } = useT();
  const [carga, recargar] = useCarga(async () => {
    // La aportación: lo que se pone y cuándo se puso. Y los miembros: para
    // saber si quien mira es el tesorero (el que puede decidirla).
    const [aportacion, miembros] = await Promise.all([
      cliente.contributions.get(id, contributionId),
      cliente.members.list(id),
    ]);
    return { aportacion, miembros };
  }, [cliente, id, contributionId]);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  // El título lleva el nombre de quien aporta (no el de quien la registró).
  // En local la casa todavía no guarda el nombre de quien la crea: el mío lo
  // sé yo (como en «Miembros»).
  const titulo = carga.estado === "lista"
    ? t("aportacion.titulo", {
      nombre: nombreDeResponsable(
        carga.datos.aportacion,
        cuenta.person.personId,
        cuenta,
        t,
      ),
    })
    : t("comun.cargando");
  const barra = <BarraConVolver titulo={titulo} atras={rutaCuota(id)} />;

  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="aportacion"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="aportacion">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }

  const { aportacion, miembros } = carga.datos;
  const nota = aportacion.note ?? "";
  // Solo el tesorero de la casa puede decidir una aportación: quien no lo es
  // ve el mismo contenido, pero sin los botones.
  const esTesorero = miembros.some((miembro) =>
    miembro.userId === cuenta.person.personId && miembro.isTreasurer
  );

  async function decide(confirmar: boolean) {
    setOcupado(true);
    setError(null);
    try {
      if (confirmar) await cliente.contributions.confirm(id, contributionId);
      else await cliente.contributions.reject(id, contributionId);
      // Decidida la aportación: se vuelve a «Tu cuota», de donde se vino.
      ir(rutaCuota(id));
    } catch (e) {
      setError(textoDeError(e));
      setOcupado(false);
    }
  }

  return (
    <Ventana barra={barra} pantalla="aportacion">
      {error && <Aviso>{error}</Aviso>}

      <p className="t-importe-grande" style={{ margin: 0 }}>{euros(aportacion.amountCents)}</p>

      <p className="t-pequeno t-secundario" style={{ margin: 0 }}>
        {textoDeFecha(aportacion.createdAt, LOCALE[idioma], t("aportacion.hoy"))}
      </p>

      {nota !== "" && (
        <p className="t-pequeno t-secundario" style={{ margin: 0 }}>{nota}</p>
      )}

      {/* El distintivo lleva su reloj y su texto: el estado no se dice solo con
          el color. */}
      <div>
        <DistintivoEstado estado="pendiente" />
      </div>

      {esTesorero && (
        <div className="fila-reparto">
          <Boton ancho disabled={ocupado} onClick={() => void decide(true)}>
            {t("aportacion.confirmar")}
          </Boton>
          {/* Rechazar no destruye nada todavía: por eso va en peligro
              secundario, con borde y texto rojos. */}
          <Boton
            tipo="peligro-secundario"
            ancho
            disabled={ocupado}
            onClick={() => void decide(false)}
          >
            {t("aportacion.rechazar")}
          </Boton>
        </div>
      )}
    </Ventana>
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

/**
 * La fecha y la hora de una aportación: «hoy, 10:42» (o «16/12/2026, 10:42»).
 *
 * Si la aportación es de hoy, la fecha se dice «hoy»: es el caso normal (la
 * aportación se acaba de hacer).
 */
function textoDeFecha(iso: string, locale: string, hoy: string): string {
  const fecha = new Date(iso);
  const dia = new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(fecha);
  const hora = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" })
    .format(fecha);
  return `${esHoy(fecha) ? hoy : dia}, ${hora}`;
}

/** Si una fecha es la de hoy (en el huso del dispositivo). */
function esHoy(fecha: Date): boolean {
  const hoy = new Date();
  return fecha.getFullYear() === hoy.getFullYear() &&
    fecha.getMonth() === hoy.getMonth() &&
    fecha.getDate() === hoy.getDate();
}
