import { ApiError } from "./errors.ts";

/** Dónde se guarda el token de sesión. La interfaz pone el suyo (localStorage, memoria…). */
export interface TokenStore {
  get(): string | null;
  set(token: string | null): void;
}

/** Un almacén de token en memoria: vale para tests y para el núcleo sin interfaz. */
export function memoryTokenStore(initial?: string | null): TokenStore {
  let token = initial ?? null;
  return {
    get: () => token,
    set: (nuevo: string | null) => {
      token = nuevo;
    },
  };
}

export interface ClientOptions {
  baseUrl: string; // p. ej. "http://localhost:8180" (sin barra final, o con: se quita)
  tokenStore?: TokenStore; // por defecto, memoryTokenStore()
  fetch?: typeof fetch; // por defecto, el global
}

export interface RequestOptions {
  body?: unknown; // se manda como JSON
  query?: Record<string, string | number | boolean | undefined>; // los undefined no se mandan
  auth?: boolean; // por defecto true: manda el token si lo hay
  as?: "json" | "text" | "response"; // cómo leer una respuesta 2xx; por defecto "json"
}

type FetchFn = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

/** ¿El cuerpo es un error de la API? (`{ error, message, details? }`) */
function esErrorDelServidor(valor: unknown): valor is {
  error: string;
  message: string;
  details?: unknown;
} {
  if (typeof valor !== "object" || valor === null) return false;
  const cuerpo = valor as Record<string, unknown>;
  return typeof cuerpo.error === "string" && typeof cuerpo.message === "string";
}

/** Los `details` del servidor, si vienen con la forma prometida; si no, ninguno. */
function detallesDe(valor: unknown): { field: string; message: string }[] {
  if (!Array.isArray(valor)) return [];
  return valor.filter((detalle): detalle is { field: string; message: string } => {
    if (typeof detalle !== "object" || detalle === null) return false;
    const campo = detalle as { field?: unknown; message?: unknown };
    return typeof campo.field === "string" && typeof campo.message === "string";
  });
}

/** El cliente HTTP del núcleo: habla con la API y traduce sus fallos a `ApiError`. */
export class Http {
  readonly tokens: TokenStore;
  private readonly baseUrl: string;
  private readonly fetchImpl: FetchFn;

  constructor(opts: ClientOptions) {
    // La barra final sobrante se quita para no duplicarla al montar la URL.
    this.baseUrl = opts.baseUrl.replace(/\/+$/, "");
    this.tokens = opts.tokenStore ?? memoryTokenStore();
    // Se llama al global como método suyo: en el navegador, quitarle el `this` falla.
    this.fetchImpl = opts.fetch ?? ((input, init) => globalThis.fetch(input, init));
  }

  /** Hace una petición y devuelve la respuesta 2xx tal cual (con sus cabeceras). */
  async request(
    method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
    path: string,
    opts: RequestOptions & { as: "response" },
  ): Promise<Response>;
  /** Hace una petición y devuelve el cuerpo de la respuesta. */
  async request<T>(
    method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
    path: string,
    opts?: RequestOptions,
  ): Promise<T>;
  async request<T>(
    method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
    path: string,
    opts: RequestOptions = {},
  ): Promise<T | Response> {
    const url = this.url(path, opts.query);
    const headers: Record<string, string> = {};

    const token = this.tokens.get();
    // Solo se puede borrar el token si esta petición lo llevaba: si iba sin él,
    // un 401 no dice nada de la sesión de este dispositivo.
    const llevaToken = opts.auth !== false && token !== null;
    if (llevaToken) headers["Authorization"] = `Bearer ${token}`;

    let body: string | undefined;
    if (opts.body !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(opts.body);
    }

    let res: Response;
    try {
      res = await this.fetchImpl(url, { method, headers, body });
    } catch {
      throw new ApiError(0, "network", "No se puede conectar con el servidor");
    }

    if (!res.ok) {
      if (res.status === 401 && llevaToken) this.tokens.set(null);
      throw await this.errorDe(res);
    }

    // La respuesta entera: para descargar archivos, que traen su nombre en las cabeceras.
    if (opts.as === "response") return res;

    // El 204 no tiene cuerpo: no hay nada que leer.
    if (res.status === 204) return undefined as T;

    if (opts.as === "text") return (await res.text()) as T;
    try {
      return (await res.json()) as T;
    } catch {
      // Un 2xx que no es JSON no sirve para nada: es tan raro como un error del servidor.
      throw new ApiError(res.status, "unexpected", `Error inesperado del servidor (${res.status})`);
    }
  }

  /** La URL completa: base, ruta y query (los undefined no se mandan). */
  private url(path: string, query?: RequestOptions["query"]): string {
    const url = this.baseUrl + path;
    if (!query) return url;
    const params = new URLSearchParams();
    for (const [clave, valor] of Object.entries(query)) {
      if (valor === undefined) continue;
      params.append(clave, String(valor));
    }
    const qs = params.toString();
    return qs ? `${url}?${qs}` : url;
  }

  /** Traduce una respuesta no 2xx a `ApiError` con lo que mandó el servidor. */
  private async errorDe(res: Response): Promise<ApiError> {
    const retryAfter = this.retryAfterDe(res);
    let cuerpo: unknown = null;
    try {
      cuerpo = await res.json();
    } catch {
      // El cuerpo no es JSON: se responde con el error genérico.
    }
    if (esErrorDelServidor(cuerpo)) {
      return new ApiError(
        res.status,
        cuerpo.error,
        cuerpo.message,
        detallesDe(cuerpo.details),
        retryAfter,
      );
    }
    return new ApiError(
      res.status,
      "unexpected",
      `Error inesperado del servidor (${res.status})`,
      [],
      retryAfter,
    );
  }

  /** Los segundos de `Retry-After` (el 429 los manda); null si no lo hay. */
  private retryAfterDe(res: Response): number | null {
    const cabecera = res.headers.get("Retry-After");
    if (cabecera === null) return null;
    const segundos = Number(cabecera);
    return Number.isFinite(segundos) ? segundos : null;
  }
}
