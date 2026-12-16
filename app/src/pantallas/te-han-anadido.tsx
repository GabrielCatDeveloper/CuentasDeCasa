// «Te han añadido»: el aviso de la casa en la que te han añadido y la fila de
// esa casa (con su avatar, su número de personas y el distintivo de rol).
//
// La app no se entera en el momento de que la añadan (eso es la sincronización
// de otro dispositivo): el aviso se ve al entrar en la app, cuando la casa en
// la que se está no era la que el dispositivo tenía guardada.
import { useCarga } from "../carga.ts";
import { useT } from "../i18n/index.tsx";
import { ir } from "../rutas.tsx";
import { useAbierta } from "../sesion.tsx";
import {
  Aviso,
  Avatar,
  BarraPrincipal,
  BotonEnlace,
  DistintivoRol,
  Fila,
  Ventana,
} from "../ui/componentes.tsx";
import { IconoAbajo } from "../ui/iconos.tsx";
import { Cargando, ErrorDeCarga } from "./estados.tsx";

/** La clave con la que el dispositivo guarda la casa abierta (la de «Casa»). */
const CASA_ACTUAL = "cuentasdecasa.casa";

/** «Te han añadido»: el aviso y la casa en la que te han añadido. */
export function TeHanAnadido({ id }: { id: string }) {
  const { cliente } = useAbierta();
  const { t, tn } = useT();
  const [carga, recargar] = useCarga(async () => ({
    casa: await cliente.houses.get(id),
    miembros: await cliente.members.list(id),
  }), [cliente, id]);

  const barra = (
    <BarraPrincipal
      titulo={t("teHanAnadido.titulo")}
      accion={
        // El botón de cambiar de casa: quita la casa guardada del dispositivo y
        // vuelve a la lista (como en la pantalla «Casa»).
        <button
          type="button"
          className="barra-superior__accion"
          aria-label={t("casas.cambiar")}
          onClick={() => {
            localStorage.removeItem(CASA_ACTUAL);
            ir("/casas");
          }}
        >
          <IconoAbajo />
        </button>
      }
    />
  );

  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="te-han-anadido"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="te-han-anadido">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }
  const { casa, miembros } = carga.datos;

  // Vacío: la casa no tiene nombre (en local el nombre puede quedar vacío):
  // no hay nada que anunciar ni que listar.
  if (casa.name.trim() === "") {
    return <Ventana barra={barra} centrado pantalla="te-han-anadido"><SinCasas /></Ventana>;
  }

  // Quien creó la casa es su admin: el primero con ese rol (el núcleo no dice
  // quién la creó, así que se busca en los miembros).
  const admin = miembros.find((miembro) => miembro.role === "admin");
  const nombre = admin === undefined ? null : admin.name.trim() || t("comun.sinNombre");
  const aviso = nombre === null
    ? t("teHanAnadido.aviso.sinAdmin", { casa: casa.name })
    : t("teHanAnadido.aviso", { nombre, casa: casa.name });

  return (
    <Ventana barra={barra} pantalla="te-han-anadido">
      <Aviso tipo="info">{aviso}</Aviso>
      <ul className="lista">
        <li>
          <Fila
            titulo={casa.name}
            detalle={tn("casas.personas", casa.memberCount)}
            izquierda={<Avatar letra={casa.name.trim()[0]?.toLocaleUpperCase() ?? "?"} />}
            // El distintivo es el rol de quien mira: en la casa en la que te han
            // añadido eres un miembro (lo dice así el prototipo).
            derecha={<DistintivoRol rol="member" />}
            a={`/casa/${encodeURIComponent(casa.id)}`}
          />
        </li>
      </ul>
    </Ventana>
  );
}

/** El estado vacío: no hay casa que enseñar (la de la ruta no tiene nombre). */
function SinCasas() {
  const { t } = useT();
  return (
    <div className="vacio">
      <h2 className="t-titulo-seccion">{t("casas.vacio.titulo")}</h2>
      <p className="t-cuerpo t-secundario">{t("casas.vacio.texto")}</p>
      <BotonEnlace a="/crear-casa" ancho>{t("casas.crear")}</BotonEnlace>
    </div>
  );
}
