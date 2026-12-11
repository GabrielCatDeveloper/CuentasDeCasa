import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { ProveedorIdioma } from "./i18n/index.tsx";
import { ProveedorSesion } from "./sesion.tsx";
import "./estilos/tokens.css";
import "./estilos/componentes.css";

createRoot(document.getElementById("raiz")!).render(
  <StrictMode>
    <ProveedorIdioma>
      <ProveedorSesion>
        <App />
      </ProveedorSesion>
    </ProveedorIdioma>
  </StrictMode>,
);
