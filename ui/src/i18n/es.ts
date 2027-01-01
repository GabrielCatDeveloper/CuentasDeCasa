// El castellano: el idioma de referencia. Sus claves son las que mandan: el
// catalán y el inglés tienen que tenerlas todas (el tipo lo comprueba al
// compilar) y los textos son los del prototipo aprobado, letra por letra
// (`docs/diseno/F1/estudio.md` §8.2 y §8.2.1).
export const es = {
  "comun.volver": "Volver",
  "comun.cancelar": "Cancelar",
  "comun.guardar": "Guardar",
  "comun.cargando": "Cargando…",
  "comun.error": "Algo ha fallado. Vuelve a intentarlo.",
  "comun.reintentar": "Reintentar",
  "comun.continuar": "Continuar",
  "comun.irAMiembros": "Ir a Miembros",

  // El límite de error: lo que sale cuando una pantalla (o la app entera)
  // falla al pintarse. Los textos son los del legado (`app/src/i18n/es.ts`),
  // que es el diseño aprobado de esta misma app.
  "error.pantalla": "Algo ha fallado al mostrar esta pantalla. Tus datos están bien.",
  "error.pantalla.boton": "Volver al inicio",
  "error.app": "Algo ha fallado al mostrar esta pantalla. Tus datos están bien.",
  "error.app.boton": "Recargar",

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
  // El filtro puede dejar la lista sin nada aunque **haya** gastos: este aviso
  // es otro distinto del estado vacío de la lista.
  "gastos.filtro.sin": "No hay gastos de este tipo.",
  // Con qué frecuencia se repite un gasto (el texto es del catálogo de la
  // app, `app/src/i18n/es.ts`): son las opciones de «¿Cada cuánto?».
  "gastos.frecuencia.once": "Una vez",
  "gastos.frecuencia.monthly": "Cada mes",
  "gastos.frecuencia.bimonthly": "Cada dos meses",
  "gastos.frecuencia.quarterly": "Cada tres meses",
  "gastos.frecuencia.semiannual": "Cada seis meses",
  "gastos.frecuencia.yearly": "Cada año",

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
  "gastos.nuevo.hasta": "Hasta",
  "gastos.nuevo.preve": "Se prevé",
  "gastos.nuevo.preve.ayuda": "Mejor con margen: si sobra, se descuenta el mes siguiente.",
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

  "gasto.editar": "Editar",
  "gasto.dejar": "Dejar el gasto",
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
  "responsables.comoSeReparte": "¿Cómo se reparte",
  "responsables.falta": "Elige quién se hace responsable",
  "responsables.vacio.texto": "No hay nadie que participe en la casa todavía.",

  "mes.titulo": "Este mes",
  "mes.vacio.texto": "Este mes no hay nada previsto.",
  "mes.mesAnterior": "Mes anterior",
  "mes.mesSiguiente": "Mes siguiente",
  // La etiqueta de la cifra de lo previsto (la cabecera de «Casa» y la de
  // «Este mes»): F1-D1.
  "mes.previsto": "Previsto",
  // El nombre del mes, con su número (el periodo es «YYYY-MM»): el texto de
  // un periodo sale de aquí y de `mes.etiqueta`, no de la pantalla.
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
  // El texto de un periodo: el nombre del mes y el año.
  "mes.etiqueta": "{mes} {anio}",
  // El detalle de la fila «Este mes» de la casa: la cifra y la palabra.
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
