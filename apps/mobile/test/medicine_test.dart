import 'dart:convert';
import 'dart:io';

import 'package:aquaflow/core/local_db.dart';
import 'package:aquaflow/features/farm/data/repository.dart';
import 'package:aquaflow/features/farm/domain/medicine.dart';
import 'package:flutter_test/flutter_test.dart';

/// The same file is run by packages/farm-ts/test/medicine.test.ts.
void main() {
  final spec =
      jsonDecode(
            File(
              '../../packages/calc-spec/banned-medicines.json',
            ).readAsStringSync(),
          )
          as Map<String, dynamic>;

  test('the list is the one in the shared file', () {
    expect(
      [
        for (final b in banned.entries) [b.key, b.value],
      ],
      [
        for (final b in spec['banned'] as List) [b['name'], b['terms']],
      ],
    );
  });

  test('banned names are recognised, and allowed ones are not', () {
    for (final [text, want] in (spec['cases'] as List).cast<List>()) {
      expect(bannedIn(text as String), want, reason: text);
    }
  });

  test('residue risk follows the doses and the last antibiotic report', () {
    for (final wanted in (spec['residue'] as List).cast<Map>()) {
      final db = LocalDb.memory();
      final repo = FarmRepository(db);
      db.transaction(() {
        for (final p in (spec['products'] as List).cast<Map>()) {
          db.put(Entity('product', p.cast<String, dynamic>()));
        }
        for (final (i, r) in (wanted['records'] as List).cast<Map>().indexed) {
          db.put(
            Entity('record', {
              ...r.cast<String, dynamic>(),
              'id': 'r$i',
              'cropId': 'c',
              'occurredAt': '${r['localDate']}T0$i:00:00.000Z',
              'status': 'active',
            }),
          );
        }
      });
      final risk = residueRisk(repo, 'c');
      expect(
        risk == null ? null : {'banned': risk.banned, 'found': risk.found},
        wanted['expected'],
        reason: '${wanted['name']}',
      );
      db.close();
    }
  });
}
