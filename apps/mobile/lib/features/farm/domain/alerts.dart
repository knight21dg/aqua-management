import '../data/repository.dart';

/// The water readings that can have a safe range, with the names of the limits.
class Parameter {
  const Parameter(this.key, {this.min, this.max, this.critical});

  /// Field of a water record.
  final String key;
  final String? min;
  final String? max;

  /// Below this the reading is critical rather than a warning.
  final String? critical;
}

const parameters = [
  Parameter('doMgL', min: 'doMin', critical: 'doCritical'),
  Parameter('ph', min: 'phMin', max: 'phMax'),
  Parameter('tempC', min: 'tempMin', max: 'tempMax'),
  Parameter('salinityPpt', min: 'salinityMin', max: 'salinityMax'),
  Parameter('ammoniaMgL', max: 'ammoniaMax'),
  Parameter('nitriteMgL', max: 'nitriteMax'),
  Parameter('alkalinityMgL', min: 'alkalinityMin', max: 'alkalinityMax'),
  Parameter('transparencyCm', min: 'transparencyMin', max: 'transparencyMax'),
];

/// Starting limits, to be confirmed by an aqua technician; the same as
/// packages/farm-ts/src/water.ts. Salinity and alkalinity have none until the
/// farm sets them, because what is safe differs from site to site.
const defaultLimits = <String, num>{
  'doMin': 4.0,
  'doCritical': 3.0,
  'phMin': 7.5,
  'phMax': 8.5,
  'phSwing': 0.5,
  'tempMin': 26,
  'tempMax': 32,
  'ammoniaMax': 1,
  'nitriteMax': 1,
  'transparencyMin': 30,
  'transparencyMax': 45,
};

/// Proposed time of the reminder when a day's entry is missing.
const defaultReminderTime = '18:00';

/// Readings older than yesterday no longer raise an alert.
const _recentDays = 1;

enum Severity { warning, critical }

enum Breach { low, high, swing }

class WaterAlert {
  const WaterAlert({
    required this.pondId,
    required this.parameter,
    required this.breach,
    required this.severity,
    required this.value,
    required this.limit,
    required this.date,
  });

  final String pondId;

  /// Field of the water record, for example `doMgL`.
  final String parameter;
  final Breach breach;
  final Severity severity;
  final num value;
  final num limit;
  final String date;
}

/// How one value stands against the limits. Null means within range, or no limit.
(Breach, Severity, num)? check(
  String parameter,
  num value,
  Map<String, num> limits,
) {
  final p = parameters.firstWhere((p) => p.key == parameter);
  final critical = limits[p.critical];
  final min = limits[p.min];
  final max = limits[p.max];
  if (critical != null && value < critical) {
    return (Breach.low, Severity.critical, critical);
  }
  if (min != null && value < min) return (Breach.low, Severity.warning, min);
  if (max != null && value > max) return (Breach.high, Severity.warning, max);
  return null;
}

/// Alerts follow from the latest readings of each running crop, so a newer
/// reading within range clears them. Nothing is stored (OPS-04).
List<WaterAlert> waterAlerts(FarmRepository repo) {
  final now = repo.now();
  final since = dateOf(
    DateTime(now.year, now.month, now.day - _recentDays, 12),
  );
  final alerts = <WaterAlert>[];
  for (final pond in repo.ponds) {
    final pondId = pond['id'] as String;
    final crop = repo.activeCrop(pondId);
    if (crop == null) continue;
    final limits = repo.limitsOf(pond['farmId'] as String);
    // Newest first.
    final readings = repo
        .records(crop['id'] as String, type: 'water')
        .reversed
        .where((r) => (r['localDate'] as String).compareTo(since) >= 0)
        .toList();

    for (final p in parameters) {
      final latest = readings
          .where((r) => (r['data'] as Map)[p.key] != null)
          .firstOrNull;
      if (latest == null) continue;
      final value = (latest['data'] as Map)[p.key] as num;
      final result = check(p.key, value, limits);
      if (result == null) continue;
      alerts.add(
        WaterAlert(
          pondId: pondId,
          parameter: p.key,
          breach: result.$1,
          severity: result.$2,
          value: value,
          limit: result.$3,
          date: latest['localDate'] as String,
        ),
      );
    }

    // pH moving too far between the morning and evening of one day.
    final swing = limits['phSwing'];
    if (swing != null) {
      final days = <String, Map<String, num>>{};
      for (final r in readings) {
        final data = r['data'] as Map;
        if (data['ph'] == null || data['session'] == 'other') continue;
        (days[r['localDate'] as String] ??= {})[data['session'] as String] =
            data['ph'] as num;
      }
      for (final MapEntry(key: date, value: sessions) in days.entries) {
        if (sessions.length < 2) continue;
        final change =
            ((sessions['evening']! - sessions['morning']!).abs() * 100)
                .round() /
            100;
        if (change > swing) {
          alerts.add(
            WaterAlert(
              pondId: pondId,
              parameter: 'ph',
              breach: Breach.swing,
              severity: Severity.warning,
              value: change,
              limit: swing,
              date: date,
            ),
          );
          break; // The newest such day is enough.
        }
      }
    }
  }
  // Critical first.
  alerts.sort((a, b) => b.severity.index - a.severity.index);
  return alerts;
}

/// Ponds with a stocked crop and nothing recorded today (NTF-03).
List<Map<String, dynamic>> pondsMissingEntry(FarmRepository repo) => [
  for (final pond in repo.ponds)
    if (repo.activeCrop(pond['id'] as String) case final crop?
        when crop['status'] == 'stocked' &&
            !const ['feed', 'check_tray', 'water', 'mortality'].any(
              (type) => repo
                  .records(crop['id'] as String, type: type, date: repo.today)
                  .isNotEmpty,
            ))
      pond,
];

DateTime _at(DateTime day, String time, int addDays) {
  final parts = time.split(':');
  return DateTime(
    day.year,
    day.month,
    day.day + addDays,
    int.parse(parts[0]),
    int.parse(parts[1]),
  );
}

/// When the farm's next reminder is due, and the ponds it is about. Today while
/// the time is still ahead and entries are missing; otherwise tomorrow. Null
/// when the farm has no reminder or no stocked pond.
(DateTime, List<String>)? nextReminder(FarmRepository repo, String farmId) {
  final time = repo.reminderTimeOf(farmId);
  if (time == null) return null;
  bool here(Map<String, dynamic> pond) => pond['farmId'] == farmId;
  final stocked = [
    for (final pond in repo.ponds.where(here))
      if (repo.activeCrop(pond['id'] as String)?['status'] == 'stocked')
        pond['name'] as String,
  ];
  if (stocked.isEmpty) return null;
  final now = repo.now();
  final today = _at(now, time, 0);
  final missing = [
    for (final pond in pondsMissingEntry(repo).where(here))
      pond['name'] as String,
  ];
  return missing.isNotEmpty && today.isAfter(now)
      ? (today, missing)
      : (_at(now, time, 1), stocked);
}
