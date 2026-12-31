import 'dart:convert';

import 'package:aquaflow_calc/aquaflow_calc.dart' as calc;
import 'package:flutter/foundation.dart';
import 'package:uuid/uuid.dart';

import '../../../core/local_db.dart';
import '../domain/alerts.dart';
import '../domain/stock.dart';

String newId() => const Uuid().v7();

/// A calendar date in the phone's time zone, YYYY-MM-DD.
String dateOf(DateTime time) => time.toIso8601String().substring(0, 10);

/// One daily fact to save. [supersedes] makes it a correction.
class NewRecord {
  const NewRecord(this.type, this.data, {this.supersedes});

  final String type;
  final Map<String, dynamic> data;
  final String? supersedes;
}

/// Every change the user makes. Each one writes the local copy and queues the
/// matching operation in one transaction, so it works without network.
class FarmRepository {
  FarmRepository(
    this.db, {
    DateTime Function()? clock,
    this.owner = true,
    this.userId,
  }) : now = clock ?? DateTime.now;

  /// The signed-in person; null in the demo.
  final String? userId;

  /// Used until the server has said what this person may do.
  final bool owner;

  /// False once the server has said this company has the shrimp farm pack off.
  bool get farmPack => db.meta('farm_pack') != 'off';

  /// What the person may do, as the server last said. Only for choosing what to
  /// show: the server checks every change again.
  bool can(String permission) {
    final saved = db.meta('access');
    if (saved == null) return owner;
    return ((jsonDecode(saved) as Map)['permissions'] as List).contains(
      permission,
    );
  }

  final LocalDb db;
  final DateTime Function() now;

  /// Rises after every change, local or from the server.
  final revision = ValueNotifier<int>(0);

  String get today => dateOf(now());

  DateTime _lastStamp = DateTime.utc(0);

  /// The time now, in milliseconds, and always later than the one before, so
  /// that things made in quick succession keep their order.
  String _stamp() {
    final ms = now().toUtc().millisecondsSinceEpoch;
    var time = DateTime.fromMillisecondsSinceEpoch(ms, isUtc: true);
    if (!time.isAfter(_lastStamp)) {
      time = _lastStamp.add(const Duration(milliseconds: 1));
    }
    _lastStamp = time;
    return time.toIso8601String();
  }

  void changed() => revision.value++;

  void _apply(String type, Map<String, dynamic> data, List<Entity> after) {
    db.enqueue(
      PendingOp(newId(), type, data, [
        for (final e in after) (e.kind, e.id, db.find(e.kind, e.id)),
      ], after),
    );
    for (final entity in after) {
      db.put(entity);
    }
  }

  void _commit(void Function() work) {
    db.transaction(work);
    changed();
  }

  void addFarm(String name, {String? place}) {
    final data = {'id': newId(), 'name': name, 'place': ?place};
    _commit(() => _apply('farm.create', data, [Entity('farm', data)]));
  }

  void addPond(
    String farmId,
    String name,
    double areaM2, {
    double? depthM,
    String? pondType,
    int? aeratorCount,
  }) {
    final data = {
      'id': newId(),
      'farmId': farmId,
      'name': name,
      'areaM2': areaM2,
      'depthM': ?depthM,
      'pondType': ?pondType,
      'aeratorCount': ?aeratorCount,
    };
    _commit(
      () => _apply('pond.create', data, [
        Entity('pond', {...data, 'createdAt': _stamp()}),
      ]),
    );
  }

  /// Without stocking details the crop is in preparation.
  String startCrop(
    String pondId,
    String species, {
    String? stockingDate,
    int? plCount,
    String? hatchery,
  }) {
    final id = newId();
    final stocked = stockingDate != null && plCount != null;
    final startDate = stockingDate ?? today;
    _commit(
      () => _apply(
        'crop.start',
        {
          'id': id,
          'pondId': pondId,
          'species': species,
          'startDate': startDate,
          if (stocked)
            'stocking': {
              'date': stockingDate,
              'plCount': plCount,
              'hatchery': ?hatchery,
            },
        },
        [
          Entity('crop', {
            'id': id,
            'pondId': pondId,
            'species': species,
            'status': stocked ? 'stocked' : 'preparation',
            'startDate': startDate,
            'stockingDate': stocked ? stockingDate : null,
            'plCount': stocked ? plCount : null,
            'hatchery': hatchery,
          }),
        ],
      ),
    );
    return id;
  }

  void stockCrop(String cropId, String date, int plCount, {String? hatchery}) {
    final crop = db.find('crop', cropId)!;
    _commit(
      () => _apply(
        'crop.stock',
        {
          'cropId': cropId,
          'date': date,
          'plCount': plCount,
          'hatchery': ?hatchery,
        },
        [
          Entity('crop', {
            ...crop,
            'status': 'stocked',
            'stockingDate': date,
            'plCount': plCount,
            'hatchery': hatchery,
          }),
        ],
      ),
    );
  }

  void closeCrop(String cropId) {
    final crop = db.find('crop', cropId)!;
    _commit(
      () => _apply(
        'crop.close',
        {'cropId': cropId},
        [
          Entity('crop', {...crop, 'status': 'closed'}),
        ],
      ),
    );
  }

  /// Saves several facts together, for example one quick entry.
  void addRecords(String cropId, String date, List<NewRecord> records) {
    _commit(() {
      for (final r in records) {
        _addRecord(cropId, date, r);
      }
    });
  }

  Map<String, dynamic> _addRecord(String cropId, String date, NewRecord r) {
    final data = {
      'id': newId(),
      'cropId': cropId,
      'type': r.type,
      'localDate': date,
      'occurredAt': _stamp(),
      'supersedesId': ?r.supersedes,
      'data': r.data,
    };
    final old = r.supersedes == null ? null : db.find('record', r.supersedes!);
    _apply('record.create', data, [
      if (old != null) Entity('record', {...old, 'status': 'superseded'}),
      Entity('record', {...data, 'status': 'active'}),
    ]);
    return data;
  }

  String addProduct(
    String name,
    String type,
    String unit, {
    String? ingredients,
  }) {
    final data = {
      'id': newId(),
      'name': name,
      'type': type,
      'unit': unit,
      'ingredients': ?ingredients,
    };
    _commit(() => _apply('product.create', data, [Entity('product', data)]));
    return data['id']!;
  }

  String addDealer(String name, {String? mobile}) {
    final data = {'id': newId(), 'name': name, 'mobile': ?mobile};
    _commit(() => _apply('dealer.create', data, [Entity('dealer', data)]));
    return data['id']!;
  }

  static const partyKinds = [
    'farmer',
    'dealer',
    'supplier',
    'buyer',
    'lab',
    'technician',
    'other',
  ];

  /// Dealers and suppliers are also kept as dealers, which purchases and payments point at.
  static bool _hasLedger(String kind) => kind == 'dealer' || kind == 'supplier';

  /// Anyone the company trades with. An opening balance above zero is owed by the company; below zero, to it.
  /// It is set here and cannot be changed afterwards.
  String addParty(
    String kind,
    String name, {
    String? mobile,
    String? village,
    String? gstin,
    int openingBalancePaise = 0,
    int? creditLimitPaise,
  }) {
    final id = newId();
    final data = {
      'id': id,
      'kind': kind,
      'name': name,
      'mobile': ?mobile,
      'village': ?village,
      'gstin': ?gstin,
      if (openingBalancePaise != 0) 'openingBalancePaise': openingBalancePaise,
      'creditLimitPaise': ?creditLimitPaise,
    };
    _commit(
      () => _apply('party.create', data, [
        Entity('party', {
          ...data,
          'openingBalancePaise': openingBalancePaise,
          'hidden': false,
        }),
        if (_hasLedger(kind))
          Entity('dealer', {
            'id': id,
            'name': name,
            'mobile': mobile,
            'hidden': false,
          }),
      ]),
    );
    return id;
  }

  /// A field in [changes] is set; a null value clears it. Fields left out stay as they are.
  void updateParty(String id, Map<String, dynamic> changes) {
    final party = db.find('party', id)!;
    final dealer = db.find('dealer', id);
    _commit(
      () => _apply(
        'party.update',
        {'id': id, ...changes},
        [
          Entity('party', {...party, ...changes}),
          if (dealer != null)
            Entity('dealer', {
              ...dealer,
              for (final k in const ['name', 'mobile'])
                if (changes.containsKey(k)) k: changes[k],
            }),
        ],
      ),
    );
  }

  void setPartyHidden(String id, bool hidden) {
    final party = db.find('party', id)!;
    final dealer = db.find('dealer', id);
    _commit(
      () => _apply(
        hidden ? 'party.hide' : 'party.show',
        {'id': id},
        [
          Entity('party', {...party, 'hidden': hidden}),
          if (dealer != null) Entity('dealer', {...dealer, 'hidden': hidden}),
        ],
      ),
    );
  }

  /// The server's open alert for what a reading shows, once it has raised one.
  Map<String, dynamic>? openAlert(
    String pondId,
    String parameter,
    String breach,
  ) => db
      .list('alert')
      .where(
        (a) =>
            a['clearedAt'] == null &&
            a['pondId'] == pondId &&
            a['parameter'] == parameter &&
            a['breach'] == breach,
      )
      .firstOrNull;

  /// "I have seen this"; sent with the other changes.
  void acknowledgeAlert(String id) {
    final alert = db.find('alert', id)!;
    _commit(
      () => _apply(
        'alert.ack',
        {'id': id},
        [
          Entity('alert', {...alert, 'ackedAt': _stamp()}),
        ],
      ),
    );
  }

  /// Pond visits, latest start first. Only what the server gave this person.
  List<Map<String, dynamic>> get visits => db.list('visit', newest: true);

  /// In the demo nobody is signed in, so a stand-in id is used.
  static const _demoPerson = 'demo-person';

  bool isMe(String personId) => personId == (userId ?? _demoPerson);

  /// Who can be sent to a pond, as the server last said.
  List<Map<String, dynamic>> visitors(String pondId) {
    final saved = db.meta('visitors');
    if (saved == null) {
      return [
        if (userId == null) {'id': _demoPerson, 'name': null, 'role': 'owner'},
      ];
    }
    return [
      for (final v in jsonDecode(saved) as List)
        if (((v as Map)['ponds'] as List).contains(pondId))
          v.cast<String, dynamic>(),
    ];
  }

  void planVisits(
    String pondId, {
    String? alertId,
    required String reason,
    required String personId,
    required String startDate,
    required int days,
    required int every,
  }) {
    final data = {
      'id': newId(),
      'pondId': pondId,
      'alertId': ?alertId,
      'reason': reason,
      'personId': personId,
      'startDate': startDate,
      'days': days,
      'every': every,
    };
    _commit(
      () => _apply('visit.plan', data, [
        Entity('visit', {
          ...data,
          'person': visitors(
            pondId,
          ).where((v) => v['id'] == personId).firstOrNull,
          'status': 'open',
          'closedOn': null,
          'done': const <Object>[],
        }),
      ]),
    );
  }

  /// What was found on one planned day. Writing it again replaces it.
  void recordVisit(
    String id,
    String date, {
    required String found,
    required String advice,
  }) {
    final plan = db.find('visit', id)!;
    final visit = {
      'date': date,
      'found': found,
      if (advice.isNotEmpty) 'advice': advice,
      'doneAt': _stamp(),
    };
    _commit(
      () => _apply(
        'visit.done',
        {'id': id, ...visit},
        [
          Entity('visit', {
            ...plan,
            'done': [
              for (final d in plan['done'] as List)
                if ((d as Map)['date'] != date) d,
              {...visit, 'doneBy': userId ?? _demoPerson},
            ],
          }),
        ],
      ),
    );
  }

  /// [days] is the whole length from the first day.
  void extendVisits(String id, int days) {
    final plan = db.find('visit', id)!;
    _commit(
      () => _apply(
        'visit.extend',
        {'id': id, 'days': days},
        [
          Entity('visit', {...plan, 'days': days}),
        ],
      ),
    );
  }

  /// [outcome] is `solved` or `cancelled`.
  void closeVisits(String id, String outcome) {
    final plan = db.find('visit', id)!;
    _commit(
      () => _apply(
        'visit.close',
        {'id': id, 'outcome': outcome, 'date': today},
        [
          Entity('visit', {...plan, 'status': outcome, 'closedOn': today}),
        ],
      ),
    );
  }

  /// Stock coming into a farm's store, with its price, as one operation. On
  /// credit, the amount joins the dealer's ledger (INV-03).
  void addPurchase(
    String farmId,
    String date, {
    required String productId,
    required int quantity,
    required int totalPaise,
    required bool credit,
    String? dealerId,
    String? batchNo,
    String? expiryDate,
  }) {
    final record = _receipt(
      farmId,
      date,
      productId: productId,
      quantity: quantity,
      batchNo: batchNo,
      expiryDate: expiryDate,
    );
    final moneyId = newId();
    final price = _price(totalPaise, credit, dealerId);
    _commit(
      () => _apply(
        'record.create',
        {
          ...record,
          'money': {'id': moneyId, ...price},
        },
        [
          Entity('record', {...record, 'status': 'active'}),
          _purchaseMoney(moneyId, record, price),
        ],
      ),
    );
  }

  /// Stock coming in, recorded by someone who does not handle its price. The
  /// quantity counts at once; [priceDelivery] adds the price later.
  void addDelivery(
    String farmId,
    String date, {
    required String productId,
    required int quantity,
    String? batchNo,
    String? expiryDate,
  }) {
    final record = _receipt(
      farmId,
      date,
      productId: productId,
      quantity: quantity,
      batchNo: batchNo,
      expiryDate: expiryDate,
    );
    _commit(
      () => _apply('record.create', record, [
        Entity('record', {...record, 'status': 'active'}),
      ]),
    );
  }

  /// What was really found in a farm's store (INV-07).
  void addCount(
    String farmId, {
    required String productId,
    required int quantity,
    String? reason,
    String? note,
  }) {
    final record = {
      'id': newId(),
      'farmId': farmId,
      'type': 'count',
      'localDate': today,
      'occurredAt': _stamp(),
      'data': {
        'productId': productId,
        'quantity': quantity,
        'reason': ?reason,
        'note': ?note,
      },
    };
    _commit(
      () => _apply('record.create', record, [
        Entity('record', {...record, 'status': 'active'}),
      ]),
    );
  }

  void priceDelivery(
    String recordId, {
    required int totalPaise,
    required bool credit,
    String? dealerId,
  }) {
    final record = db.find('record', recordId)!;
    final moneyId = newId();
    final price = _price(totalPaise, credit, dealerId);
    _commit(
      () => _apply(
        'money.price',
        {'id': moneyId, 'recordId': recordId, ...price},
        [_purchaseMoney(moneyId, record, price)],
      ),
    );
  }

  /// Deliveries with no price yet, newest first. Only someone who may see money
  /// is sent prices, so only for them does the list mean anything.
  List<Map<String, dynamic>> get unpricedDeliveries {
    final priced = {
      for (final m in db.list('money', type: 'purchase'))
        if (m['status'] != 'void') m['recordId'],
    };
    return [
      for (final r in db.list(
        'record',
        type: 'receipt',
        status: 'active',
        newest: true,
      ))
        if (!priced.contains(r['id'])) r,
    ];
  }

  Map<String, dynamic> _receipt(
    String farmId,
    String date, {
    required String productId,
    required int quantity,
    String? batchNo,
    String? expiryDate,
  }) => {
    'id': newId(),
    'farmId': farmId,
    'type': 'receipt',
    'localDate': date,
    'occurredAt': _stamp(),
    'data': {
      'productId': productId,
      'quantity': quantity,
      'batchNo': ?batchNo,
      'expiryDate': ?expiryDate,
    },
  };

  Map<String, dynamic> _price(int totalPaise, bool credit, String? dealerId) =>
      {
        'totalPaise': totalPaise,
        'payment': credit ? 'credit' : 'cash',
        'dealerId': ?dealerId,
      };

  /// A purchase is dated as its delivery, not as the day the price was typed.
  Entity _purchaseMoney(
    String id,
    Map<String, dynamic> record,
    Map<String, dynamic> price,
  ) => Entity('money', {
    'id': id,
    'type': 'purchase',
    'recordId': record['id'],
    'localDate': record['localDate'],
    'occurredAt': record['occurredAt'],
    'status': 'active',
    'data': price,
  });

  void payDealer(
    String dealerId,
    int amountPaise, {
    String? date,
    String? note,
  }) {
    final data = {
      'id': newId(),
      'type': 'dealer_payment',
      'localDate': date ?? today,
      'occurredAt': _stamp(),
      'data': {'dealerId': dealerId, 'amountPaise': amountPaise, 'note': ?note},
    };
    _commit(
      () => _apply('money.create', data, [
        Entity('money', {...data, 'status': 'active'}),
      ]),
    );
  }

  /// A harvest and its price are one operation, so neither is saved alone.
  void addHarvest(
    String cropId,
    String date, {
    required int weightG,
    required double countPerKg,
    required bool isFinal,
    required int pricePerKgPaise,
    required int deductionsPaise,
    String? buyer,
  }) {
    final crop = db.find('crop', cropId)!;
    final recordId = newId();
    final money = {
      'id': newId(),
      'pricePerKgPaise': pricePerKgPaise,
      'deductionsPaise': deductionsPaise,
    };
    final record = {
      'id': recordId,
      'cropId': cropId,
      'type': 'harvest',
      'localDate': date,
      'occurredAt': _stamp(),
      'data': {
        'weightG': weightG,
        'countPerKg': countPerKg,
        'final': isFinal,
        'buyer': ?buyer,
      },
    };
    _commit(
      () => _apply(
        'record.create',
        {...record, 'money': money},
        [
          Entity('record', {...record, 'status': 'active'}),
          Entity('money', {
            'id': money['id'],
            'cropId': cropId,
            'type': 'harvest_money',
            'recordId': recordId,
            'localDate': date,
            'occurredAt': record['occurredAt'],
            'status': 'active',
            'data': {
              'pricePerKgPaise': pricePerKgPaise,
              'deductionsPaise': deductionsPaise,
            },
          }),
          if (isFinal) Entity('crop', {...crop, 'status': 'closed'}),
        ],
      ),
    );
  }

  void addMoney(
    String cropId,
    String type,
    Map<String, dynamic> body, {
    String? date,
    String? supersedes,
  }) {
    final data = {
      'id': newId(),
      'cropId': cropId,
      'type': type,
      'localDate': date ?? today,
      'occurredAt': _stamp(),
      'supersedesId': ?supersedes,
      'data': body,
    };
    final old = supersedes == null ? null : db.find('money', supersedes);
    _commit(
      () => _apply('money.create', data, [
        if (old != null) Entity('money', {...old, 'status': 'superseded'}),
        Entity('money', {...data, 'status': 'active'}),
      ]),
    );
  }

  /// A closed crop can be opened again only while its pond has no newer crop.
  /// The server checks too.
  bool canReopen(Map<String, dynamic> crop) {
    final pondId = crop['pondId'] as String;
    return crop['status'] == 'closed' &&
        activeCrop(pondId) == null &&
        cropsOf(pondId).first['id'] == crop['id'];
  }

  /// True when removing the crop's final harvest would open the crop again.
  bool canUndoHarvest(Map<String, dynamic> crop) =>
      canReopen(crop) && finalHarvest(crop['id'] as String) != null;

  /// The owner opens a closed crop to correct a mistake. Its entries stay.
  void reopenCrop(String cropId) {
    final crop = db.find('crop', cropId)!;
    _commit(
      () => _apply(
        'crop.reopen',
        {'cropId': cropId},
        [
          Entity('crop', {
            ...crop,
            'status': crop['stockingDate'] == null ? 'preparation' : 'stocked',
            'frozenStock': null,
          }),
        ],
      ),
    );
  }

  Map<String, dynamic>? finalHarvest(String cropId) => records(
    cropId,
    type: 'harvest',
  ).where((r) => (r['data'] as Map)['final'] == true).firstOrNull;

  /// Brings a closed crop's stock cost up to date with today's bills.
  void recost(String cropId) {
    final crop = db.find('crop', cropId)!;
    final live = stock.live;
    _commit(
      () => _apply(
        'crop.recost',
        {'cropId': cropId},
        [
          Entity('crop', {
            ...crop,
            'frozenStock': {
              for (final r in records(cropId))
                if (live[r['id']] case final use?)
                  r['id'] as String: [use.costPaise, use.shortQuantity],
            },
          }),
        ],
      ),
    );
  }

  /// Removes an entry, or discards one held for review.
  void voidEntry(String kind, String id) => _setStatus(kind, id, 'void');

  /// Counts an entry that was held for review.
  void acceptEntry(String kind, String id) => _setStatus(kind, id, 'accept');

  void _setStatus(String kind, String id, String action) {
    final row = db.find(kind, id)!;
    final prefix = kind == 'money' ? 'money' : 'record';
    _commit(() {
      // A harvest's or a purchase's price follows its record.
      final linked = kind == 'record'
          ? db
                .list('money')
                .where((m) => m['recordId'] == id && m['status'] != 'void')
          : const <Map<String, dynamic>>[];
      final status = action == 'void' ? 'void' : 'active';
      // Removing the final harvest opens its crop again.
      final crop = kind == 'record' && row['status'] == 'active'
          ? db.find('crop', row['cropId'] as String? ?? '')
          : null;
      final reopens =
          action == 'void' &&
          crop != null &&
          canUndoHarvest(crop) &&
          finalHarvest(crop['id'] as String)?['id'] == id;
      // Accepting may replace another entry; the server decides which, and the
      // next pull brings it.
      _apply(
        '$prefix.${action == 'void' ? 'void' : 'accept'}',
        {'id': id},
        [
          Entity(kind, {...row, 'status': status}),
          for (final m in linked) Entity('money', {...m, 'status': status}),
          if (reopens)
            Entity('crop', {...crop, 'status': 'stocked', 'frozenStock': null}),
        ],
      );
    });
  }

  void dismissRejected(String opId) {
    db.removeOp(opId);
    changed();
  }

  /// Adds a task to a pond's daily schedule.
  void savePlan(
    String pondId, {
    required String type,
    required String slot,
    required String time,
    required int graceMinutes,
    required bool needsCheck,
  }) {
    final data = {
      'id': newId(),
      'pondId': pondId,
      'type': type,
      'slot': slot,
      'time': time,
      'graceMinutes': graceMinutes,
      'needsCheck': needsCheck,
    };
    _commit(
      () => _apply('plan.save', data, [
        Entity('plan', {...data, 'deleted': false}),
      ]),
    );
  }

  void removePlan(String id) {
    final plan = db.find('plan', id)!;
    _commit(
      () => _apply(
        'plan.remove',
        {'id': id},
        [
          Entity('plan', {...plan, 'deleted': true}),
        ],
      ),
    );
  }

  /// A supervisor confirms someone's entry.
  void verify(String recordId) {
    final row = db.find('record', recordId)!;
    _commit(
      () => _apply(
        'record.verify',
        {'id': recordId},
        [
          Entity('record', {...row, 'verifiedAt': _stamp()}),
        ],
      ),
    );
  }

  /// A supervisor refuses an entry: it stops counting and its task opens again.
  void reject(String recordId, String reason) {
    final row = db.find('record', recordId)!;
    _commit(
      () => _apply(
        'record.reject',
        {'id': recordId, 'reason': reason},
        [
          Entity('record', {
            ...row,
            'status': 'void',
            'reviewReason': 'rejected: $reason',
          }),
        ],
      ),
    );
  }

  /// Why a task is late, kept with the day's records.
  void explainDelay(String cropId, String planId, String reason) {
    final old = records(
      cropId,
      type: 'delay',
      date: today,
    ).where((r) => (r['data'] as Map)['planId'] == planId).lastOrNull;
    addRecords(cropId, today, [
      NewRecord('delay', {
        'planId': planId,
        'reason': reason,
      }, supersedes: old?['id'] as String?),
    ]);
  }

  // Queries

  List<Map<String, dynamic>> plans(String pondId) =>
      db
          .list('plan', parent: pondId)
          .where((p) => p['deleted'] != true)
          .toList()
        ..sort((a, b) => (a['time'] as String).compareTo(b['time'] as String));

  /// Entries of one kind and day that a supervisor refused, oldest first.
  List<Map<String, dynamic>> rejectedEntries(
    String cropId,
    String type,
    String date,
  ) => db
      .list('record', parent: cropId, type: type, date: date, status: 'void')
      .where((r) => '${r['reviewReason']}'.startsWith('rejected: '))
      .toList();

  List<Map<String, dynamic>> get farms => db.list('farm');

  List<Map<String, dynamic>> get ponds =>
      db.list('pond').where((p) => p['deleted'] != true).toList();

  List<Map<String, dynamic>> cropsOf(String pondId) =>
      db.list('crop', parent: pondId, newest: true);

  Map<String, dynamic>? activeCrop(String pondId) =>
      cropsOf(pondId).where((c) => c['status'] != 'closed').firstOrNull;

  /// Counted records, oldest first.
  List<Map<String, dynamic>> records(
    String cropId, {
    String? type,
    String? date,
  }) => db.list(
    'record',
    parent: cropId,
    type: type,
    date: date,
    status: 'active',
  );

  Map<String, dynamic>? latest(String cropId, String type) => db
      .list(
        'record',
        parent: cropId,
        type: type,
        status: 'active',
        newest: true,
        limit: 1,
      )
      .firstOrNull;

  List<Map<String, dynamic>> money(String cropId, {String? type}) =>
      db.list('money', parent: cropId, type: type, status: 'active');

  /// Entries the server holds until the owner decides.
  List<(String, Map<String, dynamic>)> get held => [
    for (final r in db.list('record', status: 'review')) ('record', r),
    // A linked price is decided with its harvest or receipt.
    for (final m in db.list('money', status: 'review'))
      if (m['recordId'] == null) ('money', m),
  ];

  /// The farm's own limits once saved, else the defaults.
  Map<String, num> limitsOf(String farmId) {
    final saved = db.find('settings', farmId)?['limits'] as Map?;
    return saved == null ? defaultLimits : saved.cast<String, num>();
  }

  /// Null when the farm has switched the reminder off.
  String? reminderTimeOf(String farmId) {
    final saved = db.find('settings', farmId);
    return saved == null
        ? defaultReminderTime
        : saved['reminderTime'] as String?;
  }

  void saveSettings(
    String farmId, {
    required Map<String, num> limits,
    String? reminderTime,
  }) {
    final data = {
      'farmId': farmId,
      'reminderTime': ?reminderTime,
      'limits': limits,
    };
    _commit(
      () => _apply('settings.save', data, [
        Entity('settings', {
          'id': farmId,
          'farmId': farmId,
          'reminderTime': reminderTime,
          'limits': limits,
        }),
      ]),
    );
  }

  List<Map<String, dynamic>> get products => db.list('product');

  List<Map<String, dynamic>> get dealers => db.list('dealer');

  /// Dealers that can still take a purchase or payment.
  List<Map<String, dynamic>> get openDealers => [
    for (final d in dealers)
      if (d['hidden'] != true) d,
  ];

  /// Everyone the company trades with, hidden ones too.
  List<Map<String, dynamic>> get parties => db.list('party');

  String nameOf(String kind, String? id) =>
      (id == null ? null : db.find(kind, id)?['name'] as String?) ?? '?';

  (int, StockBook)? _stock;

  /// Worked out once after each change.
  StockBook get stock {
    final cached = _stock;
    if (cached != null && cached.$1 == revision.value) return cached.$2;
    final book = StockBook.of(db);
    _stock = (revision.value, book);
    return book;
  }

  /// Credit purchases and payments of one dealer, oldest first (MNY-04).
  List<Map<String, dynamic>> dealerEntries(String dealerId) => [
    for (final m in db.list('money', status: 'active'))
      if ((m['data'] as Map)['dealerId'] == dealerId &&
          (m['type'] == 'dealer_payment' ||
              (m['type'] == 'purchase' &&
                  (m['data'] as Map)['payment'] == 'credit')))
        m,
  ];

  /// What the company owes the dealer, starting from the opening balance set when the
  /// party was added. Negative means paid in advance.
  int dealerBalance(String dealerId) => dealerEntries(dealerId).fold(
    (db.find('party', dealerId)?['openingBalancePaise'] as int?) ?? 0,
    (sum, m) {
      final data = m['data'] as Map;
      return m['type'] == 'purchase'
          ? sum + (data['totalPaise'] as int)
          : sum - (data['amountPaise'] as int);
    },
  );

  /// What the buyer owes the company: harvests sold less payments received, starting from
  /// the opening balance. Negative means paid in advance. Mirrors buyerBalance in farm-ts.
  int buyerBalance(String buyerId) => db
      .list('money', status: 'active')
      .where((m) => (m['data'] as Map)['buyerId'] == buyerId)
      .fold(
        -((db.find('party', buyerId)?['openingBalancePaise'] as int?) ?? 0),
        (sum, m) {
          final data = m['data'] as Map;
          if (m['type'] == 'buyer_payment') {
            return sum - (data['amountPaise'] as int);
          }
          final harvest = m['type'] == 'harvest_money'
              ? db.find('record', m['recordId'] as String)
              : null;
          if (harvest == null) return sum;
          return sum +
              calc
                  .revenue(
                    (harvest['data'] as Map)['weightG'] as num,
                    data['pricePerKgPaise'] as num,
                    data['deductionsPaise'] as num,
                  )
                  .value!
                  .toInt();
        },
      );

  /// True when the farm buys this expense category into stock, so that typing it as
  /// an expense would count it twice (G-17). The server checks the same.
  bool boughtIntoStock(String farmId, String category) {
    final types = switch (category) {
      'feed' => const ['feed'],
      'medicine' => const ['medicine', 'mineral', 'probiotic', 'chemical'],
      'diesel' => const ['diesel'],
      _ => const <String>[],
    };
    if (types.isEmpty) return false;
    return db.stockRecords().any(
      (r) =>
          r['type'] == 'receipt' &&
          r['farmId'] == farmId &&
          types.contains(
            db.find(
              'product',
              (r['data'] as Map)['productId'] as String,
            )?['type'],
          ),
    );
  }

  /// The first day a harvest is free of every medicine's withdrawal period, or
  /// null when none applies (OPS-08).
  String? withdrawalEnds(String cropId) {
    String? end;
    for (final r in records(cropId, type: 'treatment')) {
      final days = (r['data'] as Map)['withdrawalDays'] as int;
      if (days == 0) continue;
      final given = DateTime.parse('${r['localDate']}T00:00:00Z');
      final free = dateOf(given.add(Duration(days: days)));
      if (end == null || free.compareTo(end) > 0) end = free;
    }
    return end;
  }

  int get attentionCount => held.length + db.rejected().length;
}
