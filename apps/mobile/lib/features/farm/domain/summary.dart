import 'package:aquaflow_calc/aquaflow_calc.dart' as calc;

import '../data/repository.dart';

/// Proposed change to the next meal for each check-tray result, in basis points.
/// The domain adviser has not confirmed these.
const trayAdjustBp = {'empty': 500, 'some': 0, 'much': -1000};

/// Whether a sample's average weight is hard to believe, as when the weight of
/// one shrimp is typed for the whole sample. [previous] is the sample before
/// it, if there is one. Mirrored by packages/farm-ts/src/summary.ts.
({num averageG, num? previousG})? unlikelySample(
  int count,
  num totalWeightG,
  String date, {
  String? stockingDate,
  ({String date, num averageG})? previous,
}) {
  final average = totalWeightG / count;
  int daysFrom(String start) => calc.doc(start, date).value?.toInt() ?? 0;
  final bool unlikely;
  if (average > 100) {
    unlikely = true;
  } else if (previous != null) {
    // Shrimp do not shrink, and seldom gain as much as a gram a day.
    unlikely =
        average < previous.averageG * 0.8 ||
        average > previous.averageG + daysFrom(previous.date) + 1;
  } else {
    unlikely =
        stockingDate != null && daysFrom(stockingDate) >= 30 && average < 0.5;
  }
  return unlikely ? (averageG: average, previousG: previous?.averageG) : null;
}

enum PondStatus { unknown, good, warning, critical }

/// Everything shown for one crop. Null means there is not enough data yet.
class CropSummary {
  CropSummary._();

  int? doc;
  num? abwG;
  num? countPerKg;
  num? adg;
  int? survivalBp;

  /// True when the owner typed the survival figure.
  bool survivalByOwner = false;
  num? liveCount;
  num? biomassG;
  int feedG = 0;
  int harvestedG = 0;
  num? fcr;
  int costPaise = 0;

  /// The part of [costPaise] that came from stock used on this pond.
  int stockCostPaise = 0;

  /// Set on a closed crop when today's bills would give its stock a different
  /// cost.
  int? stockCostNowPaise;

  /// True when some stock used has no purchase entered, so cost is too low.
  bool costIncomplete = false;
  num revenuePaise = 0;
  num? costPerKgPaise;
  num? expectedProfitPaise;

  /// Set once the crop is closed.
  num? profitPaise;
  num? roiPercent;
  num? profitPerAcrePaise;
  num? finalSurvivalPercent;
  bool closed = false;

  factory CropSummary.of(
    FarmRepository repo,
    Map<String, dynamic> crop,
    num areaM2,
  ) {
    final s = CropSummary._();
    final id = crop['id'] as String;
    s.closed = crop['status'] == 'closed';
    final stocked = crop['plCount'] as int?;
    final stockingDate = crop['stockingDate'] as String?;
    Map data(Map<String, dynamic> record) => record['data'] as Map;

    if (stockingDate != null && !s.closed) {
      s.doc = calc.doc(stockingDate, repo.today).value?.toInt();
    }

    final samples = repo.records(id, type: 'sampling');
    num? weightOf(Map<String, dynamic> r) =>
        calc.abw(data(r)['totalWeightG'] as num, data(r)['count'] as num).value;
    if (samples.isNotEmpty) {
      s.abwG = weightOf(samples.last);
      s.countPerKg = calc.countPerKg(s.abwG ?? 0).value;
    }
    if (samples.length > 1) {
      final previous = samples[samples.length - 2];
      final days = calc
          .doc(
            previous['localDate'] as String,
            samples.last['localDate'] as String,
          )
          .value;
      s.adg = calc.adg(s.abwG!, weightOf(previous)!, days ?? 0).value;
    }

    s.feedG = repo
        .records(id, type: 'feed')
        .fold(0, (sum, r) => sum + (data(r)['quantityG'] as int));

    var harvestedCount = 0.0;
    var partialCount = 0.0;
    final harvests = repo.records(id, type: 'harvest');
    final prices = {
      for (final m in repo.money(id, type: 'harvest_money')) m['recordId']: m,
    };
    for (final h in harvests) {
      final grams = data(h)['weightG'] as int;
      final count = grams / 1000 * (data(h)['countPerKg'] as num);
      s.harvestedG += grams;
      harvestedCount += count;
      if (data(h)['final'] != true) partialCount += count;
      final money = prices[h['id']];
      if (money != null) {
        s.revenuePaise += calc
            .revenue(
              grams,
              data(money)['pricePerKgPaise'] as num,
              data(money)['deductionsPaise'] as num,
            )
            .value!;
      }
    }

    s.costPaise = repo
        .money(id, type: 'expense')
        .fold(0, (sum, m) => sum + (data(m)['amountPaise'] as int));
    final book = repo.stock;
    var now = 0;
    var nowIncomplete = false;
    for (final r in repo.records(id)) {
      final use = book.uses[r['id']];
      if (use == null) continue;
      s.stockCostPaise += use.costPaise;
      if (use.shortQuantity > 0) s.costIncomplete = true;
      final live = book.live[r['id']]!;
      now += live.costPaise;
      if (live.shortQuantity > 0) nowIncomplete = true;
    }
    if (s.closed &&
        (now != s.stockCostPaise || nowIncomplete != s.costIncomplete)) {
      s.stockCostNowPaise = now;
    }
    s.costPaise += s.stockCostPaise;

    if (stocked != null && !s.closed) {
      final override = repo.latest(id, 'survival');
      if (override != null) {
        s.survivalByOwner = true;
        s.survivalBp = data(override)['survivalBp'] as int;
      } else {
        // Recorded deaths only. A species survival curve from the adviser is
        // still to be added, so this is likely to be optimistic.
        final dead = repo
            .records(id, type: 'mortality')
            .fold(0, (sum, r) => sum + (data(r)['count'] as int));
        s.survivalBp = ((stocked - dead).clamp(0, stocked) * 10000 / stocked)
            .round();
      }
      s.liveCount = calc
          .liveCount(stocked, s.survivalBp!, partialCount.round())
          .value;
      if (s.abwG != null) {
        final kg = calc.biomassKg(s.liveCount!, s.abwG!).value;
        if (kg != null) s.biomassG = (kg * 1000).round();
      }
    }

    if (s.closed) {
      s.fcr = calc.fcrFinal(s.feedG, s.harvestedG).value;
      s.costPerKgPaise = calc.costPerKgFinal(s.costPaise, s.harvestedG).value;
      s.profitPaise = calc.profit(s.revenuePaise, s.costPaise).value;
      s.roiPercent = calc.roiPercent(s.profitPaise!, s.costPaise).value;
      s.profitPerAcrePaise = calc.profitPerAcre(s.profitPaise!, areaM2).value;
      if (stocked != null) {
        s.finalSurvivalPercent = calc
            .survivalPercent(harvestedCount.round(), stocked)
            .value;
      }
    } else if (s.biomassG != null) {
      s.fcr = calc.fcrRunning(s.feedG, s.biomassG!, s.harvestedG).value;
      s.costPerKgPaise = calc
          .costPerKgRunning(s.costPaise, s.harvestedG, s.biomassG!)
          .value;
      final price = repo.money(id, type: 'expected_price').lastOrNull;
      if (price != null) {
        s.expectedProfitPaise = calc
            .expectedProfit(
              s.revenuePaise,
              s.biomassG!,
              data(price)['pricePerKgPaise'] as num,
              data(price)['deductionBp'] as num,
              s.costPaise,
            )
            .value;
      }
    }
    return s;
  }
}
