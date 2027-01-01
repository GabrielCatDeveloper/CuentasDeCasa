// «Legal»: el texto largo de los términos de uso.
//
// El texto es un **fichero local** de la app (`ui/src/legal/terminos.ts`, que
// lo importa de `legal/borradores/es/terminos.md`): la pantalla **no hace
// ninguna petición de red**.
//
// El Markdown se pinta con un lector mínimo (títulos, párrafos, listas y
// negrita): sin HTML de por medio, así que un texto no puede meter nada en la
// página.
import { useEffect, type ReactNode } from "react";
import { Armazon } from "../armazon";
import { useTextos } from "../i18n";
import { terminos } from "../legal/terminos";
import { ir } from "../rutas";

/**
 * Los trozos de una línea: **negrita** y los marcadores de lo pendiente.
 *
 * Las marcas `[[PENDIENTE: …]]` se pintan **tal cual** (con sus corchetes):
 * son avisos del propio borrador, no textos de la app.
 */
function enLinea(linea: string): ReactNode[] {
  return linea
    .split(/(\*\*[^*]+\*\*|\[\[PENDIENTE:[^\]]*\]\])/g)
    .map((trozo, i) => {
      if (trozo.startsWith("**")) return <strong key={i}>{trozo.slice(2, -2)}</strong>;
      if (trozo.startsWith("[[PENDIENTE")) {
        return (
          <mark key={i} className="pendiente">
            {trozo}
          </mark>
        );
      }
      return trozo;
    });
}

/// El documento: sus bloques, tal cual están en el fichero.
function Documento({ fuente }: { fuente: string }): JSX.Element {
  // Los bloques van separados por líneas en blanco; dentro de un párrafo, las
  // líneas se juntan.
  const bloques = fuente.replace(/\r/g, "").split(/\n{2,}/);
  // El título del documento y la línea que va detrás (el subtítulo).
  const titulo = bloques.findIndex((bloque) => bloque.startsWith("# "));
  const subtitulo = bloques.findIndex(
    (bloque, i) => i > titulo && !bloque.startsWith("#") && !bloque.startsWith("- "),
  );
  return (
    <>
      {bloques.map((bloque, i) => {
        if (bloque.startsWith("# ")) {
          return (
            <h2 key={i} className="t-titulo-seccion">
              {enLinea(bloque.slice(2))}
            </h2>
          );
        }
        if (bloque.startsWith("## ")) {
          return (
            <h3 key={i} className="t-titulo-seccion">
              {enLinea(bloque.slice(3))}
            </h3>
          );
        }
        if (bloque.startsWith("- ")) {
          const items = bloque
            .split(/\n(?=- )/)
            .map((x) => x.slice(2).replace(/\n\s*/g, " "));
          return (
            <ul key={i}>
              {items.map((x, j) => (
                <li key={j}>{enLinea(x)}</li>
              ))}
            </ul>
          );
        }
        if (i === subtitulo) {
          return (
            <p key={i} className="t-pequeno t-secundario">
              {enLinea(bloque.replace(/\n\s*/g, " "))}
            </p>
          );
        }
        return (
          <p key={i}>{enLinea(bloque.replace(/\n\s*/g, " "))}</p>
        );
      })}
    </>
  );
}

/// La pantalla de «Legal».
///
/// No llama a ningún comando: el texto es un fichero local.
export function PantallaLegal(props: { doc: string }): JSX.Element {
  const { doc } = props;
  const { t } = useTextos();

  // Los textos legales de la app. En F1 solo hay uno: los términos de uso.
  const DOCUMENTOS: Record<string, string> = { terminos };
  const fuente = DOCUMENTOS[doc] ?? terminos;

  // El foco va al «Volver» de la barra superior: es el único control de la
  // pantalla. La barra la pinta el armazón, así que se busca por su clase.
  useEffect(() => {
    const volver = document.querySelector<HTMLButtonElement>(".barra-superior__volver");
    volver?.focus();
  }, []);

  return (
    <Armazon
      titulo={t("legal.titulo")}
      onVolver={() => ir({ pantalla: "casas" })}
      conPestanas={false}
    >
      <article className="texto-legal">
        <Documento fuente={fuente} />
      </article>
    </Armazon>
  );
}
