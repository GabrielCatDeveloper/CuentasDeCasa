// Un router mínimo por el hash (`#/casa/<id>/miembros`): la app es estática y
// vive en el dispositivo, así que no hay servidor que conozca las rutas.
import { type AnchorHTMLAttributes, useEffect, useState } from "react";

function rutaActual(): string {
  const hash = window.location.hash.replace(/^#/, "");
  return hash === "" ? "/" : hash;
}

export function useRuta(): string {
  const [ruta, setRuta] = useState(rutaActual);
  useEffect(() => {
    const cambia = () => {
      setRuta(rutaActual());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", cambia);
    return () => window.removeEventListener("hashchange", cambia);
  }, []);
  return ruta;
}

export function ir(ruta: string): void {
  window.location.hash = ruta;
}

/** Vuelve atrás; si no hay de dónde (se entró directo), va a `alternativa`. */
export function volver(alternativa: string): void {
  if (window.history.length > 1) window.history.back();
  else ir(alternativa);
}

/** Si la ruta encaja con el patrón (`/casa/:id`), sus parámetros; si no, `null`. */
export function encaja(patron: string, ruta: string): Record<string, string> | null {
  const p = patron.split("/");
  const r = ruta.split("/");
  if (p.length !== r.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(":")) params[p[i].slice(1)] = decodeURIComponent(r[i]);
    else if (p[i] !== r[i]) return null;
  }
  return params;
}

export function Enlace({ a, ...resto }: { a: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a href={"#" + a} {...resto} />;
}
