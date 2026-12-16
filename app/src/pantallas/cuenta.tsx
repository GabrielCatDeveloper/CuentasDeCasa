// «Tu cuenta»: el código de persona (para que te añadan a una casa), tus datos,
// el idioma, lo legal y bloquear la app.
//
// Los derechos del RGPD se ejercen aquí sin pedir nada a nadie: descargar tus
// datos (acceso y portabilidad) y borrarlo todo de este dispositivo (supresión).
import { type LocalClient, personCode, type Account } from "@core";
import { useState } from "react";
import { useCarga } from "../carga.ts";
import { IDIOMAS, type Idioma, useT } from "../i18n/index.tsx";
import { useAbierta, useSesion } from "../sesion.tsx";
import {
  Aviso,
  BarraPrincipal,
  Boton,
  BotonActualizar,
  Dialogo,
  Fila,
  Segmentos,
  Ventana,
} from "../ui/componentes.tsx";

/** Todo lo que la app sabe de ti, en un JSON que se puede leer y llevar a otro sitio. */
async function misDatos(cuenta: Account, cliente: LocalClient, codigo: string) {
  const casas = await cliente.houses.list();
  return {
    exportado: new Date().toISOString(),
    cuenta: {
      personId: cuenta.person.personId,
      codigoDePersona: codigo,
      nombre: cuenta.name,
      edad: cuenta.age,
      trabaja: cuenta.works,
      ingresosAlMesCentimos: cuenta.monthlyIncomeCents,
    },
    casas: await Promise.all(casas.map(async (casa) => ({
      casa,
      miembros: await cliente.members.list(casa.id),
      gastos: await cliente.expenses.list(casa.id),
      saldo: await cliente.balances.house(casa.id),
    }))),
  };
}

function descargar(nombre: string, contenido: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  a.click();
  URL.revokeObjectURL(url);
}

export function TuCuenta() {
  const { cuenta, cliente } = useAbierta();
  const { almacen, bloquear, borrarTodo } = useSesion();
  const { t, tn, euros, idioma, setIdioma, error: textoDeError } = useT();
  const [copiado, setCopiado] = useState(false);
  const [borrar, setBorrar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const codigo = almacen ? personCode({ store: almacen }) : "";
  // Si hay algo de una versión más nueva (de los demás o de un tipo de libro
  // que esta versión no conoce), sale el aviso arriba.
  const [compat] = useCarga(() => cliente.compat.status(), [cliente]);

  async function copiar() {
    await navigator.clipboard.writeText(codigo);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 3000);
  }

  async function descargarMisDatos() {
    setError(null);
    try {
      const datos = await misDatos(cuenta, cliente, codigo);
      descargar("cuentasdecasa-mis-datos.json", JSON.stringify(datos, null, 2), "application/json");
    } catch (e) {
      setError(textoDeError(e));
    }
  }

  return (
    <Ventana barra={<BarraPrincipal titulo={t("cuenta.titulo")} />} pantalla="cuenta">
      {/* El aviso de los cambios por ver: hay cambios de una versión más nueva
          que esta versión no puede enseñar, así que dice cuántos hay y pide
          actualizar. Si no hay cambios por ver pero sí algo de una versión más
          nueva, sale el aviso suave de antes. */}
      {compat.estado === "lista" && compat.datos.newerVersion && (
        compat.datos.pendingChanges > 0
          ? (
            <Aviso tipo="info">
              {tn("compat.porVer", compat.datos.pendingChanges)}
              {/* El botón va en su propia línea (así no se parte el texto). */}
              <span style={{ display: "block", marginTop: "var(--space-2)" }}>
                <BotonActualizar tipo="secundario" />
              </span>
            </Aviso>
          )
          : <Aviso tipo="info">{t("actualizar.aviso")}</Aviso>
      )}
      <section className="tarjeta" aria-labelledby="cuenta-codigo">
        <h2 id="cuenta-codigo" className="t-cuerpo-fuerte" style={{ margin: 0 }}>{t("cuenta.codigo")}</h2>
        <p className="t-pequeno t-secundario" style={{ margin: 0 }}>{t("cuenta.codigo.explicacion")}</p>
        {/* El código es largo: se ve el principio y se copia entero. */}
        <p className="codigo" style={{ margin: "var(--space-2) 0" }}>{codigo.slice(0, 16)}…</p>
        <Boton tipo="secundario" onClick={() => void copiar()}>{t("cuenta.copiar")}</Boton>
        {/* Se anuncia sin mover el foco. */}
        <span role="status" aria-live="polite" className="t-pequeno t-secundario">
          {copiado ? t("cuenta.copiado") : ""}
        </span>
      </section>
      <ul className="lista">
        {/* La cuenta personal va en la pestaña «Cuenta», como en el prototipo:
            es una pantalla hermana de «Tu cuenta», no una sección suya. */}
        <li><Fila titulo={t("deudas.titulo")} a="/cuenta/deudas" /></li>
        <li><Fila titulo={t("cuenta.nombre")} detalle={cuenta.name} /></li>
        <li><Fila titulo={t("cuenta.edad")} detalle={String(cuenta.age)} /></li>
        <li>
          <Fila
            titulo={t("cuenta.trabajo")}
            detalle={cuenta.works && cuenta.monthlyIncomeCents !== null
              ? t("cuenta.trabaja", { ingresos: euros(cuenta.monthlyIncomeCents) })
              : t("cuenta.noTrabaja")}
          />
        </li>
      </ul>
      <Segmentos
        etiqueta={t("cuenta.idioma")}
        valor={idioma}
        opciones={(Object.keys(IDIOMAS) as Idioma[]).map((i) => ({
          valor: i,
          texto: IDIOMAS[i]["idioma.nombre"] ?? i,
        }))}
        onCambio={setIdioma}
      />

      <h2 className="t-etiqueta seccion">{t("cuenta.tusDatos")}</h2>
      <Boton tipo="secundario" ancho onClick={() => void descargarMisDatos()}>{t("cuenta.descargar")}</Boton>
      <Boton tipo="secundario" ancho onClick={() => setBorrar(true)}>{t("cuenta.borrar")}</Boton>
      {error && <p role="alert" className="t-pequeno">{error}</p>}

      <h2 className="t-etiqueta seccion">{t("legal.titulo")}</h2>
      <ul className="lista">
        <li><Fila titulo={t("legal.privacidad")} a="/legal/privacidad" /></li>
        <li><Fila titulo={t("legal.terminos")} a="/legal/terminos" /></li>
        <li><Fila titulo={t("legal.aviso")} a="/legal/aviso-legal" /></li>
        <li>
          <a className="fila" href="/licencias.txt">
            <span className="fila__texto"><span className="fila__titulo">{t("legal.licencias")}</span></span>
          </a>
        </li>
      </ul>

      <Boton tipo="fantasma" ancho onClick={() => void bloquear()}>{t("cuenta.bloquear")}</Boton>

      <Dialogo
        abierto={borrar}
        titulo={t("cuenta.borrar.titulo")}
        confirmar={t("cuenta.borrar.confirmar")}
        peligro
        onConfirmar={() => void borrarTodo()}
        onCancelar={() => setBorrar(false)}
      >
        <p>{t("cuenta.borrar.texto")}</p>
      </Dialogo>
    </Ventana>
  );
}
