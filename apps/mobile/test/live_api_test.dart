import 'dart:io';
import 'dart:math';

import 'package:aquaflow/core/api_client.dart';
import 'package:aquaflow/core/local_db.dart';
import 'package:aquaflow/features/farm/data/repository.dart';
import 'package:aquaflow/features/farm/data/sync_engine.dart';
import 'package:aquaflow/features/farm/data/workspace.dart';
import 'package:aquaflow/core/store.dart';
import 'package:aquaflow/features/auth/data/session_controller.dart';
import 'package:aquaflow/features/auth/domain/session_state.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:uuid/uuid.dart';

/// Runs the app's session code against a real development API. Skipped unless
/// both are given:
///   flutter test test/live_api_test.dart
///     --dart-define=LIVE_API_URL=http://127.0.0.1:3100/api/v1
///     --dart-define=LIVE_API_LOG=path to the API's console output
const _url = String.fromEnvironment('LIVE_API_URL');
const _log = String.fromEnvironment('LIVE_API_LOG');

Future<String> _codeFor(String mobile) async {
  final pattern = RegExp(
    'number ending ${mobile.substring(mobile.length - 4)}: (\\d{6})',
  );
  for (var i = 0; i < 50; i++) {
    final matches = pattern.allMatches(await File(_log).readAsString());
    if (matches.isNotEmpty) return matches.last.group(1)!;
    await Future<void>.delayed(const Duration(milliseconds: 100));
  }
  throw StateError('No code in the API log');
}

void main() {
  test(
    'sign in, create a farm, restart, refresh and sign out',
    () async {
      final store = MemoryStore();
      final databases = <String, LocalDb>{};
      ProviderContainer app() {
        final container = ProviderContainer(
          overrides: [
            storeProvider.overrideWithValue(store),
            dbOpenerProvider.overrideWithValue(
              (name) async => databases.putIfAbsent(name, LocalDb.memory),
            ),
            apiProvider.overrideWithValue(ApiClient.forUrl(_url, store)),
          ],
        );
        addTearDown(container.dispose);
        container.listen(sessionProvider, (_, _) {});
        return container;
      }

      Future<T> reach<T extends SessionState>(ProviderContainer c) async {
        for (var i = 0; i < 100; i++) {
          final state = c.read(sessionProvider);
          if (state is T) return state;
          await Future<void>.delayed(const Duration(milliseconds: 100));
        }
        throw StateError('Stayed at ${c.read(sessionProvider)}');
      }

      final first = app();
      await reach<SignedOut>(first);
      final controller = first.read(sessionProvider.notifier);
      final mobile = '9${100000000 + Random().nextInt(899999999)}';

      await controller.sendCode(mobile);
      final code = await _codeFor(mobile);
      await expectLater(
        controller.verify(mobile, code == '000000' ? '111111' : '000000'),
        throwsA(
          isA<ApiError>()
              .having((e) => e.code, 'code', 'OTP_INVALID')
              .having((e) => e.message('te'), 'Telugu message', isNotEmpty),
        ),
      );
      await controller.verify(mobile, code);
      await reach<NeedsCompany>(first);

      final body = {
        'companyName': 'Live Test Aqua',
        'farmName': 'Main farm',
        'species': 'black_tiger',
        'language': 'te',
        'ponds': [
          {'areaM2': 4046.86},
          {'areaM2': 101.17},
        ],
      };
      final key = const Uuid().v4();
      await controller.createCompany(body, key);
      final ready = await reach<Ready>(first);
      expect(ready.offline, isFalse);

      // Phone A: fetch the ponds, then a day's work through the sync engine.
      Future<Workspace> workspace(ProviderContainer c) async {
        c.listen(workspaceProvider, (_, _) {});
        final ws = await c.read(workspaceProvider.future);
        await ws.sync!.sync();
        expect(ws.sync!.state.value, SyncState.idle);
        return ws;
      }

      final a = await workspace(first);
      expect(a.repo.ponds.map((p) => (p['name'], p['areaM2'])), [
        ('Pond 1', 4046.86),
        ('Pond 2', 101.17),
      ]);
      final pondId = a.repo.ponds.first['id'] as String;
      final crop = a.repo.startCrop(
        pondId,
        'vannamei',
        stockingDate: a.repo.today,
        plCount: 100000,
      );
      a.repo.addRecords(crop, a.repo.today, [
        const NewRecord('feed', {'mealNo': 1, 'quantityG': 25000}),
        const NewRecord('check_tray', {'mealNo': 1, 'result': 'empty'}),
        const NewRecord('water', {'session': 'morning', 'doMgL': 4.5}),
        const NewRecord('mortality', {'count': 10}),
        const NewRecord('sampling', {'count': 100, 'totalWeightG': 1250}),
        const NewRecord('survival', {'survivalBp': 8000}),
      ]);
      a.repo.addMoney(crop, 'expense', {
        'category': 'feed',
        'amountPaise': 500000,
      });
      a.repo.addMoney(crop, 'expected_price', {
        'pricePerKgPaise': 30000,
        'deductionBp': 500,
      });
      a.repo.addHarvest(
        crop,
        a.repo.today,
        weightG: 1000000,
        countPerKg: 80,
        isFinal: false,
        pricePerKgPaise: 30000,
        deductionsPaise: 0,
      );
      await a.sync!.sync();
      expect(a.repo.db.rejected().map((o) => o.reason), isEmpty);
      expect(a.repo.db.pendingCount, 0);
      expect(a.repo.held, isEmpty);

      // Phone B, same user: an empty database receives the same data.
      // A repeat of the same request makes no second company.
      await controller.createCompany(body, key);
      expect((await reach<Ready>(first)).companies, hasLength(1));

      // A restart uses the stored refresh token, which the server rotates.
      final before = store.values['refresh_token'];
      databases.clear(); // A second phone starts with an empty database.
      final second = app();
      expect((await reach<Ready>(second)).company.name, 'Live Test Aqua');
      expect(store.values['refresh_token'], isNot(before));

      final copy = await workspace(second);
      expect(copy.repo.activeCrop(pondId)!['id'], crop);
      expect(copy.repo.records(crop), hasLength(7));
      expect(copy.repo.money(crop), hasLength(3));

      // Stock, a credit purchase and a payment travel both ways.
      final farmId = copy.repo.farms.single['id'] as String;
      final product = copy.repo.addProduct('Mineral', 'mineral', 'kg');
      final dealer = copy.repo.addDealer('Sri', mobile: '+919000000009');
      copy.repo.addPurchase(
        farmId,
        copy.repo.today,
        productId: product,
        quantity: 10000,
        totalPaise: 100000,
        credit: true,
        dealerId: dealer,
        batchNo: 'B1',
        expiryDate: '2027-01-31',
      );
      copy.repo.addRecords(crop, copy.repo.today, [
        NewRecord('treatment', {
          'productId': product,
          'quantity': 2500,
          'withdrawalDays': 3,
        }),
        NewRecord('issue', {'productId': product, 'quantity': 500}),
      ]);
      copy.repo.payDealer(dealer, 40000);
      copy.repo.saveSettings(
        farmId,
        reminderTime: '17:30',
        limits: {'doMin': 4.5, 'phSwing': 0.4},
      );
      await copy.sync!.sync();
      expect(copy.repo.db.rejected().map((o) => o.reason), isEmpty);
      expect(copy.repo.db.pendingCount, 0);
      await a.sync!.sync();
      expect(a.repo.dealerBalance(dealer), 60000);
      final line = a.repo.stock.lines.single;
      expect((line.quantity, line.valuePaise), (7000, 70000));
      expect(a.repo.reminderTimeOf(farmId), '17:30');
      expect(a.repo.limitsOf(farmId), {'doMin': 4.5, 'phSwing': 0.4});

      // The same meal typed on both phones is held, not counted twice.
      copy.repo.addRecords(crop, copy.repo.today, [
        NewRecord('mortality', const {'count': 1}),
      ]);
      copy.repo.db.delete(
        'record',
        copy.repo.latest(crop, 'feed')!['id'] as String,
      );
      copy.repo.addRecords(crop, copy.repo.today, [
        const NewRecord('feed', {'mealNo': 1, 'quantityG': 26000}),
      ]);
      await copy.sync!.sync();
      expect(copy.repo.held.single.$2['reviewReason'], 'duplicate');
      expect(copy.repo.records(crop, type: 'feed'), isEmpty);
      copy.repo.acceptEntry('record', copy.repo.held.single.$2['id'] as String);
      await copy.sync!.sync();
      expect(
        copy.repo
            .records(crop, type: 'feed')
            .map((r) => (r['data'] as Map)['quantityG']),
        [26000],
      );

      await second.read(sessionProvider.notifier).logout();
      await reach<SignedOut>(second);
      expect(store.values.keys, isNot(contains('refresh_token')));
    },
    skip: _url.isEmpty || _log.isEmpty ? 'needs a running API' : false,
    timeout: const Timeout(Duration(minutes: 2)),
  );
}
