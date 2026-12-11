// El cliente local: la API de la WebApp **sobre el libro de la casa**.
//
// Aquí no hay servidor: cada acción es un **evento** en el libro de la casa y
// cada consulta **pliega** ese libro. Las reglas son las del servidor de Deno
// (ver `../Server/src/modules/houses/**` y `../Server/src/modules/expenses/**`),
// pero las comprueba el **reductor** del libro: un evento que no vale no
// cuenta y la acción falla con el mismo `code` que habría dado el servidor
// (envuelto en un `ApiError`).
//
// Lo que depende del entorno se **inyecta**: el almacén del dispositivo
// (`store`), el cliente de popdata (`popdata`, para el buzón), el reloj
// (`now`) y el aleatorio (`random`). Sin `popdata` el cliente funciona igual,
// pero no manda nada a los demás dispositivos.
//
// Lo que **no** tiene sentido en local no existe aquí: no hay `houses.quota`
// (la cuota del mes es de L5), ni `members.setSurplus` (el modo de excedente
// es de L5), ni `houses.remove` (la casa es un libro que se queda en los
// dispositivos de sus miembros) ni `members.add` (quien entra, entra con su
// **código de persona**: `members.addByPersonCode`).
import { ApiError } from "../errors.ts";
import { type ExpenseInput } from "../expenses.ts";
import { periodOf } from "../period.ts";
import type {
  Balance,
  Category,
  Charge,
  Contribution,
  ContributionInput,
  Expense,
  ExpensePayment,
  ExpensePaymentInput,
  ExpenseStatusOut,
  Frequency,
  House,
  HouseInvite,
  HouseInviteCreated,
  Member,
  Month,
  PaymentStatus,
  PersonBalance,
  Purchase,
  PurchaseInput,
  Role,
  SplitMode,
} from "../types.ts";
import {
  type BalanceState,
  expensesStatus,
  foldBalances,
  hasPendingBalance,
  houseBalance,
  monthSummary,
  personBalance,
} from "./balances.ts";
import { Book, type RejectedEvent } from "./book.ts";
import { houseBookName, newHouseKey } from "./books.ts";
import {
  chargeOut,
  type ChargeState,
  effectivePeriod,
  foldCharges,
  looseChargeIdOf,
} from "./charges.ts";
import { contributionOut, type ContributionState, foldContributions } from "./contributions.ts";
import { parsePeriod } from "./domain/period.ts";
import { versionsDe } from "./eventkey.ts";
import { type Event } from "./events.ts";
import {
  expenseOut,
  type ExpenseResponsible,
  type ExpenseState,
  foldExpenses,
} from "./expenses.ts";
import {
  applyDueDemotions,
  demotionDate,
  foldHouse,
  type HouseMember,
  type HouseState,
  sealHouseKeyFor,
} from "./house.ts";
import { createDeviceId, type Person } from "./identity.ts";
import {
  addByPersonCode,
  createInvite,
  joinWithInvite,
  listInvites,
  revokeInvite,
} from "./join.ts";
import { createMailbox, type Mailbox, type MailboxBook, type MailboxBooks } from "./mailbox.ts";
import { foldPayments, paymentOut, type PaymentState } from "./payments.ts";
import { type PopdataClient } from "./popdata.ts";
import { foldPurchases, purchaseOut, type PurchaseState } from "./purchases.ts";
import { type Store } from "./store.ts";

/** El cliente local: la API sobre el libro de la casa. */
export interface LocalClient {
  /** Las casas: crearlas, verlas y cambiarlas. */
  readonly houses: LocalHousesApi;
  /** Los miembros de una casa: roles, tesorero y bajas. */
  readonly members: LocalMembersApi;
  /** El catálogo de gastos de una casa: los conceptos y su reparto. */
  readonly expenses: LocalExpensesApi;
  /** Las invitaciones de una casa: los códigos con los que se entra. */
  readonly invites: LocalInvitesApi;
  /** Los cargos de una casa: lo que se debe cada mes. */
  readonly charges: LocalChargesApi;
  /** Las aportaciones al bote: lo que cada persona pone. */
  readonly contributions: LocalContributionsApi;
  /** Los pagos de gastos: lo que se pagó de verdad por cada cargo. */
  readonly payments: LocalPaymentsApi;
  /** Las compras puntuales: el cargo y su pago, en un paso. */
  readonly purchases: LocalPurchasesApi;
  /** Los saldos de una casa: el de todos, el de una persona y el resumen del mes. */
  readonly balances: LocalBalancesApi;
}

/** Las casas, en local. */
export interface LocalHousesApi {
  /** Las casas de las que soy miembro. */
  list(): Promise<House[]>;
  /** Crea la casa; quien la crea queda **admin y tesorero**. */
  create(name: string): Promise<House>;
  /** La casa. */
  get(houseId: string): Promise<House>;
  /** Cambia el nombre o el modo de reparto. */
  update(
    houseId: string,
    patch: { name?: string; fixedSplit?: SplitMode; variableSplit?: SplitMode },
  ): Promise<House>;
  /** Entra en una casa con el código de una invitación. */
  join(code: string): Promise<Member>;
}

/** Los miembros de una casa, en local. */
export interface LocalMembersApi {
  /** Los miembros de la casa. */
  list(houseId: string): Promise<Member[]>;
  /** Añade a alguien con su **código de persona**. */
  addByPersonCode(houseId: string, code: string): Promise<Member>;
  /**
   * Cambia el rol, el tesorero o la participación.
   *
   * Degradar a un **admin** a `editor` o a `member` **no** es inmediato: se
   * **programa** a 24 h (y el miembro sale con `pendingDemotion`).
   */
  update(
    houseId: string,
    userId: string,
    patch: { role?: Role; isTreasurer?: boolean; participates?: boolean },
  ): Promise<Member>;
  /**
   * Quita a un miembro: al momento si no es admin (204) o con la baja
   * programada si era admin (202).
   */
  remove(houseId: string, userId: string): Promise<Member | null>;
  /** Sale de la casa: al momento si no es admin (204) o con la baja programada (202). */
  leave(houseId: string): Promise<Member | null>;
  /** Cancela la baja de admin pendiente: vuelve el miembro a su rol de antes. */
  cancelDemotion(houseId: string, userId: string): Promise<Member>;
}

/** El catálogo de gastos de una casa, en local. */
export interface LocalExpensesApi {
  /** Los gastos de la casa (con filtro). */
  list(houseId: string, filter?: { category?: Category; active?: boolean }): Promise<Expense[]>;
  /** Un gasto. */
  get(houseId: string, expenseId: string): Promise<Expense>;
  /** Crea un gasto. */
  create(houseId: string, input: ExpenseInput): Promise<Expense>;
  /** Cambia un gasto. */
  update(
    houseId: string,
    expenseId: string,
    patch: {
      name?: string;
      amountCents?: number;
      frequency?: Frequency;
      startPeriod?: string;
      active?: boolean;
      responsibles?: string[] | null;
      estimateMinCents?: number | null;
      estimateMaxCents?: number | null;
    },
  ): Promise<Expense>;
  /** Borra un gasto. */
  remove(houseId: string, expenseId: string): Promise<void>;
  /** Cambia el reparto (sustituye el entero). */
  setAllocations(
    houseId: string,
    expenseId: string,
    allocations: { userId: string; weight: number }[],
  ): Promise<Expense>;
  /** Acepta ser responsable del gasto. */
  accept(houseId: string, expenseId: string): Promise<Expense>;
  /** Rechaza ser responsable del gasto. */
  reject(houseId: string, expenseId: string): Promise<Expense>;
}

/** Las invitaciones de una casa, en local. */
export interface LocalInvitesApi {
  /** Crea una invitación (aquí sale el código, y solo aquí). */
  create(
    houseId: string,
    input?: { role?: Role; maxUses?: number; days?: number },
  ): Promise<HouseInviteCreated>;
  /**
   * Las invitaciones vigentes de la casa.
   *
   * Cada una es el `HouseInvite` de `core/src/types.ts`: `{ id, role, expiresAt, revokedAt, uses,
   * maxUses, createdAt }` (las fechas en ISO). El código **no** sale aquí.
   */
  list(houseId: string): Promise<HouseInvite[]>;
  /** Revoca la invitación. */
  revoke(houseId: string, inviteId: string): Promise<void>;
}

/** Los cargos de una casa, en local. */
export interface LocalChargesApi {
  /** Los cargos de la casa (con filtro). */
  list(
    houseId: string,
    filter?: { period?: string; expenseId?: string; status?: "paid" | "unpaid" },
  ): Promise<Charge[]>;
  /** Un cargo. */
  get(houseId: string, chargeId: string): Promise<Charge>;
}

/** Las aportaciones al bote, en local. */
export interface LocalContributionsApi {
  /** Registra una aportación. */
  create(houseId: string, input: ContributionInput): Promise<Contribution>;
  /** Las aportaciones de la casa (con filtro). */
  list(
    houseId: string,
    filter?: { userId?: string; status?: PaymentStatus },
  ): Promise<Contribution[]>;
  /** Una aportación. */
  get(houseId: string, contributionId: string): Promise<Contribution>;
  /** Cambia el importe o la nota. */
  update(
    houseId: string,
    contributionId: string,
    patch: { amountCents?: number; note?: string | null },
  ): Promise<Contribution>;
  /** Borra la aportación. */
  remove(houseId: string, contributionId: string): Promise<void>;
  /** La confirma (el tesorero). */
  confirm(houseId: string, contributionId: string): Promise<Contribution>;
  /** La rechaza (el tesorero). */
  reject(houseId: string, contributionId: string): Promise<Contribution>;
}

/** Los pagos de gastos, en local. */
export interface LocalPaymentsApi {
  /** Registra un pago. */
  create(houseId: string, input: ExpensePaymentInput): Promise<ExpensePayment>;
  /** Los pagos de la casa (con filtro). */
  list(
    houseId: string,
    filter?: { expenseId?: string; status?: PaymentStatus },
  ): Promise<ExpensePayment[]>;
  /** Un pago. */
  get(houseId: string, paymentId: string): Promise<ExpensePayment>;
  /** Borra el pago. */
  remove(houseId: string, paymentId: string): Promise<void>;
  /** Lo confirma (el tesorero). */
  confirm(houseId: string, paymentId: string): Promise<ExpensePayment>;
  /** Lo rechaza (el tesorero). */
  reject(houseId: string, paymentId: string): Promise<ExpensePayment>;
}

/** Las compras puntuales, en local. */
export interface LocalPurchasesApi {
  /** Registra una compra: crea el cargo suelto y su pago, en un paso. */
  create(houseId: string, input: PurchaseInput): Promise<Purchase>;
}

/** Los saldos de una casa, en local. */
export interface LocalBalancesApi {
  /** El saldo de la casa y la caja del bote. */
  house(houseId: string): Promise<Balance>;
  /** El detalle del saldo de una persona. */
  person(houseId: string, userId: string): Promise<PersonBalance>;
  /** El estado de los gastos (con filtro de mes). */
  expensesStatus(houseId: string, period?: string): Promise<ExpenseStatusOut[]>;
  /** El resumen de un mes. */
  month(houseId: string, period: string): Promise<Month>;
}

/**
 * Crea el cliente local.
 *
 * `store` es el almacén del dispositivo (L1.6). `popdata` es el cliente de
 * popdata (L1.8): el que manda los paquetes a los miembros de la casa (por el
 * buzón, L2.4). `now` es el reloj (`() => Date.now()`) y `random` es el
 * generador de números aleatorios (`() => number`, entre 0 y 1): se usa para
 * los **ids** de los gastos (para que dos dispositivos noasen el mismo).
 */
export function createLocalClient(options: {
  /** El almacén del dispositivo. */
  store: Store;
  /**
   * El cliente de popdata (para el buzón).
   *
   * Es **opcional**: sin él el cliente funciona igual, pero no manda nada a
   * los demás dispositivos.
   */
  popdata?: PopdataClient;
  /** El reloj: `() => Date.now()`. */
  now?: () => number;
  /** El aleatorio: `() => number` (entre 0 y 1). */
  random?: () => number;
  /** La persona de este dispositivo (si no se pasa, se lee del almacén). */
  person?: Person;
  /**
   * El `deviceId` de este dispositivo (si no se pasa, se lee del almacén).
   *
   * Es lo que va en los eventos que escribe este dispositivo (dentro de lo
   * firmado): sin él, dos dispositivos de la misma persona no se distinguen.
   */
  deviceId?: string;
}): LocalClient {
  const store = options.store;
  const reloj = options.now ?? (() => Date.now());
  const aleatorio = options.random ?? aleatorioPorDefecto;
  /** El `deviceId` de este dispositivo (se busca la primera vez y se guarda). */
  let deviceId: string | null = options.deviceId ?? null;

  /**
   * Las casas que este cliente conoce.
   *
   * El `Store` guarda los libros por nombre pero **no sabe decir qué libros
   * hay**: no hay forma de listarlos. Así que el índice vive en el cliente (en
   * memoria) y se llena al crear una casa, al entrar en una o al usarla.
   */
  const casasConocidas = new Set<string>();
  /** Los libros que lleva el buzón, por nombre. */
  const libros: MailboxBooks = {};
  /** El buzón: solo hay si se pasó el cliente de popdata. */
  let buzon: Mailbox | null = null;

  /**
   * El buzón del dispositivo (se crea la primera vez que hace falta).
   *
   * Sin cliente de popdata no hay buzón: el cliente escribe en el libro, pero
   * no manda nada a los demás dispositivos.
   */
  function buzonDe(persona: Person): Mailbox | null {
    if (options.popdata === undefined) return null;
    if (buzon === null) {
      buzon = createMailbox({
        popdata: options.popdata,
        store,
        personId: persona.personId,
        books: libros,
        now: reloj,
      });
    }
    return buzon;
  }

  /**
   * La persona de este dispositivo: la que le pasaron o la del almacén.
   *
   * `null` si el dispositivo todavía no tiene cuenta (y entonces todo falla
   * con `unauthorized`).
   */
  async function personaDelDispositivo(): Promise<Person | null> {
    if (options.person !== undefined) return options.person;
    const identidad = await store.loadIdentity();
    if (identidad === null) return null;
    const firma = deBase64Url(identidad.signingKey);
    if (firma === null) return null;
    return {
      personId: identidad.personId,
      signingKey: firma,
      signingPublicKey: identidad.signingPublicKey,
      // La clave de cifrado de la persona está cifrada con la contraseña en el
      // almacén (L2.5): aquí no se puede abrir y no hace falta (nada de lo que
      // hace el cliente la usa).
      encryptionKey: new Uint8Array(0),
      encryptionPublicKey: identidad.encryptionPublicKey,
    };
  }

  /** La persona de este dispositivo, o un error si el dispositivo no tiene cuenta. */
  async function exigePersona(): Promise<Person> {
    const persona = await personaDelDispositivo();
    if (persona === null) throw errorDe("unauthorized");
    return persona;
  }

  /**
   * El `deviceId` de este dispositivo: el que va en sus eventos.
   *
   * Es el que se le pasó, o el del almacén (donde está la identidad del
   * dispositivo). Sin ninguno de los dos, el dispositivo tiene uno propio
   * (que no cambia mientras viva el cliente).
   */
  async function deviceIdDe(): Promise<string> {
    if (deviceId !== null) return deviceId;
    const identidad = await store.loadIdentity();
    if (identidad !== null) {
      deviceId = identidad.deviceId;
      return deviceId;
    }
    deviceId = createDeviceId();
    return deviceId;
  }

  /** El libro de una casa, con los eventos que tiene el dispositivo. */
  async function libroDe(houseId: string, persona: Person): Promise<Book> {
    const nombre = houseBookName(houseId);
    const eventos = await store.loadEvents(nombre);
    const libro = new Book(
      nombre,
      persona.personId,
      await deviceIdDe(),
      persona.signingPublicKey,
      persona.signingKey,
      clavesPublicas(eventos),
    );
    // Los eventos de los demás autores solo entran si se conoce su clave
    // pública (para comprobar la firma): las llevan los propios eventos.
    libro.merge(eventos);
    return libro;
  }

  /** La casa, con su libro y su estado plegado. */
  async function casaDe(houseId: string, persona: Person): Promise<Casa> {
    // La casa queda en la lista de las que conoce el cliente (aunque el
    // dispositivo la haya recibido por el buzón).
    casasConocidas.add(houseId);
    const libro = await libroDe(houseId, persona);
    return { houseId, libro, persona, ...estadoDe(libro, reloj()) };
  }

  /**
   * Escribe eventos en el libro de la casa: los guarda en el almacén y los
   * manda a los miembros por el buzón.
   *
   * Si el reductor rechaza alguno, la acción falla con su `code` (y el evento
   * no se guarda: en el servidor la acción tampoco habría pasado).
   */
  async function escribe(
    casa: Casa,
    at: number,
    eventos: { kind: string; data: Record<string, unknown> }[],
  ): Promise<void> {
    const nuevos = eventos.map((evento) => casa.libro.append(evento.kind, evento.data, at));
    await compruebaGuardaYManda(casa, nuevos);
  }

  /**
   * Mira si el reductor ha rechazado los eventos nuevos y, si no, guarda el
   * libro en el almacén y lo manda a los miembros.
   */
  async function compruebaGuardaYManda(casa: Casa, nuevos: Event[]): Promise<void> {
    const plegado = estadoDe(casa.libro, reloj());
    for (const evento of nuevos) {
      const rechazo = rechazoDe(plegado.rechazos, evento);
      if (rechazo !== null) throw errorDe(RECHAZOS[rechazo] ?? rechazo);
    }
    casa.estado = plegado.estado;
    casa.gastos = plegado.gastos;
    casa.cargos = plegado.cargos;
    casa.aportaciones = plegado.aportaciones;
    casa.pagos = plegado.pagos;
    casa.compras = plegado.compras;
    casa.saldos = plegado.saldos;
    await store.saveEvents(casa.libro.name, casa.libro.all());
    await mandaElLibro(casa);
  }

  /** Manda el libro de la casa a sus miembros (y a este dispositivo), por el buzón. */
  async function mandaElLibro(casa: Casa): Promise<void> {
    const buzon = buzonDe(casa.persona);
    if (buzon === null) return;
    const nombre = casa.libro.name;
    const libro: MailboxBook = {
      name: nombre,
      epoch: await epochDe(nombre, casa.estado),
      events: casa.libro.all(),
      versions: casa.libro.versions(),
      members: Object.keys(casa.estado.members),
    };
    // El buzón solo manda los libros que conoce.
    libros[nombre] = libro;
    await buzon.publish(libro);
  }

  /** Manda unos eventos de un libro a quien sea (por el buzón). */
  async function mandaEventos(
    persona: Person,
    nombre: string,
    epoch: number,
    eventos: Event[],
    to: string[],
  ): Promise<void> {
    const buzon = buzonDe(persona);
    if (buzon === null) return;
    const libro: MailboxBook = {
      name: nombre,
      epoch,
      events: eventos,
      versions: versionsDe(eventos),
      members: to,
    };
    // El buzón solo manda los libros que conoce: si el libro ya estaba (con
    // sus miembros), no se cambia lo que lleva.
    if (!Object.hasOwn(libros, nombre)) libros[nombre] = libro;
    await buzon.publish(libro);
  }

  /**
   * La clave de casa, **sellada** para el miembro nuevo.
   *
   * La caja (X25519) la abre solo él, con su clave privada. Va en un `put`
   * con el texto del buzón ("<libro>|<época>|<caja>"): el viaje entero de la
   * clave (y el del libro entero) es cosa de L3.7.
   */
  async function mandaLaClave(casa: Casa, miembro: HouseMember): Promise<void> {
    if (options.popdata === undefined) return;
    const nombre = casa.libro.name;
    const epoch = await epochDe(nombre, casa.estado);
    const guardada = await store.loadBookKey(nombre, epoch);
    if (guardada === null) return;
    const clave = deBase64Url(guardada);
    if (clave === null) return;
    let caja: { ephemeralPublicKey: string; box: string };
    try {
      caja = sealHouseKeyFor(clave, miembro);
    } catch {
      // El miembro no tiene una clave pública válida: no se le puede mandar
      // la clave (y el libro no lo puede abrir).
      return;
    }
    const texto = `${nombre}|${epoch}|${aBase64Url(cajaEnBytes(caja))}`;
    await options.popdata.put([miembro.personId], aBase64Estandar(texto));
  }

  /** La época de la clave de la casa: la de la clave más nueva del dispositivo. */
  async function epochDe(nombre: string, estado: HouseState): Promise<number> {
    const claves = await store.loadBookKeys(nombre);
    if (claves.length > 0) return claves[0].epoch;
    // Sin clave guardada, la casa está en su primera época.
    return Math.max(estado.epoch, 1);
  }

  /** La casa, tal y como la ve quien pregunta. */
  function casaDeSalida(casa: Casa): House {
    const mio = casa.estado.members[casa.persona.personId];
    return {
      id: casa.houseId,
      name: casa.estado.name ?? "",
      fixedSplit: casa.estado.fixedSplit,
      variableSplit: casa.estado.variableSplit,
      createdAt: new Date(creadoEn(casa.libro)).toISOString(),
      memberCount: Object.keys(casa.estado.members).length,
      myRole: mio?.role ?? "member",
      isTreasurer: mio?.isTreasurer ?? false,
    };
  }

  /** Los miembros de la casa, en el orden del servidor (por cuándo entraron). */
  function miembrosDe(casa: Casa): Member[] {
    const miembros = Object.values(casa.estado.members);
    // El orden es por cuándo entraron (y, a igualdad, el del libro: el
    // orden es estable).
    miembros.sort((a, b) => a.joinedAt - b.joinedAt);
    return miembros.map((miembro) => memberOut(miembro, casa.estado));
  }

  /** Un miembro, tal y como lo ve quien pregunta. */
  function memberOut(miembro: HouseMember, estado: HouseState): Member {
    const baja = miembro.pendingDemotion;
    return {
      userId: miembro.personId,
      name: miembro.name ?? "",
      // En local no hay nombre de usuario: la persona es su id.
      username: "",
      role: miembro.role,
      isTreasurer: miembro.isTreasurer,
      participates: miembro.participates,
      joinedAt: new Date(miembro.joinedAt).toISOString(),
      pendingDemotion: baja === null
        ? null
        : { to: baja.to, effectiveAt: new Date(baja.effectiveAt).toISOString() },
      demotionRequestedBy: baja === null ? null : quienPidioLaBaja(estado, baja.requestedBy),
      // El modo de excedente es de L5: en local es el de por defecto.
      surplus: "carry",
    };
  }

  /** Quién pidió la baja pendiente de un miembro. */
  function quienPidioLaBaja(
    estado: HouseState,
    personId: string,
  ): { userId: string; username: string; name: string } {
    const miembro = estado.members[personId];
    return { userId: personId, username: "", name: miembro?.name ?? "" };
  }

  /**
   * Contestar si se es responsable de un gasto: se acepta o se rechaza.
   *
   * Solo contesta quien es responsable del gasto, y solo una vez: si ya
   * contestó, no hay nada pendiente.
   */
  async function contesta(
    houseId: string,
    expenseId: string,
    status: "accepted" | "rejected",
  ): Promise<Expense> {
    const persona = await exigePersona();
    const casa = await casaDe(houseId, persona);
    exigeMiembro(casa);
    const gasto = casa.gastos.expenses[expenseId];
    if (gasto === undefined) throw errorDe("expense_not_found");
    const responsable = gasto.responsibles.find((r) => r.personId === persona.personId);
    if (responsable === undefined || responsable.status !== "pending") {
      throw errorDe("responsibility_not_pending");
    }
    await escribe(casa, reloj(), [{
      kind: "responsibility_changed",
      data: { expenseId, personId: persona.personId, status },
    }]);
    return expenseOut(casa.gastos.expenses[expenseId], casa.estado);
  }

  const houses: LocalHousesApi = {
    list: async () => {
      const persona = await exigePersona();
      const casas: House[] = [];
      for (const houseId of [...casasConocidas]) {
        const casa = await casaDe(houseId, persona);
        // Las casas de las que **no** es miembro no salen (para ella no existen).
        if (casa.estado.members[persona.personId] === undefined) continue;
        casas.push(casaDeSalida(casa));
      }
      // Las más antiguas primero (como el servidor).
      casas.sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0));
      return casas;
    },
    create: async (name) => {
      const persona = await exigePersona();
      const houseId = crypto.randomUUID();
      const nombre = houseBookName(houseId);
      // La clave de la casa es nueva y es la de la primera época.
      await store.saveBookKey(nombre, 1, aBase64Url(newHouseKey()));
      const libro = new Book(
        nombre,
        persona.personId,
        await deviceIdDe(),
        persona.signingPublicKey,
        persona.signingKey,
      );
      libro.append("house_created", {
        name,
        // Las claves públicas de quien crea la casa: sin ellas los demás
        // dispositivos no pueden comprobar su firma y no verían la casa.
        signingPublicKey: persona.signingPublicKey,
        encryptionPublicKey: persona.encryptionPublicKey,
      }, reloj());
      await store.saveEvents(nombre, libro.all());
      casasConocidas.add(houseId);
      const casa: Casa = { houseId, libro, persona, ...estadoDe(libro, reloj()) };
      await mandaElLibro(casa);
      return casaDeSalida(casa);
    },
    get: async (houseId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      return casaDeSalida(casa);
    },
    update: async (houseId, patch) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeAdmin(casa);
      const eventos: { kind: string; data: Record<string, unknown> }[] = [];
      if (patch.name !== undefined) {
        eventos.push({ kind: "house_renamed", data: { name: patch.name } });
      }
      if (patch.fixedSplit !== undefined || patch.variableSplit !== undefined) {
        const data: Record<string, unknown> = {};
        if (patch.fixedSplit !== undefined) data.fixedSplit = patch.fixedSplit;
        if (patch.variableSplit !== undefined) data.variableSplit = patch.variableSplit;
        eventos.push({ kind: "house_split_changed", data });
      }
      if (eventos.length === 0) {
        throw errorDe("validation", [{ field: "", message: "no hay nada que cambiar" }]);
      }
      await escribe(casa, reloj(), eventos);
      return casaDeSalida(casa);
    },
    join: async (code) => {
      const persona = await exigePersona();
      const partes = code.split("|").map((parte) => parte.trim());
      // El código local es "<casa>|<admin>|<secreto>": las tres partes.
      if (partes.length !== 3 || partes[0] === "" || partes[1] === "" || partes[2] === "") {
        throw errorDe("invite_code_invalid");
      }
      const houseId = partes[0];
      const libro = await libroDe(houseId, persona);
      let esperando: { role: Role };
      try {
        esperando = await joinWithInvite(code, {
          book: libro,
          person: persona,
          now: reloj,
          // Al admin le llega el `invite_used` de quien entra.
          send: (to, nombre, epoch, eventos) => mandaEventos(persona, nombre, epoch, eventos, to),
        });
      } catch (error) {
        const api = traduce(error);
        if (api !== null) throw api;
        throw error;
      }
      // El `invite_used` queda en el libro de la casa (y se manda al admin).
      const casa: Casa = { houseId, libro, persona, ...estadoDe(libro, reloj()) };
      await compruebaGuardaYManda(casa, []);
      casasConocidas.add(houseId);
      // El miembro **pendiente**: el que tendrá cuando le acepten.
      return {
        userId: persona.personId,
        name: "",
        username: "",
        role: esperando.role,
        isTreasurer: false,
        participates: true,
        joinedAt: new Date(reloj()).toISOString(),
        pendingDemotion: null,
        demotionRequestedBy: null,
        surplus: "carry",
      };
    },
  };

  const members: LocalMembersApi = {
    list: async (houseId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      return miembrosDe(casa);
    },
    addByPersonCode: async (houseId, code) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      let evento: Event;
      try {
        evento = await addByPersonCode(houseId, code, {
          book: casa.libro,
          state: casa.estado,
          person: persona,
          now: reloj,
        });
      } catch (error) {
        const api = traduce(error);
        if (api !== null) throw api;
        throw error;
      }
      await compruebaGuardaYManda(casa, [evento]);
      const personaId = textoDe(evento.data, "personId");
      const miembro = personaId === null ? undefined : casa.estado.members[personaId];
      if (miembro === undefined) throw errorDe("member_not_found");
      // Al miembro nuevo le llega la clave de casa (sellada para él) y el
      // libro entero (el buzón lo manda a todos los miembros).
      await mandaLaClave(casa, miembro);
      return memberOut(miembro, casa.estado);
    },
    update: async (houseId, userId, patch) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeAdmin(casa);
      const miembro = casa.estado.members[userId];
      if (miembro === undefined) throw errorDe("member_not_found");
      // El rol va por un lado y el tesorero y la participación por otro (en el
      // servidor son rutas distintas).
      if (
        patch.role !== undefined &&
        (patch.isTreasurer !== undefined || patch.participates !== undefined)
      ) {
        throw errorDe("validation");
      }
      const at = reloj();
      const eventos: { kind: string; data: Record<string, unknown> }[] = [];
      if (patch.role !== undefined) {
        if (miembro.role === "admin" && (patch.role === "editor" || patch.role === "member")) {
          // Degradar a un admin **no** es inmediato: la baja se programa para
          // dentro de 24 h (y el rol no cambia todavía).
          eventos.push({
            kind: "demotion_scheduled",
            data: { personId: userId, to: patch.role, effectiveAt: demotionDate(at) },
          });
        } else {
          eventos.push({
            kind: "member_role_changed",
            data: { personId: userId, role: patch.role },
          });
        }
      }
      if (patch.isTreasurer !== undefined) {
        eventos.push({
          kind: "member_treasurer_changed",
          data: { personId: userId, isTreasurer: patch.isTreasurer },
        });
      }
      if (patch.participates !== undefined) {
        eventos.push({
          kind: "member_participation_changed",
          data: { personId: userId, participates: patch.participates },
        });
      }
      if (eventos.length > 0) await escribe(casa, at, eventos);
      const actualizado = casa.estado.members[userId];
      if (actualizado === undefined) throw errorDe("member_not_found");
      return memberOut(actualizado, casa.estado);
    },
    remove: async (houseId, userId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeAdmin(casa);
      const miembro = casa.estado.members[userId];
      if (miembro === undefined) throw errorDe("member_not_found");
      const at = reloj();
      // La casa no puede quedarse sin admins: se mira antes que el saldo, para
      // que ese 409 siga siendo el de siempre (como en el servidor).
      if (esLaUnicaAdmin(casa.estado, userId)) throw errorDe("last_admin");
      // Nadie se va de la casa con saldo o con pagos pendientes (regla 10).
      if (hasPendingBalance(casa.saldos, userId)) throw errorDe("member_has_balance");
      if (miembro.role === "admin") {
        // Quitar a un admin es programado: su baja se aplica dentro de 24 h.
        await escribe(casa, at, [{
          kind: "demotion_scheduled",
          data: { personId: userId, to: "removed", effectiveAt: demotionDate(at) },
        }]);
        const conBaja = casa.estado.members[userId];
        if (conBaja === undefined) throw errorDe("member_not_found");
        return memberOut(conBaja, casa.estado);
      }
      // Quitar a quien no es admin es al momento (el 204 del servidor).
      await escribe(casa, at, [{ kind: "member_removed", data: { personId: userId } }]);
      return null;
    },
    leave: async (houseId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const yo = casa.estado.members[persona.personId];
      if (yo === undefined) throw errorDe("not_found");
      const at = reloj();
      // La casa no puede quedarse sin admins: se mira antes que el saldo (como en
      // el servidor).
      if (esLaUnicaAdmin(casa.estado, persona.personId)) throw errorDe("last_admin");
      // Nadie se va de la casa con saldo o con pagos pendientes (regla 10).
      if (hasPendingBalance(casa.saldos, persona.personId)) throw errorDe("member_has_balance");
      if (yo.role === "admin") {
        // Un admin que se va también es programado (y la decisión es suya).
        await escribe(casa, at, [{
          kind: "demotion_scheduled",
          data: { personId: persona.personId, to: "removed", effectiveAt: demotionDate(at) },
        }]);
        const conBaja = casa.estado.members[persona.personId];
        if (conBaja === undefined) throw errorDe("member_not_found");
        return memberOut(conBaja, casa.estado);
      }
      await escribe(casa, at, [{ kind: "member_left", data: { personId: persona.personId } }]);
      return null;
    },
    cancelDemotion: async (houseId, userId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const yo = casa.estado.members[persona.personId];
      if (yo === undefined) throw errorDe("not_found");
      // Cancelar la baja lo puede hacer un admin de la casa o la propia persona.
      if (yo.role !== "admin" && persona.personId !== userId) throw errorDe("forbidden");
      const miembro = casa.estado.members[userId];
      if (miembro === undefined) throw errorDe("member_not_found");
      const baja = miembro.pendingDemotion;
      if (baja === null) throw errorDe("no_pending_demotion");
      // Si la baja la decidió la propia persona, solo ella puede cancelarla.
      if (baja.requestedBy === userId && persona.personId !== userId) {
        throw errorDe("own_decision");
      }
      await escribe(casa, reloj(), [{
        kind: "demotion_cancelled",
        data: { personId: userId, to: baja.to },
      }]);
      const actualizado = casa.estado.members[userId];
      if (actualizado === undefined) throw errorDe("member_not_found");
      return memberOut(actualizado, casa.estado);
    },
  };

  const expenses: LocalExpensesApi = {
    list: async (houseId, filter = {}) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const gastos = Object.values(casa.gastos.expenses).filter((gasto) => {
        if (filter.category !== undefined && gasto.category !== filter.category) return false;
        if (filter.active !== undefined && gasto.active !== filter.active) return false;
        return true;
      });
      // Por categoría (los fijos, los variables y los asignados) y, dentro,
      // por nombre.
      gastos.sort((a, b) =>
        ORDEN_CATEGORIAS[a.category] - ORDEN_CATEGORIAS[b.category] ||
        (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)
      );
      return gastos.map((gasto) => expenseOut(gasto, casa.estado));
    },
    get: async (houseId, expenseId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const gasto = casa.gastos.expenses[expenseId];
      if (gasto === undefined) throw errorDe("expense_not_found");
      return expenseOut(gasto, casa.estado);
    },
    create: async (houseId, input) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeEditor(casa);
      const expenseId = uuidDe(aleatorio);
      const data: Record<string, unknown> = {
        expenseId,
        category: input.category,
        name: input.name,
        amountCents: input.amountCents,
        frequency: input.frequency,
        startPeriod: input.startPeriod,
      };
      if (input.allocations !== undefined) {
        data.allocations = input.allocations.map((parte) => ({
          personId: parte.userId,
          weight: parte.weight,
        }));
      }
      if (input.responsibles !== undefined) data.responsibles = input.responsibles;
      if (input.estimateMinCents !== undefined) data.estimateMinCents = input.estimateMinCents;
      if (input.estimateMaxCents !== undefined) data.estimateMaxCents = input.estimateMaxCents;
      await escribe(casa, reloj(), [{ kind: "expense_created", data }]);
      const gasto = casa.gastos.expenses[expenseId];
      if (gasto === undefined) throw errorDe("expense_not_found");
      return expenseOut(gasto, casa.estado);
    },
    update: async (houseId, expenseId, patch) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeEditor(casa);
      if (casa.gastos.expenses[expenseId] === undefined) throw errorDe("expense_not_found");
      const data: Record<string, unknown> = { expenseId };
      if (patch.name !== undefined) data.name = patch.name;
      if (patch.amountCents !== undefined) data.amountCents = patch.amountCents;
      if (patch.frequency !== undefined) data.frequency = patch.frequency;
      if (patch.startPeriod !== undefined) data.startPeriod = patch.startPeriod;
      if (patch.active !== undefined) data.active = patch.active;
      if (patch.responsibles !== undefined) data.responsibles = patch.responsibles;
      if (patch.estimateMinCents !== undefined) data.estimateMinCents = patch.estimateMinCents;
      if (patch.estimateMaxCents !== undefined) data.estimateMaxCents = patch.estimateMaxCents;
      await escribe(casa, reloj(), [{ kind: "expense_updated", data }]);
      const gasto = casa.gastos.expenses[expenseId];
      if (gasto === undefined) throw errorDe("expense_not_found");
      return expenseOut(gasto, casa.estado);
    },
    remove: async (houseId, expenseId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeEditor(casa);
      if (casa.gastos.expenses[expenseId] === undefined) throw errorDe("expense_not_found");
      await escribe(casa, reloj(), [{ kind: "expense_deleted", data: { expenseId } }]);
    },
    setAllocations: async (houseId, expenseId, allocations) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeEditor(casa);
      const gasto = casa.gastos.expenses[expenseId];
      if (gasto === undefined) throw errorDe("expense_not_found");
      // El reparto propio es solo de los gastos asignados.
      if (gasto.category !== "assigned") throw errorDe("not_assigned");
      const data = {
        expenseId,
        allocations: allocations.map((parte) => ({
          personId: parte.userId,
          weight: parte.weight,
        })),
      };
      await escribe(casa, reloj(), [{ kind: "allocations_updated", data }]);
      const actualizado = casa.gastos.expenses[expenseId];
      if (actualizado === undefined) throw errorDe("expense_not_found");
      return expenseOut(actualizado, casa.estado);
    },
    accept: async (houseId, expenseId) => await contesta(houseId, expenseId, "accepted"),
    reject: async (houseId, expenseId) => await contesta(houseId, expenseId, "rejected"),
  };

  const invites: LocalInvitesApi = {
    create: async (houseId, input = {}) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeAdmin(casa);
      let invitacion: Awaited<ReturnType<typeof createInvite>>;
      try {
        invitacion = await createInvite(houseId, input, {
          book: casa.libro,
          state: casa.estado,
          person: persona,
          now: reloj,
        });
      } catch (error) {
        const api = traduce(error);
        if (api !== null) throw api;
        throw error;
      }
      await compruebaGuardaYManda(casa, ultimoEvento(casa.libro));
      return {
        id: invitacion.inviteId,
        // El código sale **aquí** y solo aquí.
        code: invitacion.code,
        role: invitacion.role,
        expiresAt: new Date(invitacion.expiresAt).toISOString(),
        maxUses: invitacion.maxUses,
      };
    },
    list: async (houseId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeAdmin(casa);
      let invitaciones: Awaited<ReturnType<typeof listInvites>>;
      try {
        invitaciones = await listInvites(houseId, {
          book: casa.libro,
          state: casa.estado,
          person: persona,
          now: reloj,
        });
      } catch (error) {
        const api = traduce(error);
        if (api !== null) throw api;
        throw error;
      }
      return invitaciones.map((invitacion) => ({
        id: invitacion.inviteId,
        role: invitacion.role,
        expiresAt: new Date(invitacion.expiresAt).toISOString(),
        revokedAt: null,
        uses: invitacion.uses,
        maxUses: invitacion.maxUses,
        createdAt: new Date(invitacion.createdAt).toISOString(),
      }));
    },
    revoke: async (houseId, inviteId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeAdmin(casa);
      try {
        await revokeInvite(houseId, inviteId, {
          book: casa.libro,
          state: casa.estado,
          person: persona,
          now: reloj,
        });
      } catch (error) {
        const api = traduce(error);
        if (api !== null) throw api;
        throw error;
      }
      await compruebaGuardaYManda(casa, ultimoEvento(casa.libro));
    },
  };

  const charges: LocalChargesApi = {
    list: async (houseId, filter = {}) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const cargos = Object.values(casa.cargos.charges).filter((cargo) => {
        // El filtro de mes mira el mes **efectivo**: el al que está aplazado, o el suyo.
        if (filter.period !== undefined && effectivePeriod(cargo) !== filter.period) return false;
        if (filter.expenseId !== undefined && cargo.expenseId !== filter.expenseId) return false;
        // Pagado es lo que cubre un pago que no está rechazado; sin pagar, lo que
        // no cubre ninguno.
        if (filter.status === "paid" && cargo.paymentId === null) return false;
        if (filter.status === "unpaid" && cargo.paymentId !== null) return false;
        return true;
      });
      // Del mes más reciente al más antiguo y, dentro de un mes, por nombre (como
      // el servidor).
      cargos.sort((a, b) =>
        a.period < b.period
          ? 1
          : a.period > b.period
          ? -1
          : a.name < b.name
          ? -1
          : a.name > b.name
          ? 1
          : 0
      );
      return cargos.map((cargo) => chargeOut(cargo, casa.estado));
    },
    get: async (houseId, chargeId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const cargo = casa.cargos.charges[chargeId];
      if (cargo === undefined) throw errorDe("charge_not_found");
      return chargeOut(cargo, casa.estado);
    },
  };

  const contributions: LocalContributionsApi = {
    create: async (houseId, input) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const contributionId = uuidDe(aleatorio);
      const data: Record<string, unknown> = {
        contributionId,
        // Quién aporta: la que viene en el input o, si no viene, quien registra.
        userId: input.userId ?? persona.personId,
        amountCents: input.amountCents,
      };
      if (input.note !== undefined) data.note = input.note;
      await escribe(casa, reloj(), [{ kind: "contribution_created", data }]);
      const aportacion = casa.aportaciones.contributions[contributionId];
      if (aportacion === undefined) throw errorDe("contribution_not_found");
      return contributionOut(aportacion, casa.estado);
    },
    list: async (houseId, filter = {}) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const aportaciones = Object.values(casa.aportaciones.contributions).filter((aportacion) => {
        if (filter.userId !== undefined && aportacion.userId !== filter.userId) return false;
        if (filter.status !== undefined && aportacion.status !== filter.status) return false;
        return true;
      });
      // Más nueva primero (como el servidor).
      aportaciones.sort((a, b) => b.createdAt - a.createdAt);
      return aportaciones.map((aportacion) => contributionOut(aportacion, casa.estado));
    },
    get: async (houseId, contributionId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const aportacion = casa.aportaciones.contributions[contributionId];
      if (aportacion === undefined) throw errorDe("contribution_not_found");
      return contributionOut(aportacion, casa.estado);
    },
    update: async (houseId, contributionId, patch) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const data: Record<string, unknown> = { contributionId };
      if (patch.amountCents !== undefined) data.amountCents = patch.amountCents;
      // `null` quita la nota (como en el servidor).
      if (patch.note !== undefined) data.note = patch.note;
      if (patch.amountCents === undefined && patch.note === undefined) {
        throw errorDe("validation", [{ field: "", message: "no hay nada que cambiar" }]);
      }
      await escribe(casa, reloj(), [{ kind: "contribution_updated", data }]);
      const aportacion = casa.aportaciones.contributions[contributionId];
      if (aportacion === undefined) throw errorDe("contribution_not_found");
      return contributionOut(aportacion, casa.estado);
    },
    remove: async (houseId, contributionId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      await escribe(casa, reloj(), [{
        kind: "contribution_deleted",
        data: { contributionId },
      }]);
    },
    confirm: async (houseId, contributionId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      await escribe(casa, reloj(), [{
        kind: "contribution_confirmed",
        data: { contributionId },
      }]);
      const aportacion = casa.aportaciones.contributions[contributionId];
      if (aportacion === undefined) throw errorDe("contribution_not_found");
      return contributionOut(aportacion, casa.estado);
    },
    reject: async (houseId, contributionId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      await escribe(casa, reloj(), [{
        kind: "contribution_rejected",
        data: { contributionId },
      }]);
      const aportacion = casa.aportaciones.contributions[contributionId];
      if (aportacion === undefined) throw errorDe("contribution_not_found");
      return contributionOut(aportacion, casa.estado);
    },
  };

  const payments: LocalPaymentsApi = {
    create: async (houseId, input) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const paymentId = uuidDe(aleatorio);
      const data: Record<string, unknown> = {
        paymentId,
        // Un pago de gastos no es el de una compra.
        isPurchase: false,
        paidAt: input.paidAt,
        chargeIds: input.chargeIds,
        // Los pagadores: una persona de la casa o el bote (el `userId: null`).
        payers: input.payers.map((pagador) => ({
          userId: pagador.userId,
          amountCents: pagador.amountCents,
        })),
      };
      if (input.note !== undefined) data.note = input.note;
      await escribe(casa, reloj(), [{ kind: "payment_created", data }]);
      const pago = casa.pagos.payments[paymentId];
      if (pago === undefined) throw errorDe("payment_not_found");
      return paymentOut(pago, casa.estado, casa.cargos);
    },
    list: async (houseId, filter = {}) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const pagos = Object.values(casa.pagos.payments).filter((pago) => {
        if (filter.expenseId !== undefined && pago.expenseId !== filter.expenseId) return false;
        if (filter.status !== undefined && pago.status !== filter.status) return false;
        return true;
      });
      // Del más reciente al más antiguo: el día que se pagó y, a igualdad, cuándo
      // se registró (como el servidor).
      pagos.sort((a, b) =>
        a.paidAt < b.paidAt ? 1 : a.paidAt > b.paidAt ? -1 : b.createdAt - a.createdAt
      );
      return pagos.map((pago) => paymentOut(pago, casa.estado, casa.cargos));
    },
    get: async (houseId, paymentId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const pago = casa.pagos.payments[paymentId];
      if (pago === undefined) throw errorDe("payment_not_found");
      return paymentOut(pago, casa.estado, casa.cargos);
    },
    remove: async (houseId, paymentId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      await escribe(casa, reloj(), [{ kind: "payment_deleted", data: { paymentId } }]);
    },
    confirm: async (houseId, paymentId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      await escribe(casa, reloj(), [{ kind: "payment_confirmed", data: { paymentId } }]);
      const pago = casa.pagos.payments[paymentId];
      if (pago === undefined) throw errorDe("payment_not_found");
      return paymentOut(pago, casa.estado, casa.cargos);
    },
    reject: async (houseId, paymentId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      await escribe(casa, reloj(), [{ kind: "payment_rejected", data: { paymentId } }]);
      const pago = casa.pagos.payments[paymentId];
      if (pago === undefined) throw errorDe("payment_not_found");
      return paymentOut(pago, casa.estado, casa.cargos);
    },
  };

  const purchases: LocalPurchasesApi = {
    create: async (houseId, input) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      // El mes de la compra: el que viene o, si no, el mes de ahora.
      const periodo = input.period ?? periodOf(new Date(reloj()));
      const chargeId = looseChargeIdOf(periodo);
      const paymentId = uuidDe(aleatorio);
      // Sin pagadores, paga quien registra la compra, entero.
      const pagadores = input.payers ?? [{
        userId: persona.personId,
        amountCents: input.amountCents,
      }];
      const cargo: Record<string, unknown> = {
        chargeId,
        name: input.name,
        category: input.category,
        amountCents: input.amountCents,
        period: periodo,
      };
      // En el libro, las personas son `personId` (como en el resto de eventos).
      if (input.allocations !== undefined) {
        cargo.allocations = input.allocations.map((parte) => ({
          personId: parte.userId,
          weight: parte.weight,
        }));
      }
      const pago: Record<string, unknown> = {
        paymentId,
        // El pago de una compra es el de una compra.
        isPurchase: true,
        paidAt: input.paidAt,
        payers: pagadores.map((pagador) => ({
          userId: pagador.userId,
          amountCents: pagador.amountCents,
        })),
        // El pago cubre el cargo suelto de esta misma compra.
        chargeIds: [chargeId],
      };
      if (input.note !== undefined) pago.note = input.note;
      // Los dos eventos, en este orden: el cargo y luego su pago.
      await escribe(casa, reloj(), [
        { kind: "charge_created", data: cargo },
        { kind: "payment_created", data: pago },
      ]);
      const compra = casa.compras.purchases[paymentId];
      if (compra === undefined) throw errorDe("purchase_not_found");
      return purchaseOut(compra, casa.estado, casa.cargos);
    },
  };

  const balances: LocalBalancesApi = {
    house: async (houseId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const balance = houseBalance(casa.saldos);
      return {
        potCents: balance.potCents,
        potReservedCents: balance.potReservedCents,
        potFreeCents: balance.potFreeCents,
        // En local no hay nombre de usuario: la persona es su id.
        people: balance.people.map((linea) => ({ ...linea, username: "" })),
      };
    },
    person: async (houseId, userId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const detalle = personBalance(casa.saldos, userId);
      // Quien nunca estuvo en la casa no tiene detalle.
      if (detalle === null) throw errorDe("member_not_found");
      return detalle;
    },
    expensesStatus: async (houseId, period) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      if (period !== undefined && parsePeriod(period) === null) {
        throw errorDe("validation", [{
          field: "period",
          message: "el periodo tiene que ser YYYY-MM",
        }]);
      }
      return expensesStatus(casa.estado, casa.cargos, casa.pagos, period);
    },
    month: async (houseId, period) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      // Un mes que no vale es un mes que no hay (como en el servidor).
      if (parsePeriod(period) === null) throw errorDe("not_found");
      return monthSummary(casa.saldos, casa.cargos, casa.aportaciones, casa.pagos, period);
    },
  };

  return {
    houses,
    members,
    expenses,
    invites,
    charges,
    contributions,
    payments,
    purchases,
    balances,
  };
}

/** La casa, con su libro y su estado: lo que tiene el cliente de una casa. */
interface Casa {
  /** El id de la casa. */
  houseId: string;
  /** El libro de la casa. */
  libro: Book;
  /** La persona de este dispositivo. */
  persona: Person;
  /** El estado de la casa (con las bajas vencidas ya aplicadas). */
  estado: HouseState;
  /** El estado del catálogo de gastos. */
  gastos: ExpenseState;
  /** El estado de los cargos (se calculan al plegar). */
  cargos: ChargeState;
  /** El estado de las aportaciones al bote. */
  aportaciones: ContributionState;
  /** El estado de los pagos de gastos. */
  pagos: PaymentState;
  /** El estado de las compras puntuales. */
  compras: PurchaseState;
  /** El estado de los saldos (se calculan, no se guardan). */
  saldos: BalanceState;
  /** Los rechazos del plegado (con el `code` de cada uno). */
  rechazos: RejectedEvent[];
}

/**
 * El estado de una casa: el plegado de su libro.
 *
 * Las bajas de admin **vencidas** se aplican al consultar (con el `now` de la
 * consulta), como en el servidor.
 *
 * El dinero va detrás: los cargos se calculan con los gastos, los pagos con los
 * cargos, las compras con los cargos y los pagos, y los saldos con todo lo
 * anterior. Cada reductor va después del que necesita.
 */
function estadoDe(libro: Book, ahora: number): Omit<Casa, "houseId" | "libro" | "persona"> {
  const crudo = foldHouse(libro);
  const rechazosCasa = libro.rejected.slice();
  const estado = applyDueDemotions(crudo, ahora);
  const gastos = foldExpenses(libro, estado);
  const rechazosGastos = libro.rejected.slice();
  // Los cargos se calculan **hasta el mes de `now`**: el mes en curso sale sin
  // que nadie los genere.
  const cargos = foldCharges(libro, estado, gastos, ahora);
  const rechazosCargos = libro.rejected.slice();
  const aportaciones = foldContributions(libro, estado);
  const rechazosAportaciones = libro.rejected.slice();
  const pagos = foldPayments(libro, estado, cargos);
  const rechazosPagos = libro.rejected.slice();
  const compras = foldPurchases(libro, estado, cargos, pagos);
  const rechazosCompras = libro.rejected.slice();
  // Los saldos no se pliegan: se calculan con lo que ya está plegado.
  const saldos = foldBalances(estado, cargos, aportaciones, pagos);
  return {
    estado,
    gastos: conResponsabilidades(gastos, libro),
    cargos,
    aportaciones,
    pagos,
    compras,
    saldos,
    // Cada plegado vacía los rechazos del libro: se guardan los de todos.
    rechazos: [
      ...rechazosCasa,
      ...rechazosGastos,
      ...rechazosCargos,
      ...rechazosAportaciones,
      ...rechazosPagos,
      ...rechazosCompras,
    ],
  };
}

/** Quien pregunta tiene que ser miembro de la casa (si no, para ella no existe). */
function exigeMiembro(casa: Casa): void {
  if (casa.estado.members[casa.persona.personId] === undefined) throw errorDe("not_found");
}

/** Quien pregunta tiene que ser admin de la casa. */
function exigeAdmin(casa: Casa): void {
  exigeMiembro(casa);
  const rol = casa.estado.members[casa.persona.personId].role;
  if (rol !== "admin") throw errorDe("forbidden");
}

/** Quien pregunta tiene que ser editor o admin de la casa. */
function exigeEditor(casa: Casa): void {
  exigeMiembro(casa);
  const rol = casa.estado.members[casa.persona.personId].role;
  if (rol === "member") throw errorDe("forbidden");
}

/**
 * Si la persona es la **única** admin de la casa: quitarla dejaría la casa sin
 * admins (y eso no se permite).
 */
function esLaUnicaAdmin(estado: HouseState, personId: string): boolean {
  const miembro = estado.members[personId];
  if (miembro === undefined || miembro.role !== "admin") return false;
  let admins = 0;
  for (const persona of Object.keys(estado.members)) {
    if (estado.members[persona].role === "admin") admins++;
  }
  return admins === 1;
}

/** El orden de las categorías: los fijos, los variables y los asignados. */
const ORDEN_CATEGORIAS: Record<Category, number> = {
  fixed: 0,
  variable: 1,
  assigned: 2,
};

/**
 * Los `code` de la API con su estado y su texto: los del servidor de Deno,
 * **letra por letra** (los que la interfaz enseña).
 */
const ERRORES: Record<string, { status: number; message: string }> = {
  not_found: { status: 404, message: "Casa no encontrada" },
  forbidden: { status: 403, message: "No tienes permiso para esto" },
  last_admin: { status: 409, message: "La casa necesita al menos un admin" },
  already_member: { status: 409, message: "Esa persona ya es miembro de la casa" },
  member_not_found: { status: 404, message: "Esa persona no es miembro de la casa" },
  no_pending_demotion: { status: 404, message: "No hay ningún cambio de admin pendiente" },
  own_decision: { status: 403, message: "Solo quien decidió dejar de ser admin puede cancelarlo" },
  expense_not_found: { status: 404, message: "Gasto no encontrado" },
  not_assigned: { status: 409, message: "Solo los gastos asignados tienen reparto propio" },
  allocation_not_member: {
    status: 409,
    message: "En el reparto hay alguien que no es miembro de la casa",
  },
  responsible_not_member: {
    status: 409,
    message: "Entre los responsables hay alguien que no es miembro de la casa",
  },
  invite_code_invalid: { status: 409, message: "Ese código no vale. Pide otro a quien te invitó." },
  invite_not_found: { status: 404, message: "Invitación no encontrada" },
  responsibility_not_pending: { status: 409, message: "No tienes este gasto pendiente de aceptar" },
  unauthorized: { status: 401, message: "No autenticado" },
  validation: { status: 422, message: "Datos no válidos" },
  // Los del dinero (L4.7): los mismos `code` y los mismos textos del servidor
  // de Deno.
  charge_not_found: { status: 404, message: "Cargo no encontrado" },
  contribution_not_found: { status: 404, message: "Aportación no encontrada" },
  payment_not_found: { status: 404, message: "Pago no encontrado" },
  member_has_balance: {
    status: 409,
    message: "No se puede salir de la casa con saldo pendiente",
  },
  not_pending: { status: 409, message: "Ya está confirmado o rechazado: no se puede cambiar" },
  not_creator: { status: 403, message: "Solo quien lo registró puede cambiarlo" },
  own_needs_other_treasurer: {
    status: 403,
    message: "Lo tuyo lo tiene que confirmar otro tesorero",
  },
  charge_already_paid: { status: 409, message: "Alguno de esos cargos ya está pagado" },
  charges_mixed: { status: 409, message: "Los cargos de un pago tienen que ser del mismo gasto" },
  payer_not_member: { status: 409, message: "Quien paga tiene que ser de la casa" },
  pot_needs_treasurer: { status: 403, message: "Solo un tesorero puede pagar desde el bote" },
  no_participants: {
    status: 409,
    message: "No hay nadie en la casa entre quien repartir este cargo",
  },
  not_treasurer: { status: 403, message: "Solo el tesorero puede hacer esto" },
  purchase_not_found: { status: 404, message: "La compra no existe" },
  purchase_mismatch: {
    status: 409,
    message: "El pago de la compra no cubre el cargo de la compra",
  },
};

/**
 * Los rechazos del reductor, con el `code` de la API que les corresponde.
 *
 * Los que no están aquí son de la maquinaria (como `unknown_kind`) y no se
 * traducen: son fallos de la propia maquinaria, no de la acción.
 */
const RECHAZOS: Record<string, string> = {
  not_admin: "forbidden",
  not_editor: "forbidden",
  not_creator: "not_creator",
  not_trusted_contact: "forbidden",
  not_member: "member_not_found",
  last_admin: "last_admin",
  own_decision: "own_decision",
  expense_not_found: "expense_not_found",
  not_assigned: "not_assigned",
  allocation_not_member: "allocation_not_member",
  responsible_not_member: "responsible_not_member",
  // Los del dinero: cada rechazo tiene su `code` (los del servidor de Deno).
  not_pending: "not_pending",
  not_treasurer: "not_treasurer",
  own_needs_other_treasurer: "own_needs_other_treasurer",
  contribution_not_found: "contribution_not_found",
  payment_not_found: "payment_not_found",
  charge_not_found: "charge_not_found",
  charges_mixed: "charges_mixed",
  charge_already_paid: "charge_already_paid",
  payer_not_member: "payer_not_member",
  pot_needs_treasurer: "pot_needs_treasurer",
  no_participants: "no_participants",
  purchase_not_found: "purchase_not_found",
  purchase_mismatch: "purchase_mismatch",
  validation: "validation",
};

/** Un `ApiError` con el `code`, el estado y el texto del servidor de Deno. */
function errorDe(code: string, details?: { field: string; message: string }[]): ApiError {
  const error = ERRORES[code];
  if (error === undefined) return new ApiError(500, "unexpected", `Error inesperado (${code})`);
  return new ApiError(error.status, code, error.message, details);
}

/**
 * Traduce a `ApiError` los errores de los módulos del núcleo local (que
 * lanzan `Error` con un texto).
 *
 * `null` si el error no es de los conocidos: entonces sale tal cual (no se
 * inventa un `code`).
 */
function traduce(error: unknown): ApiError | null {
  const mensaje = error instanceof Error ? error.message : "";
  switch (mensaje) {
    case "solo un admin puede anadir a alguien":
    case "solo un admin puede invitar":
    case "solo un admin puede ver las invitaciones":
    case "solo un admin puede revocar una invitacion":
      return errorDe("forbidden");
    case "ese codigo no es un codigo de persona":
      return errorDe("validation", [{
        field: "code",
        message: "ese codigo no es un codigo de persona",
      }]);
    case "esa persona ya es miembro de la casa":
      return errorDe("already_member");
    case "maxUses fuera de rango":
      return errorDe("validation", [{ field: "maxUses", message: "maxUses fuera de rango" }]);
    case "days fuera de rango":
      return errorDe("validation", [{ field: "days", message: "days fuera de rango" }]);
    case "invite_not_found":
      return errorDe("invite_not_found");
    case "ese codigo no es un codigo de invitacion":
    case "invite_expired":
    case "invite_revoked":
    case "invite_used":
      return errorDe("invite_code_invalid");
  }
  return null;
}

/**
 * El `code` con el que el reductor rechazó un evento (si lo rechazó).
 *
 * `unknown_kind` no es un rechazo: solo dice que ese reductor no conoce ese
 * tipo de suceso (el otro reductor es el que dice si el evento vale).
 */
function rechazoDe(rechazos: RejectedEvent[], evento: Event): string | null {
  for (const rechazo of rechazos) {
    if (rechazo.event.id !== evento.id) continue;
    if (rechazo.code === "unknown_kind") continue;
    // Un reductor que no cuenta un suceso que no es suyo no dice nada de él.
    if (!rechazoVale(evento, rechazo.code)) continue;
    return rechazo.code;
  }
  return null;
}

/**
 * Si el rechazo de un evento vale para ese evento.
 *
 * El reductor de las compras (L4.5) solo cuenta los **pagos de una compra**: un
 * pago de gastos no es suyo, así que su `purchase_not_found` no es un fallo (el
 * que dice si el pago vale es el reductor de los pagos, L4.4).
 */
function rechazoVale(evento: Event, code: string): boolean {
  if (code !== "purchase_not_found") return true;
  if (evento.kind !== "payment_created") return true;
  return evento.data.isPurchase === true;
}

/**
 * Las claves públicas de los autores de los eventos, para comprobar sus
 * firmas.
 *
 * Las trae el propio libro: cada `member_added` (y `member_joined`) lleva las
 * claves de quien entra, y el `house_created` las de quien crea la casa.
 */
function clavesPublicas(eventos: Event[]): Record<string, string> {
  const claves: Record<string, string> = {};
  for (const evento of eventos) {
    const clave = textoDe(evento.data, "signingPublicKey");
    if (clave === null) continue;
    // El `house_created` no dice de quién es: es de quien lo escribió.
    const persona = evento.kind === "house_created"
      ? evento.author
      : textoDe(evento.data, "personId");
    if (persona === null) continue;
    claves[persona] = clave;
  }
  return claves;
}

/**
 * Los `responsibility_changed` del libro: el `status` de cada responsable.
 *
 * El reductor del catálogo (L3.3) todavía no conoce este suceso, así que el
 * cliente lo aplica: sin esto no se podría contestar ni saber si alguien ya
 * contestó.
 */
function conResponsabilidades(gastos: ExpenseState, libro: Book): ExpenseState {
  const copia: ExpenseState = { expenses: { ...gastos.expenses } };
  let cambiado = false;
  for (const evento of libro.known()) {
    if (evento.kind !== "responsibility_changed") continue;
    const expenseId = textoDe(evento.data, "expenseId");
    const personId = textoDe(evento.data, "personId");
    const status = textoDe(evento.data, "status");
    if (expenseId === null || personId === null) continue;
    if (status !== "accepted" && status !== "rejected") continue;
    const gasto = copia.expenses[expenseId];
    if (gasto === undefined) continue;
    const responsibles: ExpenseResponsible[] = gasto.responsibles.map((responsable) =>
      responsable.personId === personId ? { ...responsable, status } : responsable
    );
    copia.expenses[expenseId] = { ...gasto, responsibles };
    cambiado = true;
  }
  return cambiado ? copia : gastos;
}

/** El último evento del libro: el que se acaba de escribir. */
function ultimoEvento(libro: Book): Event[] {
  const todos = libro.known();
  return todos.length === 0 ? [] : [todos[todos.length - 1]];
}

/** Cuándo se creó la casa: el `at` del evento `house_created`. */
function creadoEn(libro: Book): number {
  for (const evento of libro.known()) {
    if (evento.kind === "house_created") return evento.at;
  }
  return 0;
}

/** El texto de los datos de un evento, o `null` si no es una cadena. */
function textoDe(datos: unknown, campo: string): string | null {
  if (typeof datos !== "object" || datos === null) return null;
  const valor: unknown = Reflect.get(datos, campo);
  return typeof valor === "string" ? valor : null;
}

/** Un id de gasto: un UUID v4 con el aleatorio inyectado. */
function uuidDe(aleatorio: () => number): string {
  const bytes = new Uint8Array(16);
  for (let i = 0; i < bytes.length; i++) {
    const valor = Math.floor(aleatorio() * 256);
    bytes[i] = valor < 0 ? 0 : valor > 255 ? 255 : valor;
  }
  // La versión (4) y la variante, como en cualquier UUID v4.
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${
    hex.slice(20)
  }`;
}

/** El aleatorio por defecto: el de WebCrypto (nunca el del lenguaje). */
function aleatorioPorDefecto(): number {
  const bytes = new Uint8Array(1);
  crypto.getRandomValues(bytes);
  return bytes[0] / 256;
}

/** La caja sellada, en bytes (para poder mandarla en el buzón). */
function cajaEnBytes(caja: { ephemeralPublicKey: string; box: string }): Uint8Array {
  return new TextEncoder().encode(JSON.stringify(caja));
}

/** Los bytes en base64url: el alfabeto de la URL (`-` y `_`) y sin relleno. */
function aBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Los bytes de un texto en base64url, o `null` si el texto no lo es. */
function deBase64Url(texto: string): Uint8Array | null {
  if (texto.length === 0 || texto.length % 4 === 1) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(texto)) return null;
  const conRelleno = texto.replace(/-/g, "+").replace(/_/g, "/");
  const relleno = (4 - (conRelleno.length % 4)) % 4;
  try {
    const binario = atob(conRelleno + "=".repeat(relleno));
    const bytes = new Uint8Array(binario.length);
    for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

/** Un texto en base64 estándar (lo que habla el protocolo de popdata). */
function aBase64Estandar(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario);
}
