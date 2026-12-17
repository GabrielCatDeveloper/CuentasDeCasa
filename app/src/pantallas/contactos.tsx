// Los contactos de la cuenta personal: la lista («Contactos»), el alta de uno
// nuevo («Nuevo contacto») y el diálogo de que no se puede borrar a uno que
// tiene deudas.
//
// Los contactos son gente que no usa la app: solo los ve quien los apunta (la
// cuenta personal es privada). Lo que un contacto te debe no se calcula aquí:
// lo dice el resumen del núcleo (`account.summary()`).
import { type Contact, isApiError } from "@core";
import { type ReactNode, useId, useState } from "react";
import { useCarga } from "../carga.ts";
import { useT } from "../i18n/index.tsx";
import { volver } from "../rutas.tsx";
import { useAbierta } from "../sesion.tsx";
import {
  Avatar,
  Aviso,
  BarraConVolver,
  Boton,
  BotonEnlace,
  BotonPequeno,
  Campo,
  Fila,
  Ventana,
  VentanaFormulario,
} from "../ui/componentes.tsx";
import { Cargando, ErrorDeCarga } from "./estados.tsx";

/** La inicial de una persona: la primera letra de su nombre. */
function inicial(nombre: string): string {
  return nombre.trim()[0]?.toLocaleUpperCase() ?? "?";
}

/**
 * El diálogo de un solo botón («Entendido»): el de «no se puede borrar».
 *
 * Es el `Dialogo` de la app, pero con un solo botón: el de cancelar se
 * esconde, como en el prototipo. Por eso no se puede usar el componente
 * `Dialogo` (que siempre trae los dos botones).
 */
function DialogoEntendido(
  { abierto, titulo, children, onCerrar }: {
    abierto: boolean;
    titulo: string;
    children: ReactNode;
    onCerrar: () => void;
  },
) {
  const id = useId();
  const { t } = useT();
  return (
    <dialog
      className="dialogo"
      aria-labelledby={id}
      ref={(d) => {
        if (!d) return;
        if (abierto && !d.open) d.showModal();
        if (!abierto && d.open) d.close();
      }}
      onCancel={(e) => {
        e.preventDefault();
        onCerrar();
      }}
    >
      <h2 id={id} className="t-titulo-seccion">{titulo}</h2>
      <div className="dialogo__contenido">{children}</div>
      <div className="dialogo__botones">
        <Boton onClick={onCerrar}>{t("comun.entendido")}</Boton>
      </div>
    </dialog>
  );
}

/**
 * «Contactos»: la lista de los contactos tuyos (la gente que no usa la app).
 *
 * Lo que cada uno te debe lo dice el resumen del núcleo: aquí no se suman
 * deudas ni se calcula ni un céntimo. La lista va en el orden del núcleo (por
 * nombre) y la fila no lleva a ninguna otra pantalla (el prototipo no tiene
 * ficha de contacto).
 */
export function Contactos() {
  const { cliente } = useAbierta();
  const { t, euros, error: textoDeError } = useT();
  const [carga, recargar] = useCarga(async () => {
    // Los contactos (por nombre) y el resumen de la cuenta: el resumen trae
    // lo que te debe cada uno.
    const [contactos, resumen] = await Promise.all([
      cliente.contacts.list(),
      cliente.account.summary(),
    ]);
    return { contactos, resumen };
  }, [cliente]);
  // El contacto que no se puede borrar (el que tiene deudas): el diálogo.
  const [noSePuede, setNoSePuede] = useState<Contact | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const barra = <BarraConVolver titulo={t("contactos.titulo")} atras="/cuenta/deudas" />;
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="contactos"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="contactos">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }
  const { contactos, resumen } = carga.datos;

  /**
   * El detalle de una fila: lo que te debe (o que no te debe nada).
   *
   * El importe lo dice el resumen del núcleo: la fila del resumen es la de la
   * contraparte (el contacto). Si no hay fila, no te debe nada.
   */
  function detalleDe(contacto: Contact): string {
    const fila = resumen.people.find((persona) => persona.party.id === contacto.id);
    if (fila === undefined) return t("contactos.sinDeudas");
    return t("contactos.teDebe", { importe: euros(fila.owesMeCents) });
  }

  /** Borra un contacto: si tiene deudas, el núcleo no deja y se explica. */
  async function borrar(contacto: Contact) {
    setOcupado(true);
    setError(null);
    try {
      await cliente.contacts.remove(contacto.id);
      // Borrado: la fila desaparece (se vuelve a leer la lista).
      recargar();
    } catch (e) {
      if (isApiError(e, "contact_has_debts")) {
        // Con deudas no se puede borrar (las deudas se quedarían sin su parte):
        // el diálogo lo explica.
        setNoSePuede(contacto);
      } else {
        setError(textoDeError(e));
      }
    }
    setOcupado(false);
  }

  return (
    <Ventana barra={barra} pantalla="contactos">
      {error && <Aviso>{error}</Aviso>}

      {/* Para qué son los contactos: solo los ve quien los apunta. */}
      <p className="t-cuerpo t-secundario" style={{ margin: 0 }}>{t("contactos.explicacion")}</p>

      {/* Los contactos, en el orden del núcleo (por nombre). */}
      {contactos.length > 0 && (
        <ul className="lista">
          {contactos.map((contacto) => (
            /* El botón de borrar va al lado de la fila (no dentro): la `Fila`
               no admite un botón. */
            <li key={contacto.id} className="fila-reparto">
              <Fila
                titulo={contacto.name}
                detalle={detalleDe(contacto)}
                izquierda={<Avatar letra={inicial(contacto.name)} />}
              />
              {/* El prototipo no tiene botón de borrar, pero sin él el
                  diálogo de «no se puede borrar» no se puede abrir. */}
              <BotonPequeno
                tipo="peligro-secundario"
                aria-label={t("contactos.borrar.nombreAccesible", { nombre: contacto.name })}
                disabled={ocupado}
                onClick={() => void borrar(contacto)}
              >
                {t("contactos.borrar")}
              </BotonPequeno>
            </li>
          ))}
        </ul>
      )}

      {/* El único modo de añadir a alguien: los contactos se apuntan uno a uno. */}
      <BotonEnlace a="/cuenta/contactos/nuevo" tipo="primario" ancho>
        {t("contactos.nuevo")}
      </BotonEnlace>

      {/* El diálogo de un solo botón («Entendido»): el del error del núcleo. */}
      <DialogoEntendido
        abierto={noSePuede !== null}
        titulo={t("contactos.noBorrar.titulo", { nombre: noSePuede?.name ?? "" })}
        onCerrar={() => setNoSePuede(null)}
      >
        <p>{t("contactos.noBorrar.texto")}</p>
      </DialogoEntendido>
    </Ventana>
  );
}

/**
 * «Nuevo contacto»: el alta de uno nuevo (solo el nombre).
 *
 * Los contactos se apuntan uno a uno y solo lleva el nombre: a quién se le
 * debe (o quién te debe) se apunta después, en la deuda.
 */
export function NuevoContacto() {
  const { cliente } = useAbierta();
  const { t, error: textoDeError } = useT();
  // Al abrir se leen los contactos: si la cuenta no se puede leer, el alta no
  // se puede guardar tampoco (y el error sale con su salida).
  const [carga, recargar] = useCarga(() => cliente.contacts.list(), [cliente]);
  const [nombre, setNombre] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  // ¿Se ha intentado guardar? (los errores del campo solo salen al guardar).
  const [enviado, setEnviado] = useState(false);

  // Un nombre vacío (o de solo espacios) no vale: el núcleo lo rechaza.
  const falta = nombre.trim() === "";

  const barra = <BarraConVolver titulo={t("contactos.nuevo")} atras="/cuenta/contactos" />;
  if (carga.estado === "cargando") {
    return <Ventana barra={barra} pantalla="nuevo-contacto"><Cargando /></Ventana>;
  }
  if (carga.estado === "error") {
    return (
      <Ventana barra={barra} pantalla="nuevo-contacto">
        <ErrorDeCarga error={carga.error} onReintentar={recargar} />
      </Ventana>
    );
  }

  async function guardar() {
    setEnviado(true);
    setError(null);
    if (falta) return;
    setOcupado(true);
    try {
      await cliente.contacts.create(nombre.trim());
      // Creado: se vuelve a la lista de los contactos.
      volver("/cuenta/contactos");
    } catch (e) {
      // El error es del campo (el nombre repetido): se dice debajo del
      // campo, no en un aviso de la pantalla.
      setError(textoDeError(e));
      setOcupado(false);
    }
  }

  return (
    <VentanaFormulario
      titulo={t("contactos.nuevo")}
      atras="/cuenta/contactos"
      onGuardar={() => void guardar()}
      // El botón dice lo que hace (no «Guardar»): lo que se hace es añadir un
      // contacto.
      guardar={t("contactos.añadir")}
      // Sin un nombre no se puede añadir a nadie: por eso el botón va
      // deshabilitado (el componente solo deshabilita con `ocupado`).
      ocupado={ocupado || falta}
      pantalla="nuevo-contacto"
    >
      <Campo
        etiqueta={t("contactos.nombre")}
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        error={falta ? (enviado ? t("contactos.nombre.falta") : null) : error}
        autoComplete="off"
      />
    </VentanaFormulario>
  );
}
