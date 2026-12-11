// Los idiomas de la app. El castellano es la referencia (sus claves mandan) y
// cada idioma tiene que tenerlas todas: si falta una, no compila.
//
// Lo que se formatea (importes, plurales) va con el `Intl` del idioma.
import { ApiError } from "@core";
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { ca } from "./ca.ts";
import { en } from "./en.ts";
import { es } from "./es.ts";

export type Clave = keyof typeof es;
export type Catalogo = Record<Clave, string>;

export const IDIOMAS = { es, ca, en } as const;
export type Idioma = keyof typeof IDIOMAS;

const LOCALE: Record<Idioma, string> = { es: "es-ES", ca: "ca-ES", en: "en-GB" };
const GUARDADO = "cuentasdecasa.idioma";

/** El idioma guardado o, si no hay, el primero del navegador que la app tenga. */
function idiomaInicial(): Idioma {
  const guardado = localStorage.getItem(GUARDADO);
  if (guardado && guardado in IDIOMAS) return guardado as Idioma;
  for (const l of navigator.languages ?? [navigator.language]) {
    const base = l.toLowerCase().split("-")[0];
    if (base in IDIOMAS) return base as Idioma;
  }
  return "es";
}

export interface Traductor {
  idioma: Idioma;
  setIdioma(idioma: Idioma): void;
  /** El texto de una clave, con sus `{variables}` puestas. */
  t(clave: Clave, vars?: Record<string, string | number>): string;
  /** El plural: usa `<clave>.one`, `<clave>.other`… según las reglas del idioma. */
  tn(base: string, n: number): string;
  /** Céntimos a texto: 123456 → «1.234,56 €» (o «€1,234.56» en inglés). */
  euros(centimos: number): string;
  /** El texto de un error para enseñarlo. */
  error(e: unknown): string;
}

const Contexto = createContext<Traductor | null>(null);

export function ProveedorIdioma({ children }: { children: ReactNode }) {
  const [idioma, setIdiomaEstado] = useState<Idioma>(idiomaInicial);

  useEffect(() => {
    // Los lectores de pantalla leen con la voz del idioma de la página.
    document.documentElement.lang = idioma;
  }, [idioma]);

  const traductor = useMemo<Traductor>(() => {
    const catalogo: Catalogo = IDIOMAS[idioma];
    const locale = LOCALE[idioma];
    const plurales = new Intl.PluralRules(locale);
    const moneda = new Intl.NumberFormat(locale, {
      style: "currency",
      currency: "EUR",
      useGrouping: "always",
    });
    const t = (clave: Clave, vars?: Record<string, string | number>) => {
      let texto: string = catalogo[clave] ?? es[clave] ?? clave;
      for (const [k, v] of Object.entries(vars ?? {})) texto = texto.replaceAll(`{${k}}`, String(v));
      return texto;
    };
    return {
      idioma,
      setIdioma(nuevo) {
        localStorage.setItem(GUARDADO, nuevo);
        setIdiomaEstado(nuevo);
      },
      t,
      tn(base, n) {
        const forma = plurales.select(n);
        const clave = (`${base}.${forma}` in catalogo ? `${base}.${forma}` : `${base}.other`) as Clave;
        return t(clave, { n: new Intl.NumberFormat(locale).format(n) });
      },
      euros: (centimos) => moneda.format(centimos / 100).replace(/[  ]/g, " "),
      error(e) {
        if (e instanceof ApiError) {
          const clave = `error.${e.code}` as Clave;
          if (clave in catalogo) return t(clave);
          if (e.details[0]?.message === "ese codigo no es un codigo de persona") {
            return t("anadir.codigo.malo");
          }
          // Un `code` que aún no está traducido: el texto del núcleo (en castellano).
          return e.message;
        }
        const mensaje = e instanceof Error ? e.message : "";
        if (mensaje === "la contrasena no es la misma") return t("acceso.contrasenaMala");
        console.error(e);
        return t("comun.error");
      },
    };
  }, [idioma]);

  return <Contexto.Provider value={traductor}>{children}</Contexto.Provider>;
}

export function useT(): Traductor {
  const t = useContext(Contexto);
  if (t === null) throw new Error("useT fuera de ProveedorIdioma");
  return t;
}
