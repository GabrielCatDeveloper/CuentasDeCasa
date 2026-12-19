---
id: D4
titulo: Prototipo: pantallas de la cuenta (acceso, registro, recuperar, perfil)
estado: hecha
quien: flash
depende: D3
intentos: 1
reintentos: 3
criterio: make diseno && make diseno-lint && make diseno-vistas && test -f design/opendesign/pantallas/ && for p in 'Entrar' 'Registro' 'Invitación no válida' 'Recuperar con el archivo' 'Restablecer con el enlace' 'Perfil' 'Cambiar la contraseña' 'Contacto de confianza' 'Ayudar a recuperar'; do openpencil find design/opendesign/figma/ --page '03 · Pantallas' --name "Pantalla · $p" --type INSTANCE | grep -q "Found" || { echo "falta $p"; exit 1; }; done
---

# Pantallas de la cuenta

## Objetivo

Las pantallas de la cuenta, cada una con `pantalla(...)` (D3) y su `Contenido · …` en
`04 · Contenidos`. Solo instancias de componentes y ventanas. Lee `design/opendesign/README.md`.

## Contexto

- Lo que hace el servidor en cada caso: `../Server/README.md` («API», «Recuperar la cuenta»). Los
  mensajes de error que se enseñan son los del servidor: cópialos de `../Server/src/**` letra por
  letra cuando dibujes un error.
- El registro pide solo usuario, contraseña, nombre, edad, si trabaja y, si trabaja, cuánto
  cobra al mes más o menos. Sin email. En la beta, con un token de invitación.

## Ficheros

`design/opendesign/pantallas/` (nuevo), `design/opendesign/scripts/regenerar-pantallas.py`, `design/opendesign/figma/`.

## Pantallas (nombre · ventana · contenido)

| Pantalla | Ventana | Qué lleva (textos literales) |
|---|---|---|
| `Entrar` | Acceso | Título «Entrar»; campos «Usuario» y «Contraseña»; botón «Entrar»; enlaces «Crear una cuenta» y «He olvidado la contraseña» |
| `Entrar con error` | Acceso | Igual, con `Aviso` de error «Usuario o contraseña incorrectos» |
| `Registro` | Acceso | Título «Crear una cuenta»; campos «Usuario», «Contraseña», «Nombre», «Edad»; `Interruptor` «¿Trabajas?» en Sí; `Campo de importe` «¿Cuánto cobras al mes, más o menos?» con ayuda «Solo lo ven tú y los admins de tus casas. Sirve para repartir por ingresos.»; botón «Crear la cuenta» |
| `Registro con errores` | Acceso | El mismo con un `Campo` en Error por campo que falla (texto del servidor) |
| `Invitación no válida` | Acceso | `Estado vacío`: «Esta invitación no vale», «Puede que ya se haya usado o que haya caducado. Pide otra a quien te invitó.», botón «Volver» |
| `Recuperar con el archivo` | Acceso | Título «Recuperar la cuenta»; campos «Usuario», «Código de recuperación» (ayuda «Está en el archivo que descargaste»), «Contraseña nueva»; botón «Poner la contraseña nueva» |
| `Restablecer con el enlace` | Acceso | Título «Contraseña nueva para @ana»; campo «Contraseña nueva»; botón «Guardar la contraseña» |
| `Perfil` | Detalle (título «Tu cuenta») | `Tarjeta` con nombre, @usuario y «Tu id: …» con botón «Copiar» (para que te añadan a una casa); filas «Nombre», «Edad», «Trabajo e ingresos», «Contraseña», «Contacto de confianza», «Archivo de recuperación» (con distintivo «Descargado el 05/12/2026» o «Sin descargar»); botón Fantasma «Cerrar la sesión en todos los dispositivos» |
| `Cambiar la contraseña` | Formulario (título «Cambiar la contraseña») | Campos «Contraseña actual» y «Contraseña nueva»; aviso de información «Se cerrará la sesión en tus otros dispositivos.» |
| `Ayudar a recuperar` | Detalle (título «Te han elegido») | Texto «Estas personas te han elegido como contacto de confianza. Si olvidan la contraseña, puedes darles un enlace para poner una nueva.»; fila de Ana con botón «Crear un enlace»; debajo, el enlace creado en una `Tarjeta` («Caduca en 60 minutos») con botón «Copiar el enlace» |
| `Contacto de confianza` | Detalle (título «Contacto de confianza») | Texto «Si olvidas la contraseña, esta persona podrá darte un enlace para poner una nueva.»; lista de gente de tus casas (`Fila de lista` con avatar) con la elegida marcada; botón Fantasma «Quitar el contacto» |

## Requisitos

1. Cada pantalla, una instancia de su ventana con el hueco cambiado (lo comprueba el lint).
2. Los textos, letra por letra como en la tabla.
3. Nombres de capa `Tipo · Qué es`.

## Informe

Ficheros tocados y la salida de `make diseno` y `make diseno-lint`.

## Revisión (MiniMax‑M3)

- [ ] Están todas las pantallas, en su ventana, con su contenido en `04 · Contenidos`.
- [ ] Los textos coinciden letra por letra; los errores son los del servidor.
- [ ] Solo instancias de componentes; nada redibujado.
