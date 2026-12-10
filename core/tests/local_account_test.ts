import { assert, assertEquals, assertNotEquals, assertRejects } from "@std/assert";
import {
  changePassword,
  createAccount,
  createMemoryStore,
  decodePersonCode,
  enterWithFile,
  lock,
  parseRecoveryFile,
  personCode,
  recoveryFile,
  recoveryFileIsStale,
  unlock,
} from "../mod.ts";
import type { Account, MailItem, PopdataClient, PopdataEvent } from "../mod.ts";

/** La contraseña de la cuenta de estos tests. */
const CONTRASENA = "contrasena-larga";

/**
 * Un cliente de popdata falso: solo cuenta los `connect` (el módulo de la
 * cuenta no usa nada más del protocolo).
 */
class PopdataFalso implements PopdataClient {
  /** Cuántas veces le han llamado a `connect`. */
  conexiones = 0;

  connect(): Promise<void> {
    this.conexiones += 1;
    return Promise.resolve();
  }
  close(): Promise<void> {
    return Promise.resolve();
  }
  signal(): Promise<void> {
    return Promise.resolve();
  }
  put(): Promise<{ id: string; expires: number }> {
    return Promise.resolve({ id: "p1", expires: 0 });
  }
  fetch(): Promise<{ items: MailItem[]; more: boolean }> {
    return Promise.resolve({ items: [], more: false });
  }
  ack(): Promise<void> {
    return Promise.resolve();
  }
  turn(): Promise<{ urls: string[]; username: string; credential: string; ttl: number }> {
    return Promise.resolve({ urls: [], username: "", credential: "", ttl: 0 });
  }
  ping(): Promise<void> {
    return Promise.resolve();
  }
  events(): AsyncIterable<PopdataEvent> {
    return (async function* () {})();
  }
}

/**
 * El mensaje del error que lanza una función (o "" si no lanza).
 *
 * Las funciones síncronas del módulo (el código de persona y el archivo de
 * recuperación) lanzan sin más: el mensaje se mira aquí.
 */
function mensajeDeError(fn: () => void): string {
  try {
    fn();
  } catch (error) {
    return error instanceof Error ? error.message : "";
  }
  return "";
}

/** Crea la cuenta de Ana en un dispositivo nuevo. */
async function cuentaDeAna(
  store: ReturnType<typeof createMemoryStore>,
  popdata: PopdataFalso,
): Promise<Account> {
  return await createAccount({
    name: "Ana",
    age: 30,
    works: true,
    monthlyIncomeCents: 120000,
    password: CONTRASENA,
    invite: "inv-1",
  }, { store, popdata });
}

Deno.test("crear la cuenta deja el dispositivo listo", async () => {
  const store = createMemoryStore();
  const popdata = new PopdataFalso();

  const cuenta = await cuentaDeAna(store, popdata);

  // El dispositivo queda desbloqueado y con los datos de la cuenta.
  assertEquals(cuenta.unlocked, true);
  assertEquals(cuenta.name, "Ana");
  assertEquals(cuenta.age, 30);
  assertEquals(cuenta.works, true);
  assertEquals(cuenta.monthlyIncomeCents, 120000);

  // La persona tiene su id (un UUID) y el dispositivo el suyo (otro distinto).
  assertEquals(cuenta.person.personId.length, 36);
  assert(cuenta.person.personId.includes("-"));
  assertNotEquals(cuenta.deviceId, cuenta.person.personId);

  // El almacén tiene la identidad de la persona.
  const guardada = await store.loadIdentity();
  assert(guardada !== null);
  assertEquals(guardada.personId, cuenta.person.personId);
  assertEquals(guardada.deviceId, cuenta.deviceId);

  // Y el dispositivo se ha registrado en popdata.
  assertEquals(popdata.conexiones, 1);

  // El código de persona es el de esta persona (el `personId` y las claves
  // públicas).
  const codigo = personCode({ store });
  const leido = decodePersonCode(codigo);
  assert(leido !== null);
  assertEquals(leido.personId, cuenta.person.personId);
  assertEquals(leido.signingPublicKey, cuenta.person.signingPublicKey);
  assertEquals(leido.encryptionPublicKey, cuenta.person.encryptionPublicKey);

  // Y la clave de persona no está en claro en el almacén: va cifrada, con la
  // sal al lado ("<sal>|<sobre>").
  const partes = guardada.encryptionKey.split("|");
  assertEquals(partes.length, 2);
  assert(partes[0].length > 0);
  assert(partes[1].length > 0);

  // Sin cuenta, el código de persona no sale.
  const vacio = createMemoryStore();
  assertEquals(
    mensajeDeError(() => personCode({ store: vacio })),
    "no hay cuenta en este dispositivo",
  );
});

Deno.test("desbloquear con la contrasena buena", async () => {
  const store = createMemoryStore();
  const popdata = new PopdataFalso();
  const cuenta = await cuentaDeAna(store, popdata);

  // Bloquear no lanza y no borra la cuenta.
  await lock({ store });
  const guardada = await store.loadIdentity();
  assert(guardada !== null);
  assertEquals(guardada.personId, cuenta.person.personId);

  // Desbloquear con la contraseña buena devuelve la misma persona.
  const abierta = await unlock(CONTRASENA, { store });
  assertEquals(abierta.unlocked, true);
  assertEquals(abierta.person.personId, cuenta.person.personId);
  assertEquals(abierta.name, "Ana");

  // Con la contraseña equivocada, no se desbloquea.
  const error = await assertRejects(() => unlock("otra-cosa", { store }), Error);
  assertEquals(error.message, "la contrasena no es la misma");

  // Y en un dispositivo sin cuenta tampoco.
  const vacio = createMemoryStore();
  const otro = await assertRejects(() => unlock(CONTRASENA, { store: vacio }), Error);
  assertEquals(otro.message, "no hay cuenta en este dispositivo");
});

Deno.test("el archivo de recuperacion lleva la cabecera", async () => {
  const store = createMemoryStore();
  const popdata = new PopdataFalso();
  await cuentaDeAna(store, popdata);

  const texto = recoveryFile(
    CONTRASENA,
    [{ houseId: "h1", name: "Piso Gràcia", members: ["p1"] }],
    { store, now: () => 1767225600000 },
  );

  // Cuatro líneas: la cabecera, el nombre, la fecha y el bloque.
  const lineas = texto.split("\n");
  assertEquals(lineas.length, 4);
  assertEquals(lineas[0], "CuentasDeCasa · archivo de recuperación");
  assert(lineas[1].startsWith("Nombre: "));
  assertEquals(lineas[1], "Nombre: Ana");
  assert(lineas[2].startsWith("Fecha: "));
  assertEquals(lineas[2], "Fecha: 1767225600000");
  assert(lineas[3].startsWith("Bloque: "));
  const bloque = lineas[3].slice("Bloque: ".length);
  assert(bloque.length > 0);

  // Y el archivo se lee: el bloque sale tal cual.
  const cabecera = parseRecoveryFile(texto);
  assert(cabecera !== null);
  assertEquals(cabecera.name, "Ana");
  assertEquals(cabecera.createdAt, 1767225600000);
  assertEquals(cabecera.block, bloque);

  // Con la contraseña equivocada, el archivo no sale.
  assertEquals(
    mensajeDeError(() => recoveryFile("otra-cosa", [], { store })),
    "la contrasena no es la misma",
  );
});

Deno.test("un archivo que no es de la cuenta no vale", async () => {
  // Sin cabecera no es un archivo de recuperación.
  assertEquals(parseRecoveryFile("hola"), null);
  // Con la cabecera pero sin fecha ni bloque, tampoco.
  assertEquals(parseRecoveryFile("CuentasDeCasa · archivo de recuperación\nNombre: Ana"), null);
  // Y con otra cabecera, menos.
  assertEquals(parseRecoveryFile("otra cosa\nNombre: Ana\nFecha: 1\nBloque: x"), null);

  // Y entrar con un archivo que no es de recuperación, no entra.
  const store = createMemoryStore();
  const error = await assertRejects(
    () => enterWithFile("hola", CONTRASENA, { store }),
    Error,
  );
  assertEquals(error.message, "ese archivo no es un archivo de recuperacion");
});

Deno.test("la contrasena vieja no abre el archivo nuevo", async () => {
  const store = createMemoryStore();
  const popdata = new PopdataFalso();
  const cuenta = await cuentaDeAna(store, popdata);

  // El archivo de antes de cambiar la contraseña.
  const archivoViejo = recoveryFile(CONTRASENA, [], { store });

  // Cambiar la contraseña no lanza.
  await changePassword(CONTRASENA, "contrasena-nueva", { store });

  // Y con la nueva se desbloquea el dispositivo.
  const abierta = await unlock("contrasena-nueva", { store });
  assertEquals(abierta.unlocked, true);
  assertEquals(abierta.person.personId, cuenta.person.personId);

  // El archivo viejo se sigue abriendo con la contraseña vieja: es la misma
  // persona, en otro dispositivo.
  const otroStore = createMemoryStore();
  const entrada = await enterWithFile(archivoViejo, CONTRASENA, { store: otroStore });
  assertEquals(entrada.person.personId, cuenta.person.personId);
  assertEquals(entrada.unlocked, true);
  // Y el dispositivo nuevo es otro (su `deviceId` es distinto).
  assertNotEquals(entrada.deviceId, cuenta.deviceId);

  // Y el dispositivo nuevo **guarda** esa identidad en su almacén: la de
  // siempre (el `personId` de la persona) con el `deviceId` nuevo.
  const guardadaNuevo = await otroStore.loadIdentity();
  assert(guardadaNuevo !== null);
  assertEquals(guardadaNuevo.personId, cuenta.person.personId);
  assertNotEquals(guardadaNuevo.deviceId, cuenta.deviceId);

  // Pero con la contraseña nueva, el archivo viejo no se abre.
  const otroStore2 = createMemoryStore();
  const error = await assertRejects(
    () => enterWithFile(archivoViejo, "contrasena-nueva", { store: otroStore2 }),
    Error,
  );
  assertEquals(error.message, "la contrasena no abre este archivo");
  // Y el dispositivo que no ha podido entrar **no** guarda nada: no queda
  // una identidad a medio poner.
  assertEquals(await otroStore2.loadIdentity(), null);

  // Y la foto de las casas solo se queda vieja con un cambio **posterior** a
  // la descarga.
  assertEquals(recoveryFileIsStale(1000, []), false);
  assertEquals(recoveryFileIsStale(1000, [{ houseId: "h1", personId: "p1", at: 1001 }]), true);
  assertEquals(recoveryFileIsStale(1000, [{ houseId: "h1", personId: "p1", at: 1000 }]), false);
});
