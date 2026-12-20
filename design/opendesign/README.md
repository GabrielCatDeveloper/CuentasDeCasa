# El diseño en OpenDesign · manual

Este es el sitio donde vive el diseño de CuentasDeCasa. `../README.md` tiene el mapa de qué es
cada cosa; aquí está **cómo se trabaja**.

## La instancia

- **OpenDesign** corre en local, en un contenedor Docker: http://127.0.0.1:7456
- **Proyecto**: `cuentas-de-casa-cff0` → http://127.0.0.1:7456/projects/cuentas-de-casa-cff0
- **Design system**: `user:cuentas-de-casa` → el contenido de esta carpeta (`DESIGN.md`,
  `tokens.css`, `components.html`, `manifest.json`).
- **La instancia viva** está en el volumen de Docker, en `/app/.od`; este repositorio es la copia
  versionada. Se sincroniza con `scripts/sincronizar.sh`.

### El contenedor, en este host

El compose está en `~/open-design/deploy`, con dos ficheros locales:

- `docker-compose.linux.yml` (el del repo): red del host, para que el agente y el MCP se ven.
- `docker-compose.override.yml` (este repo, copiado a `~/open-design/deploy/`): los ajustes de esta
  máquina. **El importante**: el contenedor usa `network_mode: host`, así que Docker le deja el
  `/etc/resolv.conf` **sin nameservers** (filtra los `127.x` del host, que usa systemd-resolved) y
  el agente se queda sin DNS: «Can't reach opencode.ai. Check the network connection». Por eso se
  monta el `resolv.conf` del host en su sitio.

Si el contenedor se recrea, hay que **volver a sembrar las credenciales** (su home es un tmpfs):

```sh
opendesign-seed
```


```sh
bash design/opendesign/scripts/sincronizar.sh          # exportar de OpenDesign al repo
bash design/opendesign/scripts/sincronizar.sh --check  # comprobar que están iguales
```

## Las herramientas

| Script | Qué hace |
|---|---|
| `scripts/sincronizar.sh` | Saca la instancia viva de OpenDesign al repositorio (artefactos, importación e índice). |
| `scripts/regenerar-pantallas.py` | Regenera las pantallas en OpenDesign por recorridos. `--reparar` rehace solo las que falten, una por run. |
| `scripts/navegacion.py` | Añade el índice y los enlaces entre pantallas (prototipo navegable). |
| `scripts/artefactos.sh` | ¿Está el artefacto de estas pantallas? Es el criterio de las tareas `OD`. |
| `scripts/ancho.sh` | ¿Tienen las tres variantes (390 · 768 · 1440)? Es el criterio de las tareas `RD`. |
| `scripts/volcar-a-react.py` | Exporta el diseño a React: ajusta el componente de cada flujo y deja un commit. |
| `scripts/verificar-react.py` | Comprueba que la interfaz usa la capa compartida (sin CSS en las pantallas, sin colores sueltos, sin componentes duplicados). |
| `scripts/cadena.sh` | Encadena las fases: regenerar → repasar → navegar → volcar a React. |

## El ritmo

```sh
bash design/opendesign/scripts/sincronizar.sh   # tras cada tanda de generación
python3 design/opendesign/scripts/verificar-react.py
```

## Las tareas

Las del diseño están en `tasks/`:

- **Épica `OD`** (el diseño en OpenDesign) con una tarea por recorrido: `OD3`, `OD4`, `OD12`, `OD14`,
  `OD15`, `OD16`, `OD17`. Son la puerta de las tareas de interfaz: una tarea de interfaz no empieza
  hasta que su `OD` está hecha.
- **Épica `RD`** (el diseño en tablet y escritorio): el ancho grande, antes de volcar a React.

## Lo que no cambia

- El **núcleo** (`core/`) no se toca: la interfaz le habla por `useSesion()` y el `LocalClient`.
- Los **tokens** son los de `app/src/estilos/tokens.css`, con los mismos nombres.
- La **accesibilidad** es la de siempre: contraste AA, 44 px, foco visible, nada solo por color, y
  los cuatro estados de cada pantalla.
