import 'package:aquaflow_calc/aquaflow_calc.dart' as calc;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/widgets.dart';
import '../../../core/theme.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/session_controller.dart';
import '../../onboarding/domain/area.dart';
import '../data/workspace.dart';
import '../domain/alerts.dart';
import '../domain/medicine.dart';
import '../domain/stock.dart';
import '../domain/summary.dart';
import '../domain/tasks.dart';
import 'alerts_screen.dart';
import 'attention_screen.dart';
import 'format.dart';
import 'members_screen.dart';
import 'forms.dart';
import 'pond_screen.dart';
import 'reminder_scheduler.dart';
import 'settings_form.dart';
import 'stock_screen.dart';
import 'task_screens.dart';
import 'widgets.dart';

/// Every pond as a card (FRM-11). Reads only the copy on the phone.
class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key, required this.title});

  final String title;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final workspace = ref.watch(workspaceProvider);
    return workspace.when(
      loading: () =>
          const Scaffold(body: Center(child: CircularProgressIndicator())),
      error: (_, _) => _OpenFailed(
        onRetry: () => ref.invalidate(workspaceProvider),
        onSignOut: () => ref.read(sessionProvider.notifier).logout(),
      ),
      data: (ws) => ReminderScheduler(
        key: ObjectKey(ws),
        ws: ws,
        child: WorkspaceListener(
          ws: ws,
          builder: (context) => _first(context, ws, title),
        ),
      ),
    );
  }
}

/// Each kind of work gets its own first screen. Managers and owners, who see
/// farms or money, start with the ponds.
Widget _first(BuildContext context, Workspace ws, String title) {
  if (!ws.repo.farmPack) return _ComingSoon(ws: ws, title: title);
  final can = ws.repo.can;
  final overview = can('farm.manage') || can('money.view');
  if (!overview && can('task.manage')) {
    return _RoleHome(
      ws: ws,
      title: title,
      heading: AppLocalizations.of(context).teamToday,
      child: TeamBody(ws: ws),
    );
  }
  if (!overview && can('entry.create')) {
    return _RoleHome(
      ws: ws,
      title: title,
      heading: AppLocalizations.of(context).myWorkToday,
      child: WorkerBody(ws: ws),
    );
  }
  return _Ponds(ws: ws, title: title);
}

Future<void> _signOut(BuildContext context, WidgetRef ref, Workspace ws) async {
  final text = AppLocalizations.of(context);
  final waiting = ws.sync == null ? 0 : ws.repo.db.pendingCount;
  if (waiting > 0 &&
      !await confirm(context, text.unsentWarning(waiting), text.signOut)) {
    return;
  }
  if (!context.mounted) return;
  // Pages opened on top must not stay over the sign-in screen.
  Navigator.of(context).popUntil((route) => route.isFirst);
  await ref.read(sessionProvider.notifier).logout();
}

/// A first screen made of today's work, with the ponds one tap away.
class _RoleHome extends ConsumerWidget {
  const _RoleHome({
    required this.ws,
    required this.title,
    required this.heading,
    required this.child,
  });

  final Workspace ws;
  final String title;
  final String heading;
  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final text = AppLocalizations.of(context);
    final attention = ws.repo.attentionCount;
    void open(Widget screen) => Navigator.of(
      context,
    ).push(MaterialPageRoute<void>(builder: (_) => screen));
    return Scaffold(
      appBar: AppBar(
        leading: brandMark(context),
        title: Text(heading),
        actions: [
          const LanguageButton(),
          IconButton(
            key: const Key('sign-out'),
            icon: const Icon(Icons.logout),
            tooltip: text.signOut,
            onPressed: () => _signOut(context, ref, ws),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () async => ws.sync?.sync(),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(Aqua.gutter),
          children: [
            Text(title, style: Theme.of(context).textTheme.titleMedium),
            SyncChip(ws: ws),
            if (attention > 0)
              OutlinedButton.icon(
                key: const Key('attention'),
                onPressed: () => open(AttentionScreen(ws: ws)),
                icon: const Icon(Icons.flag),
                label: Text(text.attentionCount(attention)),
              ),
            child,
            const SizedBox(height: 16),
            OutlinedButton.icon(
              key: const Key('my-ponds'),
              style: OutlinedButton.styleFrom(
                minimumSize: const Size.fromHeight(56),
              ),
              onPressed: () => open(
                WorkspaceListener(
                  ws: ws,
                  builder: (_) => _Ponds(ws: ws, title: title),
                ),
              ),
              icon: const Icon(Icons.water),
              label: Text(text.myPonds),
            ),
          ],
        ),
      ),
    );
  }
}

/// The first screen of a company without the shrimp farm pack. Anything still
/// waiting is sent, and what the server refuses stays in reach.
class _ComingSoon extends ConsumerWidget {
  const _ComingSoon({required this.ws, required this.title});

  final Workspace ws;
  final String title;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final text = AppLocalizations.of(context);
    final theme = Theme.of(context).textTheme;
    final attention = ws.repo.attentionCount;
    void open(Widget screen) => Navigator.of(
      context,
    ).push(MaterialPageRoute<void>(builder: (_) => screen));
    return Scaffold(
      appBar: AppBar(
        leading: brandMark(context),
        title: Text(title),
        actions: [
          const LanguageButton(),
          if (ws.repo.can('staff.manage'))
            IconButton(
              key: const Key('members'),
              icon: const Icon(Icons.group),
              tooltip: text.members,
              onPressed: () => open(MembersScreen(ws: ws)),
            ),
          IconButton(
            key: const Key('sign-out'),
            icon: const Icon(Icons.logout),
            tooltip: text.signOut,
            onPressed: () => _signOut(context, ref, ws),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () async => ws.sync?.sync(),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(Aqua.gutter),
          children: [
            SyncChip(ws: ws),
            if (attention > 0)
              OutlinedButton.icon(
                key: const Key('attention'),
                onPressed: () => open(AttentionScreen(ws: ws)),
                icon: const Icon(Icons.flag),
                label: Text(text.attentionCount(attention)),
              ),
            const SizedBox(height: 32),
            Text(
              text.comingSoonTitle,
              textAlign: TextAlign.center,
              style: theme.headlineSmall,
            ),
            const SizedBox(height: 12),
            Text(text.comingSoonBody, textAlign: TextAlign.center),
          ],
        ),
      ),
    );
  }
}

class _Ponds extends ConsumerWidget {
  const _Ponds({required this.ws, required this.title});

  final Workspace ws;
  final String title;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final text = AppLocalizations.of(context);
    final ponds = ws.repo.ponds;
    final farms = ws.repo.farms;
    final attention = ws.repo.attentionCount;
    final alerts = waterAlerts(ws.repo);
    // Shown once the farm's reminder time has passed.
    final clock = ws.repo.now();
    final time =
        '${'${clock.hour}'.padLeft(2, '0')}:${'${clock.minute}'.padLeft(2, '0')}';
    final missing = [
      for (final pond in pondsMissingEntry(ws.repo))
        if (ws.repo.reminderTimeOf(pond['farmId'] as String) case final due?
            when time.compareTo(due) >= 0)
          pond['name'] as String,
    ];
    void open(Widget screen) => Navigator.of(
      context,
    ).push(MaterialPageRoute<void>(builder: (_) => screen));

    return Scaffold(
      appBar: AppBar(
        leading: brandMark(context),
        title: Text(text.myPonds),
        actions: [
          const LanguageButton(),
          if (ws.sync != null && ws.repo.can('staff.manage'))
            IconButton(
              key: const Key('members'),
              icon: const Icon(Icons.group),
              tooltip: text.members,
              onPressed: () => open(MembersScreen(ws: ws)),
            ),
          if (ws.repo.can('farm.manage'))
            PopupMenuButton<String>(
              key: const Key('add-menu'),
              icon: const Icon(Icons.add),
              tooltip: text.add,
              onSelected: (value) => value == 'pond'
                  ? showAddPond(context, ws)
                  : showAddFarm(context, ws),
              itemBuilder: (_) => [
                PopupMenuItem(value: 'pond', child: Text(text.addPond)),
                PopupMenuItem(value: 'farm', child: Text(text.addFarm)),
              ],
            ),
          IconButton(
            key: const Key('sign-out'),
            icon: const Icon(Icons.logout),
            tooltip: ws.sync == null ? text.leaveDemo : text.signOut,
            onPressed: () => _signOut(context, ref, ws),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () async => ws.sync?.sync(),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.only(bottom: 24),
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(
                Aqua.gutter,
                16,
                Aqua.gutter,
                0,
              ),
              child: Text(title, style: Theme.of(context).textTheme.titleLarge),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: Aqua.gutter),
              child: SyncChip(ws: ws),
            ),
            if (ws.repo.can('task.manage'))
              Card(
                margin: const EdgeInsets.symmetric(
                  horizontal: Aqua.gutter,
                  vertical: 4,
                ),
                child: ListTile(
                  key: const Key('team'),
                  leading: const Icon(Icons.checklist),
                  title: Text(text.teamToday),
                  subtitle: Text(_taskLine(text, ws)),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => open(TeamScreen(ws: ws)),
                ),
              ),
            if (ws.repo.can('stock.manage') || ws.repo.can('money.view'))
              Card(
                margin: const EdgeInsets.symmetric(
                  horizontal: Aqua.gutter,
                  vertical: 4,
                ),
                child: ListTile(
                  key: const Key('stock'),
                  leading: const Icon(Icons.inventory_2_outlined),
                  title: Text(
                    ws.repo.can('money.view')
                        ? text.stockAndDealers
                        : text.stock,
                  ),
                  subtitle: _lowLine(context, ws),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => open(StockScreen(ws: ws)),
                ),
              ),
            if (attention > 0)
              Card(
                margin: const EdgeInsets.symmetric(horizontal: Aqua.gutter),
                color: Theme.of(context).colorScheme.errorContainer,
                child: ListTile(
                  key: const Key('attention'),
                  textColor: Theme.of(context).colorScheme.onErrorContainer,
                  iconColor: Theme.of(context).colorScheme.onErrorContainer,
                  leading: const Icon(Icons.flag),
                  title: Text(text.attentionCount(attention)),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => open(AttentionScreen(ws: ws)),
                ),
              ),
            if (alerts.isNotEmpty)
              Card(
                margin: const EdgeInsets.symmetric(
                  horizontal: Aqua.gutter,
                  vertical: 4,
                ),
                color: Theme.of(context).colorScheme.errorContainer,
                child: ListTile(
                  key: const Key('alerts'),
                  textColor: Theme.of(context).colorScheme.onErrorContainer,
                  iconColor: Theme.of(context).colorScheme.onErrorContainer,
                  leading: const Icon(Icons.notification_important),
                  title: Text(text.alertCount(alerts.length)),
                  subtitle: Text(
                    '${ws.repo.nameOf('pond', alerts.first.pondId)}: '
                    '${describeAlert(text, alerts.first)}',
                  ),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => open(AlertsScreen(ws: ws)),
                ),
              ),
            if (missing.isNotEmpty)
              Card(
                margin: const EdgeInsets.symmetric(
                  horizontal: Aqua.gutter,
                  vertical: 4,
                ),
                child: ListTile(
                  key: const Key('missing'),
                  leading: const Icon(Icons.edit_notifications),
                  title: Text(text.notRecordedToday(missing.join(', '))),
                ),
              ),
            if (ponds.isEmpty)
              Padding(
                padding: const EdgeInsets.all(16),
                child: Text(text.noPonds),
              ),
            for (final farm in farms) ...[
              Padding(
                padding: const EdgeInsets.fromLTRB(Aqua.gutter, 20, 8, 4),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        farm['name'] as String,
                        style: Theme.of(context).textTheme.titleMedium,
                      ),
                    ),
                    if (ws.repo.can('farm.manage'))
                      IconButton(
                        key: Key('limits-${farm['name']}'),
                        icon: const Icon(Icons.tune),
                        tooltip: text.farmLimits,
                        onPressed: () =>
                            showFarmSettings(context, ws, farm['id'] as String),
                      ),
                  ],
                ),
              ),
              for (final pond in ponds.where((p) => p['farmId'] == farm['id']))
                _PondCard(
                  ws: ws,
                  pond: pond,
                  alerts: alerts.where((a) => a.pondId == pond['id']).toList(),
                  onTap: () =>
                      open(PondScreen(ws: ws, pondId: pond['id'] as String)),
                ),
            ],
          ],
        ),
      ),
    );
  }
}

String _taskLine(AppLocalizations text, Workspace ws) {
  final counts = TaskCounts(dayTasks(ws.repo), ws.repo.userId);
  return counts.total == 0
      ? text.noTasksYet
      : text.taskLine('${counts.done}', '${counts.total}', '${counts.late}');
}

class _PondCard extends StatelessWidget {
  const _PondCard({
    required this.ws,
    required this.pond,
    required this.alerts,
    required this.onTap,
  });

  final Workspace ws;
  final Map<String, dynamic> pond;
  final List<WaterAlert> alerts;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final area = pond['areaM2'] as num;
    final crop = ws.repo.activeCrop(pond['id'] as String);
    final lines = <String>[
      text.areaInAcres(toAcres(area.toDouble()).toStringAsFixed(2)),
    ];
    PondStatus? status;

    if (crop == null) {
      lines.add(text.noCrop);
    } else if (crop['status'] == 'preparation') {
      lines.add(text.inPreparation);
    } else {
      final id = crop['id'] as String;
      final s = CropSummary.of(ws.repo, crop, area);
      final water = ws.repo
          .records(id, type: 'water')
          .reversed
          .where((r) => (r['data'] as Map)['doMgL'] != null)
          .firstOrNull;
      final oxygen = (water?['data'] as Map?)?['doMgL'] as num?;
      // The worst alert decides; "good" needs a recent oxygen reading.
      status = alerts.any((a) => a.severity == Severity.critical)
          ? PondStatus.critical
          : alerts.isNotEmpty
          ? PondStatus.warning
          : water != null &&
                calc.doc(water['localDate'] as String, ws.repo.today).value! <=
                    1
          ? PondStatus.good
          : PondStatus.unknown;
      final fed = ws.repo
          .records(id, type: 'feed', date: ws.repo.today)
          .fold(0, (sum, r) => sum + ((r['data'] as Map)['quantityG'] as int));
      lines.add(
        [
          '${text.cultureDay} ${s.doc ?? '—'}',
          if (s.abwG != null) '${number(s.abwG!)} g',
          if (oxygen != null) 'DO ${short(oxygen)} (${water!['localDate']})',
        ].join(' · '),
      );
      lines.add('${text.fedToday}: ${kg(fed)} kg');
      if (residueRisk(ws.repo, id) != null) lines.add('⚠ ${text.residueShort}');
    }

    return Card(
      margin: const EdgeInsets.symmetric(horizontal: Aqua.gutter, vertical: 4),
      child: ListTile(
        key: Key('pond-card-${pond['name']}'),
        minTileHeight: 72,
        title: Wrap(
          spacing: 12,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            Text(
              pond['name'] as String,
              style: Theme.of(context).textTheme.titleMedium,
            ),
            if (status != null) StatusBadge(status),
          ],
        ),
        subtitle: Text(lines.join('\n')),
        trailing: const Icon(Icons.chevron_right),
        onTap: onTap,
      ),
    );
  }
}

class _OpenFailed extends StatelessWidget {
  const _OpenFailed({required this.onRetry, required this.onSignOut});

  final VoidCallback onRetry;
  final VoidCallback onSignOut;

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(text.appTitle)),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(text.couldNotOpen, textAlign: TextAlign.center),
              const SizedBox(height: 16),
              FilledButton(onPressed: onRetry, child: Text(text.retry)),
              TextButton(onPressed: onSignOut, child: Text(text.signOut)),
            ],
          ),
        ),
      ),
    );
  }
}

/// Names what is running out, for whoever looks after the store.
Widget? _lowLine(BuildContext context, Workspace ws) {
  final low = lowStock(ws.repo);
  if (low.isEmpty) return null;
  final names = {
    for (final (line, _) in low) ws.repo.nameOf('product', line.productId),
  };
  return Text(
    '${AppLocalizations.of(context).lowStock}: ${names.join(', ')}',
    style: TextStyle(color: Theme.of(context).colorScheme.error),
  );
}
