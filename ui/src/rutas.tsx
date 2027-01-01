// Las rutas de F1. La app es estática (vive en el dispositivo), así que no
// hay ningún servidor que las conozca: la ruta va en el hash
// (`#/casa/<id>/miembros`).
import { useEffect, useState } from "react";
import { PantallaAnadirAlguien } from "./pantallas/anadir-a-alguien";
import { PantallaCasa } from "./pantallas/casa";
import { PantallaCasas } from "./pantallas/casas";
import { PantallaCrearCasa } from "./pantallas/crear-casa";
import { PantallaCuenta } from "./pantallas/cuenta";
import { PantallaEditarCasa } from "./pantallas/editar-casa";
import { PantallaEditarGasto } from "./pantallas/editar-gasto";
import { PantallaEsteMes } from "./pantallas/este-mes";
import { PantallaGasto } from "./pantallas/gasto";
import { PantallaCatalogo, PantallaGastos } from "./pantallas/gastos";
import { PantallaLegal } from "./pantallas/legal";
import { PantallaMiembro } from "./pantallas/miembro";
import { PantallaMiembros } from "./pantallas/miembros";
import { PantallaNuevoGasto } from "./pantallas/nuevo-gasto";
import { PantallaPorcentajes } from "./pantallas/porcentajes";
import { PantallaResponsables } from "./pantallas/responsables";
import { LimiteDeError } from "./ui/limite-de-error";

/// Una ruta de F1: la pantalla y los datos que lleva en la URL.
export type Ruta =
  | { pantalla: "casas" }
  | { pantalla: "crearCasa" }
  | { pantalla: "casa"; casaId: string }
  | { pantalla: "miembros"; casaId: string }
  | { pantalla: "miembro"; casaId: string; personId: string }
  | { pantalla: "editarCasa"; casaId: string }
  | { pantalla: "anadirMiembro"; casaId: string }
  | { pantalla: "porcentajes"; casaId: string }
  | { pantalla: "gastos"; casaId: string }
  | { pantalla: "gastoNuevo"; casaId: string }
  | { pantalla: "gastoReparto"; casaId: string }
  | { pantalla: "gasto"; casaId: string; expenseId: string }
  | { pantalla: "gastoEditar"; casaId: string; expenseId: string }
  | { pantalla: "catalogo" }
  | { pantalla: "pagos" }
  | { pantalla: "cuenta" }
  | { pantalla: "legal"; doc: string };

/// Una regla de rutas: el patrón y cómo se construye la ruta con sus
/// parámetros. Los patrones con texto van antes que los de parámetro (si no,
/// «nuevo» se comería el `:expenseId`).
type Regla = { patron: string; crear: (p: string[]) => Ruta };

const REGLAS: Regla[] = [
  { patron: "/casas", crear: () => ({ pantalla: "casas" }) },
  { patron: "/crear-casa", crear: () => ({ pantalla: "crearCasa" }) },
  { patron: "/casa/:casaId", crear: ([casaId]) => ({ pantalla: "casa", casaId }) },
  { patron: "/casa/:casaId/miembros", crear: ([casaId]) => ({ pantalla: "miembros", casaId }) },
  {
    patron: "/casa/:casaId/miembro/:personId",
    crear: ([casaId, personId]) => ({ pantalla: "miembro", casaId, personId }),
  },
  { patron: "/casa/:casaId/editar", crear: ([casaId]) => ({ pantalla: "editarCasa", casaId }) },
  { patron: "/casa/:casaId/anadir", crear: ([casaId]) => ({ pantalla: "anadirMiembro", casaId }) },
  { patron: "/casa/:casaId/porcentajes", crear: ([casaId]) => ({ pantalla: "porcentajes", casaId }) },
  { patron: "/casa/:casaId/gastos", crear: ([casaId]) => ({ pantalla: "gastos", casaId }) },
  {
    patron: "/casa/:casaId/gasto/nuevo/reparto",
    crear: ([casaId]) => ({ pantalla: "gastoReparto", casaId }),
  },
  { patron: "/casa/:casaId/gasto/nuevo", crear: ([casaId]) => ({ pantalla: "gastoNuevo", casaId }) },
  {
    patron: "/casa/:casaId/gasto/:expenseId/editar",
    crear: ([casaId, expenseId]) => ({ pantalla: "gastoEditar", casaId, expenseId }),
  },
  {
    patron: "/casa/:casaId/gasto/:expenseId",
    crear: ([casaId, expenseId]) => ({ pantalla: "gasto", casaId, expenseId }),
  },
  { patron: "/gastos", crear: () => ({ pantalla: "catalogo" }) },
  { patron: "/pagos", crear: () => ({ pantalla: "pagos" }) },
  { patron: "/cuenta", crear: () => ({ pantalla: "cuenta" }) },
  { patron: "/legal/:doc", crear: ([doc]) => ({ pantalla: "legal", doc }) },
];

/** Si el camino encaja con el patrón, sus parámetros; si no, `null`. */
function encaja(patron: string, camino: string): string[] | null {
  const p = patron.split("/");
  const c = camino.split("/");
  if (p.length !== c.length) return null;
  const params: string[] = [];
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(":")) params.push(decodeURIComponent(c[i]));
    else if (p[i] !== c[i]) return null;
  }
  return params;
}

/** La ruta del hash actual (`#/casa/<id>`), o `null` si no es una de F1. */
export function rutaActual(): Ruta | null {
  const camino = window.location.hash.replace(/^#/, "");
  for (const regla of REGLAS) {
    const params = encaja(regla.patron, camino);
    if (params !== null) return regla.crear(params);
  }
  return null;
}

/** El camino (sin la almohadilla) de una ruta: `/casa/<id>`. */
export function caminoDeRuta(ruta: Ruta): string {
  switch (ruta.pantalla) {
    case "casas":
      return "/casas";
    case "crearCasa":
      return "/crear-casa";
    case "casa":
      return `/casa/${encodeURIComponent(ruta.casaId)}`;
    case "miembros":
      return `/casa/${encodeURIComponent(ruta.casaId)}/miembros`;
    case "miembro":
      return `/casa/${encodeURIComponent(ruta.casaId)}/miembro/${encodeURIComponent(ruta.personId)}`;
    case "editarCasa":
      return `/casa/${encodeURIComponent(ruta.casaId)}/editar`;
    case "anadirMiembro":
      return `/casa/${encodeURIComponent(ruta.casaId)}/anadir`;
    case "porcentajes":
      return `/casa/${encodeURIComponent(ruta.casaId)}/porcentajes`;
    case "gastos":
      return `/casa/${encodeURIComponent(ruta.casaId)}/gastos`;
    case "gastoNuevo":
      return `/casa/${encodeURIComponent(ruta.casaId)}/gasto/nuevo`;
    case "gastoReparto":
      return `/casa/${encodeURIComponent(ruta.casaId)}/gasto/nuevo/reparto`;
    case "gasto":
      return `/casa/${encodeURIComponent(ruta.casaId)}/gasto/${encodeURIComponent(ruta.expenseId)}`;
    case "gastoEditar":
      return `/casa/${encodeURIComponent(ruta.casaId)}/gasto/${encodeURIComponent(ruta.expenseId)}/editar`;
    case "catalogo":
      return "/gastos";
    case "pagos":
      return "/pagos";
    case "cuenta":
      return "/cuenta";
    case "legal":
      return `/legal/${encodeURIComponent(ruta.doc)}`;
  }
}

/** Va a una ruta (cambia el hash). */
export function ir(ruta: Ruta): void {
  window.location.hash = caminoDeRuta(ruta);
}

/** La ruta actual, que cambia con el hash: `const ruta = useRuta();` */
export function useRuta(): Ruta | null {
  const [ruta, setRuta] = useState(rutaActual);
  useEffect(() => {
    const cambia = () => setRuta(rutaActual());
    window.addEventListener("hashchange", cambia);
    return () => window.removeEventListener("hashchange", cambia);
  }, []);
  return ruta;
}

/**
 * La pantalla de la ruta actual: monta la que toca.
 *
 * Las pantallas de los gastos y del mes (y las de «Legal» y «Cuenta») son las
 * de F1: cada una llama a sus comandos y pinta lo que vuelve.
 *
 * Cada pantalla va dentro de su **límite de error**: si falla al pintarse,
 * sale el aviso en lugar de una pantalla en blanco. El límite lleva la ruta
 * como clave, para que al cambiar de pantalla se monte de nuevo (y no se
 * quede en el aviso).
 */
export function Pantalla(): JSX.Element {
  const ruta = useRuta();
  const camino = ruta === null ? "/casas" : caminoDeRuta(ruta);
  return (
    <LimiteDeError key={camino} alSalir={() => ir({ pantalla: "casas" })}>
      {pantallaDe(ruta)}
    </LimiteDeError>
  );
}

/// La pantalla de la ruta: la que toca.
function pantallaDe(ruta: Ruta | null): JSX.Element {
  if (ruta === null) return <PantallaCasas />;
  switch (ruta.pantalla) {
    case "casas":
      return <PantallaCasas />;
    case "crearCasa":
      return <PantallaCrearCasa />;
    case "casa":
      return <PantallaCasa casaId={ruta.casaId} />;
    case "miembros":
      return <PantallaMiembros casaId={ruta.casaId} />;
    case "miembro":
      return <PantallaMiembro casaId={ruta.casaId} personId={ruta.personId} />;
    case "editarCasa":
      return <PantallaEditarCasa casaId={ruta.casaId} />;
    case "anadirMiembro":
      return <PantallaAnadirAlguien casaId={ruta.casaId} />;
    case "porcentajes":
      return <PantallaPorcentajes casaId={ruta.casaId} />;
    case "gastos":
      return <PantallaGastos casaId={ruta.casaId} />;
    case "gastoNuevo":
      return <PantallaNuevoGasto casaId={ruta.casaId} />;
    case "gastoReparto":
      return <PantallaResponsables casaId={ruta.casaId} />;
    case "gasto":
      return <PantallaGasto casaId={ruta.casaId} expenseId={ruta.expenseId} />;
    case "gastoEditar":
      return <PantallaEditarGasto casaId={ruta.casaId} expenseId={ruta.expenseId} />;
    case "catalogo":
      return <PantallaCatalogo />;
    case "pagos":
      return <PantallaEsteMes />;
    case "cuenta":
      return <PantallaCuenta />;
    case "legal":
      return <PantallaLegal doc={ruta.doc} />;
    default:
      return <PantallaCasas />;
  }
}
