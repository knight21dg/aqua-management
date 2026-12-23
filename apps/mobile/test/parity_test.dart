import 'dart:convert';
import 'dart:io';

import 'package:aquaflow/core/local_db.dart';
import 'package:aquaflow/features/farm/data/repository.dart';
import 'package:aquaflow/features/farm/domain/stock.dart';
import 'package:aquaflow/features/farm/domain/alerts.dart';
import 'package:aquaflow/features/farm/domain/summary.dart';
import 'package:flutter_test/flutter_test.dart';

/// The same whole-crop cases the web runs (packages/farm-ts/test/parity.test.ts),
/// so the phone and the web dashboard show the same figures (WEB-14).
void main() {
  final fixture =
      jsonDecode(
            File(
              '../../packages/calc-spec/crop-fixtures.json',
            ).readAsStringSync(),
          )
          as Map<String, dynamic>;
  final expected = fixture['expected'] as Map<String, dynamic>;

  late LocalDb db;
  late FarmRepository repo;

  setUp(() {
    db = LocalDb.memory();
    repo = FarmRepository(
      db,
      clock: () => DateTime.parse('${fixture['today']}T12:00:00'),
    );
    db.transaction(() {
      for (final change in fixture['changes'] as List) {
        db.put(
          Entity(
            change['entity'] as String,
            (change['data'] as Map).cast<String, dynamic>(),
          ),
        );
      }
    });
  });

  tearDown(() => db.close());

  test('crop figures match the shared fixture', () {
    for (final MapEntry(key: id, value: want)
        in (expected['crops'] as Map<String, dynamic>).entries) {
      final crop = db.find('crop', id)!;
      final pond = db.find('pond', crop['pondId'] as String)!;
      final s = CropSummary.of(repo, crop, pond['areaM2'] as num);
      expect(
        {
          'doc': s.doc,
          'abwG': s.abwG,
          'countPerKg': s.countPerKg,
          'adg': s.adg,
          'survivalBp': s.survivalBp,
          'liveCount': s.liveCount,
          'biomassG': s.biomassG,
          'feedG': s.feedG,
          'harvestedG': s.harvestedG,
          'fcr': s.fcr,
          'costPaise': s.costPaise,
          'stockCostPaise': s.stockCostPaise,
          'stockCostNowPaise': s.stockCostNowPaise,
          'costIncomplete': s.costIncomplete,
          'revenuePaise': s.revenuePaise,
          'costPerKgPaise': s.costPerKgPaise,
          'expectedProfitPaise': s.expectedProfitPaise,
          'profitPaise': s.profitPaise,
          'roiPercent': s.roiPercent,
          'profitPerAcrePaise': s.profitPerAcrePaise,
          'finalSurvivalPercent': s.finalSurvivalPercent,
        },
        want,
        reason: id,
      );
    }
  });

  test('stock, dealer balance, alerts and missing entries match', () {
    final lines = [
      for (final l in repo.stock.lines)
        {
          'farmId': l.farmId,
          'productId': l.productId,
          'quantity': l.quantity,
          'valuePaise': l.valuePaise,
          'shortQuantity': l.shortQuantity,
        },
    ]..sort((a, b) => '${a['productId']}'.compareTo('${b['productId']}'));
    expect(lines, expected['stock']);
    expect({
      for (final MapEntry(:key, :value) in repo.stock.counts.entries)
        key: [value.difference, value.lossPaise],
    }, expected['stockCounts']);
    expect(
      [
        for (final (line, days) in lowStock(repo)) [line.productId, days],
      ]..sort((a, b) => '${a[0]}'.compareTo('${b[0]}')),
      expected['lowStock'],
    );

    for (final MapEntry(:key, :value)
        in (expected['dealerBalances'] as Map<String, dynamic>).entries) {
      expect(repo.dealerBalance(key), value);
    }
    for (final MapEntry(:key, :value)
        in (expected['buyerBalances'] as Map<String, dynamic>).entries) {
      expect(repo.buyerBalance(key), value);
    }

    expect([
      for (final a in waterAlerts(repo))
        {
          'pondId': a.pondId,
          'parameter': a.parameter,
          'breach': a.breach.name,
          'severity': a.severity.name,
          'value': a.value,
          'limit': a.limit,
          'date': a.date,
        },
    ], expected['alerts']);
    expect([
      for (final p in pondsMissingEntry(repo)) p['id'],
    ], expected['missingEntry']);
  });
}
