---
title: "Arquitectura hexagonal en Flutter con BLoC"
date: 2026-11-10
summary: "Cómo separo dominio, casos de uso e infraestructura en una app Flutter de punto de venta sin pelear con el framework."
tags: [flutter, arquitectura, bloc]
lang: es
slug: hexagonal-flutter-bloc
---

Cuando una app de punto de venta tiene que hablar con un lector NFC, una impresora térmica y una API de pagos, el framework deja de ser el centro de la conversación. La **arquitectura hexagonal** (ports & adapters) es lo que me permite cambiar cualquiera de esas piezas sin tocar las reglas de negocio.

> La UI es un detalle. La base de datos es un detalle. El hardware también es un detalle.

## El problema de siempre

En apps que crecen rápido, la lógica de negocio acaba repartida entre widgets, controladores y llamadas HTTP. Cuando cambia el proveedor de impresión o llega un terminal nuevo, el cambio atraviesa media app.

Con arquitectura hexagonal el flujo queda así:

1. **Dominio** — entidades y reglas puras, sin imports de Flutter ni de paquetes.
2. **Casos de uso** — orquestan el dominio y definen los *puertos* que necesitan.
3. **Adaptadores** — implementan los puertos: HTTP, base de datos, NFC, impresora.
4. **Presentación** — BLoC + widgets que solo conocen casos de uso.

## Un puerto, dos adaptadores

Un ejemplo real: la app necesita imprimir un comprobante. El dominio no sabe si la impresora es Bluetooth, USB o un terminal integral.

```dart
// domain/ports/receipt_printer.dart
abstract interface class ReceiptPrinter {
  Future<void> print(Receipt receipt);
  Future<bool> isAvailable();
}

// infra/sunmi/sunmi_receipt_printer.dart
final class SunmiReceiptPrinter implements ReceiptPrinter {
  SunmiReceiptPrinter(this._channel);

  final SunmiPrinterChannel _channel;

  @override
  Future<bool> isAvailable() => _channel.status() == PrinterStatus.ready;

  @override
  Future<void> print(Receipt receipt) async {
    await _channel.printText(receipt.toFormattedText());
    await _channel.feed(3);
  }
}
```

El caso de uso queda aislado y es trivial de testear con un `FakeReceiptPrinter`:

```dart
class FakeReceiptPrinter implements ReceiptPrinter {
  final printed = <Receipt>[];
  @override
  Future<bool> isAvailable() async => true;
  @override
  Future<void> print(Receipt receipt) async => printed.add(receipt);
}
```

## La tabla de costes

| Capa | Depende de | Probar con |
| --- | --- | --- |
| Dominio | nada | tests unitarios puros |
| Casos de uso | puertos | fakes en memoria |
| Adaptadores | SDKs, hardware, red | integración / manual |
| Presentación | casos de uso | widget tests + BLoC |

Esta separación tiene un coste honesto: **más archivos y más ceremonia** al principio. A cambio, cuando el equipo crece o cambia un proveedor, el radio de impacto se mantiene pequeño.

## Checklist antes de dar una feature por terminada

- [ ] El dominio no importa `flutter/material.dart`
- [ ] Existe un puerto por cada dependencia externa
- [ ] El caso de uso tiene al menos un test con fakes
- [ ] El BLoC no llama a ningún SDK directamente
- [ ] Los adaptadores se pueden sustituir por fakes en tests

## Cierre

La arquitectura no es un dibujo bonito para la documentación: es lo que hace que un cambio en el terminal no te obligue a tocar la lógica que decide cuánto se cobra. Y en una app con hardware real, eso se agradece cada sprint.

Si quieres ver cómo aplico lo mismo a la integración con periféricos, lo cuento en [el artículo de Sunmi](../sunmi-nfc-printer/index.html) — o escríbeme y lo comento contigo.
