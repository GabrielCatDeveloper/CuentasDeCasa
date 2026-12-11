// «Tu cuenta»: el código de persona (para que te añadan a una casa), tus datos,
// el idioma y bloquear la app.
import { personCode } from "@core";
import { useState } from "react";
import { IDIOMAS, type Idioma, useT } from "../i18n/index.tsx";
import { useAbierta, useSesion } from "../sesion.tsx";
import { BarraPrincipal, Boton, Fila, Segmentos, Ventana } from "../ui/componentes.tsx";

export function TuCuenta() {
  const { cuenta } = useAbierta();
  const { almacen, bloquear } = useSesion();
  const { t, euros, idioma, setIdioma } = useT();
  const [copiado, setCopiado] = useState(false);
  const codigo = almacen ? personCode({ store: almacen }) : "";

  async function copiar() {
    await navigator.clipboard.writeText(codigo);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 3000);
  }

  return (
    <Ventana barra={<BarraPrincipal titulo={t("cuenta.titulo")} />}>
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
          texto: IDIOMAS[i]["idioma.nombre"],
        }))}
        onCambio={setIdioma}
      />
      <Boton tipo="fantasma" ancho onClick={() => void bloquear()}>{t("cuenta.bloquear")}</Boton>
    </Ventana>
  );
}
