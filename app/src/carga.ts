// Cargar datos del núcleo en una pantalla: el resultado, el error y cómo volver
// a cargarlo después de un cambio.
import { useCallback, useEffect, useState } from "react";

export type Carga<T> =
  | { estado: "cargando" }
  | { estado: "error"; error: unknown }
  | { estado: "lista"; datos: T };

export function useCarga<T>(cargar: () => Promise<T>, deps: unknown[]): [Carga<T>, () => void] {
  const [carga, setCarga] = useState<Carga<T>>({ estado: "cargando" });
  const [vuelta, setVuelta] = useState(0);
  useEffect(() => {
    let vivo = true;
    cargar().then(
      (datos) => vivo && setCarga({ estado: "lista", datos }),
      (error) => vivo && setCarga({ estado: "error", error }),
    );
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, vuelta]);
  const recargar = useCallback(() => setVuelta((v) => v + 1), []);
  return [carga, recargar];
}
