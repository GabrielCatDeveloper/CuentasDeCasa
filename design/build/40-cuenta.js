/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 40-cuenta.js — las pantallas de la cuenta: entrar, registrarse, recuperar la
 * contraseña y el perfil.
 *
 * Cada pantalla es una instancia de su ventana con el hueco cambiado por un
 * componente «Contenido · …» (página «04 · Contenidos») hecho solo de instancias
 * de los componentes de D2 y de textos.
 * ========================================================================== */

/* ---------- medidas ---------- */

/* El ancho del hueco de la tarjeta de acceso: la tarjeta menos sus rellenos. */
const ANCHO_ACCESO = ANCHO_TARJETA - ESPACIO_4 * 2;

/* Las filas de «Tu cuenta» van apretadas: son siete filas y, con el código de
 * persona, la ayuda del archivo y el botón de bloquear, no caben en el hueco de
 * la ventana (724 px) si miden los 64 px que miden en el resto de la app. */
const ALTO_FILA_CUENTA = ALTO_FILA - ESPACIO_2;

/* El contenido del id de la cuenta: es una pieza de la tarjeta del perfil, no
 * el contenido de una pantalla, así que se guarda aparte para colocarlo. */
let CONTENIDO_ID = null;

/* ---------- ayudantes ---------- */

/** El tamaño y el peso de un estilo de texto del sistema. */
function medidas(estilo) {
  const e = TEXT_STYLES.find((s) => s.name === estilo);
  if (!e) throw new Error('estilo de texto desconocido: ' + estilo);
  return { size: e.size, weight: e.weight };
}

/**
 * Un texto en un contenido: con un estilo de texto del sistema y su color.
 *
 * @param {object} padre     donde va el texto
 * @param {string} nombre    el nombre de la capa («Tipo · Qué es»)
 * @param {string} caracteres lo que dice
 * @param {string} estilo    el estilo de texto del sistema
 * @param {object} opciones  ancho, alineación y color
 */
function parrafo(padre, nombre, caracteres, estilo, opciones) {
  const o = opciones || {};
  const m = medidas(estilo);
  return texto(
    padre,
    {
      name: nombre,
      characters: caracteres,
      size: m.size,
      weight: m.weight,
      fills: [tok(o.color || 'text/primary')],
      align: o.align,
      width: o.width,
    },
    estilo,
  );
}

/**
 * El texto de error de un campo, para que se parta en varias líneas si el
 * mensaje del servidor no cabe en una.
 *
 * @param {object} campo  la instancia del campo
 */
function errorQueCabe(campo) {
  const ayuda = campo.findOne((x) => x.name === 'Ayuda · Error');
  if (!ayuda) return;
  ayuda.layoutSizingHorizontal = 'FILL';
  const textoError = ayuda.findOne((x) => x.name === 'Texto · Error');
  if (!textoError) return;
  textoError.textAutoResize = 'HEIGHT';
  textoError.layoutSizingHorizontal = 'FILL';
}

/**
 * Un campo del formulario: una instancia del componente «Campo».
 *
 * El componente viene con un ancho fijo (el de la app); aquí se estira al del
 * hueco donde se mete, con su marco de entrada. Los textos de ejemplo del
 * componente («Valor», «Texto de ayuda») no se ven: solo los que pone el brief.
 *
 * @param {object} padre     donde va el campo
 * @param {string} etiqueta  la etiqueta del campo
 * @param {object} opciones  estado, valor, ayuda y error
 */
function campoEn(padre, etiqueta, opciones) {
  const o = opciones || {};
  const campo = variante('Campo', { Estado: o.estado || 'Vacío' }).createInstance();
  campo.name = 'Campo · ' + etiqueta;
  padre.appendChild(campo);
  campo.layoutSizingHorizontal = 'FILL';
  const marco = campo.findOne((x) => x.name === 'Marco · Entrada');
  if (marco) marco.layoutSizingHorizontal = 'FILL';

  const etiquetaTexto = campo.findOne((x) => x.name === 'Texto · Etiqueta');
  if (etiquetaTexto) etiquetaTexto.characters = etiqueta;

  const valor = campo.findOne((x) => x.name === 'Texto · Valor');
  if (valor) {
    if (o.valor) valor.characters = o.valor;
    else valor.visible = false;
  }

  const ayuda = campo.findOne((x) => x.name === 'Texto · Ayuda');
  if (ayuda) {
    if (o.ayuda) ayuda.characters = o.ayuda;
    else ayuda.visible = false;
  }

  const error = campo.findOne((x) => x.name === 'Texto · Error');
  if (error && o.error) {
    error.characters = o.error;
    errorQueCabe(campo);
  }

  return campo;
}

/**
 * Un campo de contraseña: una instancia del componente «Campo de contraseña».
 *
 * Es igual que `campoEn`, pero con el componente que trae el botón del ojo
 * para ver la contraseña (o para taparla, si ya se está viendo). El botón va
 * dentro del marco de la entrada, a la derecha, y no se renombra: su nombre
 * («Botón · Ver la contraseña» o «Botón · Ocultar la contraseña») es su nombre
 * accesible.
 *
 * En «Visible=No» el valor sale con puntos y no hay que pasar ninguno: el
 * componente ya sale así. En «Visible=Sí» el valor sale en claro y hay que
 * pasarlo.
 *
 * @param {object} padre     donde va el campo
 * @param {string} etiqueta  la etiqueta del campo
 * @param {object} opciones  visible, estado, valor, ayuda y error
 */
function campoDeContrasenaEn(padre, etiqueta, opciones) {
  const o = opciones || {};
  const visible = o.visible || 'No';
  const campo = variante('Campo de contraseña', {
    Visible: visible,
    Estado: o.estado || 'Vacío',
  }).createInstance();
  campo.name = 'Campo · ' + etiqueta;
  padre.appendChild(campo);
  campo.layoutSizingHorizontal = 'FILL';
  const marco = campo.findOne((x) => x.name === 'Marco · Entrada');
  if (marco) marco.layoutSizingHorizontal = 'FILL';

  const etiquetaTexto = campo.findOne((x) => x.name === 'Texto · Etiqueta');
  if (etiquetaTexto) etiquetaTexto.characters = etiqueta;

  const valor = campo.findOne((x) => x.name === 'Texto · Valor');
  if (valor) {
    /* En «Visible=No» el componente sale con la contraseña tapada (con
     * puntos) y no se toca: esos puntos son la contraseña. Solo se tapa el
     * valor cuando el campo está en error: entonces no hay contraseña que
     * enseñar. */
    if (o.valor) valor.characters = o.valor;
    else if (o.estado === 'Error') valor.visible = false;
  }

  const ayuda = campo.findOne((x) => x.name === 'Texto · Ayuda');
  if (ayuda) {
    if (o.ayuda) ayuda.characters = o.ayuda;
    else ayuda.visible = false;
  }

  const error = campo.findOne((x) => x.name === 'Texto · Error');
  if (error && o.error) {
    error.characters = o.error;
    errorQueCabe(campo);
  }

  return campo;
}

/**
 * El campo del importe: una instancia del componente «Campo de importe».
 *
 * @param {object} padre     donde va el campo
 * @param {string} etiqueta  la etiqueta del campo
 * @param {object} opciones  estado, importe y error
 */
function campoImporteEn(padre, etiqueta, opciones) {
  const o = opciones || {};
  /* Con un importe escrito y sin estado, el campo va «Lleno»: el gris es solo
   * para el campo vacío, y un importe en gris parecía un texto de ejemplo. */
  const estado = o.estado || (o.importe ? 'Lleno' : 'Vacío');
  const campo = variante('Campo de importe', { Estado: estado }).createInstance();
  campo.name = 'Campo · ' + etiqueta;
  padre.appendChild(campo);
  campo.layoutSizingHorizontal = 'FILL';
  const marco = campo.findOne((x) => x.name === 'Marco · Importe');
  if (marco) marco.layoutSizingHorizontal = 'FILL';

  const etiquetaTexto = campo.findOne((x) => x.name === 'Texto · Etiqueta');
  if (etiquetaTexto) etiquetaTexto.characters = etiqueta;

  const importe = campo.findOne((x) => x.name === 'Texto · Importe');
  if (importe) {
    /* Sin importe, el campo sale vacío: el «0,00 €» del componente es un
     * texto de ejemplo, no un valor. */
    if (o.importe) importe.characters = o.importe;
    else importe.visible = false;
  }

  const error = campo.findOne((x) => x.name === 'Texto · Error');
  if (error && o.error) {
    error.characters = o.error;
    errorQueCabe(campo);
  }

  return campo;
}

/**
 * Un botón: una instancia del componente «Botón» con su texto.
 *
 * @param {object} padre      donde va el botón
 * @param {string} nombre     el nombre de la capa
 * @param {string} tipo       Primario, Secundario, Peligro o Fantasma
 * @param {string} caracteres lo que dice
 */
function botonEn(padre, nombre, tipo, caracteres) {
  const boton = variante('Botón', { Tipo: tipo, Estado: 'Normal' }).createInstance();
  boton.name = nombre;
  padre.appendChild(boton);
  ponerTextoDeBoton(boton, caracteres);
  return boton;
}

/**
 * Una fila de la lista: una instancia del componente «Fila de lista».
 *
 * @param {object} padre     donde va la fila
 * @param {string} nombre    el nombre de la capa
 * @param {string} tipo      Simple, Con importe, Con distintivo o Con interruptor
 * @param {string} titulo    la línea de arriba
 * @param {string} detalle   la línea de abajo (si no, no se ve)
 */
function filaEn(padre, nombre, tipo, titulo, detalle) {
  const fila = variante('Fila de lista', { Tipo: tipo }).createInstance();
  fila.name = nombre;
  padre.appendChild(fila);
  const t = fila.findOne((x) => x.name === 'Texto · Título');
  if (t) t.characters = titulo;
  const d = fila.findOne((x) => x.name === 'Texto · Detalle');
  if (d) {
    if (detalle) d.characters = detalle;
    else d.visible = false;
  }
  return fila;
}

/** Las iniciales del avatar de una fila. */
function inicialesEn(fila, iniciales) {
  const avatar = fila.findOne((x) => x.type === 'INSTANCE' && x.name === 'Avatar · Fila');
  if (!avatar) return;
  const t = avatar.findOne((x) => x.name === 'Texto · Iniciales');
  if (t) t.characters = iniciales;
}

/** Quita el avatar de una fila (las filas de ajustes no llevan foto). */
function sinAvatar(fila) {
  const avatar = fila.findOne((x) => x.type === 'INSTANCE' && x.name === 'Avatar · Fila');
  if (avatar) avatar.visible = false;
}

/** Quita la flecha de una fila (cuando la acción es un botón al lado). */
function sinChevron(fila) {
  const chevron = fila.findOne((x) => x.name === 'Icono · Chevron');
  if (chevron) chevron.visible = false;
}

/**
 * Un aviso: una instancia del componente «Aviso» con su texto.
 *
 * @param {object} padre      donde va el aviso
 * @param {string} nombre     el nombre de la capa
 * @param {string} tipo       Información, Éxito o Error
 * @param {string} caracteres lo que dice
 */
function avisoEn(padre, nombre, tipo, caracteres) {
  const aviso = variante('Aviso', { Tipo: tipo }).createInstance();
  aviso.name = nombre;
  padre.appendChild(aviso);
  aviso.layoutSizingHorizontal = 'FILL';
  const t = aviso.findOne((x) => x.name === 'Texto · Aviso');
  if (t) {
    t.characters = caracteres;
    /* El texto se estira con el aviso: si no, se sale de la tarjeta. */
    t.layoutSizingHorizontal = 'FILL';
  }
  return aviso;
}

/**
 * Un interruptor: una instancia del componente «Interruptor» con su etiqueta.
 *
 * @param {object} padre     donde va el interruptor
 * @param {string} nombre    el nombre de la capa
 * @param {string} valor     Sí o No (de dónde está el interruptor)
 * @param {string} etiqueta  lo que pone al lado
 */
function interruptorEn(padre, nombre, valor, etiqueta) {
  const interruptor = variante('Interruptor', { Valor: valor }).createInstance();
  interruptor.name = nombre;
  padre.appendChild(interruptor);
  const t = interruptor.findOne((x) => x.name === 'Texto · Valor');
  if (t) t.characters = etiqueta;
  return interruptor;
}

/**
 * Una tarjeta: una instancia del componente «Tarjeta» con su título y su apoyo.
 *
 * @param {object} padre    donde va la tarjeta
 * @param {string} nombre   el nombre de la capa
 * @param {string} titulo   la línea de arriba
 * @param {string} apoyo    la línea de abajo (si no, no se ve)
 */
function tarjetaEn(padre, nombre, titulo, apoyo) {
  const tarjeta = variante('Tarjeta', { Icono: 'Ninguno' }).createInstance();
  tarjeta.name = nombre;
  padre.appendChild(tarjeta);
  tarjeta.layoutSizingHorizontal = 'FILL';
  const t = tarjeta.findOne((x) => x.name === 'Texto · Título');
  if (t) {
    t.characters = titulo;
    /* El título ocupa el ancho de la tarjeta: si no, un texto largo (un
     * enlace) estira la tarjeta y con ella la pantalla. */
    t.textAutoResize = 'HEIGHT';
    t.layoutSizingHorizontal = 'FILL';
  }
  const a = tarjeta.findOne((x) => x.name === 'Texto · Apoyo');
  if (a) {
    if (apoyo) a.characters = apoyo;
    else a.visible = false;
  }
  return tarjeta;
}

/**
 * Una tarjeta con ranura: una instancia de la «Tarjeta · Contenido» de D3, que
 * tiene un hueco donde meter lo que lleva dentro.
 *
 * @param {object} padre    donde va la tarjeta
 * @param {string} nombre   el nombre de la capa
 * @param {string} titulo   la línea de arriba
 * @param {string} apoyo    la línea de abajo
 */
function tarjetaConRanuraEn(padre, nombre, titulo, apoyo) {
  const tarjeta = TARJETA.createInstance();
  tarjeta.name = nombre;
  padre.appendChild(tarjeta);
  tarjeta.layoutSizingHorizontal = 'FILL';
  const t = tarjeta.findOne((x) => x.name === 'Texto · Título');
  if (t) t.characters = titulo;
  const a = tarjeta.findOne((x) => x.name === 'Texto · Apoyo');
  if (a) a.characters = apoyo;
  return tarjeta;
}

/**
 * Una pieza dentro de la ranura de una tarjeta.
 *
 * La ranura solo admite instancias: por eso el id de la cuenta es un
 * componente propio y no un texto suelto.
 *
 * @param {object} tarjeta  la tarjeta con ranura
 * @param {object} pieza    la instancia que va dentro
 * @param {string} nombre   el nombre de la capa
 */
function enRanura(tarjeta, pieza, nombre) {
  const ranura = tarjeta.findOne((x) => x.type === 'SLOT' && x.name === 'Contenido');
  if (!ranura) return null;
  pieza.name = nombre;
  ranura.appendChild(pieza);
  pieza.layoutSizingHorizontal = 'FILL';
  return pieza;
}

/**
 * El contenido de una pantalla: un componente con lo que lleva, que se cambia
 * en el hueco de su ventana.
 *
 * @param {string} nombre  el nombre del componente («Contenido · …»)
 * @param {number} ancho   el ancho del hueco donde va
 * @param {function} pinta lo que lleva dentro
 */
function contenido(nombre, ancho, pinta) {
  const c = comp(nombre, true, ancho, null);
  c.fills = [];
  c.itemSpacing = ESPACIO_3;
  c.paddingTop = ESPACIO_4;
  c.paddingBottom = ESPACIO_4;
  pinta(c);
  return c;
}

/* ---------- los contenidos ---------- */

/** «Entrar»: la contraseña sola, el botón y los dos botones de al lado. */
function contenidoEntrar() {
  return contenido('Contenido · Entrar', ANCHO_ACCESO, (c) => {
    parrafo(c, 'Texto · Título', 'Hola, Ana', 'Título/Pantalla', {
      align: 'CENTER',
      width: ANCHO_ACCESO,
    });
    /* La cuenta no tiene usuario: se entra con la contraseña sola. */
    campoDeContrasenaEn(c, 'Contraseña', { estado: 'Lleno' });
    botonEn(c, 'Botón · Entrar', 'Primario', 'Entrar').layoutSizingHorizontal = 'FILL';
    botonEn(c, 'Botón · Crear una cuenta', 'Fantasma', 'Crear una cuenta').layoutSizingHorizontal = 'FILL';
    botonEn(c, 'Botón · Entrar con el archivo', 'Fantasma', 'Entrar con el archivo')
      .layoutSizingHorizontal = 'FILL';
  });
}

/** «Entrar con error»: lo mismo, con el aviso del servidor. */
function contenidoEntrarConError() {
  return contenido('Contenido · Entrar con error', ANCHO_ACCESO, (c) => {
    parrafo(c, 'Texto · Título', 'Hola, Ana', 'Título/Pantalla', {
      align: 'CENTER',
      width: ANCHO_ACCESO,
    });
    /* Ana ha pulsado el ojo para ver la errata: la contraseña sale en claro. */
    campoDeContrasenaEn(c, 'Contraseña', { estado: 'Lleno', visible: 'Sí', valor: 'gatos2025' });
    botonEn(c, 'Botón · Entrar', 'Primario', 'Entrar').layoutSizingHorizontal = 'FILL';
    botonEn(c, 'Botón · Crear una cuenta', 'Fantasma', 'Crear una cuenta').layoutSizingHorizontal = 'FILL';
    botonEn(c, 'Botón · Entrar con el archivo', 'Fantasma', 'Entrar con el archivo')
      .layoutSizingHorizontal = 'FILL';
    /* El aviso va el último: si saliera arriba, al aparecer empujaría los
     * campos hacia abajo y el formulario se movería delante de la persona. */
    avisoEn(c, 'Aviso · Error', 'Error', 'La contraseña no es correcta');
  });
}

/**
 * La ayuda del campo de los ingresos.
 *
 * El componente «Campo de importe» no tiene hueco de ayuda: el texto va
 * justo debajo del campo.
 */
function ayudaIngresos(padre) {
  parrafo(
    padre,
    'Texto · Ayuda',
    'Nadie lo ve, ni los admins de tus casas: solo la app lo usa para repartir de forma equitativa.',
    'Pequeño',
    { color: 'text/secondary', width: ANCHO_ACCESO },
  );
}

/** «Registro»: los datos de la cuenta, sin correo electrónico. */
function contenidoRegistro() {
  return contenido('Contenido · Registro', ANCHO_ACCESO, (c) => {
    parrafo(c, 'Texto · Título', 'Crear una cuenta', 'Título/Pantalla', {
      align: 'CENTER',
      width: ANCHO_ACCESO,
    });
    /* La cuenta no tiene usuario: se entra con la contraseña y con el
     * archivo de recuperación. Lo que ven los demás es el nombre. */
    campoEn(c, 'Tu nombre', { estado: 'Lleno', valor: 'Carlos', ayuda: 'Así te verán en tus casas.' });
    campoDeContrasenaEn(c, 'Contraseña', {});
    /* La contraseña se repite: si no, alguien se equivoca al escribirla. */
    campoDeContrasenaEn(c, 'Repite la contraseña', {});
    /* El aviso va debajo de las dos contraseñas: es lo que dice que la
     * contraseña va sola (sin usuario) y que nadie puede recuperarla. */
    avisoEn(
      c,
      'Aviso · Información',
      'Información',
      'Tu contraseña no sale de tus dispositivos y nadie puede recuperarla. Al terminar te daremos un archivo para no perder la cuenta.',
    );
    interruptorEn(c, 'Interruptor · Trabajas', 'Sí', '¿Trabajas?');
    campoImporteEn(c, '¿Cuánto cobras al mes, más o menos?', {});
    ayudaIngresos(c);
    botonEn(c, 'Botón · Crear la cuenta', 'Primario', 'Crear la cuenta')
      .layoutSizingHorizontal = 'FILL';
    /* El formulario respira: 16 entre un campo y el siguiente, y 16 por encima
     * del título. El relleno de abajo va en 4 y no en 8: con 8 el botón
     * «Crear la cuenta» quedaba fuera de la tarjeta, y con 4 tampoco cabe
     * (está anotado en tasks/D13-notas.md). */
    c.itemSpacing = ESPACIO_4;
    c.paddingTop = ESPACIO_4;
    c.paddingBottom = ESPACIO_1;
  });
}

/** «Registro con errores»: lo mismo, con los campos que fallan. */
function contenidoRegistroConErrores() {
  return contenido('Contenido · Registro con errores', ANCHO_ACCESO, (c) => {
    parrafo(c, 'Texto · Título', 'Crear una cuenta', 'Título/Pantalla', {
      align: 'CENTER',
      width: ANCHO_ACCESO,
    });
    /* El nombre no falla: lo que falla es la contraseña y los ingresos. */
    campoEn(c, 'Tu nombre', { estado: 'Lleno', valor: 'Carlos', ayuda: 'Así te verán en tus casas.' });
    /* Las dos contraseñas salen escritas, con puntos: es lo que la persona
     * tecleó. La primera es corta (5), y por eso el error de los 8
     * caracteres; la segunda está completa (8) pero no coincide con la
     * primera. */
    campoDeContrasenaEn(c, 'Contraseña', {
      estado: 'Error',
      valor: '•••••',
      error: 'la contraseña necesita al menos 8 caracteres',
    });
    campoDeContrasenaEn(c, 'Repite la contraseña', {
      estado: 'Error',
      valor: '••••••••',
      error: 'Las contraseñas no coinciden',
    });
    /* El aviso va debajo de las dos contraseñas: es lo que dice que la
     * contraseña va sola (sin usuario) y que nadie puede recuperarla. */
    avisoEn(
      c,
      'Aviso · Información',
      'Información',
      'Tu contraseña no sale de tus dispositivos y nadie puede recuperarla. Al terminar te daremos un archivo para no perder la cuenta.',
    );
    interruptorEn(c, 'Interruptor · Trabajas', 'Sí', '¿Trabajas?');
    campoImporteEn(c, '¿Cuánto cobras al mes, más o menos?', {
      estado: 'Error',
      error: 'si trabajas, indica cuánto cobras al mes (más o menos)',
    });
    ayudaIngresos(c);
    botonEn(c, 'Botón · Crear la cuenta', 'Primario', 'Crear la cuenta')
      .layoutSizingHorizontal = 'FILL';
    /* El formulario respira: 16 entre un campo y el siguiente, y 16 por encima
     * del título. El relleno de abajo va en 4 y no en 8: con 8 el botón
     * «Crear la cuenta» quedaba fuera de la tarjeta, y con 4 tampoco cabe
     * (está anotado en tasks/D13-notas.md). */
    c.itemSpacing = ESPACIO_4;
    c.paddingTop = ESPACIO_4;
    c.paddingBottom = ESPACIO_1;
  });
}

/**
 * «Guarda tu archivo»: el archivo de recuperación, para no perder la cuenta.
 *
 * El archivo es lo único que deja entrar en otro dispositivo (con la
 * contraseña), así que la pantalla ofrece descargarlo y aplazar la descarga
 * («Ahora no»): la cuenta se puede volver a recuperar más tarde.
 */
function contenidoGuardaTuArchivo() {
  return contenido('Contenido · Guarda tu archivo', ANCHO_ACCESO, (c) => {
    parrafo(c, 'Texto · Título', 'Guarda tu archivo de recuperación', 'Título/Pantalla', {
      align: 'CENTER',
      width: ANCHO_ACCESO,
    });
    parrafo(
      c,
      'Texto · Explicación',
      'Con este archivo y tu contraseña entras en otro dispositivo, o en uno nuevo si pierdes este. Guárdalo fuera del móvil: en tu correo o en tu nube.',
      'Cuerpo',
      { color: 'text/secondary', width: ANCHO_ACCESO },
    );
    botonEn(c, 'Botón · Descargar el archivo', 'Primario', 'Descargar el archivo')
      .layoutSizingHorizontal = 'FILL';
    botonEn(c, 'Botón · Ahora no', 'Fantasma', 'Ahora no').layoutSizingHorizontal = 'FILL';
  });
}

/** «Invitación no válida»: el estado vacío de una invitación que ya no vale. */
function contenidoInvitacionNoValida() {
  return contenido('Contenido · Invitación no válida', ANCHO_ACCESO, (c) => {
    const vacio = variante('Estado vacío', { Icono: 'Aviso' }).createInstance();
    vacio.name = 'Estado vacío · Invitación';
    c.appendChild(vacio);
    vacio.layoutSizingHorizontal = 'FILL';
    const titulo = vacio.findOne((x) => x.name === 'Texto · Título');
    if (titulo) titulo.characters = 'Esta invitación no vale';
    const texto = vacio.findOne((x) => x.name === 'Texto · Texto');
    if (texto) texto.characters = 'Puede que ya se haya usado, que haya caducado o que la hayan anulado. Pide otra en el bot de Telegram.';
    const boton = vacio.findOne((x) => x.name === 'Botón · Estado vacío');
    if (boton) ponerTextoDeBoton(boton, 'Volver');
  });
}

/**
 * «Entrar con el archivo»: se elige el archivo y se escribe la contraseña con
 * la que se descargó.
 *
 * El archivo que se descarga lleva dentro el usuario y el código de
 * recuperación, así que aquí no se pide ninguno de los dos: se elige el
 * archivo y la app lo lee. La contraseña sí es la del archivo, la misma con
 * la que se descargó: sin ella el archivo no se abre.
 */
function contenidoEntrarConElArchivo() {
  return contenido('Contenido · Entrar con el archivo', ANCHO_ACCESO, (c) => {
    parrafo(c, 'Texto · Título', 'Entrar con el archivo', 'Título/Pantalla', {
      align: 'CENTER',
      width: ANCHO_ACCESO,
    });
    parrafo(
      c,
      'Texto · Explicación',
      'Elige tu archivo de recuperación y escribe la contraseña con la que lo descargaste.',
      'Cuerpo',
      { color: 'text/secondary', width: ANCHO_ACCESO },
    );
    botonEn(c, 'Botón · Elegir el archivo', 'Secundario', 'Elegir el archivo')
      .layoutSizingHorizontal = 'FILL';
    /* No se pone una contraseña nueva: se pone la del archivo, la que lo
     * abre. */
    campoDeContrasenaEn(c, 'Contraseña del archivo', {});
    botonEn(c, 'Botón · Entrar', 'Primario', 'Entrar').layoutSizingHorizontal = 'FILL';
  });
}

/**
 * «Archivo elegido»: el archivo que se ha elegido y la contraseña con la que
 * se abre.
 *
 * En lugar del botón de elegir, va la fila con el archivo y el botón
 * «Cambiar» al lado, para cambiarlo sin empezar de cero.
 */
function contenidoArchivoElegido() {
  return contenido('Contenido · Archivo elegido', ANCHO_ACCESO, (c) => {
    parrafo(c, 'Texto · Título', 'Entrar con el archivo', 'Título/Pantalla', {
      align: 'CENTER',
      width: ANCHO_ACCESO,
    });

    /* La fila del archivo, con el botón «Cambiar» al lado. */
    const conBoton = row(c, {
      name: 'Fila con acción',
      layoutMode: 'HORIZONTAL',
      itemSpacing: ESPACIO_3,
      counterAxisAlignItems: 'CENTER',
      width: ANCHO_ACCESO,
      fills: [],
    });
    conBoton.primaryAxisSizingMode = 'FIXED';
    conBoton.counterAxisSizingMode = 'AUTO';

    const fila = filaEn(
      conBoton,
      'Fila · Archivo de recuperación',
      'Simple',
      'Archivo de Bea · 3 de diciembre de 2026',
      null,
    );
    /* La fila no lleva a otra pantalla: lo que se hace con ella es cambiar el
     * archivo, y eso lo hace el botón de al lado. */
    sinChevron(fila);
    /* Un archivo no tiene foto: si se dejara el avatar de la fila, saldrían
     * unas iniciales de ejemplo que no dicen nada de nada. */
    sinAvatar(fila);
    /* El nombre del archivo es largo (39 caracteres) y va con el botón al
     * lado: la fila se acota al ancho que queda (el del botón «Cambiar», unos
     * 90 px) y el texto baja de línea. Si no, el texto se salía de la
     * pantalla y el botón se iba con él. */
    const anchoFila = ANCHO_ACCESO - ESPACIO_3 - 90;
    fila.layoutSizingHorizontal = 'FIXED';
    fila.resize(anchoFila, fila.height);
    const izquierda = fila.findOne((x) => x.name === 'Izquierda · Fila');
    if (izquierda) izquierda.layoutSizingHorizontal = 'FILL';
    const cuerpo = fila.findOne((x) => x.name === 'Cuerpo · Fila');
    if (cuerpo) cuerpo.layoutSizingHorizontal = 'FILL';
    const tituloFila = fila.findOne((x) => x.name === 'Texto · Título');
    if (tituloFila) {
      tituloFila.textAutoResize = 'HEIGHT';
      tituloFila.layoutSizingHorizontal = 'FILL';
    }
    fila.layoutSizingVertical = 'HUG';

    /* El botón mide lo que su texto: es un botón de tipo «Fantasma», al lado
     * de la fila, no un botón a todo el ancho. */
    botonEn(conBoton, 'Botón · Cambiar', 'Fantasma', 'Cambiar').layoutSizingHorizontal = 'HUG';

    /* La contraseña va con puntos: la app no la enseña. */
    campoDeContrasenaEn(c, 'Contraseña del archivo', { estado: 'Lleno' });
    botonEn(c, 'Botón · Entrar', 'Primario', 'Entrar').layoutSizingHorizontal = 'FILL';
  });
}

/**
 * «Archivo no válido»: como «Entrar con el archivo», con el aviso del
 * archivo que no vale.
 */
function contenidoArchivoNoValido() {
  return contenido('Contenido · Archivo no válido', ANCHO_ACCESO, (c) => {
    parrafo(c, 'Texto · Título', 'Entrar con el archivo', 'Título/Pantalla', {
      align: 'CENTER',
      width: ANCHO_ACCESO,
    });
    parrafo(
      c,
      'Texto · Explicación',
      'Elige tu archivo de recuperación y escribe la contraseña con la que lo descargaste.',
      'Cuerpo',
      { color: 'text/secondary', width: ANCHO_ACCESO },
    );
    botonEn(c, 'Botón · Elegir el archivo', 'Secundario', 'Elegir el archivo')
      .layoutSizingHorizontal = 'FILL';
    /* El archivo elegido no vale: no hay nada que abrir, así que la
     * contraseña y el botón van deshabilitados. */
    campoDeContrasenaEn(c, 'Contraseña del archivo', { estado: 'Deshabilitado' });
    const boton = botonEn(c, 'Botón · Entrar', 'Primario', 'Entrar');
    /* Deshabilitado: el botón se cambia a la variante deshabilitada, que
     * además de gris va con el borde a trazos: no se distingue solo por el
     * color. El cambio borra el texto, así que se vuelve a poner. */
    boton.swapComponent(variante('Botón', { Tipo: 'Primario', Estado: 'Deshabilitado' }));
    ponerTextoDeBoton(boton, 'Entrar');
    boton.layoutSizingHorizontal = 'FILL';
    /* El aviso va el último: arriba empujaría los campos hacia abajo. */
    avisoEn(
      c,
      'Aviso · Error',
      'Error',
      'Ese archivo no es un archivo de recuperación de CuentasDeCasa.',
    );
  });
}

/**
 * «Archivo con la contraseña mala»: el archivo es el bueno, pero la
 * contraseña no es la suya.
 *
 * El archivo se queda a la vista (con su botón «Cambiar») para que no haya
 * que volver a elegirlo: solo hay que escribir la contraseña buena. El error
 * va en el campo, que es donde está lo que no vale.
 */
function contenidoArchivoConLaContrasenaMala() {
  return contenido('Contenido · Archivo con la contraseña mala', ANCHO_ACCESO, (c) => {
    parrafo(c, 'Texto · Título', 'Entrar con el archivo', 'Título/Pantalla', {
      align: 'CENTER',
      width: ANCHO_ACCESO,
    });

    /* La fila del archivo, con el botón «Cambiar» al lado. */
    const conBoton = row(c, {
      name: 'Fila con acción',
      layoutMode: 'HORIZONTAL',
      itemSpacing: ESPACIO_3,
      counterAxisAlignItems: 'CENTER',
      width: ANCHO_ACCESO,
      fills: [],
    });
    conBoton.primaryAxisSizingMode = 'FIXED';
    conBoton.counterAxisSizingMode = 'AUTO';

    const fila = filaEn(
      conBoton,
      'Fila · Archivo de recuperación',
      'Simple',
      'Archivo de Bea · 3 de diciembre de 2026',
      null,
    );
    /* La fila no lleva a otra pantalla: lo que se hace con ella es cambiar el
     * archivo, y eso lo hace el botón de al lado. */
    sinChevron(fila);
    /* Un archivo no tiene foto: si se dejara el avatar de la fila, saldrían
     * unas iniciales de ejemplo que no dicen nada de nada. */
    sinAvatar(fila);
    /* El nombre del archivo es largo (39 caracteres) y va con el botón al
     * lado: la fila se acota al ancho que queda (el del botón «Cambiar», unos
     * 90 px) y el texto baja de línea. Si no, el texto se salía de la
     * pantalla y el botón se iba con él. */
    const anchoFila = ANCHO_ACCESO - ESPACIO_3 - 90;
    fila.layoutSizingHorizontal = 'FIXED';
    fila.resize(anchoFila, fila.height);
    const izquierda = fila.findOne((x) => x.name === 'Izquierda · Fila');
    if (izquierda) izquierda.layoutSizingHorizontal = 'FILL';
    const cuerpo = fila.findOne((x) => x.name === 'Cuerpo · Fila');
    if (cuerpo) cuerpo.layoutSizingHorizontal = 'FILL';
    const tituloFila = fila.findOne((x) => x.name === 'Texto · Título');
    if (tituloFila) {
      tituloFila.textAutoResize = 'HEIGHT';
      tituloFila.layoutSizingHorizontal = 'FILL';
    }
    fila.layoutSizingVertical = 'HUG';

    /* El botón mide lo que su texto: es un botón de tipo «Fantasma», al lado
     * de la fila, no un botón a todo el ancho. */
    botonEn(conBoton, 'Botón · Cambiar', 'Fantasma', 'Cambiar').layoutSizingHorizontal = 'HUG';

    /* El campo va en error y sin valor: la contraseña que se escribió no
     * vale y no hay que enseñarla. */
    campoDeContrasenaEn(c, 'Contraseña del archivo', {
      estado: 'Error',
      error: 'Esa contraseña no abre este archivo.',
    });
    botonEn(c, 'Botón · Entrar', 'Primario', 'Entrar').layoutSizingHorizontal = 'FILL';
  });
}

/**
 * «Trayendo tus casas»: las casas de Bea están llegando.
 *
 * Las casas no están en este dispositivo: vienen del otro móvil de Bea y de
 * la gente de sus casas. Hasta que no se conecte alguien, la lista sale
 * «Esperando» en vez de vacía: así se sabe que están viniendo.
 */
function contenidoTrayendoTusCasas() {
  return contenido('Contenido · Trayendo tus casas', ANCHO_FORMULARIO, (c) => {
    parrafo(c, 'Texto · Título', 'Trayendo tus casas', 'Título/Pantalla', {
      width: ANCHO_FORMULARIO,
    });
    parrafo(
      c,
      'Texto · Explicación',
      'Las traemos de tus otros dispositivos y de la gente de tus casas. Si ahora no hay nadie conectado, llegarán en cuanto alguien se conecte.',
      'Cuerpo',
      { color: 'text/secondary', width: ANCHO_FORMULARIO },
    );
    const casa = filaEn(c, 'Fila · Piso Gràcia', 'Con distintivo', 'Piso Gràcia', '3 personas');
    inicialesEn(casa, 'P');
    /* El distintivo dice que la casa todavía no ha llegado. No hay un estado
     * «Esperando», así que se usa el de pendiente (que lleva su reloj) y se
     * cambia lo que dice: el estado no se distingue solo por el color. */
    const distintivo = casa.findOne((x) => x.type === 'INSTANCE' && x.name === 'Distintivo · Estado');
    if (distintivo) {
      distintivo.swapComponent(variante('Distintivo de estado', { Estado: 'Pendiente' }));
      const texto = distintivo.findOne((x) => x.name === 'Texto · Pendiente');
      if (texto) texto.characters = 'Esperando';
    }
  });
}

/** «Restablecer con el enlace»: la contraseña nueva de quien abrió el enlace. */
function contenidoRestablecerConElEnlace() {
  return contenido('Contenido · Restablecer con el enlace', ANCHO_ACCESO, (c) => {
    parrafo(c, 'Texto · Título', 'Contraseña nueva para @ana', 'Título/Pantalla', {
      align: 'CENTER',
      width: ANCHO_ACCESO,
    });
    campoDeContrasenaEn(c, 'Contraseña nueva', {});
    /* La nueva se repite, para no ponerla por una errata. */
    campoDeContrasenaEn(c, 'Repite la contraseña nueva', {});
    botonEn(c, 'Botón · Guardar la contraseña', 'Primario', 'Guardar la contraseña')
      .layoutSizingHorizontal = 'FILL';
  });
}

/**
 * El código de persona de la cuenta y el botón de copiarlo.
 *
 * Va en su propio componente porque la ranura de la tarjeta solo admite
 * instancias: no se puede meter un texto suelto dentro. No se llama
 * «Contenido · …» porque no es el contenido de una pantalla: la tarjeta del
 * perfil ya tiene el suyo.
 */
function contenidoId() {
  CONTENIDO_ID = comp('Id · Cuenta', true, ANCHO_ACCESO, null);
  CONTENIDO_ID.fills = [];
  /* La pieza va apretada (4 px entre cosas): con el título, la explicación, el
   * código y el botón, con 8 px no cabía en la tarjeta de la cuenta. */
  CONTENIDO_ID.itemSpacing = ESPACIO_1;
  /* El título dice qué es esto y el texto de abajo, para qué sirve: el código
   * se comparte con quien te quiere añadir a una casa. */
  parrafo(
    CONTENIDO_ID,
    'Texto · Título',
    'Tu código de persona',
    'Cuerpo/Fuerte',
    { color: 'text/primary', width: ANCHO_ACCESO },
  );
  parrafo(
    CONTENIDO_ID,
    'Texto · Explicación',
    'Pásalo a quien te quiera añadir a una casa.',
    'Pequeño',
    { color: 'text/secondary', width: ANCHO_ACCESO },
  );
  /* El código va en cuerpo y en color normal: es un dato, no un título. */
  parrafo(
    CONTENIDO_ID,
    'Texto · Código',
    'cdc1-9f2c…',
    'Cuerpo',
    { color: 'text/primary', width: ANCHO_ACCESO },
  );
  botonEn(CONTENIDO_ID, 'Botón · Copiar el código', 'Secundario', 'Copiar el código');
  return CONTENIDO_ID;
}

/** «Perfil»: quién eres, tus datos y lo que se puede cambiar. */
function contenidoPerfil() {
  return contenido('Contenido · Perfil', ANCHO_FORMULARIO, (c) => {
    /* La tarjeta de la cuenta lleva el código de persona dentro, con su botón
     * de copiar: se comparte para que te añadan a una casa, así que tiene que
     * poder copiarse de un vistazo. */
    const tarjeta = tarjetaConRanuraEn(c, 'Tarjeta · Cuenta', 'Ana', '@ana');
    enRanura(tarjeta, contenidoId().createInstance(), 'Id · Cuenta');

    filaEn(c, 'Fila · Nombre', 'Simple', 'Nombre', 'Ana');
    filaEn(c, 'Fila · Edad', 'Simple', 'Edad', '34');
    filaEn(c, 'Fila · Trabajo e ingresos', 'Simple', 'Trabajo e ingresos', 'Trabaja · 1.800,00 € al mes');
    filaEn(c, 'Fila · Contraseña', 'Simple', 'Contraseña', 'Cambiar la contraseña');
    filaEn(c, 'Fila · Contacto de confianza', 'Simple', 'Contacto de confianza', 'Bea');
    const archivo = filaEn(c, 'Fila · Archivo de recuperación', 'Con distintivo', 'Archivo de recuperación');
    /* Los datos de la cuenta no llevan foto: es la misma persona en todas las
     * filas, y una foto repetida distrae. */
    c.children.filter((n) => n.name.startsWith('Fila · ')).forEach(sinAvatar);
    /* El distintivo dice si el archivo está al día. No hay un estado
     * «Desactualizado», así que va el de pendiente (con su reloj) y se cambia
     * lo que dice: el estado no se distingue solo por el color. */
    const distintivo = archivo.findOne((x) => x.type === 'INSTANCE' && x.name === 'Distintivo · Estado');
    if (distintivo) {
      distintivo.swapComponent(variante('Distintivo de estado', { Estado: 'Pendiente' }));
      const texto = distintivo.findOne((x) => x.name === 'Texto · Pendiente');
      if (texto) texto.characters = 'Desactualizado';
    }
    /* La ayuda va justo debajo de la fila del archivo: dice por qué está
     * desactualizado. */
    parrafo(
      c,
      'Texto · Ayuda',
      'Has entrado en una casa desde que lo descargaste.',
      'Pequeño',
      { color: 'text/secondary', width: ANCHO_FORMULARIO },
    );
    /* La copia de seguridad lleva a otra pantalla: por eso la fila es «Simple»,
     * el único tipo que trae chevron. Se crea después del bucle de los
     * avatares, así que hay que quitarle el avatar a mano. */
    const copia = filaEn(
      c,
      'Fila · Copia de seguridad',
      'Simple',
      'Copia de seguridad',
      'Todo lo de tus casas en un archivo',
    );
    sinAvatar(copia);

    /* Las filas van apretadas (56 px en vez de los 64 del componente): con el
     * código de persona, la ayuda del archivo y el botón de bloquear, si no,
     * lo último se salía de la pantalla. */
    c.children.filter((n) => n.name.startsWith('Fila · ')).forEach((fila) => {
      fila.resize(fila.width, ALTO_FILA_CUENTA);
    });

    /* En su lugar del botón de cerrar la sesión va el de bloquear la app: lo
     * que se cierra aquí es la app en este dispositivo, y el botón va al
     * final, donde estaba el otro. */
    botonEn(c, 'Botón · Bloquear la app', 'Fantasma', 'Bloquear la app')
      .layoutSizingHorizontal = 'FILL';

    /* El contenido va apretado (4 px entre cosas, en vez de los 12 que usa
     * `contenido()`) y sin el relleno de abajo: es la pantalla más larga de
     * la cuenta y tiene que caber entera en el hueco de la ventana. */
    c.itemSpacing = ESPACIO_1;
    c.paddingTop = ESPACIO_2;
    c.paddingBottom = 0;
  });
}

/** «Cambiar la contraseña»: la actual y la nueva. */
function contenidoCambiarLaContrasena() {
  return contenido('Contenido · Cambiar la contraseña', ANCHO_FORMULARIO, (c) => {
    campoDeContrasenaEn(c, 'Contraseña actual', {});
    campoDeContrasenaEn(c, 'Contraseña nueva', {});
    /* La nueva se repite, para no cambiarla por una errata. */
    campoDeContrasenaEn(c, 'Repite la contraseña nueva', {});
    avisoEn(
      c,
      'Aviso · Información',
      'Información',
      'Después descarga el archivo de recuperación nuevo. El que ya tienes se sigue abriendo con la contraseña antigua: bórralo.',
    );
  });
}

/** «Ayudar a recuperar»: las personas que te han elegido y su código. */
function contenidoAyudarARecuperar() {
  return contenido('Contenido · Ayudar a recuperar', ANCHO_FORMULARIO, (c) => {
    parrafo(
      c,
      'Texto · Explicación',
      'Estas personas te han elegido como contacto de confianza. Si lo pierden todo, crean una cuenta nueva y te pasan su código de persona: con él vuelven a sus casas.',
      'Cuerpo',
      { width: ANCHO_FORMULARIO },
    );
    /* La fila de Ana: la persona que le puede devolver sus casas. */
    const conBoton = row(c, {
      name: 'Fila con acción',
      layoutMode: 'HORIZONTAL',
      itemSpacing: ESPACIO_3,
      counterAxisAlignItems: 'CENTER',
      width: ANCHO_FORMULARIO,
      fills: [],
    });
    const fila = filaEn(conBoton, 'Fila · Ana', 'Simple', 'Ana', '@ana');
    /* La fila no lleva a otra pantalla: lo que se hace con ella es pegarle su
     * código, y eso lo hace el botón de al lado. */
    sinChevron(fila);
    inicialesEn(fila, 'A');
    /* La fila se ajusta al botón que va al lado. */
    fila.layoutSizingHorizontal = 'HUG';
    /* El botón es hijo directo del contenido (lo pide el criterio de
     * aceptación) y no puede vivir dentro de la fila: un nodo solo tiene un
     * padre. Para que siga viéndose al lado de Ana, su sitio se calcula con
     * la geometría de la fila. El hueco de la ventana deja 16 px de margen y
     * OpenPencil no se los aplica a los hijos en posición absoluta, así que
     * hay que sumarlos. */
    const boton = botonEn(c, 'Botón · Pegar su código', 'Secundario', 'Pegar su código');
    boton.layoutPositioning = 'ABSOLUTE';
    boton.x = ESPACIO_4 + fila.x + fila.width + ESPACIO_3;
    boton.y = conBoton.y + (conBoton.height - boton.height) / 2;
  });
}

/**
 * «Recuperar con un contacto»: el código de persona de la cuenta nueva, para
 * que el contacto de confianza lo use y le devuelva sus casas.
 */
function contenidoRecuperarConUnContacto() {
  return contenido('Contenido · Recuperar con un contacto', ANCHO_FORMULARIO, (c) => {
    parrafo(c, 'Texto · Título', '¿Ya tenías cuenta?', 'Título/Pantalla', {
      width: ANCHO_FORMULARIO,
    });
    parrafo(
      c,
      'Texto · Explicación',
      'Pasa este código a tu contacto de confianza. Cuando lo use, volverás a tus casas con todo lo que había.',
      'Cuerpo',
      { width: ANCHO_FORMULARIO },
    );
    /* La fila del código, con el botón de copiar al lado. */
    const conBoton = row(c, {
      name: 'Fila con acción',
      layoutMode: 'HORIZONTAL',
      itemSpacing: ESPACIO_3,
      counterAxisAlignItems: 'CENTER',
      width: ANCHO_FORMULARIO,
      fills: [],
    });
    const fila = filaEn(conBoton, 'Fila · Código de persona', 'Simple', 'cdc1-9f2c…', null);
    /* La fila no lleva a otra pantalla: lo que se hace con ella es copiarla. */
    sinChevron(fila);
    /* Un código no tiene foto. */
    sinAvatar(fila);
    /* La fila se ajusta al botón que va al lado. */
    fila.layoutSizingHorizontal = 'HUG';
    botonEn(conBoton, 'Botón · Copiar el código', 'Secundario', 'Copiar el código');
  });
}

/** «Contacto de confianza»: con quién puede contar quien olvidó la contraseña. */
function contenidoContactoDeConfianza() {
  return contenido('Contenido · Contacto de confianza', ANCHO_FORMULARIO, (c) => {
    parrafo(
      c,
      'Texto · Explicación',
      'Si olvidas la contraseña, esta persona podrá darte un enlace para poner una nueva.',
      'Cuerpo',
      { width: ANCHO_FORMULARIO },
    );
    const elegida = filaEn(c, 'Fila · Bea', 'Con distintivo', 'Bea', '@bea');
    inicialesEn(elegida, 'B');
    /* La elegida se marca con el distintivo: el color solo no dice nada. */
    const distintivo = elegida.findOne((x) => x.name === 'Texto · Pagado');
    if (distintivo) distintivo.characters = 'Tu contacto de confianza';
    const otra = filaEn(c, 'Fila · Carlos', 'Simple', 'Carlos', '@carlos');
    inicialesEn(otra, 'C');

    botonEn(c, 'Botón · Quitar el contacto', 'Fantasma', 'Quitar el contacto')
      .layoutSizingHorizontal = 'FILL';
  });
}

/* ---------- buildCuenta ---------- */

/**
 * Crea los contenidos y las pantallas de la cuenta.
 *
 * @param {object} page  la página «03 · Pantallas»
 */
function buildCuenta(page) {
  const paginaContenidos = paginaPorNombre('04 · Contenidos');
  figma.currentPage = paginaContenidos;

  /* Los contenidos, uno debajo de otro, y cada uno con su pantalla. */
  const pantallas = [
    ['Ventana · Acceso', 'Entrar', contenidoEntrar(), {}],
    ['Ventana · Acceso', 'Entrar con error', contenidoEntrarConError(), {}],
    ['Ventana · Acceso', 'Registro', contenidoRegistro(), {}],
    ['Ventana · Acceso', 'Registro con errores', contenidoRegistroConErrores(), {}],
    ['Ventana · Acceso', 'Guarda tu archivo', contenidoGuardaTuArchivo(), {}],
    ['Ventana · Acceso', 'Invitación no válida', contenidoInvitacionNoValida(), {}],
    ['Ventana · Acceso', 'Entrar con el archivo', contenidoEntrarConElArchivo(), {}],
    ['Ventana · Acceso', 'Archivo elegido', contenidoArchivoElegido(), {}],
    ['Ventana · Acceso', 'Archivo no válido', contenidoArchivoNoValido(), {}],
    ['Ventana · Acceso', 'Archivo con la contraseña mala', contenidoArchivoConLaContrasenaMala(), {}],
    ['Ventana · Detalle', 'Trayendo tus casas', contenidoTrayendoTusCasas(), {
      'Título': 'Trayendo tus casas',
    }, { 'pestana': 'Inicio' }],
    ['Ventana · Detalle', 'Perfil', contenidoPerfil(), { 'Título': 'Tu cuenta' }, {
      'pestana': 'Cuenta',
    }],
    ['Ventana · Formulario', 'Cambiar la contraseña', contenidoCambiarLaContrasena(), {
      'Título': 'Cambiar la contraseña',
    }, { 'pestana': 'Cuenta' }],
    ['Ventana · Detalle', 'Ayudar a recuperar', contenidoAyudarARecuperar(), {
      'Título': 'Te han elegido',
    }, { 'pestana': 'Cuenta' }],
    ['Ventana · Detalle', 'Recuperar con un contacto', contenidoRecuperarConUnContacto(), {
      'Título': '¿Ya tenías cuenta?',
    }, { 'pestana': 'Cuenta' }],
    ['Ventana · Detalle', 'Contacto de confianza', contenidoContactoDeConfianza(), {
      'Título': 'Contacto de confianza',
    }, { 'pestana': 'Cuenta' }],
  ];

  let y = 400;
  pantallas.forEach(([ventana, nombre, contenido, textos]) => {
    contenido.x = 0;
    contenido.y = y;
    y += contenido.height + ESPACIO_8;
    /* La pieza del id va debajo del perfil: es lo que va en su tarjeta. */
    if (CONTENIDO_ID && nombre === 'Perfil') {
      CONTENIDO_ID.x = 0;
      CONTENIDO_ID.y = y;
      y += CONTENIDO_ID.height + ESPACIO_8;
    }
  });

  /* Las pantallas, en fila, a la derecha de las de muestra de D3.
   *
   * Van detrás de ellas porque la página se lee de izquierda a derecha: primero
   * las ventanas de ejemplo y luego las pantallas de la cuenta. */
  let x = 5 * (ANCHO_PANTALLA + ESPACIO_8);
  pantallas.forEach(([ventana, nombre, contenido, textos, opciones]) => {
    const instancia = pantalla(page, ventana, nombre, contenido, textos, opciones);
    /* «Tu cuenta» es la pantalla más larga de la cuenta: su hueco va apretado
     * (4 px entre cosas y sin el relleno de abajo), como el de «Apuntar una
     * deuda». El hueco de la ventana conserva su propio `itemSpacing` de 12,
     * así que hay que cambiarlo aquí. */
    if (nombre === 'Perfil') {
      const hueco = huecoDe(instancia);
      if (hueco) {
        hueco.itemSpacing = ESPACIO_1;
        hueco.paddingTop = ESPACIO_2;
        hueco.paddingBottom = 0;
      }
    }
    instancia.x = x;
    instancia.y = 0;
    x += ANCHO_PANTALLA + ESPACIO_8;
  });
}

/* ---------- buildCuentaRestablecer ---------- */

/**
 * Crea el contenido y la pantalla de «Restablecer con el enlace».
 *
 * Va en la página «05 · Descartado»: ya no hay contraseñas en un servidor, así
 * que restablecer la contraseña con un enlace se ha dejado fuera de momento.
 * El contenido se crea con esta página como activa para que no acabe en
 * «04 · Contenidos», y la pantalla se crea aquí para que no salga en
 * «03 · Pantallas».
 *
 * @param {object} page  la página «05 · Descartado»
 */
function buildCuentaRestablecer(page) {
  figma.currentPage = page;

  /* El contenido, en esta página: se crea con la página activa puesta aquí. */
  const pieza = contenidoRestablecerConElEnlace();

  /* Los huecos de la página: la pantalla, a la derecha de las que ya hay, y el
   * contenido, debajo de lo que ya hay. Las pantallas no cuentan para el
   * alto: luego se colocan dentro de su sección. */
  let x = 0;
  let y = 0;
  page.children.forEach((nodo) => {
    if (nodo === pieza) return;
    if (nodo.type === 'INSTANCE' && nodo.name.startsWith('Pantalla · ')) {
      x = Math.max(x, nodo.x + nodo.width);
      return;
    }
    y = Math.max(y, nodo.y + nodo.height);
  });

  /* La pantalla, en la fila de las de la página. No lleva textos ni
   * opciones: la «Ventana · Acceso» no tiene barra de pestañas y el título lo
   * pone el contenido. */
  const instancia = pantalla(
    page,
    'Ventana · Acceso',
    'Restablecer con el enlace',
    pieza,
    {},
    {},
  );
  instancia.x = x + ESPACIO_8;
  instancia.y = 0;

  /* El contenido, en la columna de los contenidos de la página. */
  pieza.x = 40;
  pieza.y = y + ESPACIO_8;
}
