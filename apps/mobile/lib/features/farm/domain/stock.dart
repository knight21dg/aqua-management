import 'package:aquaflow_calc/aquaflow_calc.dart' as calc;

import '../../../core/local_db.dart';

/// What one farm's store holds of one product.
class StockLine {
  const StockLine(
    this.farmId,
    this.productId, {
    required this.quantity,
    required this.valuePaise,
    required this.shortQuantity,
  });

  final String farmId;
  final String productId;

  /// Thousandths of the product's unit.
  final int quantity;
  final int valuePaise;

  /// Used beyond what was ever bought; it has no cost until the bill is entered.
  final int shortQuantity;
}

/// The cost of one use of stock.
class StockUse {
  const StockUse(this.costPaise, this.shortQuantity);

  final int costPaise;

  /// Quantity with no cost yet: never bought, or from a delivery still waiting
  /// for its price.
  final int shortQuantity;
}

/// Stock and its cost, worked out from receipts and use by first in, first out.
/// Nothing is stored, so a bill entered late corrects every figure.
class StockBook {
  const StockBook(this.lines, this.uses, this.live);

  final List<StockLine> lines;

  /// By the id of the record that used the stock. A closed crop's uses keep the
  /// cost it closed with.
  final Map<String, StockUse> uses;

  /// The same, worked out from today's bills.
  final Map<String, StockUse> live;

  factory StockBook.of(LocalDb db) {
    final price = {
      for (final m in db.list('money', type: 'purchase', status: 'active'))
        m['recordId']: (m['data'] as Map)['totalPaise'] as int,
    };
    final farmOfCrop = <String, String?>{};
    String? farmOf(String cropId) => farmOfCrop.putIfAbsent(cropId, () {
      final pondId = db.find('crop', cropId)?['pondId'] as String?;
      return pondId == null
          ? null
          : db.find('pond', pondId)?['farmId'] as String?;
    });

    final batches = <(String, String), List<(int, int)>>{};
    final used = <(String, String), List<(String, int)>>{};
    final unpriced = <(String, String), List<(int, int)>>{};
    // Oldest first, which is the order both lists must be in.
    for (final r in db.stockRecords()) {
      final data = r['data'] as Map;
      final product = data['productId'] as String;
      final quantity = (data['quantityG'] ?? data['quantity']) as int;
      if (r['type'] == 'receipt') {
        (batches[(r['farmId'] as String, product)] ??= []).add((
          quantity,
          price[r['id']] ?? 0,
        ));
        (unpriced[(r['farmId'] as String, product)] ??= []).add((
          quantity,
          price.containsKey(r['id']) ? 0 : quantity,
        ));
      } else {
        final farm = farmOf(r['cropId'] as String);
        if (farm == null) continue;
        (used[(farm, product)] ??= []).add((r['id'] as String, quantity));
      }
    }

    final lines = <StockLine>[];
    final uses = <String, StockUse>{};
    for (final key in {...batches.keys, ...used.keys}) {
      final list = used[key] ?? const [];
      final quantities = [for (final (_, quantity) in list) quantity];
      final result = calc.fifo(batches[key] ?? const [], quantities);
      // Priced at one paisa a unit, the same walk counts what came from
      // deliveries with no price.
      final waiting = calc.fifo(unpriced[key] ?? const [], quantities);
      for (final (i, (id, _)) in list.indexed) {
        uses[id] = StockUse(
          result.costs[i],
          result.short[i] + waiting.costs[i],
        );
      }
      lines.add(
        StockLine(
          key.$1,
          key.$2,
          quantity: result.leftQuantity,
          valuePaise: result.leftValue,
          shortQuantity: result.short.fold(0, (a, b) => a + b),
        ),
      );
    }
    final live = {...uses};
    for (final crop in db.list('crop')) {
      final frozen = crop['frozenStock'] as Map?;
      for (final MapEntry(:key, :value) in (frozen ?? const {}).entries) {
        if (!uses.containsKey(key)) continue;
        final [cost, short] = value as List;
        uses[key as String] = StockUse(cost as int, short as int);
      }
    }
    return StockBook(lines, uses, live);
  }
}
