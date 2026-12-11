// El aviso de «sin cookies» de la primera vez. La app no necesita
// consentimiento (no usa cookies ni recoge datos), pero lo dice claro: un aviso
// que se cierra y no vuelve a salir. No es modal: no tapa nada importante ni
// roba el foco.
import { useState } from "react";
import { useT } from "../i18n/index.tsx";
import { Enlace } from "../rutas.tsx";
import { Boton } from "./componentes.tsx";

/** Lo único que se guarda de este aviso: que ya se leyó (estrictamente necesario). */
const VISTO = "cuentasdecasa.aviso-cookies";

export function AvisoCookies() {
  const { t } = useT();
  const [visto, setVisto] = useState(() => localStorage.getItem(VISTO) === "1");
  if (visto) return null;
  return (
    <section className="aviso-cookies" aria-labelledby="aviso-cookies-titulo">
      <h2 id="aviso-cookies-titulo" className="t-cuerpo-fuerte">{t("cookies.titulo")}</h2>
      <p className="t-pequeno">{t("cookies.texto")}</p>
      <div className="aviso-cookies__botones">
        <Enlace a="/legal/privacidad" className="boton boton--fantasma">{t("cookies.leer")}</Enlace>
        <Boton
          onClick={() => {
            localStorage.setItem(VISTO, "1");
            setVisto(true);
          }}
        >
          {t("cookies.entendido")}
        </Boton>
      </div>
    </section>
  );
}
