/// The day's tasks follow from each pond's schedule and the entries made, so a
/// task is done by saving the real entry. Nothing here claims work was not done:
/// a late task only means no record has been received.
library;

import '../data/repository.dart';

enum TaskState {
  /// The time has not passed and nothing is recorded yet.
  due,

  /// The time has passed and no record is here.
  late,

  /// Recorded in time.
  done,

  /// Recorded, after the time allowed.
  doneLate,
}

class DayTask {
  const DayTask({
    required this.plan,
    required this.pond,
    required this.cropId,
    required this.deadline,
    required this.state,
    this.record,
    this.rejectedBecause,
    this.delayReason,
  });

  final Map<String, dynamic> plan;
  final Map<String, dynamic> pond;
  final String cropId;

  /// The scheduled time plus the minutes allowed.
  final DateTime deadline;
  final TaskState state;

  /// The entry that completes the task.
  final Map<String, dynamic>? record;

  /// A supervisor refused an earlier entry; the task is open again.
  final String? rejectedBecause;
  final String? delayReason;

  String get type => plan['type'] as String;
  String get slot => plan['slot'] as String;
  String get time => plan['time'] as String;
  bool get isDone => state == TaskState.done || state == TaskState.doneLate;
  bool get needsCheck => plan['needsCheck'] == true;
  bool get checked => record?['verifiedAt'] != null;

  /// Waiting for a supervisor's check.
  bool get unchecked => isDone && needsCheck && !checked;
}

bool _matches(String type, String slot, Map<dynamic, dynamic> data) =>
    switch (type) {
      'feed' || 'check_tray' => '${data['mealNo']}' == slot,
      'water' => data['session'] == slot,
      _ => true,
    };

/// Today's tasks of every stocked pond the phone holds, earliest first.
List<DayTask> dayTasks(FarmRepository repo) {
  final now = repo.now();
  final today = repo.today;
  final tasks = <DayTask>[];
  for (final pond in repo.ponds) {
    final crop = repo.activeCrop(pond['id'] as String);
    if (crop == null || crop['status'] != 'stocked') continue;
    final cropId = crop['id'] as String;
    for (final plan in repo.plans(pond['id'] as String)) {
      final type = plan['type'] as String;
      final slot = plan['slot'] as String;
      final parts = (plan['time'] as String).split(':').map(int.parse).toList();
      final deadline = DateTime(
        now.year,
        now.month,
        now.day,
        parts[0],
        parts[1] + (plan['graceMinutes'] as int),
      );
      bool fits(Map<String, dynamic> r) =>
          _matches(type, slot, r['data'] as Map);
      final record = repo
          .records(cropId, type: type, date: today)
          .where(fits)
          .firstOrNull;
      final rejected = record != null
          ? null
          : repo.rejectedEntries(cropId, type, today).where(fits).lastOrNull;
      final delay = repo
          .records(cropId, type: 'delay', date: today)
          .where((r) => (r['data'] as Map)['planId'] == plan['id'])
          .lastOrNull;

      final TaskState state;
      if (record != null) {
        final made = DateTime.parse(record['occurredAt'] as String).toLocal();
        state = made.isAfter(deadline) ? TaskState.doneLate : TaskState.done;
      } else {
        state = now.isAfter(deadline) ? TaskState.late : TaskState.due;
      }
      tasks.add(
        DayTask(
          plan: plan,
          pond: pond,
          cropId: cropId,
          deadline: deadline,
          state: state,
          record: record,
          rejectedBecause: (rejected?['reviewReason'] as String?)?.substring(
            'rejected: '.length,
          ),
          delayReason: (delay?['data'] as Map?)?['reason'] as String?,
        ),
      );
    }
  }
  tasks.sort((a, b) {
    final byTime = a.time.compareTo(b.time);
    return byTime != 0
        ? byTime
        : (a.pond['name'] as String).compareTo(b.pond['name'] as String);
  });
  return tasks;
}

/// The figures shown above a task list.
class TaskCounts {
  TaskCounts(Iterable<DayTask> tasks, String? me) {
    for (final t in tasks) {
      total++;
      switch (t.state) {
        case TaskState.due:
          due++;
        case TaskState.late:
          late++;
        case TaskState.done:
          done++;
          onTime++;
        case TaskState.doneLate:
          done++;
      }
      if (waitsFor(t, me)) toCheck++;
    }
  }

  int total = 0;
  int done = 0;
  int due = 0;
  int late = 0;
  int onTime = 0;
  int toCheck = 0;

  /// Share recorded in time, of the tasks that are finished or past their time.
  /// Null while there is nothing to judge.
  int? get onTimePercent {
    final judged = done + late;
    return judged == 0 ? null : (onTime * 100 / judged).round();
  }

  /// Someone else's entry that this person can check. An entry made on this
  /// phone and not yet sent has no author, and is their own.
  static bool waitsFor(DayTask t, String? me) {
    final by = t.record?['createdBy'];
    return t.unchecked && by != null && by != me;
  }
}
