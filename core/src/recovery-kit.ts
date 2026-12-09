// El archivo de recuperación: quien ha olvidado la contraseña elige el archivo
// que descargó antes y la app saca de él el usuario y el código. Aquí solo se
// lee el texto; si el código vale o no, lo decide el servidor.

/** Lo que la app necesita del archivo de recuperación para `recover`. */
export interface RecoveryKit {
  username: string;
  recoveryCode: string;
}

/** La primera línea del archivo: si no es esta, el archivo no es de recuperación. */
const CABECERA = "CuentasDeCasa — código de recuperación";

/** Las líneas del archivo: sin el BOM y con los finales de línea de Windows. */
function lineas(text: string): string[] {
  return text.replace(/^\uFEFF/, "").split(/\r?\n/);
}

/** Lo que va detrás de una etiqueta (como `Usuario:`), sin espacios al lado. */
function valor(lineasDelArchivo: string[], etiqueta: string): string {
  for (const linea of lineasDelArchivo) {
    if (linea.startsWith(etiqueta)) return linea.slice(etiqueta.length).trim();
  }
  return "";
}

/**
 * Lee el texto del archivo de recuperación. Devuelve `null` si no es un
 * archivo de recuperación de CuentasDeCasa.
 */
export function parseRecoveryKit(text: string): RecoveryKit | null {
  const lineasDelArchivo = lineas(text);
  // La primera línea con texto tiene que ser la del servidor: por lo demás el
  // archivo no es de recuperación y no se lee.
  const conTexto = lineasDelArchivo.map((linea) => linea.trim()).filter((linea) => linea !== "");
  if (conTexto[0] !== CABECERA) return null;
  const username = valor(lineasDelArchivo, "Usuario:");
  const recoveryCode = valor(lineasDelArchivo, "Código:");
  // Sin las dos líneas no hay nada que mandar al servidor.
  if (username === "" || recoveryCode === "") return null;
  // El formato del código no se mira aquí: eso lo valida el servidor.
  return { username, recoveryCode };
}

/** Si la contraseña repetida es exactamente la misma (y no está vacía). */
export function passwordsMatch(password: string, repeated: string): boolean {
  // Sin recortar espacios: una contraseña puede llevarlos dentro.
  return password !== "" && password === repeated;
}
