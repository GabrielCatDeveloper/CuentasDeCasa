# El prototipo pantalla a pantalla

Lo genera `make diseno-vistas` desde `design/ui.fig` y `design/flujos.json`; no lo edites a
mano. Para recorrerlo con las flechas, abre [`flujo.html`](flujo.html) en el navegador.

- [1 · Registro](#1-registro)
- [2 · Entrar](#2-entrar)
- [3 · Cambiar la contraseña](#3-cambiar-la-contrasena)
- [4 · Entrar en otro dispositivo con el archivo](#4-entrar-en-otro-dispositivo-con-el-archivo)
- [5 · Crear una casa](#5-crear-una-casa)
- [6 · Añadir a alguien](#6-anadir-a-alguien)
- [7 · Me añaden a una casa](#7-me-anaden-a-una-casa)
- [8 · Añadir un gasto](#8-anadir-un-gasto)
- [9 · El mes: pagar, aplazar, eliminar y reservar](#9-el-mes-pagar-aplazar-eliminar-y-reservar)
- [10 · Cambiar un gasto](#10-cambiar-un-gasto)
- [10b · Corregir el nombre de algo pagado](#10b-corregir-el-nombre-de-algo-pagado)
- [11 · Lo que te toca y los saldos](#11-lo-que-te-toca-y-los-saldos)
- [12 · Recuperar la cuenta con un contacto de confianza](#12-recuperar-la-cuenta-con-un-contacto-de-confianza)
- [13 · Roles, tesorero y salir de una casa](#13-roles-tesorero-y-salir-de-una-casa)
- [14 · Una invitación que ya no vale](#14-una-invitacion-que-ya-no-vale)
- [15 · Le presto dinero a alguien que no usa la app](#15-le-presto-dinero-a-alguien-que-no-usa-la-app)
- [16 · Una deuda con alguien de casa](#16-una-deuda-con-alguien-de-casa)
- [17 · Invitar a Carlos con un código](#17-invitar-a-carlos-con-un-codigo)
- [18 · El precio sugerido](#18-el-precio-sugerido)
- [19 · Un plan de pagos](#19-un-plan-de-pagos)
- [Avisos por Telegram](#avisos-por-telegram)
- [Restablecer la contraseña con un enlace](#restablecer-la-contrasena-con-un-enlace)

## 1 · Registro

En la beta solo se registra quien tiene una invitación del bot de Telegram.

**1. Registro** — Carlos abre el enlace de invitación del bot y rellena sus datos.

[![Registro](vistas/miniaturas/registro.png)](vistas/pantallas/registro.png)

**2. Registro con errores** — Se ha dejado los ingresos y no ha repetido bien la contraseña: se marca cada campo que falla.

[![Registro con errores](vistas/miniaturas/registro-con-errores.png)](vistas/pantallas/registro-con-errores.png)

**3. Guarda tu archivo** — Cuenta creada. Descarga su archivo de recuperación y lo guarda en su correo.

[![Guarda tu archivo](vistas/miniaturas/guarda-tu-archivo.png)](vistas/pantallas/guarda-tu-archivo.png)

**4. Sin casas** — Aún no está en ninguna casa.

[![Sin casas](vistas/miniaturas/sin-casas.png)](vistas/pantallas/sin-casas.png)


## 2 · Entrar

**1. Entrar** — Ana abre la app en su móvil y escribe una contraseña equivocada.

[![Entrar](vistas/miniaturas/entrar.png)](vistas/pantallas/entrar.png)

**2. Entrar con error** — La app dice que no. Lo que escribió sigue ahí: pulsa el ojo, ve la errata y la corrige.

[![Entrar con error](vistas/miniaturas/entrar-con-error.png)](vistas/pantallas/entrar-con-error.png)

**3. Mis casas** — Dentro: ve sus casas. Para crear otra, el «+» de abajo a la derecha.

[![Mis casas](vistas/miniaturas/mis-casas.png)](vistas/pantallas/mis-casas.png)


## 3 · Cambiar la contraseña

**1. Perfil** — Ana entra en «Tu cuenta» y pulsa «Contraseña».

[![Perfil](vistas/miniaturas/perfil.png)](vistas/pantallas/perfil.png)

**2. Cambiar la contraseña** — Pone la actual y la nueva dos veces.

[![Cambiar la contraseña](vistas/miniaturas/cambiar-la-contrasena.png)](vistas/pantallas/cambiar-la-contrasena.png)

**3. Guarda tu archivo** — Descarga el archivo de recuperación nuevo y borra el viejo.

[![Guarda tu archivo](vistas/miniaturas/guarda-tu-archivo.png)](vistas/pantallas/guarda-tu-archivo.png)

**4. Perfil** — Vuelve a su cuenta.

[![Perfil](vistas/miniaturas/perfil.png)](vistas/pantallas/perfil.png)


## 4 · Entrar en otro dispositivo con el archivo

**1. Entrar con el archivo** — Bea estrena ordenador: abre la app y elige «Entrar con el archivo».

[![Entrar con el archivo](vistas/miniaturas/entrar-con-el-archivo.png)](vistas/pantallas/entrar-con-el-archivo.png)

**2. Archivo no válido** — Si elige otro archivo, la app se lo dice.

[![Archivo no válido](vistas/miniaturas/archivo-no-valido.png)](vistas/pantallas/archivo-no-valido.png)

**3. Archivo con la contraseña mala** — Elige el bueno, pero escribe una contraseña que no es la del archivo.

[![Archivo con la contraseña mala](vistas/miniaturas/archivo-con-la-contrasena-mala.png)](vistas/pantallas/archivo-con-la-contrasena-mala.png)

**4. Archivo elegido** — Con la contraseña buena, entra.

[![Archivo elegido](vistas/miniaturas/archivo-elegido.png)](vistas/pantallas/archivo-elegido.png)

**5. Trayendo tus casas** — Sus casas llegan de su móvil y de la gente de sus casas.

[![Trayendo tus casas](vistas/miniaturas/trayendo-tus-casas.png)](vistas/pantallas/trayendo-tus-casas.png)


## 5 · Crear una casa

**1. Sin casas** — Ana aún no tiene casa: pulsa «Crear una casa».

[![Sin casas](vistas/miniaturas/sin-casas.png)](vistas/pantallas/sin-casas.png)

**2. Crear una casa** — Le pone nombre. Será admin y tesorera.

[![Crear una casa](vistas/miniaturas/crear-una-casa.png)](vistas/pantallas/crear-una-casa.png)

**3. Casa** — Ya tiene su casa.

[![Casa](vistas/miniaturas/casa.png)](vistas/pantallas/casa.png)


## 6 · Añadir a alguien

**1. Casa** — Ana pulsa «Miembros».

[![Casa](vistas/miniaturas/casa.png)](vistas/pantallas/casa.png)

**2. Miembros** — Pulsa el lápiz de arriba a la derecha para editar la casa.

[![Miembros](vistas/miniaturas/miembros.png)](vistas/pantallas/miembros.png)

**3. Editar la casa** — Ahí puede cambiar el nombre y el reparto, o pulsar «Añadir a alguien».

[![Editar la casa](vistas/miniaturas/editar-la-casa.png)](vistas/pantallas/editar-la-casa.png)

**4. Añadir a alguien** — Pega el código de persona que le ha pasado Carlos.

[![Añadir a alguien](vistas/miniaturas/anadir-a-alguien.png)](vistas/pantallas/anadir-a-alguien.png)

**5. Añadir: no existe** — Si el código está mal, la app lo dice.

[![Añadir: no existe](vistas/miniaturas/anadir-no-existe.png)](vistas/pantallas/anadir-no-existe.png)

**6. Miembros** — Carlos ya está en la casa.

[![Miembros](vistas/miniaturas/miembros.png)](vistas/pantallas/miembros.png)


## 7 · Me añaden a una casa

**1. Sin casas** — Antes: Carlos no está en ninguna casa.

[![Sin casas](vistas/miniaturas/sin-casas.png)](vistas/pantallas/sin-casas.png)

**2. Perfil** — Copia su código de persona y se lo pasa a Ana.

[![Perfil](vistas/miniaturas/perfil.png)](vistas/pantallas/perfil.png)

**3. Te han añadido** — Después: Ana lo ha añadido y le sale «Piso Gràcia».

[![Te han añadido](vistas/miniaturas/te-han-anadido.png)](vistas/pantallas/te-han-anadido.png)


## 8 · Añadir un gasto

**1. Sin gastos** — Al principio «Piso Gràcia» no tiene gastos: Ana pulsa «Nuevo gasto».

[![Sin gastos](vistas/miniaturas/sin-gastos.png)](vistas/pantallas/sin-gastos.png)

**2. Nuevo gasto** — Fijo: el IBI, 600,00 € al año.

[![Nuevo gasto](vistas/miniaturas/nuevo-gasto.png)](vistas/pantallas/nuevo-gasto.png)

**3. Nuevo gasto variable** — Variable: la luz no se sabe; pone que suele estar entre 60 y 90 € y se prevé con margen.

[![Nuevo gasto variable](vistas/miniaturas/nuevo-gasto-variable.png)](vistas/pantallas/nuevo-gasto-variable.png)

**4. Gasto variable por temporadas** — En verano la luz sube: de mayo a septiembre, entre 60 y 90 €; el resto del año, entre 30 y 50 €.

[![Gasto variable por temporadas](vistas/miniaturas/gasto-variable-por-temporadas.png)](vistas/pantallas/gasto-variable-por-temporadas.png)

**5. Nuevo gasto puntual** — Puntual: la pintura del salón, una vez.

[![Nuevo gasto puntual](vistas/miniaturas/nuevo-gasto-puntual.png)](vistas/pantallas/nuevo-gasto-puntual.png)

**6. Responsables del gasto** — Elige quién se hace responsable: Ana y Bea.

[![Responsables del gasto](vistas/miniaturas/responsables-del-gasto.png)](vistas/pantallas/responsables-del-gasto.png)

**7. Gasto por aceptar** — El gasto ya cuenta; Bea tiene que aceptarlo.

[![Gasto por aceptar](vistas/miniaturas/gasto-por-aceptar.png)](vistas/pantallas/gasto-por-aceptar.png)

**8. Te toca aceptar** — A Bea le sale el gasto por aceptar.

[![Te toca aceptar](vistas/miniaturas/te-toca-aceptar.png)](vistas/pantallas/te-toca-aceptar.png)

**9. Rechazar el gasto** — Si lo rechaza, sale del reparto y lo pagan los demás responsables. Esta vez lo acepta.

[![Rechazar el gasto](vistas/miniaturas/rechazar-el-gasto.png)](vistas/pantallas/rechazar-el-gasto.png)

**10. Gastos** — Listo.

[![Gastos](vistas/miniaturas/gastos.png)](vistas/pantallas/gastos.png)


## 9 · El mes: pagar, aplazar, eliminar y reservar

**1. Este mes** — Ana ve lo que toca este mes y lo que lleva pagado. El agua de noviembre se aplazó y sale ahora.

[![Este mes](vistas/miniaturas/este-mes.png)](vistas/pantallas/este-mes.png)

**2. Qué hacemos con este pago** — Pulsa la luz: ¿pagado, aplazar o eliminar?

[![Qué hacemos con este pago](vistas/miniaturas/que-hacemos-con-este-pago.png)](vistas/pantallas/que-hacemos-con-este-pago.png)

**3. Marcar como pagado** — Llega la factura: 82,30 €. Pulsa «Pagado».

[![Marcar como pagado](vistas/miniaturas/marcar-como-pagado.png)](vistas/pantallas/marcar-como-pagado.png)

**4. ¿De dónde ha salido el dinero?** — Le pregunta de dónde ha salido: del bote o de alguien.

[![¿De dónde ha salido el dinero?](vistas/miniaturas/de-donde-ha-salido-el-dinero.png)](vistas/pantallas/de-donde-ha-salido-el-dinero.png)

**5. Pagado entre varios** — Esta vez la pagaron Ana y Bea: pone cuánto puso cada una.

[![Pagado entre varios](vistas/miniaturas/pagado-entre-varios.png)](vistas/pantallas/pagado-entre-varios.png)

**6. Ha sobrado** — Se previeron 90,00 €: lo que ha sobrado queda a favor de cada uno.

[![Ha sobrado](vistas/miniaturas/ha-sobrado.png)](vistas/pantallas/ha-sobrado.png)

**7. Aplazar el pago** — El jabón aún no se ha comprado: lo aplazan a enero. Sigue pendiente.

[![Aplazar el pago](vistas/miniaturas/aplazar-el-pago.png)](vistas/pantallas/aplazar-el-pago.png)

**8. Eliminar el pago** — Netflix: este mes no se paga. Solo este mes, o este y los siguientes (se deja el gasto).

[![Eliminar el pago](vistas/miniaturas/eliminar-el-pago.png)](vistas/pantallas/eliminar-el-pago.png)

**9. Reservas** — El IBI se paga una vez al año: el tesorero va apartando en el bote.

[![Reservas](vistas/miniaturas/reservas.png)](vistas/pantallas/reservas.png)

**10. Apartar dinero** — Aparta 100,00 € para el IBI.

[![Apartar dinero](vistas/miniaturas/apartar-dinero.png)](vistas/pantallas/apartar-dinero.png)

**11. Usar en una emergencia** — Se rompe la nevera: usa 50,00 € de la reserva. Quedan por reponer.

[![Usar en una emergencia](vistas/miniaturas/usar-en-una-emergencia.png)](vistas/pantallas/usar-en-una-emergencia.png)


## 10 · Cambiar un gasto

**1. Gasto** — El jabón ha subido: Ana abre el gasto.

[![Gasto](vistas/miniaturas/gasto.png)](vistas/pantallas/gasto.png)

**2. Editar gasto** — Lo cambia a 4,50 €. Lo pagado no cambia; desde este mes, sí.

[![Editar gasto](vistas/miniaturas/editar-gasto.png)](vistas/pantallas/editar-gasto.png)

**3. Dejar el gasto** — Ya no quieren Netflix: lo dejan. Lo ya pagado se queda como está.

[![Dejar el gasto](vistas/miniaturas/dejar-el-gasto.png)](vistas/pantallas/dejar-el-gasto.png)

**4. Gasto pagado** — Un mes ya pagado se ve tal cual, sin poder cambiarlo.

[![Gasto pagado](vistas/miniaturas/gasto-pagado.png)](vistas/pantallas/gasto-pagado.png)


## 10b · Corregir el nombre de algo pagado

Lo pagado no cambia; solo se puede corregir el nombre, y lo aprueba otra persona de la casa (salvo que viva sola).

**1. Gasto** — Ana abre el jabón: en los meses ya pagados se escribió «Jabon». Pulsa «Editar».

[![Gasto](vistas/miniaturas/gasto.png)](vistas/pantallas/gasto.png)

**2. Corregir el nombre** — Lo cambia a «Jabón de manos» y marca que se corrija también en lo pagado.

[![Corregir el nombre](vistas/miniaturas/corregir-el-nombre.png)](vistas/pantallas/corregir-el-nombre.png)

**3. Corrección pendiente** — Desde ya se llama así; en los meses pagados, cuando otra persona lo apruebe.

[![Corrección pendiente](vistas/miniaturas/correccion-pendiente.png)](vistas/pantallas/correccion-pendiente.png)

**4. Corrección por aprobar** — A Bea le sale para aprobarlo. Lo aprueba.

[![Corrección por aprobar](vistas/miniaturas/correccion-por-aprobar.png)](vistas/pantallas/correccion-por-aprobar.png)


## 11 · Lo que te toca y los saldos

**1. Casa con saldos** — Carlos entra en la casa: aún tiene que poner 38,94 € en el bote.

[![Casa con saldos](vistas/miniaturas/casa-con-saldos.png)](vistas/pantallas/casa-con-saldos.png)

**2. Tu cuota** — Pulsa «Aún tienes que poner en el bote»: lo que le toca, con lo que tenía a favor descontado.

[![Tu cuota](vistas/miniaturas/tu-cuota.png)](vistas/pantallas/tu-cuota.png)

**3. Lo que me sobre** — Elige qué hacer con lo que le sobre: descontarlo o que se lo devuelvan.

[![Lo que me sobre](vistas/miniaturas/lo-que-me-sobre.png)](vistas/pantallas/lo-que-me-sobre.png)

**4. Poner dinero** — Pone su parte en el bote.

[![Poner dinero](vistas/miniaturas/poner-dinero.png)](vistas/pantallas/poner-dinero.png)

**5. Aportación por confirmar** — Ana, tesorera, lo confirma.

[![Aportación por confirmar](vistas/miniaturas/aportacion-por-confirmar.png)](vistas/pantallas/aportacion-por-confirmar.png)

**6. Casa al día** — Ya lo ha puesto todo: la casa le dice que está al día.

[![Casa al día](vistas/miniaturas/casa-al-dia.png)](vistas/pantallas/casa-al-dia.png)

**7. Saldos** — Quién ha puesto más y quién menos.

[![Saldos](vistas/miniaturas/saldos.png)](vistas/pantallas/saldos.png)

**8. Saldo de una persona** — El detalle de Bea.

[![Saldo de una persona](vistas/miniaturas/saldo-de-una-persona.png)](vistas/pantallas/saldo-de-una-persona.png)

**9. Devolver lo que sobra** — Bea pidió que se lo devolvieran: Ana se lo devuelve del bote.

[![Devolver lo que sobra](vistas/miniaturas/devolver-lo-que-sobra.png)](vistas/pantallas/devolver-lo-que-sobra.png)


## 12 · Recuperar la cuenta con un contacto de confianza

**1. Contacto de confianza** — Antes de nada, Ana elige a Bea como contacto de confianza.

[![Contacto de confianza](vistas/miniaturas/contacto-de-confianza.png)](vistas/pantallas/contacto-de-confianza.png)

**2. Sin casas** — Ana lo ha perdido todo: crea una cuenta nueva y pulsa «Ya tenía cuenta».

[![Sin casas](vistas/miniaturas/sin-casas.png)](vistas/pantallas/sin-casas.png)

**3. Recuperar con un contacto** — Copia su código y se lo pasa a Bea.

[![Recuperar con un contacto](vistas/miniaturas/recuperar-con-un-contacto.png)](vistas/pantallas/recuperar-con-un-contacto.png)

**4. Ayudar a recuperar** — Bea pulsa «Pegar su código» en la fila de Ana.

[![Ayudar a recuperar](vistas/miniaturas/ayudar-a-recuperar.png)](vistas/pantallas/ayudar-a-recuperar.png)

**5. Mis casas** — Ana vuelve a estar en «Piso Gràcia», con todo lo que había.

[![Mis casas](vistas/miniaturas/mis-casas.png)](vistas/pantallas/mis-casas.png)


## 13 · Roles, tesorero y salir de una casa

**1. Miembros** — Ana pulsa en Bea: desde su ficha le cambia el rol o la quita de la casa.

[![Miembros](vistas/miniaturas/miembros.png)](vistas/pantallas/miembros.png)

**2. Miembro** — La nombra admin y tesorera.

[![Miembro](vistas/miniaturas/miembro.png)](vistas/pantallas/miembro.png)

**3. Miembros** — Bea decide dejar de ser admin: tarda 24 h. Ana lo ve, pero no puede cancelarlo.

[![Miembros](vistas/miniaturas/miembros.png)](vistas/pantallas/miembros.png)

**4. Miembros (lo ve Carlos)** — Carlos tampoco.

[![Miembros (lo ve Carlos)](vistas/miniaturas/miembros-lo-ve-carlos.png)](vistas/pantallas/miembros-lo-ve-carlos.png)

**5. Mi rol (lo ve Bea)** — Solo Bea puede cancelarlo y seguir siendo admin.

[![Mi rol (lo ve Bea)](vistas/miniaturas/mi-rol-lo-ve-bea.png)](vistas/pantallas/mi-rol-lo-ve-bea.png)

**6. No puedes dejar de ser admin** — Si fuera la única admin, antes tendría que nombrar a otra persona.

[![No puedes dejar de ser admin](vistas/miniaturas/no-puedes-dejar-de-ser-admin.png)](vistas/pantallas/no-puedes-dejar-de-ser-admin.png)

**7. Salir de la casa** — Ana quiere salir: como es admin, sale en 24 h.

[![Salir de la casa](vistas/miniaturas/salir-de-la-casa.png)](vistas/pantallas/salir-de-la-casa.png)

**8. No puedes salir** — Si es la única admin, no puede.

[![No puedes salir](vistas/miniaturas/no-puedes-salir.png)](vistas/pantallas/no-puedes-salir.png)

**9. No puedes salir con saldo** — Y nadie sale con saldo pendiente.

[![No puedes salir con saldo](vistas/miniaturas/no-puedes-salir-con-saldo.png)](vistas/pantallas/no-puedes-salir-con-saldo.png)


## 14 · Una invitación que ya no vale

**1. Invitación no válida** — La invitación ya se usó, caducó o la anularon: hay que pedir otra en el bot.

[![Invitación no válida](vistas/miniaturas/invitacion-no-valida.png)](vistas/pantallas/invitacion-no-valida.png)


## 15 · Le presto dinero a alguien que no usa la app

La cuenta personal es privada: solo la ve quien la lleva.

**1. Sin deudas** — Ana aún no tiene nada apuntado.

[![Sin deudas](vistas/miniaturas/sin-deudas.png)](vistas/pantallas/sin-deudas.png)

**2. Contactos** — Añade a Marta, que no usa la app.

[![Contactos](vistas/miniaturas/contactos.png)](vistas/pantallas/contactos.png)

**3. Nuevo contacto** — Escribe su nombre.

[![Nuevo contacto](vistas/miniaturas/nuevo-contacto.png)](vistas/pantallas/nuevo-contacto.png)

**4. Apuntar una deuda** — Marta le debe 45,00 € de una cena. Con un contacto no hay nada que aceptar.

[![Apuntar una deuda](vistas/miniaturas/apuntar-una-deuda.png)](vistas/pantallas/apuntar-una-deuda.png)

**5. Deuda** — Marta le devuelve 20,00 €: quedan 25,00 €.

[![Deuda](vistas/miniaturas/deuda.png)](vistas/pantallas/deuda.png)

**6. No se puede borrar el contacto** — No puede borrar a Marta mientras tenga deudas.

[![No se puede borrar el contacto](vistas/miniaturas/no-se-puede-borrar-el-contacto.png)](vistas/pantallas/no-se-puede-borrar-el-contacto.png)


## 16 · Una deuda con alguien de casa

**1. Apuntar una deuda (lo ve Bea)** — Bea compró las entradas del concierto: apunta que Ana le debe 20,00 €.

[![Apuntar una deuda (lo ve Bea)](vistas/miniaturas/apuntar-una-deuda-lo-ve-bea.png)](vistas/pantallas/apuntar-una-deuda-lo-ve-bea.png)

**2. Mis deudas** — A Ana le sale «por aceptar», con lo que escribió Bea: hasta que lo acepte, no cuenta.

[![Mis deudas](vistas/miniaturas/mis-deudas.png)](vistas/pantallas/mis-deudas.png)

**3. Deuda por aceptar** — Ana la acepta.

[![Deuda por aceptar](vistas/miniaturas/deuda-por-aceptar.png)](vistas/pantallas/deuda-por-aceptar.png)

**4. Apuntar una devolución** — Otra deuda: Ana devuelve a Carlos.

[![Apuntar una devolución](vistas/miniaturas/apuntar-una-devolucion.png)](vistas/pantallas/apuntar-una-devolucion.png)

**5. Devolución demasiado grande** — Si pone más de lo que queda, no le deja.

[![Devolución demasiado grande](vistas/miniaturas/devolucion-demasiado-grande.png)](vistas/pantallas/devolucion-demasiado-grande.png)

**6. Devolución por confirmar** — Carlos confirma que lo ha recibido.

[![Devolución por confirmar](vistas/miniaturas/devolucion-por-confirmar.png)](vistas/pantallas/devolucion-por-confirmar.png)


## 17 · Invitar a Carlos con un código

**1. Invitar con un código** — Ana crea un código de miembro para una persona.

[![Invitar con un código](vistas/miniaturas/invitar-con-un-codigo.png)](vistas/pantallas/invitar-con-un-codigo.png)

**2. Código de invitación** — Se lo pasa a Carlos por WhatsApp. Solo se ve ahora.

[![Código de invitación](vistas/miniaturas/codigo-de-invitacion.png)](vistas/pantallas/codigo-de-invitacion.png)

**3. Entrar con un código** — Carlos lo escribe en la app.

[![Entrar con un código](vistas/miniaturas/entrar-con-un-codigo.png)](vistas/pantallas/entrar-con-un-codigo.png)

**4. Esperando a que te acepten** — La petición le llega a Ana; Carlos espera a que se conecte uno de sus dispositivos.

[![Esperando a que te acepten](vistas/miniaturas/esperando-a-que-te-acepten.png)](vistas/pantallas/esperando-a-que-te-acepten.png)

**5. Código no válido** — Bea prueba el mismo código: ya está gastado.

[![Código no válido](vistas/miniaturas/codigo-no-valido.png)](vistas/pantallas/codigo-no-valido.png)

**6. Historial** — En el historial de la casa se ve quién entró y qué ha pasado.

[![Historial](vistas/miniaturas/historial.png)](vistas/pantallas/historial.png)


## 18 · El precio sugerido

**1. Precio sugerido** — El saco de los gatos costó más que lo previsto: la app propone cambiarlo.

[![Precio sugerido](vistas/miniaturas/precio-sugerido.png)](vistas/pantallas/precio-sugerido.png)


## 19 · Un plan de pagos

Un admin parte en plazos lo que alguien tiene que poner en el bote.

**1. Miembro** — Bea no llega a poner los 90,00 € este mes: Ana abre su ficha y pulsa «Plan de pagos».

[![Miembro](vistas/miniaturas/miembro.png)](vistas/pantallas/miembro.png)

**2. Plan de pagos** — Lo parte en dos plazos: 40,00 € antes del 10 de diciembre y 50,00 € antes del 10 de enero.

[![Plan de pagos](vistas/miniaturas/plan-de-pagos.png)](vistas/pantallas/plan-de-pagos.png)

**3. Casa con plan de pagos** — Bea ve en la casa qué tiene que poner y cuándo.

[![Casa con plan de pagos](vistas/miniaturas/casa-con-plan-de-pagos.png)](vistas/pantallas/casa-con-plan-de-pagos.png)


## Descartado de momento

### Avisos por Telegram

Descartado de momento (08/12/2026): no se desarrolla.

**1. Avisos por Telegram** — Ana quiere enterarse de lo que pasa sin abrir la app.

[![Avisos por Telegram](vistas/miniaturas/avisos-por-telegram.png)](vistas/pantallas/avisos-por-telegram.png)

**2. Código de Telegram** — Pide un código y se lo manda al bot.

[![Código de Telegram](vistas/miniaturas/codigo-de-telegram.png)](vistas/pantallas/codigo-de-telegram.png)

**3. Telegram enlazado** — Listo: le llegarán los avisos.

[![Telegram enlazado](vistas/miniaturas/telegram-enlazado.png)](vistas/pantallas/telegram-enlazado.png)


### Restablecer la contraseña con un enlace

Descartado (09/12/2026): ya no hay contraseñas en un servidor. Se entra con el archivo o se recupera con un contacto de confianza.

**1. Restablecer con el enlace** — Ana abría el enlace de su contacto de confianza y ponía una contraseña nueva.

[![Restablecer con el enlace](vistas/miniaturas/restablecer-con-el-enlace.png)](vistas/pantallas/restablecer-con-el-enlace.png)


## Pantallas que no están en ningún recorrido

**Pagar desde el bote sin ser tesorero**

[![Pagar desde el bote sin ser tesorero](vistas/miniaturas/pagar-desde-el-bote-sin-ser-tesorero.png)](vistas/pantallas/pagar-desde-el-bote-sin-ser-tesorero.png)

**Porcentajes**

[![Porcentajes](vistas/miniaturas/porcentajes.png)](vistas/pantallas/porcentajes.png)
