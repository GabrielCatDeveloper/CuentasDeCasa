import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ProveedorTextos } from "./i18n";
import { Pantalla } from "./rutas";
import "./estilos/tokens.css";
import "./estilos/componentes.css";

// El esqueleto: la app arranca y pinta la pantalla de la ruta actual.
createRoot(document.getElementById("raiz")!).render(
  <StrictMode>
    {/* El castellano es el idioma de referencia; los otros se eligen en
        «Cuenta» (de F4). */}
    <ProveedorTextos idioma="es">
      <Pantalla />
    </ProveedorTextos>
  </StrictMode>,
);
