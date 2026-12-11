# Política de privacidad

Última actualización: [[PENDIENTE: fecha de publicación]]

## En resumen

- **Solo guardamos lo imprescindible para darte el servicio, y nada sensible.** Son dos cosas: tu
  **dirección IP** y un **identificador** al azar. Sirven para que tus dispositivos y los de tu casa
  se encuentren por internet y puedan pasarse las cuentas, como un número de teléfono que solo sirve
  para llamar. Con ellos no sabemos tu nombre ni lo que apuntas.
- Tu nombre, tu edad, tus ingresos y las cuentas de tus casas **nunca llegan a nosotros**: están
  solo en tus dispositivos y en los de tu casa.
- Todo lo que se envía sale **cifrado de tu dispositivo**. Ni el responsable ni nadie que no sea de
  tu casa puede leerlo **de ninguna manera**: las claves solo están en vuestros dispositivos.
- **No usamos cookies**, ni analítica, ni anuncios, ni nada de terceros. No vendemos ni cedemos
  nada.
- No te pedimos correo ni usuario.
- Desde «Tu cuenta» puedes **descargar tus datos** y **borrarlo todo** de este dispositivo.

## Quién es el responsable

[[PENDIENTE: nombre y apellidos o razón social]], con NIF [[PENDIENTE: NIF]] y domicilio en
[[PENDIENTE: dirección]]. Para cualquier cosa sobre tus datos: [[PENDIENTE: correo de contacto]].

## Qué datos se tratan y dónde están

**En tu dispositivo** (en el almacenamiento del navegador o de la app), y en ningún otro sitio:

- Tu nombre, tu edad, si trabajas y, si trabajas, cuánto cobras al mes más o menos.
- Tus claves: la privada va cifrada con tu contraseña. **Tu contraseña no se guarda en ningún
  sitio.**
- Lo de tus casas: sus miembros y su rol, los gastos, los pagos, las aportaciones y los saldos.
- El idioma que eliges, qué casa tenías abierta y que ya has visto el aviso de cookies.

**En el servidor de sincronización** (popdata, del responsable) solo hay lo imprescindible para que
tus dispositivos se encuentren, y **nada sensible**:

- Un identificador aleatorio de tu persona y de cada dispositivo, y tu clave pública.
- Los paquetes que tus dispositivos mandan a otros mientras estos no están conectados. Van
  **cifrados en tu dispositivo**; el servidor no tiene la clave y **no puede abrirlos de ninguna
  manera**.
- Tu dirección IP, solo mientras estás conectado: para frenar abusos y para decirle a tu dispositivo
  con qué IP lo ve internet (el «STUN» que conecta dos dispositivos). **No se guarda**: ni en los
  registros ni en ningún otro sitio.

El responsable **no guarda ni puede ver** tu nombre, tu edad, tus ingresos ni nada de tus casas.

## Para qué y con qué base legal

- **Para que la app funcione**: apuntar los gastos de tu casa, repartirlos y sincronizarlos entre
  tus dispositivos y los de tu casa. Base: la ejecución del contrato de uso que aceptas al crear la
  cuenta (art. 6.1.b RGPD).
- **Tus ingresos** sirven solo para repartir de forma equitativa (por ingresos) los gastos que se
  repartan así. **No los ve nadie más, ni los admins de tus casas**: solo la app los usa para
  calcular lo que le toca a cada uno. Van cifrados a los dispositivos de tu casa, porque la app de
  cada uno los necesita para hacer la cuenta, pero no se los enseña a nadie. El responsable no los
  ve nunca. [ABOGADO: confirmar si basta el art. 6.1.b o hace falta consentimiento expreso para los
  ingresos]
- **Tu edad** sirve para comprobar que tienes 18 años, o 16 si estás emancipado o emancipada.
- **Tu IP** sirve para conectar tus dispositivos y para proteger el servidor de abusos, y se olvida
  al momento. Base: el interés legítimo en que el servicio funcione y sea seguro (art. 6.1.f RGPD).

No se toman decisiones automáticas sobre ti ni se hacen perfiles.

## Quién más ve tus datos

- **La gente de tus casas** ve tu nombre, tu rol y lo que apuntas en la casa. Es para lo que sirve
  la app. Tus ingresos no los ve nadie (ver arriba).
- **Si la casa elige «Cada uno ve solo lo suyo»**, nadie, ni los admins, ve lo que pagan los demás;
  solo quien tiene que confirmar un pago o una aportación la ve. Es lo que viene marcado cuando se
  reparte por ingresos, porque si se ve lo que paga cada uno se pueden deducir los ingresos de los
  demás. Aun así, ten en cuenta que en una casa de **dos personas** que reparte por ingresos, quien
  sabe lo que cobra, lo que le toca y lo que cuesta un gasto puede deducir lo que cobra la otra
  persona: son matemáticas, no algo que la app pueda evitar. En casas de tres o más solo se puede
  deducir lo que cobran los demás entre todos, no cada uno.
- **Nadie más.** El servidor de sincronización solo ve paquetes cifrados.
- Si pides una invitación a la beta por **Telegram**, Telegram trata tus datos según su propia
  política: el responsable solo recibe tu identificador de Telegram para mandarte la invitación.
- [[PENDIENTE: empresa de alojamiento del servidor y país]], que aloja el servidor de sincronización
  como encargada del tratamiento.

## Cuánto tiempo se guardan

- **En tu dispositivo**, hasta que los borras («Tu cuenta» → «Borrar todo de este dispositivo») o
  borras la app o los datos del navegador.
- **En el servidor**: los paquetes, hasta que los recogen todos sus destinatarios o como mucho **7
  días**; un dispositivo que no se conecta en **60 días** deja de recibirlos; tu identificador y tu
  clave pública se borran tras **1 año** sin usarse.
- Lo que compartiste con tu casa sigue en los dispositivos de los demás miembros aunque tú lo borres
  del tuyo: es la cuenta común de la casa.

## Transferencias fuera del Espacio Económico Europeo

Ninguna. El servidor de sincronización y el STUN que conecta los dispositivos son del responsable:
no se usa ningún servicio de terceros (ni de Google ni de nadie) para conectar tus dispositivos.
[[PENDIENTE: confirmar que el servidor está en el EEE; si no, explicarlo aquí]]

## Tus derechos

Puedes acceder a tus datos, corregirlos, borrarlos, llevártelos, limitar su uso y oponerte a él.

- **Desde la app**, sin pedir nada a nadie: «Tu cuenta» → «Descargar mis datos» y «Borrar todo de
  este dispositivo».
- **Escribiendo** a [[PENDIENTE: correo de contacto]] para lo que haya en el servidor. Como el
  servidor no sabe quién eres, te pediremos tu código de persona para encontrarlo.
- Si crees que no se respetan tus derechos, puedes reclamar a la **Agencia Española de Protección de
  Datos** (www.aepd.es).

## Seguridad

- **Cifrado de extremo a extremo**: lo que compartes se cifra en tu dispositivo (XChaCha20-Poly1305)
  y solo lo pueden abrir los dispositivos de tu casa. Cada cambio va firmado (Ed25519), así que
  nadie puede hacerse pasar por ti.
- **Ni el responsable puede leer tus datos**: no tiene las claves y no hay ninguna «llave maestra».
- Tu clave privada se guarda cifrada con tu contraseña. Si la pierdes y no tienes el archivo de
  recuperación, **nadie puede recuperar tu cuenta**, tampoco el responsable.
- Si hubiera una brecha de seguridad con riesgo para ti, se avisaría a la AEPD en 72 horas y a ti si
  el riesgo fuera alto.

## Menores

La app es **solo para mayores de 18 años**, o de **16 si estás emancipado o emancipada**. En otro
caso no se puede crear una cuenta.

## Lo que se guarda en tu dispositivo (cookies y parecidos)

**La app no usa cookies ni recoge ningún dato tuyo.** No hay analítica ni publicidad, ni nada de
terceros. Al abrirla por primera vez te lo decimos en un aviso.

En el almacenamiento de tu dispositivo guarda solo lo **imprescindible para funcionar** (tu cuenta,
tus casas, tu idioma y que ya has visto ese aviso). Eso no sale de tu dispositivo y no necesita tu
consentimiento (art. 22.2 LSSI).

## Cambios

Si esta política cambia, la nueva versión estará en la app con su fecha. Si el cambio es importante,
la app te lo dirá la próxima vez que la abras.
