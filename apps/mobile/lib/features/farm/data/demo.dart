import 'repository.dart';

/// ACC-09: a sample farm with 6 ponds at different days of culture and one
/// finished crop. Made on the phone, never sent anywhere. All figures are
/// invented.
void loadDemoFarm(FarmRepository repo) {
  final now = repo.now();
  String ago(int days) =>
      dateOf(DateTime(now.year, now.month, now.day - days, 12));

  repo.addFarm('Demo farm', place: 'Bhimavaram');
  final farmId = repo.farms.single['id'] as String;
  for (var i = 1; i <= 6; i++) {
    repo.addPond(
      farmId,
      'Pond $i',
      4046.86 * (1 + (i % 3) * 0.5),
      aeratorCount: 2 + i % 3,
    );
  }
  final ponds = [for (final p in repo.ponds) p['id'] as String];

  void grow(String pondId, int days, {double lastDo = 5.2}) {
    const stocked = 120000;
    final crop = repo.startCrop(
      pondId,
      'vannamei',
      stockingDate: ago(days),
      plCount: stocked,
      hatchery: 'Sample hatchery',
    );
    for (var day = 7; day <= days; day += 7) {
      repo.addRecords(crop, ago(days - day), [
        NewRecord('sampling', {
          'count': 100,
          'totalWeightG': (day * 22).clamp(20, 4000),
        }),
      ]);
    }
    // The last two weeks of feed, so that totals look real but stay small.
    for (var back = days < 14 ? days : 14; back >= 0; back--) {
      repo.addRecords(crop, ago(back), [
        NewRecord('feed', {
          'mealNo': 1,
          'quantityG': 8000 + (days - back) * 220,
        }),
        NewRecord('water', {
          'session': 'morning',
          'doMgL': back == 0 ? lastDo : 5.0,
          'ph': 7.9,
          'tempC': 28.5,
        }),
      ]);
    }
    repo.addMoney(crop, 'expense', {
      'category': 'seed',
      'amountPaise': 4800000,
    });
    repo.addMoney(crop, 'expense', {
      'category': 'feed',
      'amountPaise': days * 350000,
    });
    repo.addMoney(crop, 'expected_price', {
      'pricePerKgPaise': 30000,
      'deductionBp': 300,
    });
  }

  grow(ponds[0], 12);
  grow(ponds[1], 35);
  grow(ponds[2], 48, lastDo: 3.6);
  grow(ponds[3], 70, lastDo: 2.8);

  grow(ponds[4], 100);
  final done = repo.activeCrop(ponds[4])!['id'] as String;
  repo.addHarvest(
    done,
    ago(0),
    weightG: 2600000,
    countPerKg: 45,
    isFinal: true,
    pricePerKgPaise: 31000,
    deductionsPaise: 900000,
    buyer: 'Sample buyer',
  );
}
