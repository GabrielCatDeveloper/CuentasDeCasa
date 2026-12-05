# CuentasDeCasa · WebApp

La WebApp de CuentasDeCasa. De momento, su **núcleo** (`core/`): TypeScript puro, sin DOM ni
framework, con todas las funciones de la aplicación probadas contra el servidor real. La interfaz
(prototipo y, después, el frontend definitivo) solo llamará a esas funciones. El plan está en
[ROADMAP.md](ROADMAP.md) y cómo va, en [ESTADO.md](ESTADO.md).

El servidor es el repositorio hermano [`../Server`](../Server).

## Desarrollo (todo en Docker)

Solo hace falta Docker, `make` y el servidor clonado en `../Server`.

```sh
make test     # servidor limpio (el último commit de ../Server) y los tests del núcleo contra él
make up       # solo el servidor, en http://localhost:8180, con una BD vacía
make check    # formato + lint + tipos
make help     # el resto de órdenes
```

El servidor de desarrollo tiene el registro abierto (sin invitaciones) y confía en
`X-Forwarded-For`, para que los tests puedan separar sus límites de intentos por IP.
