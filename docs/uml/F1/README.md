# UML · F1 · La casa y el reparto: cuánto paga cada persona

Estos diagramas son el **UML del backend de la fase F1**: lo que hay que hacer para que
la casa, sus personas, el catálogo de gastos y el reparto del mes funcionen, con el
contrato exacto de los **22** comandos que consume la interfaz.

**Estado**: para revisión de M3 y aprobación de Gabriel.
**Fecha**: 28 de diciembre de 2026.

## Los documentos

| Fichero | Qué enseña |
|---|---|
| `backend.md` | **Los componentes** (los crates y los módulos de F1, con su grafo), **los 22 contratos de comando** (entradas, salidas y *todos* sus errores), **las reglas del dominio** con dónde se comprueba cada una y qué prueba la cubre, **los requisitos de seguridad de F1** con el elemento que los cumple, y **el estado del registro de cambios** en F1. |
| `dominio.md` | **Las clases de F1** (la casa, los miembros, los gastos, los cargos y sus partes), las relaciones y lo que significan, los enums y sus valores, y **las reglas** de cada pieza, una por una. |
| `crecimiento.md` | **Qué le añaden las fases siguientes a cada pieza** que nace en F1: una fila por **cada** entidad, evento, comando y módulo (**74** filas), con lo que le añade cada fase, **si cabe** y dónde se comprueba. |

## Los diagramas sueltos

No hay: los diagramas de esta fase van **dentro** de los documentos, en bloques
`` ```mermaid ``, con su leyenda y su tabla de reglas debajo. Se editan en un diff, como
los de `docs/uml/F0/`.

## Cómo se leen

- Los diagramas son **Mermaid**: se leen como texto y se dibujan con cualquier visor de
  Mermaid (el propio GitHub lo pinta).
- Las etiquetas `[F1]` y las marcas `<<F1>>`, `<<derivado F1>>` y `<<valor F1>>` marcan
  la fase en que aparece cada cosa.
- Lo punteado o anotado como «F4» es **punto de extensión**: F1–F3 lo dejan preparado
  pero no lo implementa.
- **Una cosa, un sitio.** Estos documentos **no repiten** las tablas del mapa: las
  **enlazan**. Si un dato aparece aquí y allí, el de aquí tiene que decir lo mismo; si
  cambia, cambian los dos en el mismo commit. La **única** excepción son los **campos**
  de las entidades, que están en el diagrama de clases porque sin ellos el diagrama no
  se puede leer (la excepción está declarada en `docs/uml/F0/README.md`).

## De dónde sale

- `docs/mapa/dominio.md`: las entidades, los campos, los `kind` y los `code`. **La fuente
  única** del modelo.
- `docs/mapa/arquitectura.md`: los crates, los módulos y los comandos. **La fuente
  única** de qué error devuelve qué comando (`arquitectura.md` §3.3) y de la lista de
  comandos por fase (`arquitectura.md` §3.4).
- `docs/mapa/seguridad.md`: los requisitos de seguridad de la fase (`seguridad.md` §5.1)
  y cómo se comprueban (`seguridad.md` §8.1).
- `docs/mapa/crecimiento.md`: **qué le añaden las fases siguientes a cada pieza**
  (`crecimiento.md` §F1.1 a §F1.4), y **las decisiones que F1 tiene que dejar tomadas
  ya** (`crecimiento.md` §F1.5, las **⚑1** a **⚑7**). La tabla de `crecimiento.md`
  **comprueba** esa lista y **explica cómo** cabe.
- `docs/diseno/F1/estudio.md`: el estudio UX/UI de la fase. De ahí sale **qué** mira la
  interfaz y **qué** no calcula (§4).
- `docs/uml/F0/`: el plano completo. **Estos documentos no lo contradicen**: lo recortan.

## Lo que este UML **no** hace

- **No inventa nada.** Lo que no está en el roadmap ni en el mapa es una **duda** para
  Gabriel. Las dudas de estos documentos están en §7 de `backend.md`, en §6 de
  `dominio.md` y en §5 de `crecimiento.md`; **la lista de dudas de la fase** está en
  `docs/diseno/F1/estudio.md` §10 (las de este UML, `F1-D26` a `F1-D32`, están ahí, en
  §10.2).
- **No describe la interfaz.** La interfaz solo **presenta y llama**; lo que calcula
  está aquí, en Rust.
- **No decide las dudas del mapa.** Las anota.

## Los recuentos

Los cuatro recuentos de esta fase, para que no se saquen a ojo:

| Qué | Cuántos | De dónde sale |
|---|---|---|
| Comandos de F1 | **22** | `docs/mapa/arquitectura.md` §3.4 (fila de F1) y §3.5 |
| Eventos de F1 | **19** (18 en `house:` y 1 en `me:`) | `docs/mapa/dominio.md` §5.2 y §5.3 |
| Entidades de F1 | **10** | `docs/mapa/crecimiento.md` §F1.1 |
| Módulos de F1 | **23** | `docs/mapa/crecimiento.md` §F1.4 |

Y las **74** filas de `crecimiento.md`: **10** + **19** + **22** + **23**.

> **El recuento de 22 comandos depende de una decisión pendiente.** `acciones_disponibles`
> es la recomendación de **A-9**, no una fila firme: si no se aprueba, F1 baja de **22 a
> 21** (`docs/mapa/arquitectura.md` §3.5). Ver `docs/uml/F1/crecimiento.md` §5.1.

```bash
# Los cuatro recuentos, con órdenes (no a ojo).
sed -n '/^## 1\. Las entidades/,/^### 1\.1/p' docs/uml/F1/crecimiento.md | grep -c '^| \*\*'   # 10
sed -n '/^## 2\. Los eventos/,/^### 2\.1/p'     docs/uml/F1/crecimiento.md | grep -c '^| `'      # 19
sed -n '/^## 3\. Los comandos/,/^### 3\.1/p'    docs/uml/F1/crecimiento.md | grep -c '^| `'      # 22
sed -n '/^## 4\. Los módulos/,/^### 4\.1/p'     docs/uml/F1/crecimiento.md | grep -c '^| `'      # 23
```

## El registro de las dudas de este UML

**Los siete rótulos numéricos de este UML, y solo siete.** Cada número apunta a **un**
asunto, y ningún tercero puede usar un número que ya está tomado: el registro es el de
abajo y los tres documentos **lo enlazan**.

> **Los `F1-D` con letra no son rótulos nuevos.** En las tablas de dudas salen `F1-DB`,
> `F1-DL`, `F1-DU`, `F1-DA`, `F1-DW`, `F1-DV`, `F1-DC`, `F1-DI` y `F1-DR`: son las dudas
> del mapa (`D-B`, `D-L`, `D-U`, `A-9`, `D-W`, `D-V`, `D-C`, `D-I`, `D-R`) escritas con la
> forma `F1-D<inicial>`. Cada una apunta a un solo asunto, y ninguna usa un número.

| El rótulo | El asunto (una línea) | Dónde se explica | Dónde está en la lista de la fase |
|---|---|---|---|
| **F1-D26** | El **`kind`** que escribe `actualizar_miembro` en F1. | `docs/uml/F1/backend.md` §3.2 (fila 9) y §7 | `docs/diseno/F1/estudio.md` §10.2 |
| **F1-D27** | El **cifrado del almacén** en F1: el mapa se contradice (C-1). | `docs/uml/F1/backend.md` §5 y §7 | `docs/diseno/F1/estudio.md` §10.2 |
| **F1-D28** | **Qué hace válidos los porcentajes** de la casa. | `docs/uml/F1/backend.md` §4.1 y §7 | `docs/diseno/F1/estudio.md` §10.2 |
| **F1-D29** | **De dónde sale `Gasto.responsibleMode`**. | `docs/uml/F1/dominio.md` §4.3 y §6; `docs/uml/F1/backend.md` §3.3 y §7 | `docs/diseno/F1/estudio.md` §10.2 |
| **F1-D30** | **Cómo entra un importe** en el backend. | `docs/uml/F1/backend.md` §3.3 y §7 | `docs/diseno/F1/estudio.md` §10.2 |
| **F1-D31** | Los **campos de `Miembro` que `member_added` no lleva**, y los tres `kind` sin escritor. | `docs/uml/F1/crecimiento.md` §2.1 y §5.2; `docs/uml/F1/dominio.md` §4.2 y §6 | `docs/diseno/F1/estudio.md` §10.2 |
| **F1-D32** | Los **cargos de un mes que todavía no ha llegado**. | `docs/uml/F1/backend.md` §3.4, §3.6 y §4.2; `docs/uml/F1/dominio.md` §3 y §4.4 | `docs/diseno/F1/estudio.md` §10.2 |

> **Los rótulos del estudio** (`F1-D1` a `F1-D25`) y los del mapa (`G1` a `G11` en
> `docs/mapa/crecimiento.md` §4.8; `G-1` a `G-18` en `docs/mapa/pantallas.md` §8;
> `D-C`, `D-I`, `D-R`, `D-V`, `D-W`, `D-A`, `D-B`, `D-L`, `D-U`) son **otros** asuntos y
> **no** se renumeran aquí. El número de una duda del mapa **no** es el mismo que el
> de este UML: `F1-D27` (el cifrado) **no** es `D-C` (los roles), ni `D-W` (los
> límites de los nombres), ni `F1-D26` (el `kind` del renombrado).

```bash
# Los siete rótulos numéricos de este UML, con órdenes (no a ojo).
grep -oh 'F1-D2[6-9]\|F1-D3[0-2]' docs/uml/F1/*.md | sort -u   # F1-D26 … F1-D32
```

## Relación con las fases

Cada fase dibuja su propio UML en `docs/uml/<fase>/`, pero **no puede contradecir** el
de F0. Si al diseñar una fase aparece algo que no está en el mapa, se anota como duda (no
se inventa) y se corrige el mapa antes de aprobar la fase.

**F1 deja preparado para F4** lo que está en §4 de `docs/mapa/arquitectura.md`: el
`author`, el `device`, el `sig` (vacío), el `book` (cadena opaca con prefijo), los campos
`role` e `isTreasurer`, el `period` de los eventos, `book_requires`
(reconocido, no emitido) y el tipo de libro (los tres prefijos registrados). **F4
rellena, no cambia.**

> **El `epoch` va aparte.** No es una fila de §4 de `docs/mapa/arquitectura.md`, sino
> una de las **siete decisiones ⚑** de `docs/mapa/crecimiento.md` §F1.5: la **época de
> la clave de casa** (**⚑2**), que viaja en `house_created` con el valor `1`. F4 la rota
> (`key_rotated`), y por eso **tiene que viajar ya**. Ver
> `docs/uml/F1/crecimiento.md` §1 (fila **Casa**).

## La revisión

Estos documentos se revisan **elemento por elemento** (la tarea lo dice: «un fallo de
diseño aquí se paga en todas las fases siguientes»). Cada elemento —entidad, evento,
comando, módulo— se comprueba contra el mapa, y lo que no encaja es una **corrección**,
no una opinión.
