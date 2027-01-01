// El catalán: las mismas claves que el castellano (el tipo lo comprueba al
// compilar: si falta una, no compila). Los textos van en castellano como
// marcador: el principal los traduce por tandas antes de cerrar la fase.
import type { es } from "./es";

export const ca: Record<keyof typeof es, string> = {
  "comun.volver": "Volver",
  "comun.cancelar": "Cancelar",
  "comun.guardar": "Guardar",
  "comun.cargando": "Cargando…",
  "comun.error": "Algo ha fallado. Vuelve a intentarlo.",
  "comun.reintentar": "Reintentar",
  "comun.continuar": "Continuar",
  "comun.irAMiembros": "Ir a Miembros",

  "casas.titulo": "Mis casas",
  "casas.vacio.titulo": "Aún no tienes casa",
  "casas.vacio.texto": "Crea una casa para apuntar los gastos y repartirlos.",
  "casas.crear": "Crear una casa",

  // El estado vacío de la casa (el «Previsto» del mes, sin nada previsto).
  "casa.vacio.texto": "Aún no hay nada previsto este mes.",
  // Las dos filas de la casa: la de sus personas y la del mes.
  "casa.miembros": "Miembros",
  "casa.esteMes": "Este mes",

  "crearCasa.titulo": "Crear una casa",
  "crearCasa.nombre": "Nombre de la casa",
  "crearCasa.nombre.falta": "Pon un nombre a la casa",
  "crearCasa.crear": "Crear la casa",

  "miembros.titulo": "Miembros",
  "miembros.editar": "Editar la casa",
  "miembros.vacio.texto": "Añade a las personas de la casa para poder repartir.",

  "miembro.participa": "Participa en los gastos",
  "miembro.quitar": "Quitar de la casa",
  "miembro.quitar.titulo": "¿Quitar de la casa?",
  "miembro.quitar.texto": "{nombre} sale de la casa. Su historial y sus importes se conservan.",

  "editar.titulo": "Editar la casa",
  "editar.nota": "Para quitar a alguien de la casa, pulsa en su nombre en «Miembros».",
  "editar.anadir": "Añadir a alguien",

  "anadir.titulo": "Añadir a alguien",
  "anadir.nombre": "Nombre de la persona",
  "anadir.nombre.falta": "Pon un nombre",
  "anadir.aLaCasa": "Añadir a la casa",

  "porcentajes.titulo": "Porcentajes",
  "porcentajes.porIgual": "Repartir por igual",
  "porcentajes.detalle": "{personas}",
  "porcentajes.detallePersona": "{nombre} {percent} %",
  "porcentajes.vacio.texto": "No hay nadie que participe en la casa todavía.",

  "gastos.titulo": "Gastos",
  "gastos.vacio.titulo": "Aún no hay gastos",
  "gastos.vacio.texto": "Añade los gastos de la casa para repartirlos.",
  "gastos.nuevo": "Nuevo gasto",
  "gastos.filtro": "Tipo de gasto",
  "gastos.filtro.todos": "Todos",
  "gastos.filtro.fijos": "Fijos",
  "gastos.filtro.variables": "Variables",
  "gastos.filtro.puntuales": "Puntuales",

  "gastos.nuevo.titulo": "Nuevo gasto",
  "gastos.nuevo.nombre": "Nombre",
  "gastos.nuevo.nombre.falta": "Pon un nombre",
  "gastos.nuevo.importe": "Importe",
  "gastos.nuevo.importe.falta": "Pon un importe",
  "gastos.nuevo.desde": "Desde",
  "gastos.nuevo.desde.falta": "Pon el mes en el que empieza",
  "gastos.nuevo.cuando": "¿Cuándo?",
  "gastos.nuevo.cuando.falta": "Pon el mes",
  "gastos.nuevo.rango": "¿Cuánto suele ser?",
  "gastos.nuevo.rango.falta": "Pon un rango válido",
  "gastos.nuevo.tipo": "Tipo de gasto",
  "gastos.nuevo.tipo.fijo": "Fijo",
  "gastos.nuevo.tipo.variable": "Variable",
  "gastos.nuevo.tipo.puntual": "Puntual",
  "gastos.nuevo.cadaCuanto": "¿Cada cuánto?",
  "gastos.nuevo.unaVez": "Solo una vez: no se repite.",
  "gastos.nuevo.reparto": "Responsables y reparto",
  "gastos.nuevo.reparto.todos": "Todos",
  "gastos.nuevo.añadir": "Añadir gasto",
  "gastos.nuevo.continuar": "Continuar",

  "gasto.editar.titulo": "Editar «{nombre}»",
  "gasto.editar.aviso": "Lo previsto, desde {mes}, pasa a {importe}.",
  "gasto.dejar.titulo": "¿Dejar «{nombre}»?",
  "gasto.dejar.mensaje": "Desde este mes ya no se prevé.",
  "gasto.dejar.confirmar": "Dejarlo",
  "gasto.quitar.titulo": "¿Quitar «{nombre}» del catálogo?",
  "gasto.quitar.mensaje": "Se quita del catálogo y deja de repartirse.",
  "gasto.quitar.confirmar": "Quitarlo",
  "gasto.seccion.responsables": "Responsables",
  "gasto.seccion.meses": "Meses",
  "gasto.seccion.responsables.vacio": "Este gasto todavía no tiene responsables: añádelos para que se reparta.",
  "gasto.seccion.meses.vacio": "Todavía no hay meses previstos.",

  "responsables.seccion": "Responsables",
  "responsables.todos": "Todos los que participan",
  "responsables.falta": "Elige quién se hace responsable",
  "responsables.vacio.texto": "No hay nadie que participe en la casa todavía.",

  "mes.titulo": "Este mes",
  "mes.vacio.texto": "Este mes no hay nada previsto.",
  "mes.mesAnterior": "Mes anterior",
  "mes.mesSiguiente": "Mes siguiente",
  // La etiqueta de la cifra de lo previsto (la cabecera de «Casa» y la de
  // «Este mes»): F1-D1.
  "mes.previsto": "Previsto",
  "mes.nombre.1": "Enero",
  "mes.nombre.2": "Febrero",
  "mes.nombre.3": "Marzo",
  "mes.nombre.4": "Abril",
  "mes.nombre.5": "Mayo",
  "mes.nombre.6": "Junio",
  "mes.nombre.7": "Julio",
  "mes.nombre.8": "Agosto",
  "mes.nombre.9": "Septiembre",
  "mes.nombre.10": "Octubre",
  "mes.nombre.11": "Noviembre",
  "mes.nombre.12": "Diciembre",
  "mes.etiqueta": "{mes} {anio}",
  "casa.esteMes.detalle": "{importe} previsto",

  "reparto.shares.opcion": "Por porcentajes",
  "reparto.aPartesIguales": "A partes iguales",

  "legal.titulo": "Legal",
  "cuenta.titulo": "Tu cuenta",
  "cuenta.vacio.texto": "Tu cuenta, tus datos y tus ajustes vivirán aquí.",

  "pestana.inicio": "Inicio",
  "pestana.gastos": "Gastos",
  "pestana.pagos": "Pagos",
  "pestana.cuenta": "Cuenta",
};
