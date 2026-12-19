---
id: F10
titulo: Prototipo: la nota de una deuda, tal como se escribió («Entradas del concierto», «Cena de cumpleaños»)
estado: hecha
quien: flash
depende: D11.8
intentos: 1
reintentos: 3
criterio: make diseno && make diseno-lint && ! grep -rqE 'Las entradas del concierto|La cena del sábado' design/build/ && openpencil eval design/opendesign/figma/ --code "const p = figma.root.children.find(p => p.name.startsWith('03')); const err = []; const textos = n => { const s = p.findAll(x => x.name === 'Pantalla · ' + n && x.type === 'INSTANCE')[0]; return s ? s.findAll(x => x.type === 'TEXT').map(x => x.characters) : null; }; const md = textos('Mis deudas'); if (!md) err.push('falta Mis deudas'); else { if (!md.includes('Entradas del concierto')) err.push('Mis deudas: falta la nota «Entradas del concierto»'); if (!md.includes('Cena de cumpleaños · De 45,00 €')) err.push('Mis deudas: la fila de Marta no dice «Cena de cumpleaños · De 45,00 €»'); } const d = textos('Deuda'); if (!d) err.push('falta Deuda'); else if (!d.includes('Cena de cumpleaños')) err.push('Deuda: la nota no es «Cena de cumpleaños»'); const dpa = textos('Deuda por aceptar'); if (!dpa) err.push('falta Deuda por aceptar'); else if (!dpa.includes('Entradas del concierto')) err.push('Deuda por aceptar: la nota no es «Entradas del concierto»'); if (err.length) throw new Error(err.join(' | '));" >/dev/null
---

# La nota de una deuda, tal como se escribió

## Objetivo

La app enseña la nota de una deuda **tal como la escribió** quien la apuntó (cambio del principal,
notas 9 y 10 de `tasks/D11-notas.md`; el error era de la épica D11, no de D11.8). Las notas son:

- La de Bea (`Apuntar una deuda (lo ve Bea)`): **«Entradas del concierto»**.
- La de Marta: **«Cena de cumpleaños»** (la que había en `Deuda` antes de D11.8).

Así que, en `design/opendesign/pantallas/` y `design/opendesign/pantallas/`:

| Dónde | Ahora | Tiene que decir |
|---|---|---|
| `Mis deudas`, «Por aceptar», la nota de Bea | «Las entradas del concierto» | «Entradas del concierto» |
| `Mis deudas`, «Abiertas», el detalle de Marta | «La cena del sábado · De 45,00 €» | «Cena de cumpleaños · De 45,00 €» |
| `Deuda por aceptar`, la nota | «Las entradas del concierto» | «Entradas del concierto» |
| `Deuda`, la nota | «La cena del sábado» | «Cena de cumpleaños» |

Nada más cambia. Lee `.opencode/skills/cdc-ejecutar/SKILL.md` y `cdc-prototipo`.

## Ficheros

`design/opendesign/pantallas/`, `design/opendesign/pantallas/`, `design/opendesign/figma/`, las vistas
(`make diseno-vistas`) y `ESTADO.md` (la nota).

## Al terminar

Ficheros tocados, la salida del criterio y que has mirado las miniaturas de `mis-deudas`, `deuda` y
`deuda-por-aceptar`.
