import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { ProveedorIdioma } from "./i18n/index.tsx";
import { ProveedorSesion } from "./sesion.tsx";
import { AvisoCookies } from "./ui/aviso-cookies.tsx";
import "./estilos/tokens.css";
import "./estilos/componentes.css";

createRoot(document.getElementById("raiz")!).render(
  <StrictMode>
    <ProveedorIdioma>
      <ProveedorSesion>
        <App />
        <AvisoCookies />
      </ProveedorSesion>
    </ProveedorIdioma>
  </StrictMode>,
);
