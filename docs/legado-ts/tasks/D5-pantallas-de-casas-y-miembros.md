---
id: D5
titulo: Prototipo: pantallas de casas y miembros
estado: hecha
quien: flash
depende: D4 F1
intentos: 0
reintentos: 3
criterio: make diseno && make diseno-lint && make diseno-vistas && test -f design/opendesign/pantallas/ && for p in 'Mis casas' 'Sin casas' 'Crear una casa' 'Casa' 'Miembros' 'Añadir a alguien' 'Miembro' 'Salir de la casa'; do openpencil find design/opendesign/figma/ --page '03 · Pantallas' --name "Pantalla · $p" --type INSTANCE | grep -q "Found" || { echo "falta $p"; exit 1; }; done
---

# Pantallas de casas y miembros

## Objetivo

Las pantallas de casas y miembros con `pantalla(...)` y su `Contenido · …`. Lee `design/opendesign/README.md`.

## Contexto

- Reglas en `../Server/README.md` («Casas y miembros») y `../Server/ROADMAP.md`: roles admin,
  editor y miembro, más tesorero aparte; dejar de ser admin tarda 24 h y la casa nunca se queda
  sin admin; a alguien se le añade con **su id** (lo copia de su perfil); los ingresos solo los ven
  la persona y los admins.

## Ficheros

`design/opendesign/pantallas/` (nuevo), `design/opendesign/scripts/regenerar-pantallas.py`, `design/opendesign/figma/`.

## Pantallas

| Pantalla | Ventana | Qué lleva (textos literales) |
|---|---|---|
| `Mis casas` | App (pestaña Inicio) | Lista de casas (`Fila de lista`: nombre, «3 personas», tu `Distintivo de rol`); botón «Crear una casa» |
| `Sin casas` | App | `Estado vacío`: «Aún no estás en ninguna casa», «Crea una o pásale tu id a quien ya tenga una para que te añada.», botón «Crear una casa» |
| `Crear una casa` | Formulario (título «Crear una casa») | Campo «Nombre de la casa»; texto «Serás admin de la casa.» |
| `Casa` | App | `Tarjeta de importe` «Este mes debes» con «90,00 €» (Debe); filas «Miembros», «Gastos», «Reparto» («Fijos a partes iguales · Variables por ingresos») |
| `Miembros` | Detalle (título «Miembros») | Filas con avatar, nombre, @usuario y `Distintivo de rol` (Ana: Admin + Tesorero; Bea: Editor; Carlos: Miembro); en Bea, un distintivo «Deja de ser admin en 24 h» con botón «Cancelar»; botón «Añadir a alguien» |
| `Añadir a alguien` | Formulario (título «Añadir a alguien») | Campo «Id de la persona» con ayuda «Lo encuentra en su perfil, en “Tu id”»; `Selector` de rol «Miembro · Editor · Admin» |
| `Añadir: no existe` | Formulario | La misma con el campo en error «No hay ninguna cuenta con ese id» |
| `Miembro` | Detalle (título con el nombre) | Rol (`Selector`), `Interruptor` «Tesorero», `Interruptor` «Participa en los gastos», ingresos (solo para admins: «Trabaja · 1.800,00 € al mes»), botón Peligro «Quitar de la casa» |
| `Salir de la casa` | Diálogo · Confirmar | «¿Salir de la casa?», «Como eres admin, saldrás dentro de 24 h. Hasta entonces puedes cancelarlo.» |
| `No puedes salir` | Diálogo · Confirmar | «No puedes salir», «Eres el único admin de la casa. Nombra a otra persona admin antes de salir.» |

## Requisitos

1. Cada pantalla, una instancia de su ventana con el hueco cambiado.
2. Los textos, letra por letra.
3. Nada solo por color (roles y la baja programada con texto).

## Informe

Ficheros tocados y la salida de `make diseno` y `make diseno-lint`.

## Revisión (MiniMax‑M3)

- [ ] Están todas las pantallas, en su ventana, con su contenido en `04 · Contenidos`.
- [ ] Los textos coinciden letra por letra.
- [ ] Solo instancias de componentes; nada redibujado.
