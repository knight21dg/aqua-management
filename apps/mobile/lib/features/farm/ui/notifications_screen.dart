import 'package:flutter/material.dart';

import '../../../core/theme.dart';
import '../../../l10n/app_localizations.dart';
import '../data/workspace.dart';
import '../domain/alerts.dart';
import '../domain/stock.dart';
import '../domain/tasks.dart';
import 'alerts_screen.dart';
import 'attention_screen.dart' show AttentionCard;
import 'stock_screen.dart';
import 'visits_screen.dart' show visitNotices;
import 'widgets.dart';

/// What needs a look now, most pressing first. Only what this person may see:
/// the phone holds nothing else, and each kind asks for its permission.
List<Widget> notices(
  BuildContext context,
  Workspace ws, {
  VoidCallback? onOpenTasks,
}) {
  final text = AppLocalizations.of(context);
  final repo = ws.repo;
  final can = repo.can;
  void open(Widget screen) => Navigator.of(
    context,
  ).push(MaterialPageRoute<void>(builder: (_) => screen));

  final alerts = waterAlerts(repo);
  final late = can('task.manage') || can('entry.create')
      ? TaskCounts(dayTasks(repo), repo.userId).late
      : 0;
  // Shown once the farm's reminder time has passed.
  final clock = repo.now();
  final time =
      '${'${clock.hour}'.padLeft(2, '0')}:${'${clock.minute}'.padLeft(2, '0')}';
  final missing = [
    if (can('entry.create') || can('farm.manage') || can('money.view'))
      for (final pond in pondsMissingEntry(repo))
        if (repo.reminderTimeOf(pond['farmId'] as String) case final due?
            when time.compareTo(due) >= 0)
          pond['name'] as String,
  ];
  final low = {
    if (can('stock.manage') || can('money.view'))
      for (final (line, _) in lowStock(repo))
        repo.nameOf('product', line.productId),
  };

  return [
    if (repo.attentionCount > 0) AttentionCard(ws: ws),
    if (alerts.isNotEmpty)
      NoticeCard(
        key: const Key('alerts'),
        icon: Icons.notification_important,
        title: text.alertCount(alerts.length),
        note:
            '${repo.nameOf('pond', alerts.first.pondId)}: '
            '${describeAlert(text, alerts.first)}',
        urgent: true,
        onTap: () => open(AlertsScreen(ws: ws)),
      ),
    ...visitNotices(context, ws),
    if (late > 0)
      NoticeCard(
        key: const Key('late-tasks'),
        icon: Icons.alarm,
        title: text.lateTasks(late),
        onTap: onOpenTasks,
      ),
    if (missing.isNotEmpty)
      NoticeCard(
        key: const Key('missing'),
        icon: Icons.edit_notifications,
        title: text.notRecordedToday(missing.join(', ')),
      ),
    if (low.isNotEmpty)
      NoticeCard(
        key: const Key('low-stock'),
        icon: Icons.inventory_2_outlined,
        title: '${text.lowStock}: ${low.join(', ')}',
        onTap: () => open(StockScreen(ws: ws)),
      ),
  ];
}

/// Opened from the bell.
class NotificationsScreen extends StatelessWidget {
  const NotificationsScreen({
    super.key,
    required this.ws,
    required this.onOpenTasks,
  });

  final Workspace ws;
  final VoidCallback onOpenTasks;

  @override
  Widget build(BuildContext context) => WorkspaceListener(
    ws: ws,
    builder: (context) {
      final text = AppLocalizations.of(context);
      final cards = notices(
        context,
        ws,
        onOpenTasks: () {
          Navigator.of(context).pop();
          onOpenTasks();
        },
      );
      return Scaffold(
        appBar: AppBar(title: Text(text.notifications)),
        body: ListView(
          padding: const EdgeInsets.all(Aqua.gutter),
          children: [
            if (cards.isEmpty) ...[
              const SizedBox(height: 64),
              const Icon(
                Icons.notifications_none,
                size: 64,
                color: Aqua.bright,
              ),
              const SizedBox(height: 12),
              Text(text.noNotifications, textAlign: TextAlign.center),
            ],
            ...cards,
          ],
        ),
      );
    },
  );
}
