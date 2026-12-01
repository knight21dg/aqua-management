/// Mirrors packages/calc-ts. Behaviour is fixed by packages/calc-spec/golden-vectors.json.
library;

const formulaVersion = 1;
const _sqMPerAcre = 4046.86;

class CalcResult {
  const CalcResult(this.formulaId, this.unit, this.inputs, this.value,
      {this.estimated = false, this.reason});

  final String formulaId;
  final String unit;
  final Map<String, Object> inputs;
  final num? value;
  final bool estimated;

  /// Set only when [value] is null.
  final String? reason;
}

/// Half away from zero.
num round(num x, int places) {
  var f = 1;
  for (var i = 0; i < places; i++) {
    f *= 10;
  }
  final scaled = (x.abs() * f + 0.5).floor();
  final signed = x < 0 ? -scaled : scaled;
  return places == 0 ? signed : signed / f;
}

CalcResult _ok(String id, String unit, Map<String, Object> inputs, num raw,
        {int places = 4, bool estimated = false}) =>
    CalcResult(id, unit, inputs, round(raw, places), estimated: estimated);

CalcResult _na(
        String id, String unit, Map<String, Object> inputs, String reason) =>
    CalcResult(id, unit, inputs, null, reason: reason);

/// Dates are farm-local calendar dates, YYYY-MM-DD.
CalcResult doc(String stockingDate, String today) {
  final i = {'stockingDate': stockingDate, 'today': today};
  final from = DateTime.tryParse('${stockingDate}T00:00:00Z');
  final to = DateTime.tryParse('${today}T00:00:00Z');
  if (from == null || to == null) return _na('doc', 'day', i, 'bad_date');
  final days = to.difference(from).inDays;
  return days < 0
      ? _na('doc', 'day', i, 'before_stocking')
      : _ok('doc', 'day', i, days, places: 0);
}

CalcResult density(num plStocked, num areaM2) {
  final i = {'plStocked': plStocked, 'areaM2': areaM2};
  return areaM2 > 0
      ? _ok('density', 'pl/m2', i, plStocked / areaM2)
      : _na('density', 'pl/m2', i, 'no_area');
}

CalcResult abw(num sampleWeightG, num sampleCount) {
  final i = {'sampleWeightG': sampleWeightG, 'sampleCount': sampleCount};
  return sampleCount > 0
      ? _ok('abw', 'g', i, sampleWeightG / sampleCount)
      : _na('abw', 'g', i, 'no_sample');
}

CalcResult countPerKg(num abwG) {
  final i = {'abwG': abwG};
  return abwG > 0
      ? _ok('countPerKg', 'pcs/kg', i, 1000 / abwG)
      : _na('countPerKg', 'pcs/kg', i, 'no_sample');
}

CalcResult adg(num abwNowG, num abwPreviousG, num days) {
  final i = {'abwNowG': abwNowG, 'abwPreviousG': abwPreviousG, 'days': days};
  return days > 0
      ? _ok('adg', 'g/day', i, (abwNowG - abwPreviousG) / days)
      : _na('adg', 'g/day', i, 'no_interval');
}

CalcResult liveCount(num plStocked, num survivalBp, num partialHarvestCount) {
  final i = {
    'plStocked': plStocked,
    'survivalBp': survivalBp,
    'partialHarvestCount': partialHarvestCount,
  };
  final live = plStocked * survivalBp / 10000 - partialHarvestCount;
  return _ok('liveCount', 'pcs', i, live < 0 ? 0 : live,
      places: 0, estimated: true);
}

CalcResult biomassKg(num live, num abwG) {
  final i = {'live': live, 'abwG': abwG};
  return abwG > 0
      ? _ok('biomassKg', 'kg', i, live * abwG / 1000, estimated: true)
      : _na('biomassKg', 'kg', i, 'no_sample');
}

CalcResult dailyFeedKg(num biomass, num feedingRateBp) => _ok(
    'dailyFeedKg',
    'kg',
    {'biomass': biomass, 'feedingRateBp': feedingRateBp},
    biomass * feedingRateBp / 10000,
    estimated: true);

/// Check-tray suggestion for the next meal, to the nearest 100 g. The farmer decides.
CalcResult nextFeedG(num lastFeedG, num adjustBp) {
  final i = {'lastFeedG': lastFeedG, 'adjustBp': adjustBp};
  return lastFeedG > 0
      ? _ok('nextFeedG', 'g', i,
          round(lastFeedG * (10000 + adjustBp) / 1000000, 0) * 100,
          places: 0, estimated: true)
      : _na('nextFeedG', 'g', i, 'no_feed');
}

CalcResult fcrFinal(num feedG, num harvestedG) {
  final i = {'feedG': feedG, 'harvestedG': harvestedG};
  return harvestedG > 0
      ? _ok('fcrFinal', 'ratio', i, feedG / harvestedG)
      : _na('fcrFinal', 'ratio', i, 'no_weight');
}

CalcResult fcrRunning(num feedG, num biomassG, num harvestedG) {
  final i = {'feedG': feedG, 'biomassG': biomassG, 'harvestedG': harvestedG};
  final weight = biomassG + harvestedG;
  return weight > 0
      ? _ok('fcrRunning', 'ratio', i, feedG / weight, estimated: true)
      : _na('fcrRunning', 'ratio', i, 'no_weight');
}

CalcResult survivalPercent(num harvestedCount, num plStocked) {
  final i = {'harvestedCount': harvestedCount, 'plStocked': plStocked};
  return plStocked > 0
      ? _ok('survivalPercent', '%', i, harvestedCount * 100 / plStocked)
      : _na('survivalPercent', '%', i, 'no_stocking');
}

CalcResult costPerKgFinal(num costPaise, num harvestedG) {
  final i = {'costPaise': costPaise, 'harvestedG': harvestedG};
  return harvestedG > 0
      ? _ok('costPerKgFinal', 'paise/kg', i, costPaise * 1000 / harvestedG,
          places: 0)
      : _na('costPerKgFinal', 'paise/kg', i, 'no_weight');
}

CalcResult costPerKgRunning(num costPaise, num harvestedG, num biomassG) {
  final i = {
    'costPaise': costPaise,
    'harvestedG': harvestedG,
    'biomassG': biomassG,
  };
  final weight = harvestedG + biomassG;
  return weight > 0
      ? _ok('costPerKgRunning', 'paise/kg', i, costPaise * 1000 / weight,
          places: 0, estimated: true)
      : _na('costPerKgRunning', 'paise/kg', i, 'no_weight');
}

CalcResult revenue(num weightG, num pricePerKgPaise, num deductionsPaise) =>
    _ok(
        'revenue',
        'paise',
        {
          'weightG': weightG,
          'pricePerKgPaise': pricePerKgPaise,
          'deductionsPaise': deductionsPaise,
        },
        weightG * pricePerKgPaise / 1000 - deductionsPaise,
        places: 0);

CalcResult profit(num revenuePaise, num costPaise) => _ok(
    'profit',
    'paise',
    {'revenuePaise': revenuePaise, 'costPaise': costPaise},
    revenuePaise - costPaise,
    places: 0);

CalcResult profitPerAcre(num profitPaise, num areaM2) {
  final i = {'profitPaise': profitPaise, 'areaM2': areaM2};
  return areaM2 > 0
      ? _ok('profitPerAcre', 'paise/acre', i,
          profitPaise / (areaM2 / _sqMPerAcre),
          places: 0)
      : _na('profitPerAcre', 'paise/acre', i, 'no_area');
}

CalcResult roiPercent(num profitPaise, num costPaise) {
  final i = {'profitPaise': profitPaise, 'costPaise': costPaise};
  return costPaise > 0
      ? _ok('roiPercent', '%', i, profitPaise * 100 / costPaise)
      : _na('roiPercent', '%', i, 'no_cost');
}

/// "If harvested today": excludes all future cost.
CalcResult expectedProfit(num realisedRevenuePaise, num biomassG,
    num pricePerKgPaise, num deductionBp, num costSoFarPaise) {
  final i = {
    'realisedRevenuePaise': realisedRevenuePaise,
    'biomassG': biomassG,
    'pricePerKgPaise': pricePerKgPaise,
    'deductionBp': deductionBp,
    'costSoFarPaise': costSoFarPaise,
  };
  final standing =
      biomassG * pricePerKgPaise / 1000 * (10000 - deductionBp) / 10000;
  return _ok('expectedProfit', 'paise', i,
      realisedRevenuePaise + standing - costSoFarPaise,
      places: 0, estimated: true);
}

class FifoResult {
  const FifoResult(this.costs, this.short, this.leftQuantity, this.leftValue);

  /// Cost of each use, in the order given.
  final List<int> costs;

  /// Quantity of each use for which no purchase exists. It carries no cost.
  final List<int> short;
  final int leftQuantity;
  final int leftValue;
}

/// First in, first out. Batches are (quantity, total paise) oldest first; uses
/// are quantities in the order they happened. Quantities are whole thousandths
/// of a unit. Each batch is priced cumulatively, so its slices add up to
/// exactly what was paid.
FifoResult fifo(List<(int, int)> batches, List<int> uses) {
  if (batches.any((b) => b.$1 <= 0 || b.$2 < 0) || uses.any((u) => u < 0)) {
    throw RangeError('quantities and amounts must be >= 0');
  }
  int priced(int paise, int used, int quantity) =>
      ((BigInt.from(paise) * BigInt.from(used) * BigInt.two +
                  BigInt.from(quantity)) ~/
              (BigInt.from(quantity) * BigInt.two))
          .toInt();
  var batch = 0;
  var taken = 0;
  final costs = <int>[];
  final short = <int>[];
  for (final use in uses) {
    var left = use;
    var cost = 0;
    while (left > 0 && batch < batches.length) {
      final (quantity, paise) = batches[batch];
      final slice = left < quantity - taken ? left : quantity - taken;
      cost += priced(paise, taken + slice, quantity) -
          priced(paise, taken, quantity);
      taken += slice;
      left -= slice;
      if (taken == quantity) {
        batch++;
        taken = 0;
      }
    }
    costs.add(cost);
    short.add(left);
  }
  var leftQuantity = 0;
  var leftValue = 0;
  for (var i = batch; i < batches.length; i++) {
    final (quantity, paise) = batches[i];
    final used = i == batch ? taken : 0;
    leftQuantity += quantity - used;
    leftValue += paise - priced(paise, used, quantity);
  }
  return FifoResult(costs, short, leftQuantity, leftValue);
}

/// Largest-remainder split of whole paise by whole-number weights. Shares always
/// sum to the total. Ties go to the earlier index. Null when there is no basis.
List<int>? allocate(int totalPaise, List<int> weights) {
  if (weights.any((w) => w < 0)) throw RangeError('weights must be >= 0');
  final w = weights.map(BigInt.from).toList();
  final sum = w.fold(BigInt.zero, (a, b) => a + b);
  if (sum == BigInt.zero) return null;
  final sign = totalPaise < 0 ? -1 : 1;
  final total = BigInt.from(totalPaise.abs());
  final shares = [for (final x in w) total * x ~/ sum];
  final rems = [for (final x in w) total * x % sum];
  var left = (total - shares.fold(BigInt.zero, (a, b) => a + b)).toInt();
  final order = List.generate(w.length, (i) => i)
    ..sort((a, b) {
      final byRem = rems[b].compareTo(rems[a]);
      return byRem != 0 ? byRem : a - b;
    });
  for (final i in order) {
    if (left-- <= 0) break;
    shares[i] += BigInt.one;
  }
  return [for (final s in shares) sign * s.toInt()];
}
