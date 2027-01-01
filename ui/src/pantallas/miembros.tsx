// «Miembros»: las personas de la casa.
//
// La lista lleva el lápiz de «Editar la casa» en la barra superior y cada
// fila lleva a la ficha de la persona.
import { useEffect, useState } from "react";
import { Armazon } from "../armazon";
import { comandos, type ErrorDeDominio, type Miembro } from "../cliente";
import { useTextos } from "../i18n";
import { ir } from "../rutas";
import { AvisoError, Boton, Esqueleto, FilaCasa } from "../ui/componentes";

/// El lápiz de «Editar la casa». Es decorativo: el nombre del botón lo da su
/// etiqueta.
function IconoLapiz(): JSX.Element {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M16.5 4.5l3 3L9 18l-4 1 1-4z" />
    </svg>
  );
}

/// La pantalla de «Miembros».
///
/// Llama a `listar_miembros` y `obtener_casa`, y **pinta** lo que vuelve.
export function PantallaMiembros(props: { casaId: string }): JSX.Element {
  const { casaId } = props;
  const { t } = useTextos();
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [datos, setDatos] = useState<Miembro[] | null>(null);

  function cargar(): void {
    setCargando(true);
    setError(null);
    // La casa se pide también: es su pantalla, y si la casa no existe su
    // error sale con su mensaje (§2 del estudio, T2).
    Promise.all([comandos.obtener_casa(casaId), comandos.listar_miembros(casaId)])
      .then(([, losMiembros]) => {
        setDatos(losMiembros);
        setCargando(false);
      })
      .catch((e: ErrorDeDominio) => {
        setError(e.message);
        setCargando(false);
      });
  }

  useEffect(() => {
    cargar();
  }, [casaId]);

  const lista = datos ?? [];
  const vacio = datos !== null && lista.length === 0;

  return (
    <Armazon
      titulo={t("miembros.titulo")}
      onVolver={() => ir({ pantalla: "casa", casaId })}
      accion={
        <button
          type="button"
          className="barra-superior__accion"
          aria-label={t("miembros.editar")}
          onClick={() => ir({ pantalla: "editarCasa", casaId })}
        >
          <IconoLapiz />
        </button>
      }
    >
      {cargando ? (
        <>
          <p className="solo-lector" role="status" aria-live="polite">
            {t("comun.cargando")}
          </p>
          <Esqueleto filas={3} />
        </>
      ) : error !== null ? (
        <AvisoError mensaje={error} onReintentar={cargar} />
      ) : vacio ? (
        <div className="estado-vacio">
          <p className="estado-vacio__texto">{t("miembros.vacio.texto")}</p>
          <Boton
            texto={t("anadir.titulo")}
            autoFoco
            onClick={() => ir({ pantalla: "anadirMiembro", casaId })}
          />
        </div>
      ) : (
        <ul className="lista">
          {lista.map((miembro, i) => (
            <li key={miembro.person_id}>
              <FilaCasa
                titulo={miembro.name}
                detalle={miembro.participates ? t("miembro.participa") : undefined}
                autoFoco={i === 0}
                onClick={() =>
                  ir({
                    pantalla: "miembro",
                    casaId,
                    personId: miembro.person_id,
                  })
                }
              />
            </li>
          ))}
        </ul>
      )}
    </Armazon>
  );
}
