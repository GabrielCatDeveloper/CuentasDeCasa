// El servidor de las pruebas de extremo a extremo.
//
// Sirve la interfaz ya construida (`ui/dist`) y habla con el **backend real**
// (el puente de Rust, `crates/cdc-app/examples/puente.rs`) por el **mismo
// origen**: la app no hace ninguna petición a un host remoto.
//
// Lo que entiende:
//
//   - `GET  /...`      → los ficheros de `ui/dist` (el `index.html` lleva el
//                         script del puente);
//   - `GET  /puente.js`→ el script que pone el `invoke` de Tauri en la página;
//   - `POST /comando`  → un comando del backend (`{perfil, comando, args}`);
//   - `POST /perfil`   → un perfil nuevo (un almacén vacío) para una prueba.
//
// No usa Vite: el servidor tiene que ser mínimo y sin dependencias.
import { spawn } from "node:child_process";
import { createReadStream, existsSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = fileURLToPath(new URL("../dist/", import.meta.url));
const RAIZ_REPO = fileURLToPath(new URL("../../", import.meta.url));
const PUERTO = Number(process.env.PUERTO ?? 4173);
const BINARIO =
  process.env.CDC_PUENTE ??
  join(
    RAIZ_REPO,
    "target",
    "debug",
    "examples",
    process.platform === "win32" ? "puente.exe" : "puente",
  );

const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
};

// El script que se mete en la página: el `invoke` de Tauri, pero hablando con
// el backend real por el mismo origen.
const PUENTE_JS = `// El puente de las pruebas: cada llamada va al backend real.
if (!window.__TAURI__) {
  window.__TAURI__ = {
    core: {
      invoke: async (comando, args) => {
        const respuesta = await fetch("/comando", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            comando: comando,
            args: args ?? {},
            perfil: window.__CDC_PERFIL__ ?? "",
          }),
        });
        const cuerpo = await respuesta.json();
        if (!cuerpo.ok) throw cuerpo.error;
        return cuerpo.valor;
      },
    },
  };
}
`;

// Los almacenes de los perfiles: una carpeta propia, que se borra al acabar.
const DIRECTORIO = mkdtempSync(join(tmpdir(), "cdc-e2e-"));
// Las peticiones al puente, en orden: el puente atiende de una en una.
const pendientes = [];
let puente = null;

function arrancaPuente() {
  if (!existsSync(BINARIO)) {
    console.error(
      `No está el puente del backend (${BINARIO}). Se compila con: cargo build -p cdc-app --example puente`,
    );
    process.exit(1);
  }
  puente = spawn(BINARIO, [], {
    env: { ...process.env, CDC_PUENTE_DIR: DIRECTORIO },
    stdio: ["pipe", "pipe", "inherit"],
  });
  let buffer = "";
  puente.stdout.setEncoding("utf8");
  puente.stdout.on("data", (trozo) => {
    buffer += trozo;
    let corte = buffer.indexOf("\n");
    while (corte >= 0) {
      const linea = buffer.slice(0, corte);
      buffer = buffer.slice(corte + 1);
      const esperando = pendientes.shift();
      if (esperando !== undefined) {
        try {
          esperando.resolve(JSON.parse(linea));
        } catch (error) {
          esperando.reject(error);
        }
      }
      corte = buffer.indexOf("\n");
    }
  });
  puente.on("exit", (codigo) => {
    console.error(`El puente del backend se paró (código ${codigo}).`);
    process.exit(codigo ?? 1);
  });
}

/** Un comando del backend: lo mismo que la app, pero por la línea. */
function comando(perfil, nombre, args) {
  return new Promise((resolve, reject) => {
    pendientes.push({ resolve, reject });
    puente.stdin.write(`${JSON.stringify({ perfil, comando: nombre, args })}\n`);
  });
}

/** Un perfil nuevo: un almacén vacío, para que una prueba no vea otra. */
let contador = 0;
function nuevoPerfil() {
  contador += 1;
  return `perfil-${process.pid}-${contador}`;
}

/** El cuerpo de una petición, como JSON. */
function cuerpoJson(peticion) {
  return new Promise((resolve, reject) => {
    let cuerpo = "";
    peticion.on("data", (trozo) => {
      cuerpo += trozo;
    });
    peticion.on("end", () => {
      try {
        resolve(cuerpo === "" ? {} : JSON.parse(cuerpo));
      } catch (error) {
        reject(error);
      }
    });
    peticion.on("error", reject);
  });
}

const servidor = createServer(async (peticion, respuesta) => {
  const url = new URL(peticion.url ?? "/", "http://127.0.0.1");

  if (peticion.method === "POST" && url.pathname === "/comando") {
    try {
      const { perfil, comando: nombre, args } = await cuerpoJson(peticion);
      const cuerpo = await comando(String(perfil ?? ""), String(nombre ?? ""), args ?? {});
      respuesta.writeHead(200, { "content-type": "application/json" });
      respuesta.end(JSON.stringify(cuerpo));
    } catch (error) {
      respuesta.writeHead(500, { "content-type": "application/json" });
      respuesta.end(JSON.stringify({ ok: false, error: { message: String(error) } }));
    }
    return;
  }

  if (peticion.method === "POST" && url.pathname === "/perfil") {
    respuesta.writeHead(200, { "content-type": "application/json" });
    respuesta.end(JSON.stringify({ id: nuevoPerfil() }));
    return;
  }

  if (url.pathname === "/puente.js") {
    respuesta.writeHead(200, { "content-type": "text/javascript; charset=utf-8" });
    respuesta.end(PUENTE_JS);
    return;
  }

  // Los ficheros de la interfaz.
  const camino = normalize(decodeURIComponent(url.pathname));
  let fichero = join(RAIZ, camino);
  if (!fichero.startsWith(RAIZ) || !existsSync(fichero) || statSync(fichero).isDirectory()) {
    fichero = join(RAIZ, "index.html");
  }
  const tipo = TIPOS[extname(fichero)] ?? "application/octet-stream";
  if (fichero.endsWith("index.html")) {
    // El `index.html` lleva el script del puente.
    const html = createReadStream(fichero, "utf8");
    respuesta.writeHead(200, { "content-type": tipo });
    html.on("data", (trozo) => {
      respuesta.write(String(trozo).replace("</body>", '  <script src="/puente.js"></script>\n  </body>'));
    });
    html.on("end", () => respuesta.end());
    return;
  }
  respuesta.writeHead(200, { "content-type": tipo });
  createReadStream(fichero).pipe(respuesta);
});

function limpiar() {
  try {
    if (puente !== null) puente.kill();
  } catch {
    // si ya está parado, no hay nada que hacer
  }
  try {
    rmSync(DIRECTORIO, { recursive: true, force: true });
  } catch {
    // si ya no está, no hay nada que borrar
  }
}

process.on("SIGTERM", () => {
  limpiar();
  process.exit(0);
});
process.on("SIGINT", () => {
  limpiar();
  process.exit(0);
});

arrancaPuente();
servidor.listen(PUERTO, "127.0.0.1");
