# Registro de actividades de tratamiento (art. 30 RGPD)

Borrador para guardar (no se publica). Se puede pasar por Facilita RGPD de la AEPD.

- **Responsable:** [[PENDIENTE: nombre y apellidos o razón social]], NIF [[PENDIENTE: NIF]],
  [[PENDIENTE: correo de contacto]].

## 1. Sincronización entre dispositivos (popdata)

|                                |                                                                                                                                                                    |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Finalidad                      | Poner en contacto los dispositivos de una persona y de su casa, y guardar los paquetes cifrados de quien no está conectado                                         |
| Base                           | Ejecución del contrato de uso (6.1.b); seguridad del servicio (6.1.f) para la IP                                                                                   |
| Interesados                    | Usuarios de la app                                                                                                                                                 |
| Datos                          | Identificador aleatorio de persona y de dispositivo, clave pública, paquetes cifrados (el responsable no puede leerlos), IP en memoria                             |
| Destinatarios                  | Ninguno. Encargado: [[PENDIENTE: empresa de alojamiento del servidor y país]]                                                                                      |
| Transferencias internacionales | Ninguna [[PENDIENTE: confirmar que el servidor está en el EEE y que el STUN no es el de Google; si no, explicarlo aquí]]                                           |
| Plazos                         | Paquetes: hasta su entrega o 7 días. Dispositivo sin conexión: 60 días. Identidad sin uso: 1 año. IP: no se guarda                                                 |
| Seguridad                      | Cifrado de extremo a extremo (XChaCha20-Poly1305), firma Ed25519 con reto, registro solo con invitación firmada, límites por IP, sin IPs ni contenidos en los logs |

## 2. Invitaciones a la beta (bot de Telegram)

|               |                                                       |
| ------------- | ----------------------------------------------------- |
| Finalidad     | Dar invitaciones de registro en popdata               |
| Base          | Solicitud del interesado (6.1.b)                      |
| Datos         | Identificador de Telegram de quien pide la invitación |
| Destinatarios | Telegram (trata los datos como responsable propio)    |
| Plazos        | [[PENDIENTE: cuánto guarda el bot el id de Telegram]] |

## Fuera del registro

Lo que guarda la app en el dispositivo de cada persona (sus cuentas, sus casas, sus ingresos) no lo
trata el responsable: no sale del dispositivo, salvo cifrado hacia los miembros de sus casas.
[ABOGADO: confirmar que el responsable no lo es también de los datos que la app guarda en el
dispositivo]
