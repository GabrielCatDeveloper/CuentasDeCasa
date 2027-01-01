// El texto de los términos de uso: el **fichero local** de la app.
//
// Viene de `legal/borradores/es/terminos.md` (una sola fuente: lo que se
// publica en la web es lo mismo). La app **no hace ninguna petición de red**
// para verlo: el documento es un fichero que viene con la app.
import fuente from "../../../legal/borradores/es/terminos.md?raw";

/**
 * El texto de los términos de uso, **entero y tal cual** está en el fichero.
 *
 * Las marcas `[[PENDIENTE: …]]` se pintan tal cual (sin resolver): son avisos
 * del propio borrador, no textos de la app.
 */
export const terminos = fuente;
