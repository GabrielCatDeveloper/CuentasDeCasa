import { assert, assertEquals, assertRejects } from "@std/assert";
import { ed25519 } from "@noble/curves/ed25519.js";
import {
  createDeviceId,
  createPerson,
  createPopdataClient,
  type Person,
  PopdataError,
} from "../mod.ts";

/** El contexto que se firma en el saludo: el mismo que usa el servidor. */
const CONTEXTO = new TextEncoder().encode("popdata-auth-v1");

/**
 * Un WebSocket falso: guarda lo que le mandan y deja contestar.
 *
 * Tiene los miembros que el `WebSocket` de verdad tiene (así se puede inyectar
 * sin trucos) pero no hace nada de verdad: no hay red.
 */
class WebSocketFalso extends EventTarget {
  readonly enviados: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: ((e: { code: number; reason: string }) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  binaryType: BinaryType = "blob";
  readonly bufferedAmount = 0;
  readonly extensions = "";
  readonly protocol = "";
  readonly readyState = 1;
  readonly CONNECTING = 0;
  readonly OPEN = 1;
  readonly CLOSING = 2;
  readonly CLOSED = 3;

  constructor(readonly url: string) {
    super();
  }

  send(data: string): void {
    this.enviados.push(data);
  }

  close(): void {
    this.onclose?.({ code: 1000, reason: "cerrado" });
  }

  /** El servidor contesta. */
  contesta(mensaje: unknown): void {
    this.onmessage?.({ data: JSON.stringify(mensaje) });
  }
}

/**
 * Un WebSocket falso que avisa de su cierre en otra tarea, como el de verdad
 * (en el navegador y en Deno el `onclose` llega después del `close()`).
 */
class WebSocketTardio extends WebSocketFalso {
  override close(): void {
    setTimeout(() => this.onclose?.({ code: 1000, reason: "cerrado" }), 0);
  }
}

/** Un reto de 32 bytes, como el que manda el servidor. */
const NONCE = aBase64Estandar(new Uint8Array(32).map((_, i) => i));

Deno.test("el cliente saluda y queda listo", async () => {
  const persona = createPerson();
  const dispositivo = createDeviceId();
  const sockets: WebSocketFalso[] = [];
  const cliente = createPopdataClient({
    url: "ws://servidor/ws",
    personId: persona.personId,
    signingKey: persona.signingKey,
    signingPublicKey: persona.signingPublicKey,
    deviceId: dispositivo,
    webSocketFactory: (url) => {
      const socket = new WebSocketFalso(url);
      sockets.push(socket);
      return socket;
    },
  });

  // El saludo sale en cuanto se abre el socket.
  const conexion = cliente.connect();
  const socket = sockets[0];
  assertEquals(socket.url, "ws://servidor/ws");
  assertEquals(socket.enviados.length, 1);
  const saludo = JSON.parse(socket.enviados[0]);
  assertEquals(saludo.t, "hello");
  assertEquals(saludo.id, persona.personId);
  assertEquals(saludo.device, dispositivo);
  // La clave pública va en base64 estándar (la del protocolo), no en base64url.
  assertEquals(saludo.pk, aBase64Estandar(deBase64Url(persona.signingPublicKey)));
  assert(!saludo.pk.includes("-"));
  assert(!saludo.pk.includes("_"));
  assertEquals(deBase64Estandar(saludo.pk).length, 32);
  // Sin invitación no se manda invitación.
  assertEquals("invite" in saludo, false);

  // El reto del servidor se contesta con la firma de `"popdata-auth-v1" ||
  // nonce || id`, con el id en sus 16 bytes.
  socket.contesta({ t: "challenge", nonce: NONCE });
  assertEquals(socket.enviados.length, 2);
  const auth = JSON.parse(socket.enviados[1]);
  assertEquals(auth.t, "auth");
  assertEquals(deBase64Estandar(auth.sig).length, 64);
  assert(firmaDelSaludo(persona, NONCE, auth.sig));

  // Y el `ready` deja el cliente listo.
  socket.contesta({
    t: "ready",
    session: "s1",
    app: "cuentasdecasa",
    device: dispositivo,
    pending: 0,
    ice: [],
  });
  await conexion;

  // Con invitación, el primer saludo la lleva; al volver a conectar, no.
  const conInvitacion = createPerson();
  const sockets2: WebSocketFalso[] = [];
  const cliente2 = createPopdataClient({
    url: "ws://servidor/ws",
    personId: conInvitacion.personId,
    signingKey: conInvitacion.signingKey,
    signingPublicKey: conInvitacion.signingPublicKey,
    deviceId: createDeviceId(),
    invite: "la-invitacion",
    webSocketFactory: (url) => {
      const socket = new WebSocketFalso(url);
      sockets2.push(socket);
      return socket;
    },
  });
  const conexion2 = cliente2.connect();
  const primero = JSON.parse(sockets2[0].enviados[0]);
  assertEquals(primero.invite, "la-invitacion");
  sockets2[0].contesta({ t: "challenge", nonce: NONCE });
  sockets2[0].contesta({
    t: "ready",
    session: "s2",
    app: "cuentasdecasa",
    device: "dispositivo",
    pending: 0,
    ice: [],
  });
  await conexion2;

  // El mismo cliente, al volver a conectar, ya no manda la invitación: el id
  // ya está registrado en el servidor.
  await cliente2.close();
  const conexion3 = cliente2.connect();
  const segundo = JSON.parse(sockets2[1].enviados[0]);
  assertEquals(segundo.t, "hello");
  assertEquals("invite" in segundo, false);
  sockets2[1].contesta({ t: "challenge", nonce: NONCE });
  sockets2[1].contesta({
    t: "ready",
    session: "s3",
    app: "cuentasdecasa",
    device: "otro",
    pending: 0,
    ice: [],
  });
  await conexion3;
});

Deno.test("un error del servidor sale como PopdataError", async () => {
  const persona = createPerson();
  const sockets: WebSocketFalso[] = [];
  const cliente = createPopdataClient({
    url: "ws://servidor/ws",
    personId: persona.personId,
    signingKey: persona.signingKey,
    signingPublicKey: persona.signingPublicKey,
    deviceId: createDeviceId(),
    webSocketFactory: (url) => {
      const socket = new WebSocketFalso(url);
      sockets.push(socket);
      return socket;
    },
  });

  // Un error en vez del `ready`: `connect()` falla con ese error.
  const conexion = cliente.connect();
  const socket = sockets[0];
  socket.contesta({ t: "challenge", nonce: NONCE });
  socket.contesta({ t: "error", code: "offline", message: "no está conectado" });
  const error = await assertRejects(() => conexion, PopdataError);
  assertEquals(error.code, "offline");
  assertEquals(error.message, "no está conectado");

  // Y un error que llega después de conectar no se pierde: lo lanza la
  // siguiente operación que espera algo.
  const sockets2: WebSocketFalso[] = [];
  const cliente2 = createPopdataClient({
    url: "ws://servidor/ws",
    personId: persona.personId,
    signingKey: persona.signingKey,
    signingPublicKey: persona.signingPublicKey,
    deviceId: createDeviceId(),
    webSocketFactory: (url) => {
      const nuevo = new WebSocketFalso(url);
      sockets2.push(nuevo);
      return nuevo;
    },
  });
  const conexion2 = cliente2.connect();
  const socket2 = sockets2[0];
  socket2.contesta({ t: "challenge", nonce: NONCE });
  socket2.contesta({
    t: "ready",
    session: "s1",
    app: "cuentasdecasa",
    device: "dispositivo",
    pending: 0,
    ice: [],
  });
  await conexion2;

  // El protocolo no contesta a una señal que va bien: el `signal` se resuelve
  // en cuanto el mensaje sale.
  await cliente2.signal("persona-que-no-esta", { oferta: "datos" });
  assertEquals(
    socket2.enviados[2],
    '{"t":"signal","to":"persona-que-no-esta","data":{"oferta":"datos"}}',
  );
  // Y el error que llega después lo lanza la siguiente operación que espera.
  socket2.contesta({ t: "error", code: "offline", message: "no está conectado" });
  const error2 = await assertRejects(() => cliente2.fetch(), PopdataError);
  assertEquals(error2.code, "offline");
  assertEquals(error2.message, "no está conectado");
});

Deno.test("sin invitacion el servidor dice invite_required", async () => {
  const persona = createPerson();
  const sockets: WebSocketFalso[] = [];
  const cliente = createPopdataClient({
    url: "ws://servidor/ws",
    personId: persona.personId,
    signingKey: persona.signingKey,
    signingPublicKey: persona.signingPublicKey,
    deviceId: createDeviceId(),
    webSocketFactory: (url) => {
      const socket = new WebSocketFalso(url);
      sockets.push(socket);
      return socket;
    },
  });

  const conexion = cliente.connect();
  const socket = sockets[0];
  // Sin invitación, el saludo no la lleva.
  assertEquals("invite" in JSON.parse(socket.enviados[0]), false);
  socket.contesta({ t: "challenge", nonce: NONCE });
  socket.contesta({
    t: "error",
    code: "invite_required",
    message: "hace falta una invitación",
  });
  const error = await assertRejects(() => conexion, PopdataError);
  assertEquals(error.code, "invite_required");
  assertEquals(error.message, "hace falta una invitación");
});

Deno.test("cada operacion manda su mensaje y espera su respuesta", async () => {
  const persona = createPerson();
  const sockets: WebSocketFalso[] = [];
  const cliente = createPopdataClient({
    url: "ws://servidor/ws",
    personId: persona.personId,
    signingKey: persona.signingKey,
    signingPublicKey: persona.signingPublicKey,
    deviceId: createDeviceId(),
    webSocketFactory: (url) => {
      const socket = new WebSocketFalso(url);
      sockets.push(socket);
      return socket;
    },
  });
  const conexion = cliente.connect();
  const socket = sockets[0];
  socket.contesta({ t: "challenge", nonce: NONCE });
  socket.contesta({
    t: "ready",
    session: "s1",
    app: "cuentasdecasa",
    device: "dispositivo",
    pending: 0,
    ice: [],
  });
  await conexion;

  // Un `put` espera al `stored`.
  const guardado = cliente.put(["persona-1", "persona-2"], "YmxvYg==");
  assertEquals(socket.enviados[2], '{"t":"put","to":["persona-1","persona-2"],"blob":"YmxvYg=="}');
  socket.contesta({ t: "stored", id: "popdata-1", expires: 1765000000 });
  assertEquals(await guardado, { id: "popdata-1", expires: 1765000000 });

  // Un `fetch` espera al `mail`.
  const buzon = cliente.fetch();
  assertEquals(socket.enviados[3], '{"t":"fetch"}');
  socket.contesta({
    t: "mail",
    items: [{ id: "popdata-1", blob: "YmxvYg==", at: 1764400000 }],
    more: true,
  });
  assertEquals(await buzon, {
    items: [{ id: "popdata-1", blob: "YmxvYg==", at: 1764400000 }],
    more: true,
  });

  // Un `ack` no tiene respuesta: se resuelve en cuanto sale.
  await cliente.ack(["popdata-1"]);
  assertEquals(socket.enviados[4], '{"t":"ack","ids":["popdata-1"]}');

  // Un `turn` espera a las credenciales.
  const turn = cliente.turn();
  assertEquals(socket.enviados[5], '{"t":"turn"}');
  socket.contesta({
    t: "turn",
    urls: ["turn:servidor:3478"],
    username: "1234:sesion",
    credential: "secreto",
    ttl: 3600,
  });
  assertEquals(await turn, {
    urls: ["turn:servidor:3478"],
    username: "1234:sesion",
    credential: "secreto",
    ttl: 3600,
  });

  // Un `ping` espera al `pong`.
  const ping = cliente.ping();
  assertEquals(socket.enviados[6], '{"t":"ping"}');
  socket.contesta({ t: "pong" });
  await ping;
});

Deno.test("los avisos del servidor no se pierden", async () => {
  const persona = createPerson();
  const sockets: WebSocketFalso[] = [];
  const cliente = createPopdataClient({
    url: "ws://servidor/ws",
    personId: persona.personId,
    signingKey: persona.signingKey,
    signingPublicKey: persona.signingPublicKey,
    deviceId: createDeviceId(),
    webSocketFactory: (url) => {
      const socket = new WebSocketFalso(url);
      sockets.push(socket);
      return socket;
    },
  });
  const conexion = cliente.connect();
  const socket = sockets[0];
  socket.contesta({ t: "challenge", nonce: NONCE });
  socket.contesta({
    t: "ready",
    session: "s1",
    app: "cuentasdecasa",
    device: "dispositivo",
    pending: 3,
    ice: ["stun:uno"],
  });
  await conexion;

  // El aviso que llega antes de que nadie escuche se queda en la cola.
  socket.contesta({ t: "mail_available" });
  const avisos = cliente.events()[Symbol.asyncIterator]();
  // Lo primero que sale es el `ready` (que también es un aviso) y detrás el
  // `mail_available`, que llegó sin que nadie lo estuviera escuchando.
  const primero = await avisos.next();
  assertEquals(primero.value, {
    type: "ready",
    session: "s1",
    app: "cuentasdecasa",
    device: "dispositivo",
    pending: 3,
    ice: ["stun:uno"],
  });
  const segundo = await avisos.next();
  assertEquals(segundo.value, { type: "mail_available" });

  // Y los que llegan después también.
  socket.contesta({
    t: "signal",
    from: "persona-2",
    session: "s9",
    data: { oferta: "datos" },
  });
  const tercero = await avisos.next();
  assertEquals(tercero.value, {
    type: "signal",
    from: "persona-2",
    session: "s9",
    data: { oferta: "datos" },
  });

  // Al cerrar la conexión sale el aviso de cierre.
  await cliente.close();
  const cuarto = await avisos.next();
  assertEquals(cuarto.value, { type: "closed", code: "1000", reason: "cerrado" });
});

Deno.test("el cliente reconecta solo con espera creciente", async () => {
  const persona = createPerson();
  const sockets: WebSocketFalso[] = [];
  const esperas: number[] = [];
  const cliente = createPopdataClient({
    url: "ws://servidor/ws",
    personId: persona.personId,
    signingKey: persona.signingKey,
    signingPublicKey: persona.signingPublicKey,
    deviceId: createDeviceId(),
    invite: "la-invitacion",
    now: () => 1700000000000,
    sleep: (ms) => {
      esperas.push(ms);
      return Promise.resolve();
    },
    webSocketFactory: (url) => {
      const socket = new WebSocketFalso(url);
      sockets.push(socket);
      return socket;
    },
  });
  const conexion = cliente.connect();
  const socket = sockets[0];
  socket.contesta({ t: "challenge", nonce: NONCE });
  socket.contesta({
    t: "ready",
    session: "s1",
    app: "cuentasdecasa",
    device: "dispositivo",
    pending: 0,
    ice: [],
  });
  await conexion;

  // Se cae la conexión: el cliente vuelve a conectar solo, esperando 1000 ms.
  socket.close();
  await esperaHasta(() => sockets.length === 2);
  assertEquals(esperas, [1000]);
  // Y al reconectar no vuelve a mandar la invitación.
  assertEquals("invite" in JSON.parse(sockets[1].enviados[0]), false);

  // La reconexión se completa: el socket nuevo saluda y queda listo.
  sockets[1].contesta({ t: "challenge", nonce: NONCE });
  sockets[1].contesta({
    t: "ready",
    session: "s2",
    app: "cuentasdecasa",
    device: "dispositivo",
    pending: 0,
    ice: [],
  });
  await dejaCorrer();

  // Si se vuelve a caer, la espera **vuelve a empezar**: como la reconexión
  // anterior tuvo éxito, no espera el doble.
  sockets[1].close();
  await esperaHasta(() => sockets.length === 3);
  assertEquals(esperas, [1000, 1000]);
});

Deno.test("la espera creciente llega al tope y no lo pasa", async () => {
  const persona = createPerson();
  const sockets: WebSocketFalso[] = [];
  const esperas: number[] = [];
  const cliente = createPopdataClient({
    url: "ws://servidor/ws",
    personId: persona.personId,
    signingKey: persona.signingKey,
    signingPublicKey: persona.signingPublicKey,
    deviceId: createDeviceId(),
    now: () => 1700000000000,
    reconnectDelay: 1000,
    reconnectMaxDelay: 4000,
    sleep: (ms) => {
      esperas.push(ms);
      return Promise.resolve();
    },
    webSocketFactory: (url) => {
      const socket = new WebSocketFalso(url);
      sockets.push(socket);
      return socket;
    },
  });
  const conexion = cliente.connect();
  sockets[0].contesta({ t: "challenge", nonce: NONCE });
  sockets[0].contesta({
    t: "ready",
    session: "s1",
    app: "cuentasdecasa",
    device: "dispositivo",
    pending: 0,
    ice: [],
  });
  await conexion;

  // Cada intento de reconexión se queda a medias (el socket se cae antes de
  // saludar): la espera dobla hasta el tope y ahí se queda.
  sockets[0].close();
  await esperaHasta(() => sockets.length === 2);
  assertEquals(esperas, [1000]);

  sockets[1].close();
  await esperaHasta(() => sockets.length === 3);
  assertEquals(esperas, [1000, 2000]);

  sockets[2].close();
  await esperaHasta(() => sockets.length === 4);
  assertEquals(esperas, [1000, 2000, 4000]);

  sockets[3].close();
  await esperaHasta(() => sockets.length === 5);
  assertEquals(esperas, [1000, 2000, 4000, 4000]);

  sockets[4].close();
  await esperaHasta(() => sockets.length === 6);
  assertEquals(esperas, [1000, 2000, 4000, 4000, 4000]);
});

Deno.test("sin reconexion el cliente no vuelve a conectar solo", async () => {
  const persona = createPerson();
  const sockets: WebSocketFalso[] = [];
  const esperas: number[] = [];
  const cliente = createPopdataClient({
    url: "ws://servidor/ws",
    personId: persona.personId,
    signingKey: persona.signingKey,
    signingPublicKey: persona.signingPublicKey,
    deviceId: createDeviceId(),
    reconnect: false,
    now: () => 1700000000000,
    sleep: (ms) => {
      esperas.push(ms);
      return Promise.resolve();
    },
    webSocketFactory: (url) => {
      const socket = new WebSocketFalso(url);
      sockets.push(socket);
      return socket;
    },
  });
  const conexion = cliente.connect();
  sockets[0].contesta({ t: "challenge", nonce: NONCE });
  sockets[0].contesta({
    t: "ready",
    session: "s1",
    app: "cuentasdecasa",
    device: "dispositivo",
    pending: 0,
    ice: [],
  });
  await conexion;

  // Se cae la conexión: con `reconnect: false` el cliente no vuelve a conectar.
  sockets[0].close();
  await dejaCorrer();
  assertEquals(sockets.length, 1);
  assertEquals(esperas, []);
});

Deno.test("un saludo rechazado no entra en bucle de reconexion", async () => {
  const persona = createPerson();
  const sockets: WebSocketFalso[] = [];
  const esperas: number[] = [];
  const cliente = createPopdataClient({
    url: "ws://servidor/ws",
    personId: persona.personId,
    signingKey: persona.signingKey,
    signingPublicKey: persona.signingPublicKey,
    deviceId: createDeviceId(),
    now: () => 1700000000000,
    sleep: (ms) => {
      esperas.push(ms);
      return Promise.resolve();
    },
    webSocketFactory: (url) => {
      const socket = new WebSocketFalso(url);
      sockets.push(socket);
      return socket;
    },
  });
  const conexion = cliente.connect();
  sockets[0].contesta({ t: "challenge", nonce: NONCE });
  sockets[0].contesta({
    t: "error",
    code: "invite_required",
    message: "hace falta una invitación",
  });
  const error = await assertRejects(() => conexion, PopdataError);
  assertEquals(error.code, "invite_required");

  // El servidor cierra la conexión tras el error: reintentar el saludo sería
  // inútil (mismo error), así que el cliente no entra en un bucle.
  sockets[0].close();
  await dejaCorrer();
  assertEquals(sockets.length, 1);
  assertEquals(esperas, []);
});

Deno.test("despues de cerrar se puede volver a conectar", async () => {
  const persona = createPerson();
  const dispositivo = createDeviceId();
  const sockets: WebSocketTardio[] = [];
  const cliente = createPopdataClient({
    url: "ws://servidor/ws",
    personId: persona.personId,
    signingKey: persona.signingKey,
    signingPublicKey: persona.signingPublicKey,
    deviceId: dispositivo,
    invite: "la-invitacion",
    webSocketFactory: (url) => {
      const socket = new WebSocketTardio(url);
      sockets.push(socket);
      return socket;
    },
  });
  const conexion = cliente.connect();
  sockets[0].contesta({ t: "challenge", nonce: NONCE });
  sockets[0].contesta({
    t: "ready",
    session: "s1",
    app: "cuentasdecasa",
    device: dispositivo,
    pending: 0,
    ice: [],
  });
  await conexion;

  // El socket avisa de su cierre en otra tarea: al cerrar, el cliente ya está
  // desconectado aunque el aviso todavía no haya llegado.
  await cliente.close();
  const conexion2 = cliente.connect();
  assertEquals(sockets.length, 2);
  const saludo = JSON.parse(sockets[1].enviados[0]);
  assertEquals(saludo.t, "hello");
  assertEquals(saludo.id, persona.personId);
  assertEquals(saludo.device, dispositivo);
  // La invitación ya se gastó en la primera conexión.
  assertEquals("invite" in saludo, false);

  // Cuando llega el aviso de cierre del socket viejo, no rompe la conexión
  // nueva: el saludo sigue y la conexión se completa.
  await esperaTarea();
  sockets[1].contesta({ t: "challenge", nonce: NONCE });
  sockets[1].contesta({
    t: "ready",
    session: "s2",
    app: "cuentasdecasa",
    device: dispositivo,
    pending: 0,
    ice: [],
  });
  await conexion2;
});

Deno.test("las operaciones que esperan respuesta se encolan", async () => {
  const persona = createPerson();
  const sockets: WebSocketFalso[] = [];
  const cliente = createPopdataClient({
    url: "ws://servidor/ws",
    personId: persona.personId,
    signingKey: persona.signingKey,
    signingPublicKey: persona.signingPublicKey,
    deviceId: createDeviceId(),
    webSocketFactory: (url) => {
      const socket = new WebSocketFalso(url);
      sockets.push(socket);
      return socket;
    },
  });
  const conexion = cliente.connect();
  const socket = sockets[0];
  socket.contesta({ t: "challenge", nonce: NONCE });
  socket.contesta({
    t: "ready",
    session: "s1",
    app: "cuentasdecasa",
    device: "dispositivo",
    pending: 0,
    ice: [],
  });
  await conexion;

  // El protocolo no lleva id de petición: dos `fetch` a la vez no pueden
  // esperar los dos. El segundo se queda en la cola hasta que el primero
  // acaba (así ninguna promesa se queda colgada).
  const primero = cliente.fetch();
  const segundo = cliente.fetch();
  assertEquals(socket.enviados.length, 3);
  assertEquals(socket.enviados[2], '{"t":"fetch"}');

  // El servidor contesta al primero: se resuelve con su buzón.
  socket.contesta({
    t: "mail",
    items: [{ id: "popdata-1", blob: "YmxvYg==", at: 1764400000 }],
    more: false,
  });
  assert(await resuelveEn(primero), "el primer fetch se quedó colgado");
  assertEquals(await primero, {
    items: [{ id: "popdata-1", blob: "YmxvYg==", at: 1764400000 }],
    more: false,
  });

  // Y ahora sale el segundo, que espera su propia respuesta.
  assertEquals(socket.enviados.length, 4);
  assertEquals(socket.enviados[3], '{"t":"fetch"}');
  socket.contesta({
    t: "mail",
    items: [{ id: "popdata-2", blob: "YmxvYg==", at: 1764400100 }],
    more: true,
  });
  assert(await resuelveEn(segundo), "el segundo fetch se quedó colgado");
  assertEquals(await segundo, {
    items: [{ id: "popdata-2", blob: "YmxvYg==", at: 1764400100 }],
    more: true,
  });

  // Lo mismo con un `put`, un `ping` y un `turn`: solo sale el `put` y los
  // otros dos esperan su turno, en el orden en que se pidieron.
  const guardado = cliente.put(["persona-1"], "YmxvYg==");
  const latido = cliente.ping();
  const credenciales = cliente.turn();
  assertEquals(socket.enviados.length, 5);
  assertEquals(socket.enviados[4], '{"t":"put","to":["persona-1"],"blob":"YmxvYg=="}');

  // Contesta el `put`: sale el `ping`.
  socket.contesta({ t: "stored", id: "popdata-3", expires: 1765000000 });
  assert(await resuelveEn(guardado), "el put se quedó colgado");
  assertEquals(await guardado, { id: "popdata-3", expires: 1765000000 });
  assertEquals(socket.enviados.length, 6);
  assertEquals(socket.enviados[5], '{"t":"ping"}');

  // Contesta el `ping`: sale el `turn`.
  socket.contesta({ t: "pong" });
  assert(await resuelveEn(latido), "el ping se quedó colgado");
  assertEquals(socket.enviados.length, 7);
  assertEquals(socket.enviados[6], '{"t":"turn"}');

  // Y el `turn` espera sus credenciales.
  socket.contesta({
    t: "turn",
    urls: ["turn:servidor:3478"],
    username: "1234:sesion",
    credential: "secreto",
    ttl: 3600,
  });
  assert(await resuelveEn(credenciales), "el turn se quedó colgado");
  assertEquals(await credenciales, {
    urls: ["turn:servidor:3478"],
    username: "1234:sesion",
    credential: "secreto",
    ttl: 3600,
  });
});

Deno.test("un error del servidor rompe la operación que espera", async () => {
  const persona = createPerson();
  const sockets: WebSocketFalso[] = [];
  const cliente = createPopdataClient({
    url: "ws://servidor/ws",
    personId: persona.personId,
    signingKey: persona.signingKey,
    signingPublicKey: persona.signingPublicKey,
    deviceId: createDeviceId(),
    webSocketFactory: (url) => {
      const socket = new WebSocketFalso(url);
      sockets.push(socket);
      return socket;
    },
  });
  const conexion = cliente.connect();
  const socket = sockets[0];
  socket.contesta({ t: "challenge", nonce: NONCE });
  socket.contesta({
    t: "ready",
    session: "s1",
    app: "cuentasdecasa",
    device: "dispositivo",
    pending: 0,
    ice: [],
  });
  await conexion;

  // Un `put` que el servidor rechaza: la promesa no se queda colgada.
  const guardado = cliente.put(["persona-1"], "YmxvYg==");
  socket.contesta({
    t: "error",
    code: "not_encrypted",
    message: "la popdata no viene cifrada",
  });
  const error = await assertRejects(() => guardado, PopdataError);
  assertEquals(error.code, "not_encrypted");
  assertEquals(error.message, "la popdata no viene cifrada");

  // Y el cliente sigue: la operación siguiente sale con normalidad.
  const buzon = cliente.fetch();
  assertEquals(socket.enviados[3], '{"t":"fetch"}');
  socket.contesta({ t: "mail", items: [], more: false });
  assertEquals(await buzon, { items: [], more: false });
});

/** Deja correr las tareas pendientes (la reconexión esperando). */
async function dejaCorrer(): Promise<void> {
  for (let i = 0; i < 100; i++) await Promise.resolve();
}

/** Espera a que pasen las tareas (los temporizadores). */
function esperaTarea(): Promise<void> {
  return new Promise((resuelve) => setTimeout(resuelve, 0));
}

/** Espera a que se cumpla la condición (aquí solo hay microtareas). */
async function esperaHasta(condicion: () => boolean): Promise<void> {
  for (let i = 0; i < 500; i++) {
    if (condicion()) return;
    await Promise.resolve();
  }
  throw new Error("la condición no se cumplió");
}

/**
 * Espera a una promesa, pero no más de un plazo.
 *
 * Devuelve `false` si la promesa se quedó colgada: así el test se pone en rojo
 * en vez de quedarse esperando para siempre.
 */
async function resuelveEn(promesa: Promise<unknown>, ms = 500): Promise<boolean> {
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  const plazo = new Promise<boolean>((resuelve) => {
    temporizador = setTimeout(() => resuelve(false), ms);
  });
  try {
    return await Promise.race([promesa.then(() => true), plazo]);
  } finally {
    clearTimeout(temporizador);
  }
}

/** Si la firma es la de `"popdata-auth-v1" || nonce || id`, con el id en 16 bytes. */
function firmaDelSaludo(persona: Person, nonce: string, sig: string): boolean {
  const bytesNonce = deBase64Estandar(nonce);
  const bytesId = bytesDeUuid(persona.personId);
  const mensaje = new Uint8Array(CONTEXTO.length + bytesNonce.length + bytesId.length);
  mensaje.set(CONTEXTO, 0);
  mensaje.set(bytesNonce, CONTEXTO.length);
  mensaje.set(bytesId, CONTEXTO.length + bytesNonce.length);
  return ed25519.verify(
    deBase64Estandar(sig),
    mensaje,
    ed25519.getPublicKey(persona.signingKey),
  );
}

/** Los 16 bytes de un UUID (el mismo sin guiones). */
function bytesDeUuid(uuid: string): Uint8Array {
  const limpio = uuid.replace(/-/g, "");
  const bytes = new Uint8Array(16);
  for (let i = 0; i < 16; i++) {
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

/** Los bytes de un texto en base64 estándar. */
function deBase64Estandar(texto: string): Uint8Array {
  const binario = atob(texto);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

/** Los bytes de un texto en base64url (el de nuestros códigos). */
function deBase64Url(texto: string): Uint8Array {
  const conRelleno = texto.replace(/-/g, "+").replace(/_/g, "/");
  const relleno = (4 - (conRelleno.length % 4)) % 4;
  const binario = atob(conRelleno + "=".repeat(relleno));
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}
