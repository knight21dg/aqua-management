import 'package:flutter/material.dart';

import '../../../core/theme.dart';
import '../../../l10n/app_localizations.dart';
import '../data/workspace.dart';
import '../domain/alerts.dart';
import '../domain/tasks.dart';
import 'alerts_screen.dart';
import 'format.dart';
import 'forms.dart';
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

/// A figure with its name and, underneath, what it counts.
class MetricCard extends StatelessWidget {
  const MetricCard({
    super.key,
    required this.value,
    required this.label,
    required this.meaning,
    this.alert = false,
  });

  final String value;
  final String label;
  final String meaning;

  /// Draws attention when the figure needs action.
  final bool alert;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final strong = alert ? Aqua.badInk : Aqua.deep;
    final quiet = alert ? Aqua.badInk : Aqua.soft;
    return Card(
      margin: EdgeInsets.zero,
      color: alert ? Aqua.badGround : null,
      shape: alert ? _alertShape : null,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              label,
              style: theme.textTheme.titleSmall?.copyWith(color: quiet),
            ),
            const SizedBox(height: 4),
            Text(
              value,
              style: theme.textTheme.headlineMedium?.copyWith(
                color: strong,
                fontFeatures: const [FontFeature.tabularFigures()],
              ),
            ),
            const SizedBox(height: 4),
            Text(
              meaning,
              style: theme.textTheme.bodySmall?.copyWith(color: quiet),
            ),
          ],
        ),
      ),
    );
  }
}

const _alertShape = RoundedRectangleBorder(
  borderRadius: BorderRadius.all(Radius.circular(Aqua.radius)),
  side: BorderSide(color: Aqua.badEdge),
);

/// Lines that belong together share one card, parted by thin rules.
class LineGroup extends StatelessWidget {
  const LineGroup(this.lines, {super.key});

  final List<Widget> lines;

  @override
  Widget build(BuildContext context) => Card(
    margin: EdgeInsets.zero,
    child: Column(
      children: [
        for (var i = 0; i < lines.length; i++) ...[
          if (i > 0) const Divider(height: 1, indent: 16, endIndent: 16),
          lines[i],
        ],
      ],
    ),
  );
}

/// Two cards a row, each as tall as its words need.
class MetricGrid extends StatelessWidget {
  const MetricGrid(this.cards, {super.key});

  final List<Widget> cards;

  @override
  Widget build(BuildContext context) => Column(
    children: [
      for (var i = 0; i < cards.length; i += 2)
        Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Expanded(child: cards[i]),
                const SizedBox(width: 12),
                Expanded(
                  child: i + 1 < cards.length
                      ? cards[i + 1]
                      : const SizedBox.shrink(),
                ),
              ],
            ),
          ),
        ),
    ],
  );
}

Widget _heading(BuildContext context, String label) => Padding(
  padding: const EdgeInsets.only(top: 20, bottom: 8),
  child: Text(
    label,
    style: Theme.of(context).textTheme.titleSmall?.copyWith(color: Aqua.soft),
  ),
);

/// A pond worker's first screen: what to do today, late work first, with large
/// buttons.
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
    final next = tasks.where((t) => t.state == TaskState.due).firstOrNull;
    const big = Size.fromHeight(56);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        MetricGrid([
          MetricCard(
            value: '${counts.done}/${counts.total}',
            label: text.tasksDone,
            meaning: text.tasksDoneMeaning,
          ),
          MetricCard(
            value: '${counts.late}',
            label: text.tasksLate,
            meaning: text.tasksLateMeaning,
            alert: counts.late > 0,
          ),
          MetricCard(
            value: next?.time ?? '—',
            label: text.nextTask,
            meaning: next == null ? text.noNextTask : _title(text, next),
          ),
        ]),
        if (tasks.isEmpty) Text(text.noTasks),
        for (final t in open)
          Card(
            key: Key('task-${t.type}-${t.slot}-${t.pond['name']}'),
            margin: const EdgeInsets.only(bottom: 8),
            shape: t.state == TaskState.late ? _alertShape : null,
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
                    child: Text(text.enterNow),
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
          _heading(context, text.doneToday),
          LineGroup([
            for (final t in tasks.where((t) => t.isDone))
              ListTile(
                leading: Icon(
                  t.checked ? Icons.verified : Icons.check_circle,
                  color: Aqua.leaf,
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
          ),
          MetricCard(
            value: '${counts.late}',
            label: text.tasksLate,
            meaning: text.tasksLateMeaning,
            alert: counts.late > 0,
          ),
          MetricCard(
            value: '${counts.toCheck}',
            label: text.toCheck,
            meaning: text.toCheckMeaning,
          ),
          MetricCard(
            value: onTime == null ? '—' : '$onTime%',
            label: text.onTime,
            meaning: onTime == null ? text.onTimeNothing : text.onTimeMeaning,
          ),
          MetricCard(
            value: '${counts.due}',
            label: text.stillDue,
            meaning: text.stillDueMeaning,
          ),
          MetricCard(
            value: '${alerts.length}',
            label: text.waterAlerts,
            meaning: text.waterAlertsMeaning,
            alert: alerts.isNotEmpty,
          ),
        ]),
        if (alerts.isNotEmpty)
          OutlinedButton(
            key: const Key('team-alerts'),
            onPressed: () => _push(context, AlertsScreen(ws: ws)),
            child: Text(text.alertCount(alerts.length)),
          ),
        if (tasks.isEmpty) Text(text.noTasksYet),
        if (late.isNotEmpty) _heading(context, text.lateHeading),
        for (final t in late)
          Card(
            child: ListTile(
              title: Text(_title(text, t)),
              subtitle: Text(
                [
                  _status(text, t),
                  if (t.rejectedBecause != null)
                    text.rejectedBecause(t.rejectedBecause!),
                  if (t.delayReason != null) text.delayGiven(t.delayReason!),
                ].join('\n'),
              ),
              trailing: IconButton(
                tooltip: text.enterNow,
                icon: const Icon(Icons.edit),
                onPressed: () => _enter(context, ws, t),
              ),
            ),
          ),
        if (waiting.isNotEmpty) _heading(context, text.toCheck),
        for (final t in waiting)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    _title(text, t),
                    style: Theme.of(context).textTheme.titleMedium,
                  ),
                  Text(describe(text, t.record!, ws.repo)),
                  if (authorOf(text, t.record!) case final by?) Text(by),
                  Text(_status(text, t)),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: FilledButton(
                          key: Key('verify-${t.type}-${t.pond['name']}'),
                          onPressed: () {
                            ws.repo.verify(t.record!['id'] as String);
                            ws.save();
                          },
                          child: Text(text.verify),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: OutlinedButton(
                          key: Key('reject-${t.type}-${t.pond['name']}'),
                          onPressed: () async {
                            final reason = await _askReason(
                              context,
                              text.rejectWhy,
                            );
                            if (reason == null) return;
                            ws.repo.reject(t.record!['id'] as String, reason);
                            ws.save();
                          },
                          child: Text(text.reject),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        if (tasks.isNotEmpty) ...[
          _heading(context, text.allToday),
          LineGroup([
            for (final t in tasks)
              ListTile(
                title: Text(_title(text, t)),
                subtitle: Text(
                  [
                    _status(text, t),
                    if (t.rejectedBecause != null)
                      text.rejectedBecause(t.rejectedBecause!),
                  ].join('\n'),
                ),
              ),
          ]),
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

/// The team view on its own page, for owners and managers.
class TeamScreen extends StatelessWidget {
  const TeamScreen({super.key, required this.ws});

  final Workspace ws;

  @override
  Widget build(BuildContext context) => WorkspaceListener(
    ws: ws,
    builder: (context) => Scaffold(
      appBar: AppBar(title: Text(AppLocalizations.of(context).teamToday)),
      body: ListView(
        padding: const EdgeInsets.all(Aqua.gutter),
        children: [
          SyncChip(ws: ws),
          TeamBody(ws: ws),
        ],
      ),
    ),
  );
}
