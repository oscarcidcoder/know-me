---
title: "Hexagonal architecture in Flutter with BLoC"
date: 2026-11-10
summary: "How I separate domain, use cases and infrastructure in a Flutter point-of-sale app without fighting the framework."
tags: [flutter, architecture, bloc]
lang: en
slug: hexagonal-flutter-bloc
---

When a point-of-sale app has to talk to an NFC reader, a thermal printer and a payments API, the framework is no longer the center of the conversation. **Hexagonal architecture** (ports & adapters) is what lets me swap any of those pieces without touching business rules.

> The UI is a detail. The database is a detail. Hardware is a detail too.

## The usual problem

In apps that grow fast, business logic ends up spread across widgets, controllers and HTTP calls. When the printing provider changes or a new terminal arrives, the change cuts through half the app.

With hexagonal architecture the flow looks like this:

1. **Domain** — pure entities and rules, no Flutter imports, no packages.
2. **Use cases** — orchestrate the domain and define the *ports* they need.
3. **Adapters** — implement the ports: HTTP, database, NFC, printer.
4. **Presentation** — BLoC + widgets that only know about use cases.

## One port, two adapters

A real example: the app needs to print a receipt. The domain does not know whether the printer is Bluetooth, USB or an all-in-one terminal.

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

The use case stays isolated and is trivial to test with a `FakeReceiptPrinter`:

```dart
class FakeReceiptPrinter implements ReceiptPrinter {
  final printed = <Receipt>[];
  @override
  Future<bool> isAvailable() async => true;
  @override
  Future<void> print(Receipt receipt) async => printed.add(receipt);
}
```

## The cost table

| Layer | Depends on | Tested with |
| --- | --- | --- |
| Domain | nothing | pure unit tests |
| Use cases | ports | in-memory fakes |
| Adapters | SDKs, hardware, network | integration / manual |
| Presentation | use cases | widget tests + BLoC |

This separation has an honest cost: **more files and more ceremony** at the start. In exchange, when the team grows or a provider changes, the blast radius stays small.

## Checklist before calling a feature done

- [ ] Domain does not import `flutter/material.dart`
- [ ] There is one port per external dependency
- [ ] The use case has at least one test with fakes
- [ ] The BLoC never calls an SDK directly
- [ ] Adapters can be swapped for fakes in tests

## Closing thoughts

Architecture is not a pretty diagram for the docs: it is what keeps a terminal change from forcing you to touch the logic that decides how much to charge. And in an app with real hardware, you appreciate that every sprint.

If you want to see how I apply the same idea to peripherals, I cover it in [the Sunmi article](../es/sunmi-nfc-printer/index.html) — or drop me a line and we can talk about it.
