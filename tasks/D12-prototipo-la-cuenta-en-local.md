---
id: D12
titulo: Épica · Prototipo: la cuenta vive en el dispositivo (sin usuario, archivo para entrar en otro dispositivo, código de persona, recuperar con un contacto, esperar a que te acepten)
estado: hecha
quien: m3
depende: F11
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas D12
---

# Épica D12 · El prototipo, con la cuenta en el dispositivo

La app pasa a vivir en los dispositivos y a sincronizarse entre ellos (ver `tasks/L-diseno.md`,
«Cuentas y acceso» y «Entrar en una casa»). Ya no hay usuario en un servidor ni sesiones:

- la cuenta está en el dispositivo;
- la contraseña la desbloquea y cifra el archivo de recuperación;
- para entrar en una casa se pasa un **código de persona**.

Esta épica cambia las pantallas de la cuenta para que lo cuenten. Los textos los ha decidido el
principal: **son literales**.

## Reglas comunes

Las mismas de D11 (lee su sección «Reglas comunes de las épicas del prototipo»):

- solo componentes de D2;
- textos literales;
- el criterio de cada subtarea: `make diseno && make diseno-lint`, que sus pantallas existan y un
  `openpencil eval` para lo que cambia;
- la gente del ejemplo;
- cada pantalla con su pestaña;
- mirar las miniaturas.

La **última** subtarea añade `python3 design/opendesign/scripts/navegacion.py --estricto D12`. Los recorridos con
`"tarea": "D12"` de `design/opendesign/recorridos.json` ya los ha escrito el principal, y `flujos.json` no se toca.

Las pantallas que cambian están en `design/opendesign/pantallas/`, `41-casas.js`,
`62-invitaciones.js` y `63-entrar-con-un-codigo.js`.

## 1 · Crear la cuenta

**`Registro`** y **`Registro con errores`**:

- Fuera el campo **«Usuario»**.
- En su sitio, un `Campo` **«Tu nombre»** (valor «Carlos»), con la ayuda «Así te verán en tus casas.».
- Debajo de «Repite la contraseña», un `Aviso` de información: «Tu contraseña no sale de tus
  dispositivos y nadie puede recuperarla. Al terminar te daremos un archivo para no perder la
  cuenta.».
- Lo demás sigue igual: ¿Trabajas?, lo que cobra, «Crear la cuenta» y el error «Las contraseñas no
  coinciden».

**Pantalla nueva `Guarda tu archivo`** (ventana sin barra de pestañas, como `Registro`):

- título «Guarda tu archivo de recuperación»;
- el texto «Con este archivo y tu contraseña entras en otro dispositivo, o en uno nuevo si pierdes
  este. Guárdalo fuera del móvil: en tu correo o en tu nube.»;
- `Botón` primario «Descargar el archivo»;
- `Botón` fantasma «Ahora no».

## 2 · Entrar (en este dispositivo)

**`Entrar`** y **`Entrar con error`**:

- Título «Hola, Ana».
- Fuera el campo «Usuario»; queda solo «Contraseña».
- Los botones: «Entrar» (primario), **«Entrar con el archivo»** (fantasma, en lugar de «He olvidado
  la contraseña») y «Crear una cuenta» (fantasma).
- El error pasa a ser «La contraseña no es correcta».

## 3 · Cambiar la contraseña

**`Cambiar la contraseña`**: el aviso de información «Se cerrará la sesión en tus otros
dispositivos.» pasa a ser «Después descarga el archivo de recuperación nuevo. El que ya tienes se
sigue abriendo con la contraseña antigua: bórralo.».

## 4 · Entrar en otro dispositivo con el archivo

Las pantallas `Recuperar con el archivo`, `Archivo elegido` y `Archivo no válido` pasan a llamarse
**`Entrar con el archivo`**, **`Archivo elegido`** y **`Archivo no válido`**.

- Título «Entrar con el archivo».
- El texto «Elige tu archivo de recuperación y escribe la contraseña con la que lo descargaste.».
- «Elegir el archivo».
- **Un solo** `Campo de contraseña`, «Contraseña del archivo», en lugar de los dos de contraseña
  nueva.
- El botón primario «Entrar».
- En `Archivo elegido`, la fila dice «Archivo de Bea · 3 de diciembre de 2026», con «Cambiar».
- `Archivo no válido` sigue con «Ese archivo no es un archivo de recuperación de CuentasDeCasa.».

**Pantalla nueva `Archivo con la contraseña mala`**: como `Archivo elegido`, con el campo en error y
«Esa contraseña no abre este archivo.».

**Pantalla nueva `Trayendo tus casas`**:

- título «Trayendo tus casas»;
- el texto «Las traemos de tus otros dispositivos y de la gente de tus casas. Si ahora no hay nadie
  conectado, llegarán en cuanto alguien se conecte.»;
- la lista de casas con «Piso Gràcia», con el `Distintivo de estado` «Esperando».

## 5 · Tu cuenta

**`Perfil`**:

- `Id · Cuenta`: en lugar de «Tu id: 3f9c…», el título «Tu código de persona», el texto «Pásalo a
  quien te quiera añadir a una casa.» y un `Botón` secundario «Copiar el código».
- La fila «Archivo de recuperación» gana el estado **«Desactualizado»** (`Distintivo de estado`
  Pendiente). En el ejemplo sale así, con la ayuda «Has entrado en una casa desde que lo descargaste.».
- Fila nueva **«Copia de seguridad»**, con el detalle «Todo lo de tus casas en un archivo» y chevron.
- Fuera **«Cerrar la sesión en todos los dispositivos»**. En su sitio, el `Botón` fantasma
  **«Bloquear la app»**.

## 6 · Añadir a alguien y que te añadan

- **`Añadir a alguien`**:
  - el campo se llama «Código de persona»;
  - la ayuda: «Pídeselo: lo tiene en «Tu cuenta», en «Tu código de persona».».
- **`Añadir: no existe`**: el error es «Ese código no es un código de persona.».
- `Te han añadido` no cambia.

## 7 · Entrar con un código y esperar

**Pantalla nueva `Esperando a que te acepten`**, después de `Entrar con un código`:

- título «Esperando a que te acepten»;
- el texto «Tu petición ha llegado a Ana. Entrarás en «Piso Gràcia» en cuanto uno de sus
  dispositivos se conecte.».

## 8 · Recuperar con un contacto de confianza

- **`Ayudar a recuperar`**:
  - el texto: «Estas personas te han elegido como contacto de confianza. Si lo pierden todo, crean una
    cuenta nueva y te pasan su código de persona: con él vuelven a sus casas.».
  - En la fila de Ana, en lugar de «Crear un enlace», «Caduca en 60 minutos» y «Copiar el enlace»,
    un `Botón` secundario «Pegar su código».
- **Pantalla nueva `Recuperar con un contacto`** (la ve Ana en su cuenta nueva):
  - título «¿Ya tenías cuenta?»;
  - el texto «Pasa este código a tu contacto de confianza. Cuando lo use, volverás a tus casas con todo
    lo que había.»;
  - una fila con el código «cdc1-9f2c…» y `Botón` secundario «Copiar el código».
- **`Sin casas`** gana, debajo de lo que tiene, un `Botón` fantasma «Ya tenía cuenta».
- **`Restablecer con el enlace`** sale de `03 · Pantallas` y va a la página **`05 · Descartado`**, con la
  nota «Ya no hay contraseñas en un servidor: se recupera con el archivo o con un contacto de
  confianza.».

## 9 · Una invitación que ya no vale

**`Invitación no válida`**: el texto pasa a ser «Puede que ya se haya usado, que haya caducado o que
la hayan anulado. Pide otra en el bot de Telegram.».
