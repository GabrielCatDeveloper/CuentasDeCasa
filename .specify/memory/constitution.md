# Constitución de CuentasDeCasa

Los principios comunes de GabrielCatDev (AI.apps, `docs/PROCEDIMIENTO.md`). Toda
especificación, plan, tarea y revisión se mide contra ellos; incumplir uno es
una corrección, no una opinión. Los cambia Gabriel, no un agente.

## I. El diseño se piensa entero y cada fase solo añade

Antes de la primera fase existe el mapa completo de la app (`docs/mapa/`, F0):
dominio, registro de cambios, arquitectura, comandos, pantallas y seguridad de
todas las fases, y `docs/mapa/crecimiento.md` dice cómo crece cada pieza. Una
fase posterior **añade** (un evento, un campo opcional con valor por defecto, un
comando, un error, un módulo); **no** renombra, cambia tipos o significados,
parte entidades, cambia identidades ni reescribe datos guardados. Si una fase no
encaja en el mapa, se corrige el mapa antes, con una duda para Gabriel.

## II. El backend es Rust y decide; la interfaz presenta y llama

Cálculos, validaciones de negocio, persistencia, permisos y sincronización
viven en Rust, con pruebas unitarias que se pondrían en rojo si el código se
rompiera. La interfaz (React en Tauri V2: Android, Windows y Linux; sin PWA)
solo pinta lo que devuelven los comandos y los llama.

## III. Los datos de la gente no se pierden

Cada versión migra los datos de la anterior, y una prueba lo comprueba con
datos guardados por la versión anterior. Las identidades son estables y una
versión antigua trata sin romperse lo que no entiende.

## IV. El diseño se aprueba antes del código

Cada fase tiene estudio UX/UI, prototipo navegable y UML, revisados por M3 y M4
y aprobados por Gabriel. Sin esa aprobación no se programa la fase. Los textos
visibles se copian del diseño aprobado.

## V. Seguridad en cada fase

Los requisitos de `docs/mapa/seguridad.md` de la fase están en el diseño, y
cada fase termina con su revisión de seguridad (`<fase>.SEG`) sin pendientes
graves. Ningún secreto ni dato personal en código, logs o pruebas.

## VI. Lo justo

Ni API, dependencias, opciones ni diseño «para luego» que el mapa no pida.
Cada tarea lleva el contexto que necesita, ni más ni menos.

## VII. Todo en Docker, por ramas

Se desarrolla y se prueba en Docker en `sshPC`. Se trabaja en ramas, cada fase
cierra con su merge a `main`, y Android y Windows se compilan en GitHub Actions
al cerrar la fase.

**Versión**: 1.0.0 | **Ratificada**: 2026-12-27 | **Última modificación**: 2026-12-27
