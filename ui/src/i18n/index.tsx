// Los textos de la app. El castellano es la referencia: sus claves son las
// que mandan y los otros dos idiomas tienen que tenerlas todas (el tipo de
// `ca.ts` y `en.ts` lo comprueba al compilar).
//
// Un texto se pide siempre por su clave (`t("gastos.vacio.texto")`): en una
// pantalla no se escribe ningún texto a mano. Una clave que no existe lanza
// un error (así se ve al momento, en desarrollo), y las variables (`{nombre}`)
// se sustituyen en el texto.
import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import { ca } from "./ca";
import { en } from "./en";
import { es } from "./es";

/// Las traducciones de un idioma.
export type Traducciones = Record<string, string>;

/// El contexto de los textos: el idioma activo y la función `t`.
export const ContextoTextos = createContext<{
  idioma: "es" | "ca" | "en";
  t: (clave: string, variables?: Record<string, string | number>) => string;
}>(null!);

const CATALOGOS: Record<"es" | "ca" | "en", Traducciones> = { es, ca, en };

/// El idioma con el que arranca la app.
///
/// El castellano es el de referencia; los otros dos los elige la persona en
/// «Cuenta» (de F4). La prueba de extremo a extremo recorre la app en los
/// tres idiomas, así que el idioma se puede pedir por la URL (`?idioma=ca`).
export function idiomaInicial(): "es" | "ca" | "en" {
  const pedido = new URLSearchParams(window.location.search).get("idioma");
  if (pedido === "ca" || pedido === "en") return pedido;
  return "es";
}

/// El proveedor de los textos.
export function ProveedorTextos(props: {
  idioma: "es" | "ca" | "en";
  children: ReactNode;
}): JSX.Element {
  const { idioma, children } = props;

  // Los lectores de pantalla leen con la voz del idioma de la página.
  useEffect(() => {
    document.documentElement.lang = idioma;
  }, [idioma]);

  const valor = useMemo(
    () => ({
      idioma,
      t: (clave: string, variables?: Record<string, string | number>): string => {
        const catalogo = CATALOGOS[idioma];
        const texto: string | undefined = catalogo[clave];
        // Una clave que no existe es un error, no un texto vacío: así se ve
        // al momento, en desarrollo.
        if (texto === undefined) {
          throw new Error(`No hay texto para la clave «${clave}»`);
        }
        let salida = texto;
        for (const [nombre, valor] of Object.entries(variables ?? {})) {
          salida = salida.replaceAll(`{${nombre}}`, String(valor));
        }
        return salida;
      },
    }),
    [idioma],
  );

  return <ContextoTextos.Provider value={valor}>{children}</ContextoTextos.Provider>;
}

/// El hook de los textos: `const { t } = useTextos();`
export function useTextos(): {
  t: (clave: string, variables?: Record<string, string | number>) => string;
  idioma: "es" | "ca" | "en";
} {
  return useContext(ContextoTextos);
}

/// El texto de un periodo (`YYYY-MM`): «Diciembre 2026».
///
/// El nombre del mes sale del catálogo (`mes.nombre.<n>`) y el año, del propio
/// periodo. **La pantalla no formatea la fecha**: llama a esto.
export function textoDelPeriodo(
  idioma: "es" | "ca" | "en",
  period: string | undefined,
): string {
  if (period === undefined) return "";
  const [anio, mes] = period.split("-");
  if (anio === undefined || mes === undefined) return period;
  const nombre = CATALOGOS[idioma][`mes.nombre.${Number(mes)}`];
  if (nombre === undefined) return period;
  return CATALOGOS[idioma]["mes.etiqueta"]
    .replaceAll("{mes}", nombre)
    .replaceAll("{anio}", anio);
}
