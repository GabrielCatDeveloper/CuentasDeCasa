// Las casas: la lista de las casas de este dispositivo.
//
// «Sin casas» y «Mis casas» son **la misma ruta** (`/casas`): lo único que
// cambia es el título de la barra, que en el estado vacío es el del vacío
// (`casas.vacio.titulo`) y con la lista es `casas.titulo` (§8.2.1).
import { useEffect, useState } from "react";
import { Armazon } from "../armazon";
import { comandos, type Casa, type ErrorDeDominio } from "../cliente";
import { useTextos } from "../i18n";
import { ir } from "../rutas";
import { AvisoError, Boton, Esqueleto, FilaCasa } from "../ui/componentes";

/// La pantalla de las casas.
///
/// Llama a `listar_casas` y **pinta** lo que vuelve.
export function PantallaCasas(): JSX.Element {
  const { t } = useTextos();
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [datos, setDatos] = useState<Casa[] | null>(null);

  function cargar(): void {
    setCargando(true);
    setError(null);
    comandos.listar_casas()
      .then((c) => {
        setDatos(c);
        setCargando(false);
      })
      .catch((e: ErrorDeDominio) => {
        setError(e.message);
        setCargando(false);
      });
  }

  useEffect(() => {
    cargar();
  }, []);

  // La lista que llega vacía **es** el estado vacío: no hay dos estados.
  const vacio = datos !== null && datos.length === 0;
  const lista = datos ?? [];
  // En el estado vacío, el título de la barra es el del vacío.
  const titulo = vacio ? t("casas.vacio.titulo") : t("casas.titulo");

  return (
    <Armazon titulo={titulo}>
      {cargando ? (
        <>
          {/* Lo que se está cargando se anuncia; lo que se ve es el esqueleto. */}
          <p className="solo-lector" role="status" aria-live="polite">
            {t("comun.cargando")}
          </p>
          <Esqueleto filas={4} />
        </>
      ) : error !== null ? (
        <AvisoError mensaje={error} onReintentar={cargar} />
      ) : vacio ? (
        <div className="estado-vacio">
          <p className="estado-vacio__texto">{t("casas.vacio.texto")}</p>
          <Boton
            texto={t("casas.crear")}
            autoFoco
            onClick={() => ir({ pantalla: "crearCasa" })}
          />
        </div>
      ) : (
        <>
          <ul className="lista">
            {lista.map((casa, i) => (
              <li key={casa.house_id}>
                <FilaCasa
                  titulo={casa.name}
                  avatar={false}
                  autoFoco={i === 0}
                  onClick={() => ir({ pantalla: "casa", casaId: casa.house_id })}
                />
              </li>
            ))}
          </ul>
          <Boton texto={t("casas.crear")} onClick={() => ir({ pantalla: "crearCasa" })} />
        </>
      )}
    </Armazon>
  );
}
