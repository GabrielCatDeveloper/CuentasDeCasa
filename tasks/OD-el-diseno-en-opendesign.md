---
id: OD
titulo: Épica · El diseño en OpenDesign - el plano de las pantallas pasa de OpenPencil a OpenDesign
estado: en_curso
quien: m3
depende: ninguna
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas OD
---

# Épica OD · El diseño en OpenDesign

Decisión de la persona responsable (19/12/2026): **el plano de las pantallas pasa a OpenDesign**.
El prototipo que se generó en OpenPencil (`design/opendesign/figma/`) y sus PNG siguen en el repo como
historia y como referencia, pero **el diseño que manda es el de OpenDesign**:

- **Proyecto de OpenDesign**: `cuentas-de-casa-cff0` (http://127.0.0.1:7456).
- **Design system**: `user:cuentas-de-casa` — el contrato de marca (`design/opendesign/DESIGN.md`),
  los tokens (`design/opendesign/tokens.css`, los mismos que los de la app) y los componentes de
  referencia (`design/opendesign/components.html`).
- **Artefacto de una pantalla**: `design/opendesign/ejemplos/` tiene un ejemplo; en general, un
  `<slug>.html` en la raíz del proyecto de OpenDesign, con sus estados dibujados y sus tokens.

## Por qué

Las pantallas del prototipo se han regenerado en OpenDesign (96 pantallas, con los tokens de la
app, los cuatro estados y los textos literales). La interfaz se hace **desde ahí**: se exporta el
artefacto a React y se adapta al backend. Así el diseño, el código y el design system no se
separan: un cambio en la marca se propaga a los dos lados.

## Cómo se trabaja

1. **El diseño primero**: la tarea OD de un recorrido deja el artefacto en OpenDesign.
2. **Exportar a React**: el componente de `app/src/pantallas/` se ajusta al artefacto.
3. **Adaptar al backend**: la pantalla habla con `core/` (`useSesion()` y el `LocalClient` de
   `core/src/local/client.ts`); nunca `fetch` directo, nunca lógica de dinero en la interfaz.
4. **Comprobar**: `make check && make app-check && make app-test` y el e2e.

## Las tareas de esta épica

Una por recorrido con pantallas pendientes. Cada una:

- comprueba (o genera) los artefactos de sus pantallas en OpenDesign;
- y es la dependencia de las tareas de interfaz que usan esas pantallas.

| Tarea | Recorrido | Pantallas |
|---|---|---|
| `OD3` | 3 · Cambiar la contraseña | perfil, cambiar-la-contrasena, guarda-tu-archivo |
| `OD4` | 4 · Entrar en otro dispositivo con el archivo | entrar-con-el-archivo, archivo-no-valido, archivo-con-la-contrasena-mala, archivo-elegido, trayendo-tus-casas |
| `OD12` | 12 · Recuperar la cuenta con un contacto de confianza | contacto-de-confianza, sin-casas, recuperar-con-un-contacto, ayudar-a-recuperar, mis-casas |
| `OD14` | 14 · Una invitación que ya no vale | invitacion-no-valida |
| `OD15` | 15 · Le presto dinero a alguien que no usa la app | sin-deudas, contactos, nuevo-contacto, apuntar-una-deuda, deuda, no-se-puede-borrar-el-contacto |
| `OD16` | 16 · Una deuda con alguien de casa | apuntar-una-deuda-lo-ve-bea, mis-deudas, deuda-por-aceptar, apuntar-una-devolucion, devolucion-demasiado-grande, devolucion-por-confirmar |
| `OD17` | 17 · Invitar a Carlos con un código | invitar-con-un-codigo, codigo-de-invitacion, entrar-con-un-codigo, esperando-a-que-te-acepten, codigo-no-valido, historial |

Los recorridos 1, 2, 5, 6, 7, 8, 9, 10, 10b, 11, 13, 18 y 19 ya están en la app (`UI2`, `UI3`, `UIX`):
sus pantallas se regeneraron también en OpenDesign, pero sus tareas de interfaz están hechas y no
esperan a nada.

## Generar lo que falte

```sh
python3 design/opendesign/scripts/regenerar-pantallas.py --reparar   # una pantalla por run
python3 design/opendesign/scripts/navegacion.py                        # índice y enlaces entre pantallas
```

Y para comprobar una pantalla:

```sh
bash design/opendesign/scripts/artefactos.sh contactos nuevo-contacto
```

## Lo que NO cambia

- **El núcleo (`core/`)**: no se toca. La interfazgenerated habla con él.
- **Los tokens**: los de `app/src/estilos/tokens.css` (idénticos a los del design system).
- **El generador de OpenPencil**: `design/build/*.js` sigue como está, con sus scripts protegidos
  en `opencode.json`. Sigue siendo la memoria de cómo se inventó el prototipo; ya no es el plano.
