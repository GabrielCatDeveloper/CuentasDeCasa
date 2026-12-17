import type { Traduccion } from "./index.tsx";

export const en: Traduccion = {
  "idioma.nombre": "English",

  "comun.volver": "Back",
  "comun.cancelar": "Cancel",
  "comun.guardar": "Save",
  "comun.cargando": "Loading…",
  "comun.saltar": "Skip to content",
  "comun.error": "Something went wrong. Please try again.",
  "comun.reintentar": "Try again",
  "comun.sinNombre": "No name",
  "comun.pronto": "This part of the app is coming soon.",
  "comun.error.prefijo": "Error:",

  "pestanas.etiqueta": "Sections",
  "pestanas.inicio": "Home",
  "pestanas.gastos": "Expenses",
  "pestanas.pagos": "Payments",
  "pestanas.cuenta": "Account",

  "acceso.hola": "Hi",
  "acceso.holaNombre": "Hi, {nombre}",
  "acceso.contrasena": "Password",
  "acceso.entrar": "Unlock",
  "acceso.crearUnaCuenta": "Create an account",
  "acceso.yaTengoCuenta": "I already have an account here",
  "acceso.contrasenaMala": "That password isn't right",
  "registro.titulo": "Create an account",
  "registro.nombre": "Your name",
  "registro.nombre.ayuda": "This is how people in your homes will see you.",
  "registro.nombre.falta": "Enter your name",
  "registro.edad": "Your age",
  "registro.edad.falta": "Enter your age",
  "registro.repite": "Repeat the password",
  "registro.contrasena.corta": "the password needs at least 8 characters",
  "registro.contrasena.distintas": "The passwords don't match",
  "registro.aviso":
    "Your password never leaves your devices and nobody can recover it. When you finish we'll give you a file so you don't lose your account.",
  "registro.trabajas": "Do you work?",
  "registro.ingresos": "Roughly how much do you earn a month?",
  "registro.ingresos.ayuda": "Nobody sees it, not even your homes' admins: only the app uses it to split fairly.",
  "registro.ingresos.falta": "if you work, say roughly how much you earn a month",
  "registro.crear": "Create the account",
  "archivo.titulo": "Save your recovery file",
  "archivo.explicacion":
    "With this file and your password you can get into another device, or a new one if you lose this one. Keep it off your phone: in your email or your cloud.",
  "archivo.descargar": "Download the file",
  "archivo.ahoraNo": "Not now",

  "casas.titulo": "My homes",
  "casas.vacio.titulo": "You don't have a home yet",
  "casas.vacio.texto": "Create one, or ask someone in your home to add you with your person code.",
  "casas.crear": "Create a home",
  "casas.personas.one": "{n} person",
  "casas.personas.other": "{n} people",
  "casas.cambiar": "Switch home",
  "crearCasa.titulo": "Create a home",
  "crearCasa.nombre": "Home name",
  "crearCasa.nombre.falta": "Give the home a name",
  "crearCasa.nota": "You'll be the home's admin.",
  "crearCasa.crear": "Create the home",

  "casa.debes": "You still have to put in the kitty",
  "casa.alDia": "You're up to date",
  "casa.alDia.texto": "There's nothing left for you to put in the kitty.",
  "casa.miembros": "Members",
  "casa.reparto": "Split for new expenses",
  "casa.reparto.detalle": "Fixed {fijos} · Variable {variables}",

  // The version notices: the soft one (there are changes from a newer
  // version), the fixed one for the home that needs updating, the new space
  // and the button to update the app.
  "actualizar.boton": "Update the app",
  "actualizar.necesaria.titulo": "Update required",
  "actualizar.necesaria.texto":
    "This version fixes something important so that the accounts add up. Update the app to keep using it.",
  "actualizar.aviso":
    "There are changes made with a newer version of the app. Update the app to see them.",
  "actualizar.casa":
    "To see {casa} up to date, update the app. Until then, you are seeing it as it was on {fecha}.",
  "actualizar.casa.cuentas":
    "An update is needed so that {casa}'s accounts add up. Update the app to continue.",
  "actualizar.espacio.titulo": "A new space",
  "actualizar.espacio": "Update the app to open it",
  // The notice of the changes to see: how many there are (the ones this
  // version can't show) and the button to update the app.
  "compat.porVer.one":
    "You have 1 change to see. It's from a newer version of the app: update it to see it.",
  "compat.porVer.other":
    "You have {n} changes to see. They're from a newer version of the app: update it to see them.",

  // The notice about the clock: this device's date or time is wrong (the app
  // uses the right time, the server's, but you should fix the device's).
  "reloj.mal":
    "This device's date or time is wrong. CuentasDeCasa uses the right time, but you should fix it in your system settings.",

  "reparto.shares": "by percentages",
  "reparto.income": "fair",
  "reparto.shares.opcion": "By percentages",
  "reparto.income.opcion": "Fair (by income)",

  "rol.admin": "Admin",
  "rol.editor": "Editor",
  "rol.member": "Member",
  "rol.tesorero": "Treasurer",

  "miembros.titulo": "Members",
  "miembros.editar": "Edit the home",
  "miembros.bajaAdmin.propia": "Stops being admin in 24 h ({quien} decided)",
  "miembros.bajaAdmin": "Stops being admin in 24 h",
  "miembros.tu": "{nombre} (you)",

  "editar.titulo": "Edit the home",
  "editar.fijos": "Fixed expenses",
  "editar.variables": "Variable expenses",
  "editar.anadir": "Add someone",
  "editar.nota": "To change someone's role or remove them from the home, tap their name in “Members”.",
  "editar.sinCambios": "You haven't changed anything.",

  "anadir.titulo": "Add someone",
  "anadir.codigo": "Person code",
  "anadir.codigo.ayuda": "Ask them for it: it's in “Your account”, under “Your person code”.",
  "anadir.codigo.malo": "That isn't a person code.",
  "anadir.rol": "Role",

  "miembro.rol": "Role",
  "miembro.tesorero": "Treasurer",
  "miembro.participa": "Shares the expenses",
  "miembro.quitar": "Remove from the home",
  "miembro.quitar.titulo": "Remove from the home?",
  "miembro.quitar.texto": "{nombre} will no longer see the home.",
  "miembro.quitar.textoAdmin": "As they're an admin, they'll leave in 24 h. It can be cancelled until then.",

  "cuenta.titulo": "Your account",
  "cuenta.codigo": "Your person code",
  "cuenta.codigo.explicacion": "Give it to whoever wants to add you to a home.",
  "cuenta.copiar": "Copy the code",
  "cuenta.copiado": "Code copied",
  "cuenta.nombre": "Name",
  "cuenta.edad": "Age",
  "cuenta.trabajo": "Work and income",
  "cuenta.trabaja": "Works · {ingresos} a month",
  "cuenta.noTrabaja": "Doesn't work",
  "cuenta.idioma": "Language",
  "cuenta.bloquear": "Lock the app",

  "error.not_found": "Home not found",
  "error.forbidden": "You don't have permission to do this",
  "error.last_admin": "The home needs at least one admin",
  "error.already_member": "That person is already a member of the home",
  "error.member_not_found": "That person isn't a member of the home",
  "error.member_has_balance": "You can't leave the home with an outstanding balance",
  "error.update_required": "Update the app to make changes here.",
  "registro.edad.minima": "This app is only for people aged 18 or over, or 16 if you're legally emancipated",
  "registro.legal": "By creating the account you accept the {terminos} and confirm you've read the {privacidad}.",
  "legal.privacidad": "Privacy policy",
  "legal.aviso": "Legal notice",
  "legal.terminos": "Terms of use",
  "legal.licencias": "Licences",
  "legal.titulo": "Legal",
  "cuenta.tusDatos": "Your data",
  "cuenta.descargar": "Download my data",
  "cuenta.borrar": "Delete everything from this device",
  "cuenta.borrar.titulo": "Delete everything from this device?",
  "cuenta.borrar.texto":
    "Your account and your homes are deleted from this device. What you shared with your homes stays on the others' devices. If you don't have the recovery file, you won't be able to get back in.",
  "cuenta.borrar.confirmar": "Delete everything",
  "registro.emancipado": "I'm legally emancipated",
  "registro.emancipado.falta": "At 16 or 17 you can only use the app if you're legally emancipated",
  "cookies.titulo": "No cookies, nothing sensitive",
  "cookies.texto": "This app doesn't use cookies. It only uses what's essential to connect your devices with your home's, and nothing sensitive. Your accounts are stored on your device, and what you share leaves it encrypted: nobody else can read it, not even the app's maker.",
  "cookies.entendido": "Got it",
  "cookies.leer": "Privacy policy",
};
