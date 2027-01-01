// La llamada al backend: el `invoke` de Tauri.
//
// El backend devuelve `Result<T, ErrorDeDominio>`: o el dato entero, o el
// error de dominio (con su `code`, su `message` y sus `campos`). Aquí no se
// decide nada: el error se lanza **tal cual** lo manda el backend.

declare global {
  interface Window {
    /** El global de Tauri: lo expone la app (con `withGlobalTauri` activo). */
    __TAURI__?: {
      core?: {
        invoke?: (
          comando: string,
          args?: Record<string, unknown>,
        ) => Promise<unknown>;
      };
    };
  }
}

/// Llama a un comando del backend por el `invoke` de Tauri.
///
/// Los errores del backend llegan como un `ErrorDeDominio` (con su `code`, su
/// `message` y sus `campos`); la interfaz los enseña **tal cual**.
export async function llamar<T>(
  comando: string,
  args?: Record<string, unknown>,
): Promise<T> {
  const invoke = window.__TAURI__?.core?.invoke;
  if (invoke === undefined) {
    // Sin Tauri no hay backend: la llamada **falla**, no devuelve datos
    // inventados.
    throw new Error(
      "No hay backend: esta llamada solo funciona dentro de la app de Tauri.",
    );
  }
  return (await invoke(comando, args)) as T;
}
