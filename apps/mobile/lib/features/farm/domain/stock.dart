import 'package:aquaflow_calc/aquaflow_calc.dart' as calc;

import '../../../core/local_db.dart';
import '../data/repository.dart';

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

/// What a count of the store changed. Its loss belongs to the farm, not to a crop.
class CountResult {
  const CountResult(this.difference, this.lossPaise);

  /// Counted less what the entries said: below zero, stock was missing.
  final int difference;
  final int lossPaise;
}

/// One product in one store, first in, first out. Mirrors storeWalk in
/// packages/farm-ts/src/stock.ts, where the rules are explained.
class _Store {
  final batches = <(int, int)>[];
  final unpriced = <(int, int)>[];
  final out = <(String, int, bool)>[];
  final differences = <String, int>{};
  int _balance = 0;

  void arrive(int quantity, int? paise) {
    batches.add((quantity, paise ?? 0));
    // Priced at one paisa a unit, the same walk counts what came from
    // deliveries with no price.
    unpriced.add((quantity, paise == null ? quantity : 0));
    _balance += quantity;
  }

  void use(String id, int quantity) {
    out.add((id, quantity, false));
    _balance -= quantity;
  }

  /// After a count the store holds what was counted.
  void count(String id, int quantity) {
    final difference = quantity - _balance;
    differences[id] = difference;
    if (difference > 0) arrive(difference, null);
    if (difference < 0) out.add((id, -difference, true));
    _balance = quantity;
  }
}

/// Stock and its cost, worked out from receipts and use by first in, first out.
/// Nothing is stored, so a bill entered late corrects every figure.
class StockBook {
  const StockBook(this.lines, this.uses, this.live, this.counts);

  final List<StockLine> lines;

  /// By the id of the record that used the stock. A closed crop's uses keep the
  /// cost it closed with.
  final Map<String, StockUse> uses;

  /// The same, worked out from today's bills.
  final Map<String, StockUse> live;

  /// By the id of the count.
  final Map<String, CountResult> counts;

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

    final stores = <(String, String), _Store>{};
    // Oldest first, which is the order a store needs.
    for (final r in db.stockRecords()) {
      final data = r['data'] as Map;
      final product = data['productId'] as String;
      final quantity = (data['quantityG'] ?? data['quantity']) as int;
      final cropId = r['cropId'] as String?;
      final farm =
          r['farmId'] as String? ?? (cropId == null ? null : farmOf(cropId));
      if (farm == null) continue;
      final store = stores[(farm, product)] ??= _Store();
      final id = r['id'] as String;
      switch (r['type']) {
        case 'receipt':
          store.arrive(quantity, price[id]);
        case 'count':
          store.count(id, quantity);
        default:
          store.use(id, quantity);
      }
    }

    final lines = <StockLine>[];
    final uses = <String, StockUse>{};
    final counts = <String, CountResult>{};
    for (final MapEntry(:key, value: store) in stores.entries) {
      final quantities = [for (final (_, quantity, _) in store.out) quantity];
      final result = calc.fifo(store.batches, quantities);
      final waiting = calc.fifo(store.unpriced, quantities);
      for (final MapEntry(key: id, value: difference)
          in store.differences.entries) {
        counts[id] = CountResult(difference, 0);
      }
      for (final (i, (id, quantity, counted)) in store.out.indexed) {
        if (counted) {
          counts[id] = CountResult(-quantity, result.costs[i]);
        } else {
          uses[id] = StockUse(
            result.costs[i],
            result.short[i] + waiting.costs[i],
          );
        }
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
    return StockBook(lines, uses, live, counts);
  }
}

/// Feed that lasts fewer days than this is low.
const lowFeedDays = 5;

/// Whole days the feed in a store lasts at the pace of the last week, for crops
/// still open. Mirrors feedDaysLeft in packages/farm-ts/src/stock.ts.
int? feedDaysLeft(FarmRepository repo, StockLine line) {
  final db = repo.db;
  if (db.find('product', line.productId)?['type'] != 'feed') return null;
  final today = DateTime.parse('${repo.today}T00:00:00Z');
  var used = 0;
  var days = 0;
  for (final r in db.stockRecords()) {
    final data = r['data'] as Map;
    final cropId = r['cropId'] as String?;
    if (cropId == null || data['productId'] != line.productId) continue;
    final ago = today
        .difference(DateTime.parse('${r['localDate']}T00:00:00Z'))
        .inDays;
    if (ago < 1 || ago > 7) continue;
    final crop = db.find('crop', cropId);
    if (crop == null || crop['status'] == 'closed') continue;
    if (db.find('pond', crop['pondId'] as String)?['farmId'] != line.farmId) {
      continue;
    }
    used += (data['quantityG'] ?? data['quantity']) as int;
    if (ago > days) days = ago;
  }
  return used > 0 ? line.quantity * days ~/ used : null;
}

/// Stock to buy again (INV-05), with the days feed lasts. Mirrors lowStock in
/// packages/farm-ts/src/stock.ts.
List<(StockLine, int?)> lowStock(FarmRepository repo) {
  final low = <(StockLine, int?)>[];
  for (final line in repo.stock.lines) {
    // Used beyond what was bought: what is really there is not known.
    if (line.shortQuantity > 0) continue;
    final min = repo.db.find('product', line.productId)?['minQuantity'] as int?;
    final days = feedDaysLeft(repo, line);
    if ((min != null && line.quantity <= min) ||
        (days != null && days < lowFeedDays)) {
      low.add((line, days));
    }
  }
  return low;
}
