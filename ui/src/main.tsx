import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ProveedorTextos, idiomaInicial } from "./i18n";
import { Pantalla } from "./rutas";
import { LimiteDeError } from "./ui/limite-de-error";
import "./estilos/tokens.css";
import "./estilos/componentes.css";

// El esqueleto: la app arranca y pinta la pantalla de la ruta actual.
createRoot(document.getElementById("raiz")!).render(
  <StrictMode>
    {/* El castellano es el idioma de referencia; los otros se eligen en
        «Cuenta» (de F4). */}
    <ProveedorTextos idioma={idiomaInicial()}>
      {/* El límite de error de la app entera: si algo falla al pintarse,
          sale el aviso (y se puede recargar), no una pantalla en blanco. */}
      <LimiteDeError alSalir={() => window.location.reload()} recargar>
        <Pantalla />
      </LimiteDeError>
    </ProveedorTextos>
  </StrictMode>,
);
