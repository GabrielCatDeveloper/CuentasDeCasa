// Los tests del cliente de popdata contra el servidor de verdad (el que levanta
// `make test` en Docker). Cada test crea sus propias personas y sus propias
// invitaciones, así que no dependen del orden ni de los datos de los demás.
import { assert, assertEquals, assertRejects } from "@std/assert";
import {
  createDeviceId,
  createPerson,
  createPopdataClient,
  open,
  type Person,
  type PopdataClient,
  PopdataError,
  randomBytes,
  seal,
} from "../mod.ts";
import { popdataUrl, signInvite } from "./popdata.ts";

/** La URL del servidor de popdata de los tests. */
function url(): string {
  return popdataUrl();
}

/** Un cliente de popdata para una persona, con un `deviceId` nuevo. */
function cliente(
  persona: Person,
  deviceId: string,
  opciones?: { invite?: string },
): PopdataClient {
  return createPopdataClient({
    url: url(),
    personId: persona.personId,
    signingKey: persona.signingKey,
    signingPublicKey: persona.signingPublicKey,
    deviceId,
    invite: opciones?.invite,
  });
}

/**
 * Espera a que pase un tiempo (para que el servidor reparta).
 *
 * Solo se usa en la limpieza de cada test, para que los sockets terminen de
 * cerrarse: ninguna comprobación depende de una espera (las que importan
 * esperan a los avisos del servidor o a las promesas de las operaciones).
 */
function espera(ms: number): Promise<void> {
  return new Promise((resuelve) => setTimeout(resuelve, ms));
}

Deno.test("dos personas se registran con invitacion", async () => {
  const ana = createPerson();
  const bea = createPerson();
  const dispositivoAna = createDeviceId();
  const cAna = cliente(ana, dispositivoAna, { invite: signInvite() });
  const cBea = cliente(bea, createDeviceId(), { invite: signInvite() });

  // Las dos se registran con su invitación: los dos saludos se resuelven.
  await cAna.connect();
  await cBea.connect();

  // Y el `ready` de Ana dice de qué app es y qué dispositivo es este.
  let hayReady = false;
  for await (const evento of cAna.events()) {
    if (evento.type !== "ready") continue;
    hayReady = true;
    assertEquals(evento.app, "cuentasdecasa");
    assertEquals(evento.device, dispositivoAna);
    break;
  }
  assert(hayReady);

  await cAna.close();
  await cBea.close();
  await espera(50);
});

Deno.test("sin invitacion el servidor dice invite_required", async () => {
  // Una persona nueva sin invitación: el servidor no la registra.
  const c = cliente(createPerson(), createDeviceId());
  const error = await assertRejects(() => c.connect(), PopdataError);
  assertEquals(error.code, "invite_required");

  await c.close();
  await espera(50);
});

Deno.test("la misma persona en dos dispositivos", async () => {
  const ana = createPerson();
  const clave = randomBytes(32);
  const aad = new TextEncoder().encode("cdc-v1|house:h1|1");
  const texto = "hola";
  const blob = btoa(String.fromCharCode(...seal(clave, new TextEncoder().encode(texto), aad)));

  // El móvil entra con invitación; el portátil entra sin ella (el id ya está
  // registrado en el servidor, así que la invitación solo hace falta la primera vez).
  const movil = cliente(ana, createDeviceId(), { invite: signInvite() });
  await movil.connect();
  const portatil = cliente(ana, createDeviceId());
  await portatil.connect();

  // Bea deja una popdata para Ana.
  const bea = createPerson();
  const cBea = cliente(bea, createDeviceId(), { invite: signInvite() });
  await cBea.connect();
  await cBea.put([ana.personId], blob);

  // El móvil la recibe y la abre.
  const buzonMovil = await movil.fetch();
  const itemMovil = buzonMovil.items.find((item) => item.blob === blob);
  assert(itemMovil !== undefined);
  const bytesMovil = Uint8Array.from(atob(itemMovil.blob), (c) => c.charCodeAt(0));
  assertEquals(new TextDecoder().decode(open(clave, bytesMovil, aad)), texto);

  // El portátil, que estaba apagado, también la recibe: el buzón le llega a
  // todos sus dispositivos, también a los que se conectan después.
  const buzonPortatil = await portatil.fetch();
  const itemPortatil = buzonPortatil.items.find((item) => item.blob === blob);
  assert(itemPortatil !== undefined);
  const bytesPortatil = Uint8Array.from(atob(itemPortatil.blob), (c) => c.charCodeAt(0));
  assertEquals(new TextDecoder().decode(open(clave, bytesPortatil, aad)), texto);

  // El móvil la confirma; el portátil sigue teniéndola (el servidor no la borra
  // hasta que la tienen todos los dispositivos).
  await movil.ack([itemMovil.id]);
  // El `ping` espera a que el servidor haya procesado el `ack`: el protocolo va
  // en orden por conexión, así que el `pong` llega después.
  await movil.ping();
  // Para el móvil ya no está (él la confirmó)…
  assertEquals((await movil.fetch()).items.length, 0);
  // …pero el portátil sigue teniéndola.
  const despues = await portatil.fetch();
  assert(despues.items.some((item) => item.id === itemMovil.id));

  await movil.close();
  await portatil.close();
  await cBea.close();
  await espera(50);
});

Deno.test("un signal llega", async () => {
  const ana = createPerson();
  const bea = createPerson();
  const cAna = cliente(ana, createDeviceId(), { invite: signInvite() });
  const cBea = cliente(bea, createDeviceId(), { invite: signInvite() });
  await cAna.connect();
  await cBea.connect();

  // Ana manda una señal a Bea, que está conectada.
  const datos = { tipo: "oferta", sdp: "abc" };
  await cAna.signal(bea.personId, datos);

  // Bea la recibe con los mismos datos y con Ana como remitente.
  let haySignal = false;
  for await (const evento of cBea.events()) {
    if (evento.type !== "signal") continue;
    haySignal = true;
    assertEquals(evento.from, ana.personId);
    assertEquals(evento.data, datos);
    break;
  }
  assert(haySignal);

  await cAna.close();
  await cBea.close();
  await espera(50);
});

Deno.test("el buzon entrega y se confirma", async () => {
  const clave = randomBytes(32);
  const aad = new TextEncoder().encode("cdc-v1|house:h1|1");
  const texto = "hola";
  const blob = btoa(String.fromCharCode(...seal(clave, new TextEncoder().encode(texto), aad)));

  const ana = createPerson();
  const bea = createPerson();
  const cAna = cliente(ana, createDeviceId(), { invite: signInvite() });
  const cBea = cliente(bea, createDeviceId(), { invite: signInvite() });

  // Bea se registra y se va: cuando Ana le deja la popdata, no está conectada.
  await cBea.connect();
  await cBea.close();

  // Ana le deja la popdata en el buzón.
  await cAna.connect();
  await cAna.put([bea.personId], blob);

  // Bea entra y pide su buzón: la popdata de Ana está allí.
  await cBea.connect();
  const buzon = await cBea.fetch();
  assertEquals(buzon.items.length, 1);
  assertEquals(buzon.items[0].blob, blob);

  // La abre con la misma clave y el mismo AAD: sale el texto.
  const bytes = Uint8Array.from(atob(buzon.items[0].blob), (c) => c.charCodeAt(0));
  assertEquals(new TextDecoder().decode(open(clave, bytes, aad)), texto);

  // La confirma (después de guardarla) y ya no está.
  await cBea.ack([buzon.items[0].id]);
  // El `ping` espera a que el servidor haya procesado el `ack`.
  await cBea.ping();
  const despues = await cBea.fetch();
  assertEquals(despues.items.length, 0);

  await cAna.close();
  await cBea.close();
  await espera(50);
});

Deno.test("un blob sin cifrar da not_encrypted", async () => {
  const ana = createPerson();
  const bea = createPerson();
  const cAna = cliente(ana, createDeviceId(), { invite: signInvite() });
  const cBea = cliente(bea, createDeviceId(), { invite: signInvite() });
  await cAna.connect();
  await cBea.connect();

  // Una popdata que no empieza por `[0x01]` no está cifrada: el server la rechaza.
  const error = await assertRejects(
    () => cAna.put([bea.personId], btoa("hola")),
    PopdataError,
  );
  assertEquals(error.code, "not_encrypted");

  await cAna.close();
  await cBea.close();
  await espera(50);
});
