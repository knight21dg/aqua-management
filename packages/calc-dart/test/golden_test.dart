import 'dart:convert';
import 'dart:io';

import 'package:aquaflow_calc/aquaflow_calc.dart' as c;
import 'package:test/test.dart';

const _fns = <String, Function>{
  'abw': c.abw,
  'adg': c.adg,
  'biomassKg': c.biomassKg,
  'costPerKgFinal': c.costPerKgFinal,
  'costPerKgRunning': c.costPerKgRunning,
  'countPerKg': c.countPerKg,
  'dailyFeedKg': c.dailyFeedKg,
  'density': c.density,
  'doc': c.doc,
  'expectedProfit': c.expectedProfit,
  'fcrFinal': c.fcrFinal,
  'fcrRunning': c.fcrRunning,
  'liveCount': c.liveCount,
  'nextFeedG': c.nextFeedG,
  'profit': c.profit,
  'profitPerAcre': c.profitPerAcre,
  'revenue': c.revenue,
  'roiPercent': c.roiPercent,
  'survivalPercent': c.survivalPercent,
};

void main() {
  final spec =
      jsonDecode(File('../calc-spec/golden-vectors.json').readAsStringSync())
          as Map<String, dynamic>;

  test('spec and library share a formula version', () {
    expect(c.formulaVersion, spec['formulaVersion']);
  });

  for (final v in (spec['vectors'] as List).cast<Map<String, dynamic>>()) {
    test(v['name'] as String, () {
      final fn = _fns[v['fn']];
      expect(fn, isNotNull, reason: 'missing function ${v['fn']}');
      final result = Function.apply(fn!, (v['args'] as List).cast<Object>())
          as c.CalcResult;
      expect(result.value, v['value']);
      expect(result.reason, v['reason']);
    });
  }

  for (final a in (spec['allocations'] as List).cast<Map<String, dynamic>>()) {
    test('allocate: ${a['name']}', () {
      expect(c.allocate(a['total'] as int, (a['weights'] as List).cast<int>()),
          a['shares']);
    });
  }

  for (final f in (spec['fifo'] as List).cast<Map<String, dynamic>>()) {
    test('fifo: ${f['name']}', () {
      final result = c.fifo([
        for (final b in f['batches'] as List)
          ((b as List)[0] as int, b[1] as int),
      ], (f['uses'] as List).cast<int>());
      expect(result.costs, f['costs']);
      expect(result.short, f['short']);
      expect(result.leftQuantity, f['leftQuantity']);
      expect(result.leftValue, f['leftValue']);
    });
  }

  test('allocate always sums to the total', () {
    for (var total = 0; total <= 500; total++) {
      final shares = c.allocate(total, [7, 11, 13, 0])!;
      expect(shares.reduce((x, y) => x + y), total);
    }
  });
}
