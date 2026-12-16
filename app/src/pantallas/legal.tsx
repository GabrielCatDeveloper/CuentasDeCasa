// Los textos legales dentro de la app, en su idioma. Salen de legal/borradores
// (una sola fuente: lo que se publica en la web es lo mismo).
//
// El Markdown se pinta con un lector mínimo (títulos, párrafos, listas, negrita):
// sin HTML de por medio, así que un texto no puede meter nada en la página.
import type { ReactNode } from "react";
import { type Idioma, useT } from "../i18n/index.tsx";
import { BarraConVolver, VentanaLectura } from "../ui/componentes.tsx";

const TEXTOS = import.meta.glob("../../../legal/borradores/*/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

export type DocumentoLegal = "privacidad" | "aviso-legal" | "terminos";

function texto(doc: DocumentoLegal, idioma: Idioma): string {
  return TEXTOS[`../../../legal/borradores/${idioma}/${doc}.md`] ??
    TEXTOS[`../../../legal/borradores/es/${doc}.md`] ?? "";
}

/** **negrita** y los marcadores de lo pendiente, resaltados. */
function enLinea(linea: string): ReactNode[] {
  return linea.split(/(\*\*[^*]+\*\*|\[\[PENDIENTE:[^\]]*\]\]|\[ABOGADO:[^\]]*\])/g).map((trozo, i) => {
    if (trozo.startsWith("**")) return <strong key={i}>{trozo.slice(2, -2)}</strong>;
    if (trozo.startsWith("[[PENDIENTE") || trozo.startsWith("[ABOGADO")) {
      return <mark key={i} className="pendiente">{trozo}</mark>;
    }
    return trozo;
  });
}

function Markdown({ fuente }: { fuente: string }) {
  // Los bloques van separados por líneas en blanco; dentro de un párrafo, las
  // líneas se juntan.
  const bloques = fuente.replace(/\r/g, "").split(/\n{2,}/);
  return (
    <>
      {bloques.map((bloque, i) => {
        if (bloque.startsWith("# ")) return null; // el título va en la barra
        if (bloque.startsWith("## ")) {
          return <h2 key={i} className="t-titulo-seccion">{bloque.slice(3)}</h2>;
        }
        if (bloque.startsWith("- ")) {
          const items = bloque.split(/\n(?=- )/).map((x) => x.slice(2).replace(/\n\s*/g, " "));
          return <ul key={i}>{items.map((x, j) => <li key={j}>{enLinea(x)}</li>)}</ul>;
        }
        return <p key={i}>{enLinea(bloque.replace(/\n\s*/g, " "))}</p>;
      })}
    </>
  );
}

export function PaginaLegal({ doc }: { doc: DocumentoLegal }) {
  const { t, idioma } = useT();
  const fuente = texto(doc, idioma);
  const titulo = fuente.match(/^# (.+)$/m)?.[1] ?? "";
  return (
    <VentanaLectura barra={<BarraConVolver titulo={titulo} atras="/" />} pantalla="legal">
      <article className="texto-legal" lang={idioma} aria-label={titulo}>
        <Markdown fuente={fuente} />
      </article>
      <p className="t-pequeno t-secundario">
        <a href="/licencias.txt">{t("legal.licencias")}</a>
      </p>
    </VentanaLectura>
  );
}
