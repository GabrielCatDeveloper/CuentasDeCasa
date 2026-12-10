// El canal entre dos dispositivos conectados: la interfaz `PeerChannel` (en el
// navegador, un `RTCDataChannel`) y el canal en memoria de los tests.
// El canal en memoria es una «red de mentira»: dos canales se conectan entre
// ellos y lo que manda uno lo recibe el otro. No usa el reloj ni la red.

/**
 * El canal entre dos dispositivos conectados (en el navegador, un
 * `RTCDataChannel`).
 *
 * Los mensajes son **textos JSON**. Los que el motor manda son los de
 * `sync.ts`; los de `signal` los manda la interfaz.
 */
export interface PeerChannel {
  /** Manda un mensaje por el canal. */
  send(message: string): void;
  /** Avisa cuando llega un mensaje. */
  onMessage(handler: (message: string) => void): void;
  /** Cierra el canal. */
  close(): void;
}

/** Un canal en memoria con las cosas que los tests necesitan de él. */
export interface MemoryChannel extends PeerChannel {
  /** Los mensajes que se han mandado por el canal, en orden. */
  readonly sent: string[];
  /** Si el canal está cerrado. */
  readonly closed: boolean;
  /** El canal con el que está conectado (si lo está), o `null`. */
  readonly peer: MemoryChannel | null;
}

/** Lo que un canal en memoria guarda por dentro. */
interface Estado {
  /** Los mensajes que se han mandado, en orden. */
  enviados: string[];
  /** Si el canal está cerrado. */
  cerrado: boolean;
  /** El manejador de lo que llega (solo hay uno: el del motor). */
  manejador: ((message: string) => void) | null;
  /** El canal con el que está conectado. */
  par: MemoryChannel | null;
}

/**
 * El estado de cada canal en memoria, por el canal al que pertenece.
 *
 * WeakMap y no un campo del canal: así el canal que se ve desde fuera es solo
 * la interfaz (nadie puede tocar su estado por la puerta de atrás).
 */
const estados = new WeakMap<MemoryChannel, Estado>();

/**
 * Un canal en memoria, para los tests.
 *
 * `createMemoryChannel()` devuelve un canal **suelto**: dos canales se
 * conectan con `connectChannels(a, b)` (y se desconectan con
 * `disconnectChannels(a, b)`).
 */
export function createMemoryChannel(): PeerChannel & MemoryChannel {
  const estado: Estado = {
    enviados: [],
    cerrado: false,
    manejador: null,
    par: null,
  };
  const canal: MemoryChannel = {
    get sent(): string[] {
      return estado.enviados;
    },
    get closed(): boolean {
      return estado.cerrado;
    },
    get peer(): MemoryChannel | null {
      return estado.par;
    },
    send(message: string): void {
      // Un canal cerrado no manda nada: no lanza y el mensaje no sale.
      if (estado.cerrado) return;
      estado.enviados.push(message);
      const otro = estado.par;
      if (otro === null) return;
      const estadoOtro = estados.get(otro);
      // Un canal cerrado no recibe nada (y si el otro no es de memoria, tampoco).
      if (estadoOtro === undefined || estadoOtro.cerrado) return;
      estadoOtro.manejador?.(message);
    },
    onMessage(handler: (message: string) => void): void {
      // Solo hay un manejador: el nuevo sustituye al viejo.
      estado.manejador = handler;
    },
    close(): void {
      estado.cerrado = true;
    },
  };
  estados.set(canal, estado);
  return canal;
}

/** Conecta dos canales en memoria: lo que manda uno, lo recibe el otro. */
export function connectChannels(a: MemoryChannel, b: MemoryChannel): void {
  const estadoA = estados.get(a);
  const estadoB = estados.get(b);
  if (estadoA === undefined || estadoB === undefined) return;
  // Si los dos ya estaban conectados entre sí, no se toca nada (conectarlos
  // otra vez no puede romper el enlace que ya está).
  if (estadoA.par === b && estadoB.par === a) return;
  // Un canal está con uno solo: si alguno estaba con otro, se suelta de él.
  // El enlace nuevo se hace antes de soltar el par antiguo, y al soltar se
  // mira en cada lado que siga apuntando al otro (si ya está con otro, no se
  // toca: el enlace nuevo no se rompe).
  const antesA = estadoA.par;
  const antesB = estadoB.par;
  estadoA.par = b;
  estadoB.par = a;
  if (antesA !== null) soltarPar(antesA, a);
  if (antesB !== null) soltarPar(antesB, b);
}

/** Desconecta dos canales en memoria. */
export function disconnectChannels(a: MemoryChannel, b: MemoryChannel): void {
  // No lanza si no estaban conectados: simplemente no hay nada que cortar.
  soltarPar(a, b);
}

/**
 * Suelta los dos lados de un par: cada uno queda suelto si sigue apuntando
 * al otro (si ya está con otro, no se toca).
 */
function soltarPar(a: MemoryChannel, b: MemoryChannel): void {
  const estadoA = estados.get(a);
  const estadoB = estados.get(b);
  if (estadoA !== undefined && estadoA.par === b) estadoA.par = null;
  if (estadoB !== undefined && estadoB.par === a) estadoB.par = null;
}
