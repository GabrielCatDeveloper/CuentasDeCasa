// La app: según el estado del dispositivo (sin cuenta, bloqueado, abierto), el
// acceso o las pantallas de dentro; y dentro, la pantalla de la ruta.
import { useState } from "react";
import { useT } from "./i18n/index.tsx";
import { CrearCuenta, Entrar, GuardaTuArchivo } from "./pantallas/acceso.tsx";
import { Casa, casaActual, CrearCasa, MisCasas } from "./pantallas/casas.tsx";
import { TuCuenta } from "./pantallas/cuenta.tsx";
import { Cargando, Pronto } from "./pantallas/estados.tsx";
import { Gastos } from "./pantallas/gastos.tsx";
import { AnadirAlguien, FichaMiembro, Miembros } from "./pantallas/miembros.tsx";
import { type DocumentoLegal, PaginaLegal } from "./pantallas/legal.tsx";
import { EditarCasa, Porcentajes } from "./pantallas/porcentajes.tsx";
import { encaja, useRuta } from "./rutas.tsx";
import { useSesion } from "./sesion.tsx";
import { BarraPrincipal, Ventana } from "./ui/componentes.tsx";

export function App() {
  const { estado } = useSesion();
  const [creando, setCreando] = useState(false);
  const ruta = useRuta();

  // Los textos legales se leen también sin cuenta (desde el registro).
  const legal = encaja("/legal/:doc", ruta);
  if (legal && ["privacidad", "aviso-legal", "terminos"].includes(legal.doc)) {
    return <PaginaLegal doc={legal.doc as DocumentoLegal} />;
  }

  switch (estado.tipo) {
    case "cargando":
      return <main className="ventana ventana--acceso"><Cargando /></main>;
    case "sinCuenta":
      return <CrearCuenta />;
    case "bloqueada":
      return creando
        ? <CrearCuenta onEntrar={() => setCreando(false)} />
        : <Entrar nombre={estado.nombre} onCrear={() => setCreando(true)} />;
    case "archivo":
      return <GuardaTuArchivo archivo={estado.archivo} nombre={estado.cuenta.name} />;
    case "abierta":
      return <Dentro />;
  }
}

function Dentro() {
  const ruta = useRuta();
  const { t } = useT();

  if (ruta === "/") {
    // Inicio: la casa en la que estabas, o la lista de casas.
    const id = casaActual();
    return id ? <Casa key={id} id={id} /> : <MisCasas />;
  }
  if (ruta === "/casas") return <MisCasas />;
  if (ruta === "/crear-casa") return <CrearCasa />;
  if (ruta === "/cuenta") return <TuCuenta />;
  if (ruta === "/gastos") return <Gastos />;
  // La pestaña «Pagos» es de UI2.6: de momento avisa de que llega pronto.
  if (ruta === "/pagos") {
    return <Ventana barra={<BarraPrincipal titulo={t("pestanas.pagos")} />}><Pronto /></Ventana>;
  }

  let p;
  if ((p = encaja("/casa/:id", ruta))) return <Casa key={p.id} id={p.id} />;
  if ((p = encaja("/casa/:id/gastos", ruta))) return <Gastos id={p.id} />;
  if ((p = encaja("/casa/:id/miembros", ruta))) return <Miembros id={p.id} />;
  if ((p = encaja("/casa/:id/porcentajes", ruta))) return <Porcentajes id={p.id} />;
  if ((p = encaja("/casa/:id/editar", ruta))) return <EditarCasa id={p.id} />;
  if ((p = encaja("/casa/:id/anadir", ruta))) return <AnadirAlguien id={p.id} />;
  if ((p = encaja("/casa/:id/miembro/:userId", ruta))) {
    return <FichaMiembro id={p.id} userId={p.userId} />;
  }
  return <MisCasas />;
}
