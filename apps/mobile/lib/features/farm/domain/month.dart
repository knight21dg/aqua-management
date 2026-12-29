import 'package:aquaflow_calc/aquaflow_calc.dart' as calc;

import '../data/repository.dart';

/// What one pond did in a calendar month. No money: everyone who sees the pond
/// may read it.
class PondMonth {
  const PondMonth({
    required this.pond,
    required this.feedG,
    required this.deaths,
    required this.waterReadings,
    required this.harvestedG,
    required this.weightG,
  });

  final Map<String, dynamic> pond;
  final int feedG;
  final int deaths;
  final int waterReadings;
  final int harvestedG;

  /// From the last sample of the month; null without one.
  final num? weightG;
}

/// Every pond with an entry in [month] ("2026-12"), the same as
/// packages/farm-ts/src/month.ts.
List<PondMonth> monthReport(FarmRepository repo, String month) {
  final report = <PondMonth>[];
  for (final pond in repo.ponds) {
    final entries = [
      for (final crop in repo.cropsOf(pond['id'] as String))
        for (final r in repo.records(crop['id'] as String))
          if ((r['localDate'] as String).startsWith('$month-')) r,
    ];
    if (entries.isEmpty) continue;
    Iterable<Map<String, dynamic>> of(String type) =>
        entries.where((r) => r['type'] == type);
    int sum(String type, String field) => of(
      type,
    ).fold(0, (sum, r) => sum + ((r['data'] as Map)[field] as num).toInt());
    String at(Map<String, dynamic> r) => '${r['localDate']}${r['occurredAt']}';
    final sample =
        (of('sampling').toList()..sort((a, b) => at(a).compareTo(at(b))))
                .lastOrNull?['data']
            as Map?;
    report.add(
      PondMonth(
        pond: pond,
        feedG: sum('feed', 'quantityG'),
        deaths: sum('mortality', 'count'),
        waterReadings: of('water').length,
        harvestedG: sum('harvest', 'weightG'),
        weightG: sample == null
            ? null
            : calc
                  .abw(sample['totalWeightG'] as num, sample['count'] as num)
                  .value,
      ),
    );
  }
  return report;
}
