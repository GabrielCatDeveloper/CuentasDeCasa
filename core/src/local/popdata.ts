// El cliente de popdata-server: el WebSocket del protocolo v1 (el saludo con
// firma, la señalización, el buzón y el TURN).
//
// El núcleo no sabe de pantallas: solo habla el protocolo. Todo lo que depende
// del entorno (el reloj, la espera y el propio WebSocket) se le inyecta, para
// que los tests no dependan de la red ni del tiempo.
import { ed25519 } from "@noble/curves/ed25519.js";

/** Lo que se firma en el saludo: el contexto del protocolo. */
const CONTEXTO_AUTH = new TextEncoder().encode("popdata-auth-v1");
/** La espera inicial al reconectar, en milisegundos. */
const ESPERA_INICIAL = 1000;
/** La espera máxima al reconectar, en milisegundos. */
const ESPERA_MAXIMA = 30000;
/** La longitud de la clave pública de firma: 32 bytes. */
const CLAVE = 32;
/** La longitud del id de persona en binario: 16 bytes. */
const ID = 16;
/** El `readyState` de un WebSocket que se está cerrando. */
const CERRANDO = 2;
/** El `readyState` de un WebSocket cerrado. */
const CERRADO = 3;

/** Un error del servidor de popdata: sale con su `code`. */
export class PopdataError extends Error {
  /** El `code` del servidor: "invite_required", "offline", "mailbox_full"… */
  readonly code: string;

  constructor(code: string, message?: string) {
    super(message ?? code);
    this.name = "PopdataError";
    this.code = code;
  }
}

/** Una popdata del buzón. */
export interface MailItem {
  /** El id de la popdata (para confirmar con `ack`). */
  id: string;
  /** El blob cifrado, en base64 estándar. */
  blob: string;
  /** Cuándo se dejó (segundos Unix). */
  at: number;
}

/** Lo que avisa el servidor. */
export type PopdataEvent =
  | { type: "mail_available" }
  | { type: "signal"; from: string; session: string; data: unknown }
  | { type: "ready"; session: string; app: string; device: string; pending: number; ice: string[] }
  | { type: "pong" }
  | { type: "closed"; code: string; reason: string };

/** Las opciones del cliente. */
export interface PopdataOptions {
  /** La URL del servidor: "ws://…/ws". */
  url: string;
  /** La persona: su `personId` y su clave privada de firma. */
  personId: string;
  /** La clave privada de firma de la persona (Ed25519). */
  signingKey: Uint8Array;
  /** La clave pública de firma de la persona (Ed25519), en base64url sin relleno. */
  signingPublicKey: string;
  /** El `deviceId` de este dispositivo (un UUID v4). */
  deviceId: string;
  /**
   * La invitación, **solo la primera vez** (cuando este `personId` aún no está
   * registrado en el servidor). Si ya está registrado, **no** se manda.
   */
  invite?: string;
  /** El reloj: `() => Date.now()`. Sirve para la espera creciente al reconectar. */
  now?: () => number;
  /** La espera: `(ms) => Promise<void>`. Sirve para no esperar de verdad en los tests. */
  sleep?: (ms: number) => Promise<void>;
  /** La fábrica de WebSockets: `(url) => WebSocket`. Sirve para los tests. */
  webSocketFactory?: (url: string) => WebSocket;
  /** Si el cliente reconecta solo cuando se cae la conexión (por defecto, `true`). */
  reconnect?: boolean;
  /** La espera inicial al reconectar, en milisegundos (por defecto, 1000). */
  reconnectDelay?: number;
  /** El máximo de espera al reconectar, en milisegundos (por defecto, 30000). */
  reconnectMaxDelay?: number;
}

/** El cliente de popdata-server. */
export interface PopdataClient {
  /**
   * Conecta y hace el saludo (`hello` → `challenge` → `auth` → `ready`).
   * Si el servidor manda un `error`, lanza `PopdataError` con su `code`.
   */
  connect(): Promise<void>;

  /** Cierra la conexión (y **no** reconecta). */
  close(): Promise<void>;

  /**
   * Señalización WebRTC: manda `signal` al `to` (un `personId`).
   * `data` es lo que quiera la app. Si el destino no está conectado, el servidor
   * contesta con un error `offline` y **aquí** lanza `PopdataError` con `code`
   * `"offline"`.
   */
  signal(to: string, data: unknown, session?: string): Promise<void>;

  /**
   * Deja una popdata **cifrada** en el buzón para uno o varios destinatarios.
   * `blob` es la popdata ya cifrada, en base64 estándar.
   * Devuelve el id con el que la guarda el servidor y cuándo caduca (segundos Unix).
   */
  put(to: string[], blob: string): Promise<{ id: string; expires: number }>;

  /**
   * Pide las popdatas pendientes. Devuelve las más antiguas primero y si hay más
   * (`more`), para volver a pedir después del `ack`.
   */
  fetch(): Promise<{ items: MailItem[]; more: boolean }>;

  /**
   * Confirma las popdatas que ya están guardadas en el dispositivo. Se manda
   * **después** de guardar.
   */
  ack(ids: string[]): Promise<void>;

  /** Pide credenciales temporales de TURN. */
  turn(): Promise<{ urls: string[]; username: string; credential: string; ttl: number }>;

  /** Un `ping`: el servidor contesta con un `pong`. */
  ping(): Promise<void>;

  /**
   * Los avisos del servidor. Cada uno es un `PopdataEvent`. Es un `ReadableStream`
   * de eventos (o un iterador): **tú** eliges, pero el cliente tiene que poder
   * darlos sin que se pierdan los que llegan mientras no hay nadie escuchando.
   */
  events(): AsyncIterable<PopdataEvent>;
}

/** Un mensaje del protocolo que el cliente manda al servidor. */
type Mensaje = Record<string, unknown>;

/** Una operación que espera algo del servidor. */
interface Espera<T> {
  resuelve: (valor: T) => void;
  rechaza: (error: unknown) => void;
}

/**
 * Una petición que espera su respuesta.
 *
 * El protocolo no lleva un id de petición, así que el cliente no puede saber a
 * qué operación pertenece cada respuesta: solo puede haber una esperando. Las
 * demás se quedan en la cola hasta que la primera acabe (así ninguna promesa se
 * queda colgada).
 */
interface Peticion {
  /** El mensaje que se manda. */
  mensaje: Mensaje;
  /** Resuelve la promesa de la operación con la respuesta del servidor. */
  resuelve: (respuesta: unknown) => void;
  /** Rechaza la promesa de la operación. */
  rechaza: (error: unknown) => void;
}

/** El cliente de popdata-server. */
class Cliente implements PopdataClient {
  readonly #url: string;
  readonly #personId: string;
  readonly #signingKey: Uint8Array;
  /** La clave pública de la persona en base64 estándar: la que pide el protocolo. */
  readonly #pk: string;
  readonly #deviceId: string;
  readonly #invite: string | undefined;
  readonly #now: () => number;
  readonly #sleep: (ms: number) => Promise<void>;
  readonly #fabrica: (url: string) => WebSocket;
  readonly #reconecta: boolean;
  readonly #esperaInicial: number;
  readonly #esperaMaxima: number;

  /** El socket abierto, si lo hay. */
  #ws: WebSocket | null = null;
  /** El servidor ya dijo `ready` en esta conexión. */
  #conectado = false;
  /** Se conectó bien alguna vez: la invitación ya se gastó. */
  #haConectado = false;
  /** Se pidió cerrar: no se reconecta y los avisos se acaban. */
  #terminado = false;
  /** El saludo en curso: su `connect()` está esperando. */
  #conectando: Espera<void> | null = null;
  /** La promesa del saludo en curso (para no abrir dos conexiones a la vez). */
  #conexion: Promise<void> | null = null;
  /** El servidor rechazó el saludo: reintentar sería inútil. */
  #saludoFallido = false;
  /** Ya hay una reconexión en marcha. */
  #reconectando = false;
  /** Un error del servidor que no tenía a quién responderle. */
  #errorGuardado: PopdataError | null = null;
  /** Cuántos intentos de reconexión se han hecho (la espera crece con ellos). */
  #intento = 0;
  /** Los mensajes que salen en cuanto el socket se abra. */
  #pendientesDeAbrir: Mensaje[] = [];
  /** Las peticiones que esperan su respuesta, en orden. */
  #pendientes: Peticion[] = [];
  /** La petición que está en vuelo: la que espera su respuesta ahora. */
  #enVuelo: Peticion | null = null;
  /** Los avisos que llegaron sin que nadie los escuchara. */
  #cola: PopdataEvent[] = [];
  /** Los que están esperando un aviso. */
  #resolvers: Array<(evento: PopdataEvent | null) => void> = [];

  constructor(options: PopdataOptions) {
    this.#url = options.url;
    this.#personId = options.personId;
    this.#signingKey = options.signingKey;
    this.#pk = aBase64Estandar(clavePublica(options.signingPublicKey));
    this.#deviceId = options.deviceId;
    this.#invite = options.invite;
    this.#now = options.now ?? (() => Date.now());
    this.#sleep = options.sleep ??
      ((ms: number) => new Promise<void>((resuelve) => setTimeout(resuelve, ms)));
    this.#fabrica = options.webSocketFactory ?? ((url: string) => new WebSocket(url));
    this.#reconecta = options.reconnect ?? true;
    this.#esperaInicial = options.reconnectDelay ?? ESPERA_INICIAL;
    this.#esperaMaxima = options.reconnectMaxDelay ?? ESPERA_MAXIMA;
  }

  connect(): Promise<void> {
    if (this.#conectado) return Promise.resolve();
    // Si ya hay un saludo en marcha, se espera ese: no se abren dos conexiones.
    if (this.#conexion !== null) return this.#conexion;
    // Un `close()` anterior no deja el cliente muerto: volver a conectar a mano
    // lo vuelve a poner en marcha (y la invitación ya está gastada).
    this.#terminado = false;
    // La espera se crea antes que la promesa, para poder usarla también si el
    // socket no se puede abrir.
    const espera: Espera<void> = { resuelve: () => {}, rechaza: () => {} };
    const conexion = new Promise<void>((resuelve, rechaza) => {
      espera.resuelve = resuelve;
      espera.rechaza = rechaza;
    });
    this.#conexion = conexion;
    this.#conectando = espera;
    try {
      this.#abrir();
    } catch (error) {
      this.#conectando = null;
      this.#conexion = null;
      espera.rechaza(error);
    }
    return conexion;
  }

  close(): Promise<void> {
    return this.#comoPromesa(() => {
      if (this.#terminado) return;
      this.#terminado = true;
      // El cliente queda desconectado aunque el socket avise de su cierre más
      // tarde (en el navegador y en Deno el `onclose` llega en otra tarea).
      this.#conectado = false;
      // Lo que esperaba una respuesta se queda sin ella.
      const error = new PopdataError("closed");
      const conectando = this.#conectando;
      if (conectando !== null) {
        this.#conectando = null;
        this.#conexion = null;
        conectando.rechaza(error);
      }
      this.#rechazarPendientes(error);
      const ws = this.#ws;
      if (ws !== null) {
        try {
          ws.close();
        } catch {
          // El socket ya estaba cerrado: no hay nada que hacer.
        }
      } else {
        // Sin socket no llega ningún cierre: el aviso sale de aquí.
        this.#evento({ type: "closed", code: "closed", reason: "closed" });
      }
    });
  }

  signal(to: string, data: unknown, session?: string): Promise<void> {
    return this.#comoPromesa(() => {
      this.#revisarErrorGuardado();
      const mensaje: Mensaje = { t: "signal", to };
      if (session !== undefined) mensaje.session = session;
      mensaje.data = data;
      // El protocolo no contesta a una señal que va bien: se resuelve en cuanto
      // el mensaje sale. Si el destino no está, el servidor contesta con un
      // error y ese error lo lanza la siguiente operación que espere algo.
      this.#mandar(mensaje);
    });
  }

  async put(to: string[], blob: string): Promise<{ id: string; expires: number }> {
    this.#revisarErrorGuardado();
    return await this.#pedir<{ id: string; expires: number }>(
      { t: "put", to, blob },
      (respuesta) => ({
        id: campo(respuesta, "id") ?? "",
        expires: numero(respuesta, "expires") ?? 0,
      }),
    );
  }

  async fetch(): Promise<{ items: MailItem[]; more: boolean }> {
    this.#revisarErrorGuardado();
    return await this.#pedir<{ items: MailItem[]; more: boolean }>({ t: "fetch" }, (respuesta) => ({
      items: itemsDeMail(respuesta),
      more: booleano(respuesta, "more"),
    }));
  }

  ack(ids: string[]): Promise<void> {
    return this.#comoPromesa(() => {
      this.#revisarErrorGuardado();
      // El `ack` no tiene respuesta en el protocolo: se resuelve en cuanto sale.
      this.#mandar({ t: "ack", ids });
    });
  }

  async turn(): Promise<{ urls: string[]; username: string; credential: string; ttl: number }> {
    this.#revisarErrorGuardado();
    return await this.#pedir<{ urls: string[]; username: string; credential: string; ttl: number }>(
      { t: "turn" },
      (respuesta) => ({
        urls: lista(respuesta, "urls"),
        username: campo(respuesta, "username") ?? "",
        credential: campo(respuesta, "credential") ?? "",
        ttl: numero(respuesta, "ttl") ?? 0,
      }),
    );
  }

  async ping(): Promise<void> {
    this.#revisarErrorGuardado();
    await this.#pedir<void>({ t: "ping" }, () => {});
  }

  events(): AsyncIterable<PopdataEvent> {
    return this.#avisos();
  }

  /** Abre el socket y manda el saludo. */
  #abrir(): void {
    const ws = this.#fabrica(this.#url);
    this.#ws = ws;
    ws.onopen = () => {
      this.#alAbrir();
    };
    ws.onmessage = (evento) => {
      const datos: unknown = evento.data;
      if (typeof datos === "string") this.#recibir(datos);
    };
    ws.onclose = (evento) => {
      this.#cerrado(ws, evento.code, evento.reason);
    };
    ws.onerror = () => {
      // El socket avisa de su error y luego se cierra: el cierre es lo que cuenta.
    };
    // El saludo sale ahora si el socket ya está abierto; si no, al abrirse.
    this.#mandar(this.#saludo());
  }

  /** Lo que sale en cuanto el socket se abre. */
  #alAbrir(): void {
    const pendientes = this.#pendientesDeAbrir;
    this.#pendientesDeAbrir = [];
    // Si el cliente se cerró mientras esperaba, esos mensajes ya no sirven.
    if (this.#terminado) return;
    for (const pendiente of pendientes) {
      try {
        this.#mandar(pendiente);
      } catch {
        // El socket se cerró antes de abrir: el mensaje se queda sin salir.
        break;
      }
    }
  }

  /** El saludo: quién es este dispositivo. */
  #saludo(): Mensaje {
    const saludo: Mensaje = {
      t: "hello",
      id: this.#personId,
      pk: this.#pk,
      device: this.#deviceId,
    };
    // La invitación solo va la primera vez: después el id ya está registrado
    // en el servidor y los demás dispositivos de la persona entran con la clave.
    if (this.#invite !== undefined && !this.#haConectado) {
      saludo.invite = this.#invite;
    }
    return saludo;
  }

  /** Manda un mensaje al servidor. */
  #mandar(mensaje: Mensaje): void {
    const ws = this.#ws;
    if (ws === null) throw new PopdataError("closed");
    try {
      ws.send(JSON.stringify(mensaje));
    } catch {
      // Si el socket se está cerrando o ya está cerrado, no hay a quién mandarle
      // nada: el mensaje se pierde y la operación que lo esperaba falla.
      if (ws.readyState === CERRADO || ws.readyState === CERRANDO) {
        throw new PopdataError("closed");
      }
      // Todavía no está abierto (en el navegador y en Deno, mandar antes de
      // abrir lanza): el mensaje sale en cuanto el socket se abra.
      this.#pendientesDeAbrir.push(mensaje);
    }
  }

  /**
   * Manda una petición y espera su respuesta.
   *
   * Como el protocolo no lleva un id de petición, solo puede haber una
   * esperando: si ya hay otra en vuelo, esta se queda en la cola hasta que la
   * primera acabe. Así ninguna promesa se queda colgada.
   */
  #pedir<T>(mensaje: Mensaje, lee: (respuesta: unknown) => T): Promise<T> {
    const peticion: Peticion = {
      mensaje,
      resuelve: () => {},
      rechaza: () => {},
    };
    const respuesta = new Promise<T>((resuelve, rechaza) => {
      peticion.resuelve = (valor: unknown) => {
        try {
          resuelve(lee(valor));
        } catch (error) {
          rechaza(error);
        }
      };
      peticion.rechaza = rechaza;
    });
    this.#pendientes.push(peticion);
    this.#enviarSiguiente();
    return respuesta;
  }

  /** Manda la siguiente petición de la cola (si no hay ninguna en vuelo). */
  #enviarSiguiente(): void {
    if (this.#enVuelo !== null) return;
    const peticion = this.#pendientes.shift();
    if (peticion === undefined) return;
    this.#enVuelo = peticion;
    try {
      this.#mandar(peticion.mensaje);
    } catch (error) {
      // La petición ni siquiera salió: no queda nada que esperar.
      this.#enVuelo = null;
      peticion.rechaza(error);
      this.#enviarSiguiente();
    }
  }

  /** Contesta la petición que está en vuelo. */
  #responder(respuesta: unknown): void {
    const peticion = this.#enVuelo;
    if (peticion === null) return;
    this.#enVuelo = null;
    peticion.resuelve(respuesta);
    this.#enviarSiguiente();
  }

  /** Rechaza la petición que está en vuelo (si hay alguna). */
  #fallarEnVuelo(error: unknown): boolean {
    const peticion = this.#enVuelo;
    if (peticion === null) return false;
    this.#enVuelo = null;
    peticion.rechaza(error);
    this.#enviarSiguiente();
    return true;
  }

  /** Rechaza la petición en vuelo y las que están en la cola. */
  #rechazarPendientes(error: unknown): void {
    const enVuelo = this.#enVuelo;
    this.#enVuelo = null;
    const pendientes = this.#pendientes;
    this.#pendientes = [];
    if (enVuelo !== null) enVuelo.rechaza(error);
    for (const pendiente of pendientes) pendiente.rechaza(error);
  }

  /**
   * Lo que puede fallar, como promesa: el error sale como excepción prometida
   * y no como un fallo síncrono.
   */
  #comoPromesa<T>(accion: () => T): Promise<T> {
    try {
      return Promise.resolve(accion());
    } catch (error) {
      return Promise.reject(error);
    }
  }

  /** Lo que llega del servidor. */
  #recibir(datos: string): void {
    let mensaje: unknown;
    try {
      mensaje = JSON.parse(datos);
    } catch {
      // Un texto que no es JSON no se entiende: se ignora.
      return;
    }
    if (typeof mensaje !== "object" || mensaje === null) return;
    switch (campo(mensaje, "t")) {
      case "challenge": {
        const nonce = campo(mensaje, "nonce");
        if (nonce === undefined) return;
        this.#contestarReto(nonce);
        return;
      }
      case "ready": {
        this.#conectado = true;
        this.#haConectado = true;
        this.#saludoFallido = false;
        const conectando = this.#conectando;
        this.#conectando = null;
        this.#conexion = null;
        if (conectando !== null) conectando.resuelve();
        this.#evento({
          type: "ready",
          session: campo(mensaje, "session") ?? "",
          app: campo(mensaje, "app") ?? "",
          device: campo(mensaje, "device") ?? "",
          pending: numero(mensaje, "pending") ?? 0,
          ice: lista(mensaje, "ice"),
        });
        return;
      }
      case "stored": {
        this.#responder(mensaje);
        return;
      }
      case "mail": {
        this.#responder(mensaje);
        return;
      }
      case "turn": {
        this.#responder(mensaje);
        return;
      }
      case "pong": {
        this.#responder(mensaje);
        this.#evento({ type: "pong" });
        return;
      }
      case "mail_available": {
        this.#evento({ type: "mail_available" });
        return;
      }
      case "signal": {
        this.#evento({
          type: "signal",
          from: campo(mensaje, "from") ?? "",
          session: campo(mensaje, "session") ?? "",
          data: Reflect.get(mensaje, "data"),
        });
        return;
      }
      case "error": {
        this.#errorDelServidor(campo(mensaje, "code") ?? "error", campo(mensaje, "message") ?? "");
        return;
      }
    }
  }

  /** Contesta al reto del servidor con la firma. */
  #contestarReto(nonce: string): void {
    let sig: string;
    try {
      sig = this.#firmar(nonce);
    } catch (error) {
      // Sin firma no hay saludo: `connect()` falla.
      this.#fallarSaludo(error);
      return;
    }
    try {
      this.#mandar({ t: "auth", sig });
    } catch (error) {
      // El socket se cerró antes de poder contestar: `connect()` falla.
      this.#fallarSaludo(error);
    }
  }

  /** El saludo no se pudo completar: `connect()` falla con ese error. */
  #fallarSaludo(error: unknown): void {
    const conectando = this.#conectando;
    if (conectando === null) return;
    this.#conectando = null;
    this.#conexion = null;
    conectando.rechaza(error);
  }

  /** La firma del reto: Ed25519 de `"popdata-auth-v1" || nonce || id`. */
  #firmar(nonce: string): string {
    const bytesNonce = deBase64Estandar(nonce);
    const bytesId = bytesDeId(this.#personId);
    const mensaje = new Uint8Array(CONTEXTO_AUTH.length + bytesNonce.length + bytesId.length);
    mensaje.set(CONTEXTO_AUTH, 0);
    mensaje.set(bytesNonce, CONTEXTO_AUTH.length);
    mensaje.set(bytesId, CONTEXTO_AUTH.length + bytesNonce.length);
    return aBase64Estandar(ed25519.sign(mensaje, this.#signingKey));
  }

  /**
   * Un error del servidor. Si hay alguien esperando, el error es para él; si no
   * hay nadie, se guarda (lo lanza la siguiente operación que espere algo) y
   * sale como aviso.
   */
  #errorDelServidor(code: string, mensaje: string): void {
    const error = new PopdataError(code, mensaje === "" ? undefined : mensaje);
    // Si el saludo está en curso, el error es para `connect()`.
    const conectando = this.#conectando;
    if (conectando !== null) {
      this.#conectando = null;
      this.#conexion = null;
      // El servidor ha dicho que no (por ejemplo, que falta la invitación):
      // reintentar no serviría de nada.
      this.#saludoFallido = true;
      conectando.rechaza(error);
      return;
    }
    // Si hay una operación esperando su respuesta, el error es para ella.
    if (this.#fallarEnVuelo(error)) return;
    // Si no hay nadie esperando, el error no se pierde: lo guarda el cliente y
    // sale como aviso de cierre.
    this.#errorGuardado = error;
    this.#evento({ type: "closed", code, reason: mensaje });
  }

  /**
   * Lanza el error del servidor que se quedó sin dueño: la siguiente
   * operación que espere algo lo recibe, así no se pierde.
   */
  #revisarErrorGuardado(): void {
    const error = this.#errorGuardado;
    if (error === null) return;
    this.#errorGuardado = null;
    throw error;
  }

  /**
   * La conexión se ha cerrado.
   *
   * El `ws` es el socket que se está cerrando: si no es el actual, es el de
   * una conexión anterior (su aviso llega tarde, en otra tarea) y no toca nada,
   * para no romper la conexión que hay ahora.
   */
  #cerrado(ws: WebSocket, code: number, motivo: string): void {
    if (ws !== this.#ws) return;
    this.#ws = null;
    this.#conectado = false;
    const error = new PopdataError("closed");
    // Si el saludo no se completó, `connect()` falla.
    const conectando = this.#conectando;
    if (conectando !== null) {
      this.#conectando = null;
      this.#conexion = null;
      conectando.rechaza(error);
    }
    // Las operaciones que esperaban una respuesta se quedan sin ella.
    this.#rechazarPendientes(error);
    // El aviso de cierre.
    this.#evento({ type: "closed", code: String(code), reason: motivo });
    // Y, si no se pidió cerrar y el servidor no rechazó el saludo, se vuelve a
    // conectar solo.
    if (!this.#terminado && this.#reconecta && !this.#saludoFallido) {
      void this.#reconectar();
    }
  }

  /** Vuelve a conectar solo, con una espera que va creciendo. */
  async #reconectar(): Promise<void> {
    // Solo hay una reconexión a la vez: si ya hay una, esta no hace nada.
    if (this.#reconectando) return;
    this.#reconectando = true;
    try {
      while (!this.#terminado && !this.#saludoFallido) {
        this.#intento += 1;
        const retardo = Math.min(
          this.#esperaInicial * 2 ** (this.#intento - 1),
          this.#esperaMaxima,
        );
        // El reloj inyectado dice cuándo se hace el intento: la espera se cuenta
        // desde que se cayó la conexión.
        const objetivo = this.#now() + retardo;
        await this.#sleep(Math.max(0, objetivo - this.#now()));
        if (this.#terminado || this.#saludoFallido) return;
        try {
          await this.connect();
          // Ya estamos dentro: no hace falta reintentar más. La espera vuelve a
          // empezar desde cero, así que la próxima caída espera lo mismo que la
          // primera (el backoff solo crece mientras la conexión **no** sale).
          this.#intento = 0;
          return;
        } catch {
          // El saludo no se completó: se vuelve a intentarlo con más espera.
        }
      }
    } finally {
      this.#reconectando = false;
    }
  }

  /** Un aviso del servidor. */
  #evento(evento: PopdataEvent): void {
    const resuelve = this.#resolvers.shift();
    if (resuelve !== undefined) {
      resuelve(evento);
      return;
    }
    // Nadie escuchando: el aviso se queda en la cola hasta que alguien lo oiga.
    this.#cola.push(evento);
  }

  /** Los avisos, uno a uno. */
  async *#avisos(): AsyncGenerator<PopdataEvent> {
    while (true) {
      const evento = await this.#siguienteAviso();
      if (evento === null) return;
      yield evento;
    }
  }

  /** El siguiente aviso, o `null` si el cliente está cerrado y no queda ninguno. */
  #siguienteAviso(): Promise<PopdataEvent | null> {
    const evento = this.#cola.shift();
    if (evento !== undefined) return Promise.resolve(evento);
    if (this.#terminado) return Promise.resolve(null);
    return new Promise<PopdataEvent | null>((resuelve) => {
      this.#resolvers.push(resuelve);
    });
  }
}

/** Crea un cliente de popdata-server. */
export function createPopdataClient(options: PopdataOptions): PopdataClient {
  return new Cliente(options);
}

/** La clave pública de la persona en base64 estándar (la que pide el protocolo). */
function clavePublica(publica: string): Uint8Array {
  const bytes = deBase64Url(publica);
  if (bytes.length !== CLAVE) throw new Error("la clave no vale");
  return bytes;
}

/** Los 16 bytes del id de persona (el UUID sin guiones). */
function bytesDeId(id: string): Uint8Array {
  const limpio = id.replace(/-/g, "");
  if (!/^[0-9a-f]{32}$/i.test(limpio)) throw new Error("el id no vale");
  const bytes = new Uint8Array(ID);
  for (let i = 0; i < ID; i++) {
    bytes[i] = parseInt(limpio.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

/** Los bytes en base64 estándar (que es lo que habla el protocolo). */
function aBase64Estandar(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario);
}

/** Los bytes de un texto en base64 estándar. Lanza si el texto no vale. */
function deBase64Estandar(texto: string): Uint8Array {
  if (texto.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(texto)) {
    throw new Error("no es base64");
  }
  const binario = atob(texto);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

/** Los bytes de un texto en base64url (el de nuestros códigos). */
function deBase64Url(texto: string): Uint8Array {
  if (texto.length === 0 || texto.length % 4 === 1) throw new Error("no es base64url");
  if (!/^[A-Za-z0-9_-]+$/.test(texto)) throw new Error("no es base64url");
  const conRelleno = texto.replace(/-/g, "+").replace(/_/g, "/");
  const relleno = (4 - (conRelleno.length % 4)) % 4;
  const binario = atob(conRelleno + "=".repeat(relleno));
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

/** Un campo de un texto JSON: solo si es una cadena. */
function campo(datos: unknown, nombre: string): string | undefined {
  if (typeof datos !== "object" || datos === null) return undefined;
  const valor: unknown = Reflect.get(datos, nombre);
  return typeof valor === "string" ? valor : undefined;
}

/** Un campo de un texto JSON: solo si es un número. */
function numero(datos: unknown, nombre: string): number | undefined {
  if (typeof datos !== "object" || datos === null) return undefined;
  const valor: unknown = Reflect.get(datos, nombre);
  return typeof valor === "number" ? valor : undefined;
}

/** Un campo de un texto JSON: solo si es un sí o un no. */
function booleano(datos: unknown, nombre: string): boolean {
  if (typeof datos !== "object" || datos === null) return false;
  const valor: unknown = Reflect.get(datos, nombre);
  return valor === true;
}

/** Un campo de un texto JSON: solo si es una lista de cadenas. */
function lista(datos: unknown, nombre: string): string[] {
  if (typeof datos !== "object" || datos === null) return [];
  const valor: unknown = Reflect.get(datos, nombre);
  if (!Array.isArray(valor)) return [];
  const salida: string[] = [];
  for (const elemento of valor) {
    if (typeof elemento === "string") salida.push(elemento);
  }
  return salida;
}

/** Las popdatas de un `mail`: las que el servidor tiene pendientes. */
function itemsDeMail(datos: unknown): MailItem[] {
  if (typeof datos !== "object" || datos === null) return [];
  const valor: unknown = Reflect.get(datos, "items");
  if (!Array.isArray(valor)) return [];
  const items: MailItem[] = [];
  for (const bruto of valor) {
    const id = campo(bruto, "id");
    const blob = campo(bruto, "blob");
    if (id === undefined || blob === undefined) continue;
    items.push({ id, blob, at: numero(bruto, "at") ?? 0 });
  }
  return items;
}
