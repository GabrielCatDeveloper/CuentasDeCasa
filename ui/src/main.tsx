import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Armazon } from "./armazon";
import { ProveedorTextos } from "./i18n";
import "./estilos/tokens.css";
import "./estilos/componentes.css";

// El esqueleto: la app arranca y pinta el armazón (la barra superior, la
// navegación y el hueco del contenido). Las pantallas de F1 las hace la tarea
// siguiente.
createRoot(document.getElementById("raiz")!).render(
  <StrictMode>
    {/* El castellano es el idioma de referencia; los otros se eligen en
        «Cuenta» (de F4). */}
    <ProveedorTextos idioma="es">
      <Armazon>{null}</Armazon>
    </ProveedorTextos>
  </StrictMode>,
);
