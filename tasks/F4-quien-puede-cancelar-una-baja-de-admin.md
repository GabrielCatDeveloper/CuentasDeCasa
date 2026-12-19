---
id: F4
titulo: Prototipo: dejar de ser admin es tu decisión (nadie más la cancela) y el único admin nombra a otro antes
estado: hecha
quien: flash
depende: F3
intentos: 0
reintentos: 3
criterio: make diseno && make diseno-lint && for p in 'Miembros' 'Miembros (lo ve Carlos)' 'Mi rol (lo ve Bea)' 'No puedes dejar de ser admin'; do openpencil find design/opendesign/figma/ --page '03 · Pantallas' --name "Pantalla · $p" --type INSTANCE | grep -q "Found" || { echo "falta $p"; exit 1; }; done
---

# Quién puede cancelar una baja de admin

## Objetivo

La persona responsable (06/12/2026), al ver «Cancelar» en la baja de Bea en `Miembros`: «nadie debe
poder cancelar tu decisión de dejar de ser admin; solo que, si quiere dejar de serlo y no hay otro,
debe sí o sí nombrar a otro antes de poder dejarlo». El servidor lo hace con la tarea A2 de
`../Server` (403 `own_decision`; con un solo admin, 409 `last_admin`).

En el prototipo: Bea **decide ella** dejar de ser admin. Durante las 24 h sigue siendo admin
(distintivo «Admin», no «Editor»); Ana y Carlos lo ven y **nadie más que Bea** puede cancelarlo. Y
si la única admin intenta dejarlo, se le dice que nombre a otra persona antes.

Lee `.opencode/skills/cdc-ejecutar/SKILL.md`, `cdc-prototipo` y `cdc-textos`.

## Contexto

- Las pantallas de casas y miembros están en `design/opendesign/pantallas/` (D5).
- Los recorridos ya los tiene `design/opendesign/recorridos.json` («13 · Roles, tesorero y salir de una casa»).

## Ficheros

`design/opendesign/pantallas/`, `design/opendesign/figma/`, `ESTADO.md` (la nota).

## Pantallas (textos literales)

| Pantalla | Ventana | Qué lleva |
|---|---|---|
| `Miembros` (cambia) | Detalle (título «Miembros») | Lo que ve Ana: la fila de Bea con `Distintivo de rol` **Admin** y debajo «Deja de ser admin en 24 h (lo ha decidido ella)», **sin** botón; el resto como ahora |
| `Miembros (lo ve Carlos)` (nueva) | Detalle (título «Miembros») | La misma lista vista por Carlos: la fila de Bea igual, sin botón; sin «Añadir a alguien» (Carlos no es admin) |
| `Mi rol (lo ve Bea)` (nueva) | Detalle (título «Bea») | `Distintivo de rol` Admin; `Aviso` Información «Has decidido dejar de ser admin: dejarás de serlo en 24 h. Solo tú puedes cancelarlo.»; botón Secundario «Seguir siendo admin» |
| `No puedes dejar de ser admin` (nueva) | Diálogo · Confirmar | «No puedes dejar de ser admin», «Eres el único admin de la casa. Nombra a otra persona admin antes.», solo con el botón «Entendido» |

## Requisitos

1. Las dos pantallas nuevas con `pantalla(...)` y su propio `Contenido · …`, reutilizando las piezas
   del contenido de `Miembros` (nada copiado a mano que ya sea componente).
2. Textos letra por letra.
3. Nada más cambia en las demás pantallas.

## Verificación

El criterio, y mirar las tres imágenes de `design/opendesign/referencia/` tras `make diseno-vistas`.

## Fuera de alcance

`flujos.json`, `vistas.py`, `estructura.js`, `build.sh`, otras pantallas.

## Informe

Ficheros tocados y la salida de `make diseno` y `make diseno-lint`.

## Revisión (MiniMax‑M3)

- [ ] Bea sale «Admin» con su texto de baja en las tres pantallas de miembros.
- [ ] Solo la de Bea tiene botón («Seguir siendo admin»); ni Ana ni Carlos pueden cancelarlo.
- [ ] El diálogo del único admin, con sus textos literales.
- [ ] Carlos no ve «Añadir a alguien».
