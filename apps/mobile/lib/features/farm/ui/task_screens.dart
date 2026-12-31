import 'package:flutter/material.dart';

import '../../../core/theme.dart';
import '../../../l10n/app_localizations.dart';
import '../data/workspace.dart';
import '../domain/alerts.dart';
import '../domain/tasks.dart';
import 'alerts_screen.dart';
import 'format.dart';
import 'forms.dart';
import 'pond_screen.dart';
import 'quick_entry_screen.dart';
import 'schedule_screen.dart';
import 'widgets.dart';

void _push(BuildContext context, Widget screen) =>
    Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => screen));

String taskName(AppLocalizations text, String type, String slot) =>
    switch (type) {
      'feed' => text.taskFeed(slot),
      'check_tray' => text.taskTray(slot),
      'water' => slot == 'morning' ? text.taskWaterAm : text.taskWaterPm,
      'mortality' => text.taskDeaths,
      _ => text.sampling,
    };

/// The button of a task says what is to be entered.
String _enterLabel(AppLocalizations text, String type) => switch (type) {
  'feed' => text.enterFeed,
  'check_tray' => text.enterTray,
  'water' => text.enterWater,
  'mortality' => text.enterDeaths,
  _ => text.addSampling,
};

String _title(AppLocalizations text, DayTask t) =>
    '${taskName(text, t.type, t.slot)} · ${t.pond['name']}';

String _clockOf(Map<String, dynamic> record) {
  final at = DateTime.parse(record['occurredAt'] as String).toLocal();
  return '${'${at.hour}'.padLeft(2, '0')}:${'${at.minute}'.padLeft(2, '0')}';
}

/// What happened to a task, in words.
String _status(AppLocalizations text, DayTask t) {
  final parts = <String>[
    switch (t.state) {
      TaskState.due => text.dueAt(t.time),
      TaskState.late => text.lateSince(t.time),
      TaskState.done => text.doneAt(_clockOf(t.record!)),
      TaskState.doneLate => text.doneLateAt(_clockOf(t.record!)),
    },
    if (t.isDone && t.needsCheck) t.checked ? text.checked : text.waitingCheck,
  ];
  return parts.join(' · ');
}

void _enter(BuildContext context, Workspace ws, DayTask t) {
  if (t.type == 'sampling') {
    showSampling(context, ws, t.cropId);
    return;
  }
  _push(
    context,
    QuickEntryScreen(
      ws: ws,
      cropId: t.cropId,
      meal: int.tryParse(t.slot),
      session: t.type == 'water' ? t.slot : null,
    ),
  );
}

/// Asks for a short reason. Returns null if left.
Future<String?> _askReason(BuildContext context, String title) {
  var reason = '';
  return showDialog<String>(
    context: context,
    builder: (context) {
      final text = AppLocalizations.of(context);
      return AlertDialog(
        title: Text(title),
        content: TextField(
          key: const Key('reason'),
          autofocus: true,
          maxLength: 200,
          onChanged: (v) => reason = v,
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: Text(text.cancel),
          ),
          FilledButton(
            key: const Key('reason-ok'),
            style: FilledButton.styleFrom(minimumSize: const Size(96, 48)),
            onPressed: () {
              if (reason.trim().isNotEmpty) {
                Navigator.of(context).pop(reason.trim());
              }
            },
            child: Text(text.save),
          ),
        ],
      );
    },
  );
}

/// A pond worker's first screen: what to do today, late work first, with large
/// buttons.
VoidCallback _tasksBehind(
  BuildContext context,
  Workspace ws,
  String title,
  bool Function(DayTask) where, {
  bool toCheck = false,
}) =>
    () => _push(
      context,
      _TaskListScreen(ws: ws, title: title, where: where, toCheck: toCheck),
    );

class WorkerBody extends StatelessWidget {
  const WorkerBody({super.key, required this.ws});

  final Workspace ws;

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final tasks = dayTasks(ws.repo);
    final counts = TaskCounts(tasks, ws.repo.userId);
    final open = [
      ...tasks.where((t) => t.state == TaskState.late),
      ...tasks.where((t) => t.state == TaskState.due),
    ];
    const big = Size.fromHeight(56);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        MetricGrid([
          MetricCard(
            value: '${counts.done}/${counts.total}',
            label: text.tasksDone,
            meaning: text.tasksDoneMeaning,
            onTap: _tasksBehind(context, ws, text.tasksDone, (t) => t.isDone),
          ),
          MetricCard(
            value: '${counts.late}',
            label: text.tasksLate,
            meaning: text.tasksLateMeaning,
            alert: counts.late > 0,
            onTap: _tasksBehind(
              context,
              ws,
              text.tasksLate,
              (t) => t.state == TaskState.late,
            ),
          ),
        ]),
        if (tasks.isEmpty)
          Text(text.noTasks)
        else if (open.isEmpty)
          Text(text.noNextTask),
        for (final t in open)
          Card(
            key: Key('task-${t.type}-${t.slot}-${t.pond['name']}'),
            margin: const EdgeInsets.only(bottom: 8),
            shape: t.state == TaskState.late ? alertShape : null,
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(_title(text, t), style: theme.textTheme.titleMedium),
                  const SizedBox(height: 2),
                  Text(
                    _status(text, t),
                    style: theme.textTheme.titleSmall?.copyWith(
                      color: t.state == TaskState.late
                          ? Aqua.badInk
                          : Aqua.soft,
                    ),
                  ),
                  if (t.rejectedBecause != null)
                    Text(text.rejectedBecause(t.rejectedBecause!)),
                  if (t.delayReason != null)
                    Text(text.delayGiven(t.delayReason!)),
                  const SizedBox(height: 12),
                  FilledButton(
                    key: Key('do-${t.type}-${t.slot}-${t.pond['name']}'),
                    style: FilledButton.styleFrom(minimumSize: big),
                    onPressed: () => _enter(context, ws, t),
                    child: Text(_enterLabel(text, t.type)),
                  ),
                  if (t.state == TaskState.late)
                    TextButton(
                      key: Key('why-${t.type}-${t.slot}-${t.pond['name']}'),
                      onPressed: () async {
                        final reason = await _askReason(
                          context,
                          text.explainDelay,
                        );
                        if (reason == null) return;
                        ws.repo.explainDelay(
                          t.cropId,
                          t.plan['id'] as String,
                          reason,
                        );
                        ws.save();
                      },
                      child: Text(text.explainDelay),
                    ),
                ],
              ),
            ),
          ),
        if (counts.done > 0) ...[
          Heading(text.doneToday),
          LineGroup([
            for (final t in tasks.where((t) => t.isDone))
              ListTile(
                leading: Icon(
                  t.checked ? Icons.verified : Icons.check_circle,
                  color: Aqua.goodInk,
                ),
                title: Text(_title(text, t)),
                subtitle: Text(_status(text, t)),
              ),
          ]),
        ],
      ],
    );
  }
}

/// A supervisor's view of today: how the work stands, what is late and what
/// waits for a check.
class TeamBody extends StatelessWidget {
  const TeamBody({super.key, required this.ws});

  final Workspace ws;

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final tasks = dayTasks(ws.repo);
    final me = ws.repo.userId;
    final counts = TaskCounts(tasks, me);
    final late = tasks.where((t) => t.state == TaskState.late).toList();
    final waiting = tasks.where((t) => TaskCounts.waitsFor(t, me)).toList();
    final alerts = waterAlerts(ws.repo);
    final onTime = counts.onTimePercent;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        MetricGrid([
          MetricCard(
            value: '${counts.done}/${counts.total}',
            label: text.tasksDone,
            meaning: text.tasksDoneMeaning,
            onTap: _tasksBehind(context, ws, text.tasksDone, (t) => t.isDone),
          ),
          MetricCard(
            value: '${counts.late}',
            label: text.tasksLate,
            meaning: text.tasksLateMeaning,
            alert: counts.late > 0,
            onTap: _tasksBehind(
              context,
              ws,
              text.tasksLate,
              (t) => t.state == TaskState.late,
            ),
          ),
          MetricCard(
            value: '${counts.toCheck}',
            label: text.toCheck,
            meaning: text.toCheckMeaning,
            onTap: _tasksBehind(
              context,
              ws,
              text.toCheck,
              (t) => TaskCounts.waitsFor(t, me),
              toCheck: true,
            ),
          ),
          MetricCard(
            value: onTime == null ? '—' : '$onTime%',
            label: text.onTime,
            meaning: onTime == null ? text.onTimeNothing : text.onTimeMeaning,
            onTap: _tasksBehind(
              context,
              ws,
              text.onTime,
              (t) => t.state == TaskState.done,
            ),
          ),
        ]),
        if (alerts.isNotEmpty)
          NoticeCard(
            key: const Key('team-alerts'),
            icon: Icons.notification_important,
            title: text.alertCount(alerts.length),
            urgent: true,
            onTap: () => _push(context, AlertsScreen(ws: ws)),
          ),
        if (tasks.isEmpty) Text(text.noTasksYet),
        if (late.isNotEmpty) Heading(text.lateHeading),
        for (final t in late)
          Card(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                ListTile(
                  title: Text(_title(text, t)),
                  subtitle: Text(
                    [
                      _status(text, t),
                      if (t.rejectedBecause != null)
                        text.rejectedBecause(t.rejectedBecause!),
                      if (t.delayReason != null)
                        text.delayGiven(t.delayReason!),
                    ].join('\n'),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
                  child: OutlinedButton.icon(
                    icon: const Icon(Icons.edit),
                    label: Text(_enterLabel(text, t.type)),
                    onPressed: () => _enter(context, ws, t),
                  ),
                ),
              ],
            ),
          ),
        if (waiting.isNotEmpty) Heading(text.toCheck),
        for (final t in waiting) _CheckCard(ws: ws, task: t),
        if (tasks.isNotEmpty) ...[
          Heading(text.allToday),
          LineGroup([for (final t in tasks) _TaskLine(ws: ws, task: t)]),
        ],
        const SizedBox(height: 20),
        OutlinedButton.icon(
          key: const Key('schedule'),
          onPressed: () => _push(context, ScheduleScreen(ws: ws)),
          icon: const Icon(Icons.schedule),
          label: Text(text.setSchedule),
        ),
      ],
    );
  }
}

/// An entry by someone else, to accept or send back. Tapping the entry opens
/// the pond's entries.
class _CheckCard extends StatelessWidget {
  const _CheckCard({required this.ws, required this.task});

  final Workspace ws;
  final DayTask task;

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final record = task.record!;
    final id = record['id'] as String;
    return Card(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ListTile(
            title: Text(_title(text, task)),
            subtitle: Text(
              [
                describe(text, record, ws.repo),
                ?authorOf(text, record),
                _status(text, task),
              ].join('\n'),
            ),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => _push(
              context,
              PondScreen(ws: ws, pondId: task.pond['id'] as String, tab: 1),
            ),
          ),
          if (ws.repo.can('entry.correct'))
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
              child: Row(
                children: [
                  Expanded(
                    child: FilledButton(
                      key: Key('verify-${task.type}-${task.pond['name']}'),
                      onPressed: () {
                        ws.repo.verify(id);
                        ws.save();
                      },
                      child: Text(text.verify),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: OutlinedButton(
                      key: Key('reject-${task.type}-${task.pond['name']}'),
                      onPressed: () async {
                        final reason = await _askReason(
                          context,
                          text.rejectWhy,
                        );
                        if (reason == null) return;
                        ws.repo.reject(id, reason);
                        ws.save();
                      },
                      child: Text(text.reject),
                    ),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

/// A task and what happened to it. A finished one opens the pond's entries, an
/// open one its form.
class _TaskLine extends StatelessWidget {
  const _TaskLine({required this.ws, required this.task});

  final Workspace ws;
  final DayTask task;

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    return ListTile(
      title: Text(_title(text, task)),
      subtitle: Text(
        [
          _status(text, task),
          if (task.record case final record?) describe(text, record, ws.repo),
          if (task.rejectedBecause case final why?) text.rejectedBecause(why),
        ].join('\n'),
      ),
      trailing: const Icon(Icons.chevron_right),
      onTap: () => task.isDone || !ws.repo.can('entry.create')
          ? _push(
              context,
              PondScreen(ws: ws, pondId: task.pond['id'] as String, tab: 1),
            )
          : _enter(context, ws, task),
    );
  }
}

/// Today's tasks behind one of the figures.
class _TaskListScreen extends StatelessWidget {
  const _TaskListScreen({
    required this.ws,
    required this.title,
    required this.where,
    this.toCheck = false,
  });

  final Workspace ws;
  final String title;
  final bool Function(DayTask) where;

  /// Whether each entry is shown with its buttons to accept or send back.
  final bool toCheck;

  @override
  Widget build(BuildContext context) => WorkspaceListener(
    ws: ws,
    builder: (context) {
      final tasks = dayTasks(ws.repo).where(where).toList();
      return Scaffold(
        appBar: AppBar(title: Text(title)),
        bottomNavigationBar: SyncFooter(ws: ws),
        body: ListView(
          padding: const EdgeInsets.all(Aqua.gutter),
          children: [
            if (tasks.isEmpty)
              Text(AppLocalizations.of(context).noTaskHere)
            else if (toCheck)
              for (final t in tasks) _CheckCard(ws: ws, task: t)
            else
              LineGroup([for (final t in tasks) _TaskLine(ws: ws, task: t)]),
          ],
        ),
      );
    },
  );
}
