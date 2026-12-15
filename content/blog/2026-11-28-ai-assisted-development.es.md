---
title: "Desarrollo asistido por IA: mi SDLC en 2026"
date: 2026-11-28
summary: "Cómo uso agentes y asistentes de IA sin perder el control: dónde aportan, dónde estorban y qué reviso siempre a mano."
tags: [ia, productividad, calidad]
lang: es
slug: ai-assisted-development
---

Llevo más de una década escribiendo software y la IA no ha cambiado *qué* construyo, pero sí ha cambiado mucho *cómo* lo construyo. La diferencia entre un asistente útil y una fuente de deuda técnica está en las reglas con las que lo usas.

## Dónde la IA aporta de verdad

- **Exploración de código heredado**: resumir clases enormes y localizar puntos de entrada.
- **Prototipado rápido**: un primer esqueleto que luego refino a mano.
- **Tests**: proponer casos límite que se me escapan a las 18:00.
- **Refactor asistido**: renombrar, extraer y aplicar patrones de forma consistente.
- **Documentación**: README, changelogs y descripciones de PR.

## Dónde no cedo el volante

| Tarea | Quién decide |
| --- | --- |
| Diseño de arquitectura | yo + el equipo |
| Revisión de seguridad | yo, siempre |
| Merge a `main` | revisión humana obligatoria |
| Generación de boilerplate | la IA, con revisión |
| Nombres de dominio | yo |

> La IA escribe rápido, pero el criterio de si el código es correcto sigue siendo tuyo.

## Un flujo de trabajo concreto

Lo que mejor me funciona son ciclos cortos con verificación automática en cada paso:

```bash
# 1. Rama limpia con una tarea acotada
git switch -c feat/nfc-timeout

# 2. Generar cambios con el agente sobre un alcance pequeño
# 3. Ejecutar la batería de calidad antes de mirar el diff
flutter analyze && flutter test

# 4. Revisar el diff como si lo hubiera escrito un junior
git diff --stat
```

Si un paso falla, el agente ve el error y vuelve a intentarlo, pero **nunca** se salta la verificación. El objetivo no es delegar responsabilidad, es acelerar la parte mecánica.

## Lo que reviso siempre a mano

1. Dependencias nuevas — una línea en `pubspec.yaml` puede traer un árbol entero.
2. Manejo de errores y estados borde.
3. Permisos y datos sensibles.
4. Concurrencia: `async`, streams y cancelación.
5. Todo lo que toque dinero, pagos o hardware.

## Cierre

La IA ha subido el techo de lo que una sola persona puede sostener. Pero el suelo lo sigue marcando la disciplina: tests, revisión y entender el negocio. Si el asistente escribe el código, tú sigues siendo responsable de lo que pasa en producción.

¿Y tú cómo lo usas? Me interesa comparar flujos — puedes escribirme desde la sección de contacto.
