// El reloj del dispositivo: la hora que se usa para escribir los sucesos y para
// decidir el mes en curso.
//
// La hora del dispositivo **puede estar muy mal**: hay ordenadores con la pila
// de la BIOS gastada que arrancan en el año 2000 (o en el 2010, o en un año
// del futuro), y hay móviles con la hora cambiada a mano. **Una hora mala no
// puede descuadrar las cuentas ni saltarse un plazo**, así que la hora buena es
// la del **servidor** (la cabecera `Date` de sus respuestas) y el dispositivo
// guarda el **desfase** entre las dos horas.
//
// - **Con desfase**: `now()` es la hora del dispositivo con el desfase (la del
//   servidor).
// - **Sin desfase** (el dispositivo todavía no ha hablado con el servidor): la
//   hora del dispositivo, pero **nunca menor** que la última hora buena que se
//   sabe: el `at` más alto de los sucesos **de este dispositivo** (los de los
//   demás no sirven de referencia: su reloj también puede estar mal) ni que la
//   fecha en que se construyó la app (`BUILD_TIME`: un dispositivo con la fecha
//   mal no puede escribir sucesos de antes de que la app existiera).
//
// Y `isSuspect()` dice si la hora del dispositivo es **sospechosa**: si el
// desfase pasa de cinco minutos, o si (sin desfase) la fecha del dispositivo es
// imposible (anterior a la construcción de la app, o más de cinco años
// después).
import { type Store } from "./store.ts";

/**
 * La fecha de construcción que usa el núcleo cuando nadie pone la suya.
 *
 * Es anterior a las fechas con las que trabajan los tests del núcleo: así una
 * fecha de test no parece «imposible».
 */
const FECHA_DE_RESERVA = new Date("2026-01-01T00:00:00Z").getTime();

/**
 * La fecha en que se construyó la app.
 *
 * La app la pone al compilar (Vite la deja como una constante): así el núcleo
 * sabe qué fecha es «imposible» para el dispositivo. Sin ella (los tests del
 * núcleo) se usa la de esta versión del núcleo.
 */
export const BUILD_TIME: number = fechaDeConstruccion();

/** La fecha de construcción que la app pone al compilar (Vite la sustituye). */
declare const __BUILD_TIME__: number;

/** Los cinco minutos de desfase que ya hacen sospechosa la hora del dispositivo. */
export const CINCO_MINUTOS = 5 * 60 * 1000;

/** Los cinco años (para saber si la fecha del dispositivo es imposible). */
const CINCO_ANIOS = 5 * 365 * 24 * 60 * 60 * 1000;

/**
 * El reloj del dispositivo: la hora buena y si la del dispositivo es de fiar.
 */
export interface TrustedClock {
  /** La hora buena del dispositivo (milisegundos desde 1970). */
  now(): number;
  /**
   * Si la hora del dispositivo es **sospechosa**: si no se fía de ella, ningún
   * plazo se da por cumplido y la app avisa.
   */
  isSuspect(): boolean;
  /** La hora del servidor que se sabe (o `null` si no se ha hablado con ninguno). */
  serverAt(): number | null;
  /**
   * Pone la hora del servidor (la de la cabecera `Date` de una respuesta) y
   * guarda el desfase con el reloj del dispositivo.
   */
  setServerAt(serverAt: number): Promise<void>;
  /**
   * Carga el desfase guardado (y la última hora buena que se sabe).
   *
   * Hay que llamarlo al arrancar: hasta entonces el reloj no sabe nada del
   * servidor.
   */
  cargar(): Promise<void>;
}

/**
 * Crea el reloj del dispositivo.
 *
 * `deviceNow` es el reloj del dispositivo (`() => Date.now()`): **solo** él se
 * pasa aquí. `store` es el almacén del dispositivo: en él se guarda el
 * desfase con la hora del servidor.
 */
export function createTrustedClock(store: Store, deviceNow: () => number): TrustedClock {
  /** El desfase con el servidor (si se sabe): la hora del servidor menos la del dispositivo. */
  let offset: number | null = null;
  /** La hora del servidor (la última que se sabe). */
  let serverAt: number | null = null;
  /** La última hora buena que se sabe (sin desfase): la mayor de las que hay. */
  let ultimaBuena = 0;

  /**
   * La hora buena: la del dispositivo con el desfase, o (sin desfase) la del
   * dispositivo con el suelo de la última hora buena que se sabe.
   */
  function now(): number {
    const delDispositivo = deviceNow();
    // Con desfase: la hora del servidor (el desfase ya está aplicado).
    if (offset !== null) return delDispositivo + offset;
    // Sin desfase: la del dispositivo, pero nunca menor que la última hora
    // buena que se sabe (el `at` más alto de los sucesos de este dispositivo) ni
    // que la fecha en que se construyó la app: un dispositivo con la fecha mal
    // (el año 2000) no puede escribir sucesos ni calcular meses de antes de que
    // la app existiera.
    return Math.max(delDispositivo, ultimaBuena, BUILD_TIME);
  }

  /** Si la hora del dispositivo es sospechosa. */
  function isSuspect(): boolean {
    const delDispositivo = deviceNow();
    if (offset !== null) {
      // El desfase guardado es demasiado grande: el reloj del dispositivo va
      // muy lejos de la hora del servidor (lo sabe la última lectura).
      return Math.abs(offset) > CINCO_MINUTOS;
    }
    // Sin desfase: la fecha del dispositivo tiene que ser posible (no puede ser
    // anterior a la construcción de la app ni de más de cinco años después).
    return delDispositivo < BUILD_TIME || delDispositivo > BUILD_TIME + CINCO_ANIOS;
  }

  /** Pone la hora del servidor y guarda el desfase con el reloj del dispositivo. */
  async function setServerAt(nueva: number): Promise<void> {
    const delDispositivo = deviceNow();
    offset = nueva - delDispositivo;
    serverAt = nueva;
    // La hora del servidor es, además, la última hora buena que se sabe.
    if (nueva > ultimaBuena) ultimaBuena = nueva;
    await store.saveClockOffset({ offset, serverAt: nueva });
  }

  /** Carga el desfase guardado y la última hora buena que se sabe. */
  async function cargar(): Promise<void> {
    const guardado = await store.loadClockOffset();
    if (guardado !== null) {
      offset = guardado.offset;
      serverAt = guardado.serverAt;
      if (guardado.serverAt > ultimaBuena) ultimaBuena = guardado.serverAt;
      return;
    }
    // Sin desfase: la última hora buena que se sabe es el `at` más alto de los
    // sucesos **de este dispositivo** (los de los demás no sirven de
    // referencia: su reloj puede estar muy mal).
    const identidad = await store.loadIdentity();
    if (identidad === null) return;
    for (const libro of await store.listBooks()) {
      for (const suceso of await store.loadEvents(libro)) {
        if (suceso.device !== identidad.deviceId) continue;
        if (suceso.at > ultimaBuena) ultimaBuena = suceso.at;
      }
    }
  }

  return {
    now,
    isSuspect,
    serverAt: () => serverAt,
    setServerAt,
    cargar,
  };
}

/**
 * La fecha en que se construyó la app.
 *
 * La app la pone al compilar (Vite sustituye `__BUILD_TIME__` por la fecha de
 * la construcción). Sin ella (los tests del núcleo), la de esta versión.
 */
function fechaDeConstruccion(): number {
  if (typeof __BUILD_TIME__ === "number") return __BUILD_TIME__;
  return FECHA_DE_RESERVA;
}
