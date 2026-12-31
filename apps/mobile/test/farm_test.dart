import 'dart:io';

import 'package:aquaflow/core/local_db.dart';
import 'package:aquaflow/core/store.dart';
import 'package:aquaflow/features/farm/data/demo.dart';
import 'package:aquaflow/features/farm/data/repository.dart';
import 'package:aquaflow/features/farm/data/sync_engine.dart';
import 'package:aquaflow/features/farm/domain/alerts.dart';
import 'package:aquaflow/features/farm/domain/summary.dart';
import 'package:aquaflow/features/farm/domain/visits.dart';
import 'package:aquaflow/features/farm/ui/format.dart';
import 'package:aquaflow/features/farm/ui/parties_screen.dart'
    show partyBalance;
import 'package:flutter_test/flutter_test.dart';

import 'fake_server.dart';

void main() {
  late FakeServer server;
  late FarmRepository repo;
  late SyncEngine engine;
  var expired = 0;

  setUp(() async {
    expired = 0;
    server = FakeServer()
      ..addCompany('Ravi Aqua')
      ..addPond('Pond 1', 4046.86);
    final store = MemoryStore();
    final api = server.client(store);
    await api.startSession('unused', server.refreshToken);
    repo = FarmRepository(
      LocalDb.memory(),
      clock: () => DateTime(2026, 11, 27, 9),
    );
    engine = SyncEngine(api, repo, onExpired: () => expired++);
    await engine.sync();
  });

  tearDown(() => repo.db.close());

  String startCrop() => repo.startCrop(
    repo.ponds.single['id'] as String,
    'vannamei',
    stockingDate: '2026-08-19',
    plCount: 100000,
  );

  const feed = NewRecord('feed', {'mealNo': 1, 'quantityG': 25000});

  test('a visit plan asks for its days and says what became of each', () {
    // The same cases are in packages/farm-ts/test/visits.test.ts.
    Map<String, dynamic> plan({
      String status = 'open',
      String? closedOn,
      List<String> done = const [],
    }) => {
      'startDate': '2026-12-30',
      'days': 5,
      'every': 2,
      'status': status,
      'closedOn': closedOn,
      'done': [
        for (final date in done) {'date': date, 'found': 'ok'},
      ],
    };
    String states(Map<String, dynamic> p, String today) =>
        visitDays(p, today).map((d) => d.state.name).join(' ');

    expect(visitDates('2026-12-30', 5, 2), [
      '2026-12-30',
      '2027-01-01',
      '2027-01-03',
    ]);
    expect(visitDates('2026-12-30', 1, 7), ['2026-12-30']);
    expect(states(plan(), '2026-12-30'), 'today planned planned');
    expect(
      states(plan(done: ['2027-01-01']), '2027-01-02'),
      'missed done planned',
    );
    expect(
      states(
        plan(status: 'solved', closedOn: '2027-01-01', done: ['2027-01-01']),
        '2027-01-05',
      ),
      'missed done',
    );
    expect(visitsOver(plan(), '2027-01-03'), isFalse);
    expect(visitsOver(plan(done: ['2027-01-03']), '2027-01-03'), isTrue);
    expect(visitsOver(plan(), '2027-01-04'), isTrue);
    expect(
      visitsOver(plan(status: 'solved', closedOn: '2027-01-04'), '2027-01-04'),
      isFalse,
    );
  });

  test('a sample weight that is hard to believe is noticed', () {
    // The same cases are in packages/farm-ts/test/sample.test.ts.
    for (final (count, grams, date, stocked, before, average, odd) in [
      (36, 1, '2026-12-29', '2026-10-31', '2026-12-20', 8.4, true),
      (50, 420, '2026-12-20', '2026-10-31', '2026-12-10', 5.6, false),
      (50, 400, '2026-12-20', null, '2026-12-19', 8.4, false),
      (50, 5600, '2026-12-20', null, '2026-12-10', 5.6, true),
      (36, 1, '2026-12-29', '2026-10-31', null, null, true),
      (100, 2, '2026-11-05', '2026-10-31', null, null, false),
      (100, 1250, '2026-11-05', '2026-10-31', null, null, false),
      (1, 420, '2026-12-20', null, null, null, true),
    ]) {
      final found = unlikelySample(
        count,
        grams,
        date,
        stockingDate: stocked,
        previous: before == null ? null : (date: before, averageG: average!),
      );
      expect(found != null, odd, reason: '$count = $grams g on $date');
      if (found != null) expect(found.previousG, average);
    }
  });

  test('a full 100-day crop entered offline matches the hand calculation', () {
    server.offline = true;
    final crop = startCrop();
    expect(CropSummary.of(repo, repo.db.find('crop', crop)!, 4046.86).doc, 100);

    // 100 days of 25 kg: 2,500 kg of feed.
    for (var day = 0; day < 100; day++) {
      repo.addRecords(crop, dateOf(DateTime(2026, 8, 19 + day, 12)), [feed]);
    }
    repo.addRecords(crop, '2026-11-13', [
      const NewRecord('sampling', {'count': 100, 'totalWeightG': 1600}),
    ]);
    repo.addRecords(crop, '2026-11-27', [
      const NewRecord('sampling', {'count': 100, 'totalWeightG': 2000}),
      const NewRecord('mortality', {'count': 20000}),
    ]);
    repo.addMoney(crop, 'expense', {
      'category': 'seed',
      'amountPaise': 4000000,
    });
    repo.addMoney(crop, 'expense', {
      'category': 'feed',
      'amountPaise': 22000000,
    });
    repo.addMoney(crop, 'expected_price', {
      'pricePerKgPaise': 30000,
      'deductionBp': 500,
    });

    var s = CropSummary.of(repo, repo.db.find('crop', crop)!, 4046.86);
    expect(s.abwG, 20); // 2000 g / 100
    expect(s.countPerKg, 50); // 1000 / 20
    expect(s.adg, 0.2857); // (20 - 16) / 14
    expect(s.survivalBp, 8000); // (100000 - 20000) / 100000
    expect(s.liveCount, 80000);
    expect(s.biomassG, 1600000); // 80000 x 20 g
    expect(s.feedG, 2500000);
    expect(s.fcr, 1.5625); // 2500 / 1600
    expect(s.costPaise, 26000000); // Rs 2,60,000
    expect(s.costPerKgPaise, 16250); // 260000 / 1600 kg
    // 1600 kg x Rs 300 less 5% = Rs 4,56,000; minus cost.
    expect(s.expectedProfitPaise, 19600000);

    // Final harvest: 1,500 kg at count 50 (75,000 pieces).
    repo.addHarvest(
      crop,
      '2026-11-27',
      weightG: 1500000,
      countPerKg: 50,
      isFinal: true,
      pricePerKgPaise: 30000,
      deductionsPaise: 500000,
    );
    s = CropSummary.of(repo, repo.db.find('crop', crop)!, 4046.86);
    expect(s.closed, isTrue);
    expect(s.revenuePaise, 44500000); // 1500 x 300 - 5000
    expect(s.profitPaise, 18500000);
    expect(s.costPerKgPaise, 17333); // 260000 / 1500
    expect(s.fcr, 1.6667);
    expect(s.finalSurvivalPercent, 75);
    expect(s.roiPercent, 71.1538);
    expect(s.profitPerAcrePaise, 18500000);
    expect(repo.activeCrop(repo.ponds.single['id'] as String), isNull);
  });

  test(
    'offline work is kept and sent in order when the network returns',
    () async {
      server.offline = true;
      final crop = startCrop();
      repo.addRecords(crop, repo.today, [feed]);
      await engine.sync();
      expect(engine.state.value, SyncState.offline);
      expect(repo.db.pendingCount, 2);

      server.offline = false;
      await engine.sync();
      expect(engine.state.value, SyncState.idle);
      expect(repo.db.pendingCount, 0);
      expect(
        [for (final op in server.ops) op['type']],
        ['crop.start', 'record.create'],
      );
      expect(repo.records(crop), hasLength(1));
    },
  );

  test('more entries than one request are sent in batches', () async {
    final crop = startCrop();
    for (var i = 0; i < 90; i++) {
      repo.addRecords(crop, repo.today, [
        const NewRecord('mortality', {'count': 1}),
      ]);
    }
    server.calls.clear();
    await engine.sync();
    expect(server.count('POST /sync/push'), 3);
    expect(server.ops, hasLength(91));
  });

  test('a rejected change is undone and listed, never dropped', () async {
    server.answers['crop.start'] = 'rejected:pond_has_active_crop';
    server.answers['record.create'] = 'rejected:unknown_crop';
    final crop = startCrop();
    repo.addRecords(crop, repo.today, [feed]);
    await engine.sync();
    expect(repo.db.find('crop', crop), isNull);
    expect(repo.records(crop), isEmpty);
    expect(repo.db.rejected().map((o) => o.reason), [
      'pond_has_active_crop',
      'unknown_crop',
    ]);
    expect(repo.attentionCount, 2);
    repo.dismissRejected(repo.db.rejected().first.opId);
    expect(repo.attentionCount, 1);
  });

  test('a delivery counts at once and costs nothing until priced', () async {
    final crop = startCrop();
    final farm = repo.farms.single['id'] as String;
    final product = repo.addProduct('Feed 2mm', 'feed', 'kg');
    repo.addDelivery(farm, repo.today, productId: product, quantity: 100000);
    repo.addRecords(crop, repo.today, [
      NewRecord('feed', {
        'mealNo': 1,
        'quantityG': 25000,
        'productId': product,
      }),
    ]);
    CropSummary summary() =>
        CropSummary.of(repo, repo.db.find('crop', crop)!, 4046.86);
    expect(repo.stock.lines.single.quantity, 75000);
    expect(summary().costIncomplete, isTrue);
    final delivery = repo.unpricedDeliveries.single;
    await engine.sync();
    expect(server.ops.where((o) => o['type'] == 'record.create'), hasLength(2));
    expect((server.ops[server.ops.length - 2]['data'] as Map)['money'], isNull);

    // A price someone else added first: ours is undone and listed.
    server.answers['money.price'] = 'rejected:already_priced';
    repo.priceDelivery(delivery['id'] as String, totalPaise: 1, credit: false);
    await engine.sync();
    expect(repo.unpricedDeliveries, hasLength(1));
    expect(repo.db.rejected().single.reason, 'already_priced');

    server.answers.remove('money.price');
    final dealer = repo.addDealer('Sri');
    repo.priceDelivery(
      delivery['id'] as String,
      totalPaise: 900000,
      credit: true,
      dealerId: dealer,
    );
    await engine.sync();
    expect(repo.unpricedDeliveries, isEmpty);
    expect(summary().costIncomplete, isFalse);
    expect(repo.stock.lines.single.valuePaise, 675000);
    expect(repo.dealerBalance(dealer), 900000);
    expect(server.ops.last['type'], 'money.price');
    expect((server.ops.last['data'] as Map)['recordId'], delivery['id']);
  });

  test('a rejected correction restores the old value', () async {
    final crop = startCrop();
    repo.addRecords(crop, repo.today, [feed]);
    await engine.sync();
    final old = repo.latest(crop, 'feed')!['id'] as String;

    server.answers['record.create'] = 'rejected:invalid';
    repo.addRecords(crop, repo.today, [
      NewRecord('feed', const {'mealNo': 1, 'quantityG': 1}, supersedes: old),
    ]);
    expect(repo.latest(crop, 'feed')!['id'], isNot(old));
    await engine.sync();
    expect(repo.latest(crop, 'feed')!['id'], old);
  });

  test('a fetched change does not hide work still waiting to be sent', () async {
    final crop = startCrop();
    await engine.sync();
    final server1 = {...repo.db.find('crop', crop)!};

    // The final harvest cannot be sent, while an older copy of the crop arrives.
    repo.addHarvest(
      crop,
      repo.today,
      weightG: 1000,
      countPerKg: 40,
      isFinal: true,
      pricePerKgPaise: 1,
      deductionsPaise: 0,
    );
    repo.db.transaction(() {
      repo.db.put(Entity('crop', server1));
      for (final op in repo.db.pending()) {
        op.after.forEach(repo.db.put);
      }
    });
    expect(repo.db.find('crop', crop)!['status'], 'closed');
  });

  test(
    'a rejected session is reported once and entries stay on the phone',
    () async {
      startCrop();
      server.revoked = true;
      server.expireAccessTokens();
      await engine.sync();
      expect(expired, 1);
      expect(repo.db.pendingCount, 1);
    },
  );

  test('the database file is encrypted', () {
    final folder = Directory.systemTemp.createTempSync('aquaflow');
    addTearDown(() => folder.deleteSync(recursive: true));
    final file = '${folder.path}/farm.db';
    final key = 'a1' * 32;

    final db = LocalDb.open(file, key);
    db.put(const Entity('farm', {'id': 'f', 'name': 'SecretFarmName'}));
    db.close();

    final bytes = String.fromCharCodes(File(file).readAsBytesSync());
    expect(bytes, isNot(contains('SQLite format 3')));
    expect(bytes, isNot(contains('SecretFarmName')));

    expect(() => LocalDb.open(file, 'b2' * 32), throwsA(anything));
    final again = LocalDb.open(file, key);
    expect(again.find('farm', 'f')!['name'], 'SecretFarmName');
    again.close();
  });

  test(
    'the demo farm has six ponds at different stages and a finished crop',
    () {
      final demo = FarmRepository(LocalDb.memory());
      addTearDown(demo.db.close);
      loadDemoFarm(demo);
      expect(demo.ponds, hasLength(6));
      // Ponds stay in the order made, even if the clock has not moved on.
      expect(
        [for (final p in demo.ponds) p['name']],
        [for (var i = 1; i <= 6; i++) 'Pond $i'],
      );
      final crops = [
        for (final p in demo.ponds) ...demo.cropsOf(p['id'] as String),
      ];
      expect(crops.where((c) => c['status'] == 'stocked'), hasLength(4));
      final done = crops.singleWhere((c) => c['status'] == 'closed');
      expect(CropSummary.of(demo, done, 4000).profitPaise, isNotNull);
      // Every kilogram fed in the demo was bought.
      expect(demo.stock.lines.every((l) => l.shortQuantity == 0), isTrue);
      expect(demo.dealerBalance(demo.dealers.single['id'] as String), 17000000);
    },
  );

  group('stock', () {
    late String crop;
    late String farm;
    late String feedProduct;
    late String dealer;

    setUp(() {
      server.offline = true;
      crop = startCrop();
      farm = repo.farms.single['id'] as String;
      feedProduct = repo.addProduct('Feed 2mm', 'feed', 'kg');
      dealer = repo.addDealer('Sri Dealer');
    });

    void buy(String date, int kg, int rupees, {bool credit = true}) =>
        repo.addPurchase(
          farm,
          date,
          productId: feedProduct,
          quantity: kg * 1000,
          totalPaise: rupees * 100,
          credit: credit,
          dealerId: credit ? dealer : null,
        );

    void use(String date, int kg, {int meal = 1}) =>
        repo.addRecords(crop, date, [
          NewRecord('feed', {
            'mealNo': meal,
            'quantityG': kg * 1000,
            'productId': feedProduct,
          }),
        ]);

    CropSummary summary() =>
        CropSummary.of(repo, repo.db.find('crop', crop)!, 4046.86);

    test('cost reaches the pond when stock is used, oldest purchase first', () {
      buy('2026-11-01', 100, 9000);
      buy('2026-11-10', 50, 5000, credit: false);
      // Buying is not a pond cost.
      expect(summary().costPaise, 0);

      use('2026-11-20', 80);
      use('2026-11-21', 40);
      // 80 kg at Rs 90, then 20 kg at Rs 90 and 20 kg at Rs 100.
      expect(summary().costPaise, 720000 + 180000 + 200000);
      expect(summary().stockCostPaise, 1100000);
      expect(summary().costIncomplete, isFalse);
      final line = repo.stock.lines.single;
      expect((line.quantity, line.valuePaise), (30000, 300000));
      // Only the credit purchase is owed.
      expect(repo.dealerBalance(dealer), 900000);
      repo.payDealer(dealer, 1000000);
      expect(repo.dealerBalance(dealer), -100000);
      expect(repo.dealerEntries(dealer), hasLength(2));
    });

    test('a bill entered late corrects the cost', () {
      use('2026-11-20', 30);
      expect(summary().costIncomplete, isTrue);
      expect(summary().costPaise, 0);
      expect(repo.stock.lines.single.shortQuantity, 30000);

      buy('2026-11-25', 30, 3000);
      expect(summary().costIncomplete, isFalse);
      expect(summary().costPaise, 300000);
    });

    test('removing a purchase removes its price and its debt', () {
      buy('2026-11-01', 100, 9000);
      use('2026-11-20', 10);
      expect(repo.boughtIntoStock(farm, 'feed'), isTrue);
      expect(repo.boughtIntoStock(farm, 'diesel'), isFalse);
      expect(repo.boughtIntoStock(farm, 'labour'), isFalse);

      final receipt = repo.db.list('record', type: 'receipt').single;
      repo.voidEntry('record', receipt['id'] as String);
      expect(repo.dealerBalance(dealer), 0);
      expect(summary().costPaise, 0);
      expect(summary().costIncomplete, isTrue);
      expect(repo.boughtIntoStock(farm, 'feed'), isFalse);
    });

    test(
      'removing a final harvest opens the crop, until a newer one starts',
      () {
        repo.addHarvest(
          crop,
          repo.today,
          weightG: 1000000,
          countPerKg: 40,
          isFinal: true,
          pricePerKgPaise: 30000,
          deductionsPaise: 0,
        );
        Map<String, dynamic> row() => repo.db.find('crop', crop)!;
        expect(repo.canReopen(row()), isTrue);

        repo.voidEntry('record', repo.finalHarvest(crop)!['id'] as String);
        expect(row()['status'], 'stocked');
        expect(summary().revenuePaise, 0);

        repo.addHarvest(
          crop,
          repo.today,
          weightG: 1000000,
          countPerKg: 40,
          isFinal: true,
          pricePerKgPaise: 30000,
          deductionsPaise: 0,
        );
        repo.startCrop(row()['pondId'] as String, 'vannamei');
        expect(repo.canReopen(row()), isFalse);
      },
    );

    test('a closed crop can be reopened as it stood, until a newer one', () {
      Map<String, dynamic> row() => repo.db.find('crop', crop)!;
      repo.closeCrop(crop);
      expect(repo.canReopen(row()), isTrue);
      expect(repo.canUndoHarvest(row()), isFalse);

      repo.reopenCrop(crop);
      expect(row()['status'], 'stocked');
      expect(repo.db.pending().last.type, 'crop.reopen');

      repo.closeCrop(crop);
      repo.startCrop(row()['pondId'] as String, 'vannamei');
      expect(repo.canReopen(row()), isFalse);
    });

    test('a server alert can be acknowledged, offline too', () {
      repo.db.put(
        Entity('alert', {
          'id': 'a1',
          'pondId': 'p1',
          'parameter': 'doMgL',
          'breach': 'low',
          'clearedAt': null,
          'ackedAt': null,
        }),
      );
      expect(repo.openAlert('p1', 'ph', 'low'), isNull);
      expect(repo.openAlert('p1', 'doMgL', 'low')!['id'], 'a1');

      repo.acknowledgeAlert('a1');
      expect(repo.openAlert('p1', 'doMgL', 'low')!['ackedAt'], isNotNull);
      expect(repo.db.pending().last.type, 'alert.ack');
      expect(repo.db.pending().last.data, {'id': 'a1'});
    });

    test('a party starts with its opening balance and can be hidden', () {
      final id = repo.addParty(
        'dealer',
        'Lakshmi Feeds',
        mobile: '+919000000003',
        openingBalancePaise: 500000,
      );
      // A dealer is also a dealer row, which purchases point at.
      expect(repo.dealers.any((d) => d['id'] == id), isTrue);
      expect(repo.dealerBalance(id), 500000);
      expect(repo.db.pending().last.type, 'party.create');

      repo.payDealer(id, 200000);
      expect(repo.dealerBalance(id), 300000);

      repo.updateParty(id, {'village': 'Bhimavaram', 'mobile': null});
      expect(
        repo.parties.firstWhere((p) => p['id'] == id)['village'],
        'Bhimavaram',
      );
      expect(repo.db.pending().last.type, 'party.update');
      expect(repo.db.find('dealer', id)!['mobile'], isNull);

      repo.setPartyHidden(id, true);
      expect(repo.openDealers.any((d) => d['id'] == id), isFalse);
      expect(repo.dealerBalance(id), 300000);
      repo.setPartyHidden(id, false);
      expect(repo.openDealers.any((d) => d['id'] == id), isTrue);

      final buyer = repo.addParty(
        'buyer',
        'Sample buyer',
        openingBalancePaise: -250000,
      );
      expect(repo.dealers.any((d) => d['id'] == buyer), isFalse);
      expect(
        partyBalance(repo, repo.parties.firstWhere((p) => p['id'] == buyer)),
        -250000,
      );
    });

    test('a closed crop keeps its stock cost until it is updated', () {
      buy('2026-11-01', 100, 9000);
      use('2026-11-20', 10);
      repo.closeCrop(crop);
      // As the server sends it back: the cost at the moment of closing.
      final record = repo.records(crop, type: 'feed').single['id'] as String;
      repo.db.put(
        Entity('crop', {
          ...repo.db.find('crop', crop)!,
          'frozenStock': {
            record: [80000, 0],
          },
        }),
      );
      repo.changed();
      expect(summary().costPaise, 80000);
      expect(summary().stockCostNowPaise, 90000);

      repo.recost(crop);
      expect(summary().costPaise, 90000);
      expect(summary().stockCostNowPaise, isNull);
      expect(repo.db.pending().last.type, 'crop.recost');
    });

    test('each farm uses its own store', () {
      repo.addFarm('Second');
      final other =
          repo.farms.firstWhere((f) => f['name'] == 'Second')['id'] as String;
      repo.addPurchase(
        other,
        '2026-11-01',
        productId: feedProduct,
        quantity: 100000,
        totalPaise: 900000,
        credit: false,
      );
      use('2026-11-20', 10);
      expect(summary().costIncomplete, isTrue);
      expect(repo.stock.lines, hasLength(2));
    });

    test('the latest withdrawal period decides when harvest is free', () {
      final medicine = repo.addProduct('Medicine', 'medicine', 'litre');
      expect(repo.withdrawalEnds(crop), isNull);
      for (final (date, days) in [
        ('2026-11-20', 14),
        ('2026-11-25', 3),
        ('2026-11-26', 0),
      ]) {
        repo.addRecords(crop, date, [
          NewRecord('treatment', {
            'productId': medicine,
            'quantity': 500,
            'withdrawalDays': days,
          }),
        ]);
      }
      expect(repo.withdrawalEnds(crop), '2026-12-04');
    });
  });

  test('a change of access starts the phone again from nothing', () async {
    server.allow(['farm.view', 'money.view']);
    await engine.sync();
    expect(repo.ponds, hasLength(1));
    expect(repo.can('money.view'), isTrue);

    // The server now sends less, and says the access changed.
    server.changes.clear();
    server.allow(['farm.view']);
    server.addPond('Pond 9', 1000);
    await engine.sync();
    expect(repo.ponds.map((p) => p['name']), ['Pond 9']);
    expect(repo.can('money.view'), isFalse);
  });

  group('water limits and reminders', () {
    late String crop;
    late String farm;
    var hour = 9;

    setUp(() {
      server.offline = true;
      hour = 9;
      repo = FarmRepository(repo.db, clock: () => DateTime(2026, 11, 27, hour));
      crop = startCrop();
      farm = repo.farms.single['id'] as String;
    });

    void water(String date, String session, Map<String, Object> values) =>
        repo.addRecords(crop, date, [
          NewRecord('water', {'session': session, ...values}),
        ]);

    List<(String, Breach, Severity)> alerts() => [
      for (final a in waterAlerts(repo)) (a.parameter, a.breach, a.severity),
    ];

    test('each value is judged by its limits, worst first', () {
      water(repo.today, 'morning', {
        'doMgL': 2.9,
        'ph': 8.6,
        'tempC': 25.9,
        'salinityPpt': 55,
        'transparencyCm': 30,
      });
      expect(alerts(), [
        ('doMgL', Breach.low, Severity.critical),
        ('ph', Breach.high, Severity.warning),
        ('tempC', Breach.low, Severity.warning),
        // Salinity has no limit until the farm sets one.
      ]);
    });

    test('values on a limit are within range', () {
      water(repo.today, 'morning', {'doMgL': 4, 'ph': 7.5, 'tempC': 32});
      expect(alerts(), isEmpty);
    });

    test('a newer reading clears an alert; old readings raise none', () {
      water('2026-11-25', 'morning', {'doMgL': 1});
      expect(alerts(), isEmpty);
      water('2026-11-26', 'morning', {'doMgL': 3.5});
      expect(alerts(), [('doMgL', Breach.low, Severity.warning)]);
      water(repo.today, 'morning', {'doMgL': 4.5});
      expect(alerts(), isEmpty);
    });

    test('pH must not swing too far within a day', () {
      water(repo.today, 'morning', {'ph': 7.6});
      water(repo.today, 'evening', {'ph': 8.1});
      expect(alerts(), isEmpty); // exactly 0.5
      water(repo.today, 'other', {'ph': 8.4});
      expect(alerts(), isEmpty); // only morning against evening
      water('2026-11-26', 'morning', {'ph': 7.6});
      water('2026-11-26', 'evening', {'ph': 8.2});
      expect(alerts(), [('ph', Breach.swing, Severity.warning)]);
    });

    test("the farm's own limits replace the defaults", () {
      water(repo.today, 'morning', {'doMgL': 3.5, 'salinityPpt': 25});
      repo.saveSettings(farm, limits: {'salinityMax': 20});
      expect(alerts(), [('salinityPpt', Breach.high, Severity.warning)]);
      expect(repo.reminderTimeOf(farm), isNull);
      expect(nextReminder(repo, farm), isNull);
    });

    test('the reminder is today until the time passes or all is recorded', () {
      expect(repo.reminderTimeOf(farm), '18:00');
      final due = nextReminder(repo, farm)!;
      expect(due.$1, DateTime(2026, 11, 27, 18));
      expect(due.$2, ['Pond 1']);
      expect(pondsMissingEntry(repo), hasLength(1));

      hour = 19;
      expect(nextReminder(repo, farm)!.$1, DateTime(2026, 11, 28, 18));

      hour = 9;
      // A sampling is not the daily entry; a feed is.
      repo.addRecords(crop, repo.today, [
        const NewRecord('sampling', {'count': 1, 'totalWeightG': 1}),
      ]);
      expect(pondsMissingEntry(repo), hasLength(1));
      repo.addRecords(crop, repo.today, [feed]);
      expect(pondsMissingEntry(repo), isEmpty);
      expect(nextReminder(repo, farm)!.$1, DateTime(2026, 11, 28, 18));

      repo.closeCrop(crop);
      expect(nextReminder(repo, farm), isNull);
    });
  });

  test('numbers typed and shown', () {
    expect(parseScaled('25,5', 1000), 25500);
    expect(parseScaled('0', 1000), isNull);
    expect(parseScaled('0', 100, allowZero: true), 0);
    expect(parseScaled('-1', 100), isNull);
    expect(parseScaled('1e20', 100), isNull);
    expect(rupees(123456700), '₹12,34,567');
    expect(rupees(99900), '₹999');
    expect(rupees(-150000), '−₹1,500');
    expect(number(25), '25');
    expect(number(20.50), '20.5');
  });
}
