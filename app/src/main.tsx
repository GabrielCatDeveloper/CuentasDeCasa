import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { ProveedorIdioma } from "./i18n/index.tsx";
import { ProveedorSesion } from "./sesion.tsx";
import { AvisoCookies } from "./ui/aviso-cookies.tsx";
import { LimiteDeError } from "./ui/limite-error.tsx";
import "./estilos/tokens.css";
import "./estilos/componentes.css";

createRoot(document.getElementById("raiz")!).render(
  <StrictMode>
    <ProveedorIdioma>
      <ProveedorSesion>
        {/* La red de seguridad de toda la app: si algo falla al pintar, sale
            un aviso con salida (el botón recarga) en vez de una pantalla en
            blanco. Va dentro del proveedor del idioma: su aviso lo necesita. */}
        <LimiteDeError todaLaApp>
          <App />
          <AvisoCookies />
        </LimiteDeError>
      </ProveedorSesion>
    </ProveedorIdioma>
  </StrictMode>,
);
