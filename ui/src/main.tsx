import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./estilos/tokens.css";
import "./estilos/componentes.css";

// El esqueleto: la app arranca y pinta una ventana mínima. Las pantallas de
// F1 las hace la tarea siguiente.
createRoot(document.getElementById("raiz")!).render(
  <StrictMode>
    <main className="ventana">
      <div className="ventana__contenido" />
    </main>
  </StrictMode>,
);
