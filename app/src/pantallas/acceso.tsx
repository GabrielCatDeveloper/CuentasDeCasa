// El acceso: crear la cuenta (y guardar el archivo de recuperación) y entrar con
// la contraseña. La cuenta no tiene usuario: vive en el dispositivo.
import { useState } from "react";
import { Enlace } from "../rutas.tsx";
import { useSesion } from "../sesion.tsx";
import { useT } from "../i18n/index.tsx";
import { Aviso, Boton, Campo, Interruptor, VentanaAcceso } from "../ui/componentes.tsx";

const MINIMO_CONTRASENA = 8;
/**
 * La app es para mayores de edad (18), o de 16 si están emancipados: con menos,
 * un menor no puede obligarse solo a los términos ni consentir sin sus padres.
 */
const MAYORIA_DE_EDAD = 18;
const EDAD_EMANCIPACION = 16;

/** «Al crear la cuenta aceptas los Términos de uso y has leído la Política de privacidad». */
function AvisoLegalDelRegistro() {
  const { t } = useT();
  const partes = t("registro.legal").split(/(\{terminos\}|\{privacidad\})/);
  return (
    <p className="t-pequeno t-secundario legal-registro">
      {partes.map((parte, i) =>
        parte === "{terminos}"
          ? <Enlace key={i} a="/legal/terminos">{t("legal.terminos")}</Enlace>
          : parte === "{privacidad}"
          ? <Enlace key={i} a="/legal/privacidad">{t("legal.privacidad")}</Enlace>
          : parte
      )}
    </p>
  );
}

/** «Hola, Ana»: entrar en este dispositivo con la contraseña. */
export function Entrar({ nombre, onCrear }: { nombre: string | null; onCrear: () => void }) {
  const { desbloquear } = useSesion();
  const { t, error: textoDeError } = useT();
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function entrar() {
    setOcupado(true);
    setError(null);
    try {
      await desbloquear(contrasena);
    } catch (e) {
      setError(textoDeError(e));
      setOcupado(false);
    }
  }

  return (
    <VentanaAcceso pantalla="acceso">
      <h1 className="t-titulo-pantalla" style={{ textAlign: "center" }}>
        {nombre ? t("acceso.holaNombre", { nombre }) : t("acceso.hola")}
      </h1>
      <form
        style={{ display: "contents" }}
        onSubmit={(e) => {
          e.preventDefault();
          if (!ocupado) void entrar();
        }}
      >
        <Campo
          etiqueta={t("acceso.contrasena")}
          type="password"
          autoComplete="current-password"
          value={contrasena}
          onChange={(e) => setContrasena(e.target.value)}
          autoFocus
          required
        />
        <Boton type="submit" ancho disabled={ocupado}>{t("acceso.entrar")}</Boton>
      </form>
      <Boton tipo="fantasma" ancho onClick={onCrear}>{t("acceso.crearUnaCuenta")}</Boton>
      {/* El aviso va el último: si saliera arriba, al aparecer empujaría el formulario. */}
      {error && <Aviso>{error}</Aviso>}
    </VentanaAcceso>
  );
}

/** «Crear una cuenta»: el nombre, la contraseña dos veces y los ingresos. */
export function CrearCuenta({ onEntrar }: { onEntrar?: () => void }) {
  const { crearCuenta } = useSesion();
  const { t, error: textoDeError } = useT();
  const [nombre, setNombre] = useState("");
  const [edad, setEdad] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [repetida, setRepetida] = useState("");
  const [trabaja, setTrabaja] = useState(false);
  const [emancipado, setEmancipado] = useState(false);
  // Con 16 o 17 años, solo si está emancipado.
  const puedeEmanciparse = /^\d{1,3}$/.test(edad) && Number(edad) >= EDAD_EMANCIPACION &&
    Number(edad) < MAYORIA_DE_EDAD;
  const [ingresos, setIngresos] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const centimos = Math.round(Number(ingresos.replace(/\./g, "").replace(",", ".")) * 100);
  const errores = {
    nombre: nombre.trim() === "" ? t("registro.nombre.falta") : null,
    edad: !/^\d{1,3}$/.test(edad)
      ? t("registro.edad.falta")
      : Number(edad) < EDAD_EMANCIPACION
      ? t("registro.edad.minima")
      : null,
    emancipado: puedeEmanciparse && !emancipado ? t("registro.emancipado.falta") : null,
    contrasena: contrasena.length < MINIMO_CONTRASENA
      ? t("registro.contrasena.corta")
      : null,
    repetida: repetida !== contrasena ? t("registro.contrasena.distintas") : null,
    ingresos: trabaja && !(centimos > 0)
      ? t("registro.ingresos.falta")
      : null,
  };
  const hayErrores = Object.values(errores).some((e) => e !== null);
  // Los errores se enseñan al intentar crearla, no mientras se escribe.
  const ver = (e: string | null) => (enviado ? e : null);

  async function crear() {
    setEnviado(true);
    if (hayErrores) return;
    setOcupado(true);
    setError(null);
    try {
      await crearCuenta({
        name: nombre.trim(),
        age: Number(edad),
        works: trabaja,
        monthlyIncomeCents: trabaja ? centimos : undefined,
        password: contrasena,
      });
    } catch (e) {
      setError(textoDeError(e));
      setOcupado(false);
    }
  }

  return (
    <VentanaAcceso pantalla="acceso">
      <h1 className="t-titulo-pantalla" style={{ textAlign: "center" }}>{t("registro.titulo")}</h1>
      <form
        style={{ display: "contents" }}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!ocupado) void crear();
        }}
      >
        <Campo
          etiqueta={t("registro.nombre")}
          ayuda={t("registro.nombre.ayuda")}
          autoComplete="given-name"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          error={ver(errores.nombre)}
        />
        <Campo
          etiqueta={t("registro.edad")}
          inputMode="numeric"
          value={edad}
          onChange={(e) => setEdad(e.target.value.replace(/\D/g, ""))}
          error={ver(errores.edad)}
        />
        {puedeEmanciparse && (
          <>
            <Interruptor etiqueta={t("registro.emancipado")} valor={emancipado} onCambio={setEmancipado} />
            {ver(errores.emancipado) && <Aviso>{errores.emancipado}</Aviso>}
          </>
        )}
        <Campo
          etiqueta={t("acceso.contrasena")}
          type="password"
          autoComplete="new-password"
          value={contrasena}
          onChange={(e) => setContrasena(e.target.value)}
          error={ver(errores.contrasena)}
        />
        <Campo
          etiqueta={t("registro.repite")}
          type="password"
          autoComplete="new-password"
          value={repetida}
          onChange={(e) => setRepetida(e.target.value)}
          error={ver(errores.repetida)}
        />
        <Aviso tipo="info">{t("registro.aviso")}</Aviso>
        <Interruptor etiqueta={t("registro.trabajas")} valor={trabaja} onCambio={setTrabaja} />
        {trabaja && (
          <Campo
            etiqueta={t("registro.ingresos")}
            ayuda={t("registro.ingresos.ayuda")}
            inputMode="decimal"
            importe
            value={ingresos}
            onChange={(e) => setIngresos(e.target.value)}
            error={ver(errores.ingresos)}
          />
        )}
        <AvisoLegalDelRegistro />
        <Boton type="submit" ancho disabled={ocupado}>{t("registro.crear")}</Boton>
      </form>
      {onEntrar && <Boton tipo="fantasma" ancho onClick={onEntrar}>{t("acceso.yaTengoCuenta")}</Boton>}
      {error && <Aviso>{error}</Aviso>}
    </VentanaAcceso>
  );
}

/** «Guarda tu archivo de recuperación»: justo después de crear la cuenta. */
export function GuardaTuArchivo({ archivo, nombre }: { archivo: string; nombre: string }) {
  const { entrar } = useSesion();
  const { t } = useT();

  function descargar() {
    const url = URL.createObjectURL(new Blob([archivo], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `cuentasdecasa-recuperacion-${nombre.toLowerCase().replace(/\s+/g, "-")}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    entrar();
  }

  return (
    <VentanaAcceso pantalla="acceso">
      <h1 className="t-titulo-pantalla" style={{ textAlign: "center" }}>
        {t("archivo.titulo")}
      </h1>
      <p className="t-cuerpo t-secundario" style={{ margin: 0 }}>
        {t("archivo.explicacion")}
      </p>
      <Boton ancho onClick={descargar}>{t("archivo.descargar")}</Boton>
      <Boton tipo="fantasma" ancho onClick={entrar}>{t("archivo.ahoraNo")}</Boton>
    </VentanaAcceso>
  );
}
