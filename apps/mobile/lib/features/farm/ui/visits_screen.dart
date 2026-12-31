import 'package:flutter/material.dart';

import '../../../core/theme.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/ui/invites.dart' show roleName;
import '../data/repository.dart';
import '../data/workspace.dart';
import '../domain/alerts.dart';
import '../domain/visits.dart';
import 'form_screen.dart';
import 'quick_entry_screen.dart';
import 'widgets.dart';

void _push(BuildContext context, Widget screen) =>
    Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => screen));

/// A person by name, or by role and the end of their number; "You" for whoever
/// holds the phone.
String _who(
  AppLocalizations text,
  FarmRepository repo,
  String id,
  Object? person,
) {
  if (repo.isMe(id)) return text.visitYou;
  if (person is! Map) return '–';
  return person['name'] as String? ??
      '${roleName(text, person['role'] as String? ?? '')} ··${person['ref']}';
}

String _howOften(AppLocalizations text, int every) =>
    every == 1 ? text.visitDaily : text.visitEveryDays(every);

/// Asks who goes to the pond, from when, how long and how often.
void showPlanVisits(
  BuildContext context,
  Workspace ws,
  String pondId, {
  String? alertId,
  String? reason,
}) {
  final text = AppLocalizations.of(context);
  final repo = ws.repo;
  final people = repo.visitors(pondId);
  String? date(Object? value) =>
      (value as String).compareTo(repo.today) < 0 ? text.visitStartPast : null;
  _push(
    context,
    FormScreen(
      title: text.planVisits,
      place: repo.nameOf('pond', pondId),
      note: alertId == null ? null : text.visitAlertNote,
      items: [
        FormItem(
          'reason',
          text.visitReason,
          initial: reason,
          hint: text.visitReasonHint,
          maxLength: 200,
          check: (v, _) =>
              (v as String).trim().isEmpty ? text.visitReasonNeeded : null,
        ),
        FormItem(
          'person',
          text.visitPerson,
          kind: FieldKind.choice,
          choices: {
            for (final p in people)
              p['id'] as String: _who(text, repo, p['id'] as String, p),
          },
        ),
        FormItem(
          'start',
          text.visitStart,
          kind: FieldKind.date,
          initial: repo.today,
          ahead: true,
          check: (v, _) => date(v),
        ),
        FormItem(
          'days',
          text.visitLength,
          kind: FieldKind.whole,
          initial: '3',
          check: (v, _) => switch (int.tryParse((v as String).trim())) {
            final n? when n >= 1 && n <= 60 => null,
            _ => text.visitLengthWrong,
          },
        ),
        FormItem(
          'every',
          text.visitEvery,
          kind: FieldKind.choice,
          choices: {
            for (final n in const [1, 2, 3, 7]) '$n': _howOften(text, n),
          },
        ),
      ],
      onSave: (v) {
        repo.planVisits(
          pondId,
          alertId: alertId,
          reason: (v['reason'] as String).trim(),
          personId: v['person'] as String,
          startDate: v['start'] as String,
          days: int.parse((v['days'] as String).trim()),
          every: int.parse(v['every'] as String),
        );
        ws.save();
      },
    ),
  );
}

/// The pond is chosen first, because the people who can go depend on it.
Future<void> _choosePondToVisit(BuildContext context, Workspace ws) async {
  final ponds = [
    for (final p in ws.repo.ponds)
      if (ws.repo.visitors(p['id'] as String).isNotEmpty) p,
  ];
  if (ponds.length == 1) {
    showPlanVisits(context, ws, ponds.single['id'] as String);
    return;
  }
  final id = await showChoices<String>(
    context,
    AppLocalizations.of(context).visitWhichPond,
    [
      for (final p in ponds)
        Choice(
          key: 'visit-pond-${p['name']}',
          icon: Icons.water,
          label: p['name'] as String,
          value: p['id'] as String,
        ),
    ],
  );
  if (id != null && context.mounted) showPlanVisits(context, ws, id);
}

/// Beside an alert: the visits planned because of it, or the button to plan
/// them. Until the server has raised the alert, the plan is only the pond's.
class AlertVisits extends StatelessWidget {
  const AlertVisits({
    super.key,
    required this.ws,
    required this.alert,
    required this.reason,
  });

  final Workspace ws;
  final WaterAlert alert;
  final String reason;

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final repo = ws.repo;
    final stored = repo.openAlert(
      alert.pondId,
      alert.parameter,
      alert.breach.name,
    );
    final id = stored?['id'] as String?;
    final plan = repo.visits
        .where(
          (p) =>
              p['status'] == 'open' &&
              (id == null ? p['pondId'] == alert.pondId : p['alertId'] == id),
        )
        .firstOrNull;
    if (plan != null) {
      return TextButton.icon(
        key: Key('visits-${alert.parameter}'),
        onPressed: () =>
            _push(context, VisitsScreen(ws: ws, pondId: alert.pondId)),
        icon: const Icon(Icons.directions_walk),
        label: Text(
          text.visitsPlanned(
            _who(text, repo, plan['personId'] as String, plan['person']),
          ),
        ),
      );
    }
    if (!repo.can('visit.manage') || repo.visitors(alert.pondId).isEmpty) {
      return const SizedBox.shrink();
    }
    return Padding(
      padding: const EdgeInsets.only(top: 8),
      child: FilledButton.icon(
        key: Key('plan-visits-${alert.parameter}'),
        onPressed: () => showPlanVisits(
          context,
          ws,
          alert.pondId,
          alertId: id,
          reason: reason,
        ),
        icon: const Icon(Icons.directions_walk),
        label: Text(text.planVisits),
      ),
    );
  }
}

/// What asks for a look: visits for this person today, and plans whose days
/// are over.
List<Widget> visitNotices(BuildContext context, Workspace ws) {
  final text = AppLocalizations.of(context);
  final mine = myVisitsToday(ws.repo);
  final over = visitsToDecide(ws.repo);
  void open() => _push(context, VisitsScreen(ws: ws));
  return [
    if (mine.isNotEmpty)
      NoticeCard(
        key: const Key('visits-today'),
        icon: Icons.directions_walk,
        title: text.visitsForYou(mine.length),
        note:
            '${ws.repo.nameOf('pond', mine.first['pondId'] as String)}: '
            '${mine.first['reason']}',
        onTap: open,
      ),
    if (over.isNotEmpty)
      NoticeCard(
        key: const Key('visits-over'),
        icon: Icons.event_busy,
        title: text.visitsToDecide(over.length),
        onTap: open,
      ),
  ];
}

/// Who goes to which pond on which days, and what they found. A worker's phone
/// holds only the visits given to them.
class VisitsScreen extends StatelessWidget {
  const VisitsScreen({super.key, required this.ws, this.pondId});

  final Workspace ws;

  /// Only this pond's visits. Null: all of them.
  final String? pondId;

  @override
  Widget build(BuildContext context) => WorkspaceListener(
    ws: ws,
    builder: (context) {
      final text = AppLocalizations.of(context);
      final repo = ws.repo;
      final plans = [
        for (final p in repo.visits)
          if (pondId == null || p['pondId'] == pondId) p,
      ];
      final open = [
        for (final p in plans)
          if (p['status'] == 'open') p,
      ];
      final past = [
        for (final p in plans)
          if (p['status'] != 'open') p,
      ];
      final planner =
          repo.can('visit.manage') &&
          (pondId == null
              ? repo.ponds.any(
                  (p) => repo.visitors(p['id'] as String).isNotEmpty,
                )
              : repo.visitors(pondId!).isNotEmpty);
      return Scaffold(
        appBar: AppBar(
          title: PlaceTitle(
            text.pondVisits,
            place: pondId == null ? null : repo.nameOf('pond', pondId),
          ),
        ),
        bottomNavigationBar: SyncFooter(ws: ws),
        body: ListView(
          padding: const EdgeInsets.all(Aqua.gutter),
          children: [
            if (planner) ...[
              FilledButton.icon(
                key: const Key('plan-visits'),
                onPressed: () => pondId == null
                    ? _choosePondToVisit(context, ws)
                    : showPlanVisits(context, ws, pondId!),
                icon: const Icon(Icons.add),
                label: Text(text.planVisits),
              ),
              const SizedBox(height: 12),
            ],
            if (open.isEmpty) Text(text.noVisits),
            for (final p in open) _PlanCard(ws: ws, plan: p),
            if (past.isNotEmpty) ...[
              Heading(text.visitsPast),
              for (final p in past) _PlanCard(ws: ws, plan: p),
            ],
          ],
        ),
      );
    },
  );
}

class _PlanCard extends StatelessWidget {
  const _PlanCard({required this.ws, required this.plan});

  final Workspace ws;
  final Map<String, dynamic> plan;

  /// Writes down one day, or changes what this person wrote about it.
  void _write(BuildContext context, List<VisitDay> days, {VisitDay? again}) {
    final text = AppLocalizations.of(context);
    _push(
      context,
      FormScreen(
        title: text.writeVisit,
        place: ws.repo.nameOf('pond', plan['pondId'] as String),
        note: plan['reason'] as String,
        items: [
          if (again == null && days.length > 1)
            FormItem(
              'date',
              text.visitDay,
              kind: FieldKind.choice,
              choices: {
                for (final d in days)
                  d.date: d.state == VisitState.today
                      ? '${text.visitToday} · ${d.date}'
                      : d.date,
              },
            ),
          FormItem(
            'found',
            text.visitFound,
            initial: again?.done?['found'],
            hint: text.visitFoundHint,
            maxLength: 1000,
            lines: 3,
            check: (v, _) =>
                (v as String).trim().isEmpty ? text.visitFoundNeeded : null,
          ),
          FormItem(
            'advice',
            text.visitAdvice,
            initial: again?.done?['advice'],
            maxLength: 1000,
            lines: 3,
          ),
        ],
        onSave: (v) {
          ws.repo.recordVisit(
            plan['id'] as String,
            v['date'] as String? ?? (again ?? days.first).date,
            found: (v['found'] as String).trim(),
            advice: (v['advice'] as String).trim(),
          );
          ws.save();
        },
      ),
    );
  }

  void _extend(BuildContext context) {
    final text = AppLocalizations.of(context);
    final days = plan['days'] as int;
    final every = plan['every'] as int;
    final start = plan['startDate'] as String;
    final now = visitDates(start, days, every);
    _push(
      context,
      FormScreen(
        title: text.extendVisits,
        place: ws.repo.nameOf('pond', plan['pondId'] as String),
        note: text.extendNote(now.last),
        items: [
          FormItem(
            'more',
            text.moreDays,
            kind: FieldKind.whole,
            initial: '3',
            check: (v, _) {
              final more = int.tryParse((v as String).trim());
              if (more == null || more < 1 || days + more > 60) {
                return text.extendWrong(60 - days);
              }
              final after = visitDates(start, days + more, every);
              return after.length == now.length ||
                      after.last.compareTo(ws.repo.today) < 0
                  ? text.extendTooShort
                  : null;
            },
          ),
        ],
        onSave: (v) {
          ws.repo.extendVisits(
            plan['id'] as String,
            days + int.parse((v['more'] as String).trim()),
          );
          ws.save();
        },
      ),
    );
  }

  Future<void> _close(BuildContext context, String outcome) async {
    final text = AppLocalizations.of(context);
    final solved = outcome == 'solved';
    if (!await confirm(
      context,
      solved ? text.visitsSolvedNote : text.stopVisitsNote,
      solved ? text.visitsSolved : text.stopVisits,
    )) {
      return;
    }
    ws.repo.closeVisits(plan['id'] as String, outcome);
    ws.save();
  }

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final theme = Theme.of(context).textTheme;
    final repo = ws.repo;
    final pondId = plan['pondId'] as String;
    final person = plan['personId'] as String;
    final days = visitDays(plan, repo.today);
    final open = plan['status'] == 'open';
    final over = visitsOver(plan, repo.today);
    final planner = repo.can('visit.manage');
    final enters = repo.can('entry.create');
    final name = repo.nameOf('pond', pondId);
    // Today first, then the days that were missed.
    final toWrite = [
      for (final d in days.reversed)
        if (d.state == VisitState.today || d.state == VisitState.missed) d,
    ];
    final crop = repo.activeCrop(pondId);
    final writes = open && (planner || (enters && repo.isMe(person)));

    return Card(
      key: Key('visit-$name'),
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('$name · ${plan['reason']}', style: theme.titleMedium),
            const SizedBox(height: 2),
            Text(
              '${text.visitBy(_who(text, repo, person, plan['person']))} · '
              '${_howOften(text, plan['every'] as int)}',
              style: theme.titleSmall?.copyWith(color: Aqua.soft),
            ),
            if (over)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Text(
                  text.visitsOver,
                  style: theme.titleSmall?.copyWith(color: Aqua.badInk),
                ),
              ),
            if (!open)
              Text(
                plan['status'] == 'solved'
                    ? text.visitsSolved
                    : text.visitsStopped,
                style: theme.titleSmall?.copyWith(color: Aqua.goodInk),
              ),
            const SizedBox(height: 8),
            for (final d in days)
              _DayLine(
                day: d,
                who: d.done == null
                    ? null
                    : _who(
                        text,
                        repo,
                        d.done!['doneBy'] as String,
                        d.done!['author'],
                      ),
                onChange:
                    d.done != null &&
                        repo.isMe(d.done!['doneBy'] as String) &&
                        (planner || (enters && repo.isMe(person)))
                    ? () => _write(context, const [], again: d)
                    : null,
              ),
            if (writes && toWrite.isNotEmpty) ...[
              const SizedBox(height: 8),
              FilledButton.icon(
                key: Key('write-visit-$name'),
                onPressed: () => _write(context, toWrite),
                icon: const Icon(Icons.edit_note),
                label: Text(text.writeVisit),
              ),
            ],
            if (writes &&
                enters &&
                crop != null &&
                crop['status'] != 'preparation') ...[
              const SizedBox(height: 8),
              OutlinedButton.icon(
                key: Key('visit-water-$name'),
                onPressed: () => _push(
                  context,
                  QuickEntryScreen(ws: ws, cropId: crop['id'] as String),
                ),
                icon: const Icon(Icons.water_drop_outlined),
                label: Text(text.enterWater),
              ),
            ],
            if (open && planner)
              Wrap(
                alignment: WrapAlignment.spaceBetween,
                children: [
                  TextButton(
                    key: Key('visits-solved-$name'),
                    onPressed: () => _close(context, 'solved'),
                    child: Text(text.visitsSolved),
                  ),
                  if ((plan['days'] as int) < 60)
                    TextButton(
                      key: Key('visits-extend-$name'),
                      onPressed: () => _extend(context),
                      child: Text(text.extendVisits),
                    ),
                  TextButton(
                    key: Key('visits-stop-$name'),
                    onPressed: () => _close(context, 'cancelled'),
                    child: Text(text.stopVisits),
                  ),
                ],
              ),
          ],
        ),
      ),
    );
  }
}

/// One day of a plan: how it stands, and what was found.
class _DayLine extends StatelessWidget {
  const _DayLine({required this.day, this.who, this.onChange});

  final VisitDay day;
  final String? who;
  final VoidCallback? onChange;

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final (icon, colour, state) = switch (day.state) {
      VisitState.done => (Icons.check_circle, Aqua.goodInk, text.visitDone),
      VisitState.today => (Icons.today, Aqua.main, text.visitToday),
      VisitState.missed => (
        Icons.cancel_outlined,
        Aqua.badInk,
        text.visitMissed,
      ),
      VisitState.planned => (
        Icons.radio_button_unchecked,
        Aqua.soft,
        text.visitPlanned,
      ),
    };
    final done = day.done;
    final advice = done?['advice'] as String? ?? '';
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: colour, size: 20),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  [day.date, state, ?who].join(' · '),
                  style: Theme.of(
                    context,
                  ).textTheme.titleSmall?.copyWith(color: colour),
                ),
                if (done != null) Text(done['found'] as String),
                if (advice.isNotEmpty) Text(text.visitAdviceWas(advice)),
              ],
            ),
          ),
          if (onChange != null)
            IconButton(
              tooltip: text.visitChange,
              icon: const Icon(Icons.edit_outlined),
              onPressed: onChange,
            ),
        ],
      ),
    );
  }
}
