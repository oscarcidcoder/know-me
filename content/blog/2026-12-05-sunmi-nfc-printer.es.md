---
title: "NFC y impresora térmica en terminales Sunmi: lecciones aprendidas"
date: 2026-12-05
summary: "Notas de trinchera integrando un módulo NFC y una impresora Bluetooth en una app Flutter para terminales de punto de venta."
tags: [android, nfc, flutter, hardware]
lang: es
slug: sunmi-nfc-printer
---

El mundo del punto de venta tiene una particularidad: el móvil no es un teléfono, es una caja registradora con pantalla táctil. En ese contexto, integrar hardware no es un detalle, es el producto.

## El contexto

La app está escrita en **Flutter** sobre Android, corre en terminales **Sunmi** y necesita dos capacidades críticas:

1. Leer tarjetas o etiquetas por **NFC**.
2. Imprimir el comprobante en la **impresora térmica** integrada o por Bluetooth.

Ninguna de las dos es difícil por separado. La dificultad aparece cuando tienen que convivir, sobrevivir a los cambios de configuración y no bloquear la UI.

## Qué aprendí con NFC

- El módulo NFC del terminal no se comporta como el de un móvil estándar: hay que verificar el estado del lector antes de cada lectura.
- Las lecturas pueden llegar duplicadas; conviene **debounce** por identificador.
- Implementé una **librería propia de integración** para el módulo NFC del Sunmi P3H y la aislé detrás de un puerto.

```kotlin
// Wrapper mínimo del módulo NFC del terminal
class NfcReader(private val module: NfcModule) {
    fun start(onCard: (CardData) -> Unit) {
        module.onCardDetected = { raw ->
            onCard(CardData.from(raw).debounced())
        }
        module.enable()
    }

    fun stop() = module.disable()
}
```

## Qué aprendí con la impresora

La impresora térmica es más puñetera de lo que parece:

- El buffer tiene límite: hay que partir el texto por trozos.
- Las interrupciones Bluetooth desconectan el lector; hay que **reconectar con reintentos**.
- El formato importa: ancho de papel, alineación y avance final.

Un patrón que me salvó:

```
print(receipt) → chunk text → send → feed(3) → verify status
```

Y por encima, un `ReceiptPrinter` que el BLoC conoce solo como interfaz (como contaba en [el artículo de arquitectura hexagonal](../hexagonal-flutter-bloc/index.html)).

## Recomendaciones

1. Aísla siempre el hardware detrás de un **puerto** del dominio.
2. Escribe **fakes** para tests y deja el hardware para integración manual.
3. Registra cada fallo de periférico con contexto (terminal, versión, firmware).
4. Prueba en el terminal real, no solo en emulador. *Siempre*.

> Si una feature depende del hardware, la duración de la prueba manual es parte del coste real.

## Conclusión

Integrar hardware en un POS es un ejercicio de paciencia y de límites claros en el código. Lo que aparece en producción casi nunca es un fallo de la lógica de negocio: es un periférico que se desconectó, un buffer que se llenó o un firmware que cambió. Aislar esas piezas es lo que permite dormir tranquilo.
