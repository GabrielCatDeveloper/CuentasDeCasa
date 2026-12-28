# UML · F0 · Mapa completo del dominio y del backend

Estos diagramas son el **plano de todo el port**, de F1 a F9. No son el UML de
una fase: son el plano que cada fase (`docs/uml/<fase>/`) recorta para su
trozo, sin contradecirlo.

## Los documentos

| Fichero | Qué enseña |
|---|---|
| `dominio.md` | **Las entidades y el modelo**: el diagrama de clases de todas las fases, los estados que se derivan, el registro de cambios (D2), la compatibilidad entre versiones, los puntos de extensión para F4, las máquinas de estado de un gasto, de un pago y de una deuda, el despliegue, los errores y los módulos por fase. |
| `backend.md` | **El backend**: el workspace de Cargo, los crates y su grafo interno, el `trait Store`, el esquema y las migraciones, la anatomía de un comando, los tipos que cruzan la interfaz, los estados de la interfaz, la sincronización de F4, la copia de seguridad y la línea de tiempo de las fases. |

## Los diagramas sueltos

| Fichero | Qué enseña |
|---|---|
| `dominio-clases.mmd` | El diagrama de clases del dominio, en Mermaid suelto (para editarlo aparte, sin el documento). |
| `backend-componentes.mmd` | El diagrama de componentes del backend, en Mermaid suelto. |
| `registro-cambios-estados.mmd` | La máquina de estados del **registro de cambios** (decisión D2): cómo se escribe, cómo se pliega, qué pasa con lo que una versión vieja no entiende. |

## Cómo se leen

- Los diagramas son **Mermaid**: se leen como texto y se dibujan con cualquier visor
  de Mermaid (el propio GitHub lo pinta). Se editan a mano, en un diff.
- Los `.md` llevan los diagramas **dentro**, en bloques ```` ```mermaid ````, con su
  leyenda y su tabla de reglas debajo. Los `.mmd` son la misma información **suelta**,
  para poder editar un diagrama sin tocar el documento.
- Las etiquetas `[F1]`…`[F9]` marcan la fase en la que aparece cada cosa.
- Lo punteado o anotado como «F4+» es **punto de extensión**: F1–F3 lo dejan
  preparado pero no lo implementan.

## De dónde sale

- `docs/mapa/dominio.md`: el mapa del dominio y el catálogo de cambios. **La fuente
  única** de las entidades, los campos, los `kind` y los `code`.
- `docs/mapa/arquitectura.md`: los crates, los módulos y los comandos. **La fuente
  única** de qué error devuelve qué comando (su §3.3).
- `docs/roadmap.md`: las fases y las decisiones D1–D9.
- `core/` (TypeScript, la versión anterior): la referencia de reglas de negocio.

**Una cosa, un sitio.** Estos diagramas **no repiten** las tablas de los dos
documentos de arriba: las **enlazan**. Si un dato aparece aquí y allí, el de aquí
tiene que decir lo mismo; si cambia, cambian los dos en el mismo commit. Esto es
lo que evita que una corrección deixe una copia atrás.

> **Hay una excepción, y es deliberada.** La lista de **campos** de las entidades
> sí está en el diagrama de clases: es lo que el diagrama **es**, y sin ella el
> diagrama no se puede leer. Lo que **no** se repite son las **listas de códigos
> de error** y las **descripciones largas**: esas se enlazan a
> `docs/mapa/arquitectura.md` §3.3 y a `docs/mapa/dominio.md` §9. Cuando una tabla
> sí aparece aquí (la de las fases de cada entidad, la del grafo de módulos), lleva
> un puntero al sitio del mapa del que sale.

## La revisión de F0.4

Estos diagramas se revisaron **elemento por elemento** contra `docs/mapa/dominio.md`
y `docs/mapa/arquitectura.md` (la tarea F0.4). Lo que se corrigió, y por qué, está
en `docs/mapa/crecimiento.md` §3 bis.

## Relación con las fases

Cada fase dibuja su propio UML en `docs/uml/<fase>/`, pero **no puede
contradecir** este. Si al diseñar una fase aparece algo que no está aquí, se
anota como duda (no se inventa) y se corrige el mapa antes de aprobar la fase.
