import 'package:flutter/material.dart';

import '../../../core/theme.dart';
import '../../../core/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../data/workspace.dart';
import '../domain/alerts.dart';
import '../domain/stock.dart';
import 'alerts_screen.dart';
import 'attention_screen.dart' show AttentionCard;
import 'format.dart';
import 'members_screen.dart';
import 'parties_screen.dart';
import 'ponds_screen.dart';
import 'schedule_screen.dart';
import 'stock_screen.dart';
import 'widgets.dart';

/// Home for whoever sees farms or money: what needs a decision, then today's
/// figures, then short ways to the other pages.
class OverviewScreen extends StatelessWidget {
  const OverviewScreen({super.key, required this.ws, required this.title});

  final Workspace ws;
  final String title;

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final repo = ws.repo;
    final can = repo.can;
    void open(Widget screen) => Navigator.of(
      context,
    ).push(MaterialPageRoute<void>(builder: (_) => screen));

    final alerts = waterAlerts(repo);
    // Shown once the farm's reminder time has passed.
    final clock = repo.now();
    final time =
        '${'${clock.hour}'.padLeft(2, '0')}:${'${clock.minute}'.padLeft(2, '0')}';
    final missing = [
      for (final pond in pondsMissingEntry(repo))
        if (repo.reminderTimeOf(pond['farmId'] as String) case final due?
            when time.compareTo(due) >= 0)
          pond['name'] as String,
    ];
    final low = {
      for (final (line, _) in lowStock(repo))
        repo.nameOf('product', line.productId),
    };
    final store = can('stock.manage') || can('money.view');

    final ponds = repo.ponds;
    final crops = [
      for (final pond in ponds) ?repo.activeCrop(pond['id'] as String),
    ];
    final fed = crops.fold(
      0,
      (sum, crop) => sum + fedOn(repo, crop['id'] as String, repo.today),
    );
    var weOwe = 0;
    var theyOwe = 0;
    if (can('money.view')) {
      // A dealer added on this phone has no party until it is sent.
      final dealers = {for (final d in repo.dealers) d['id'] as String};
      final balances = [
        for (final id in dealers) repo.dealerBalance(id),
        for (final party in repo.parties)
          if (!dealers.contains(party['id'])) partyBalance(repo, party),
      ];
      for (final balance in balances) {
        balance > 0 ? weOwe += balance : theyOwe -= balance;
      }
    }

    final needs = [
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
      if (missing.isNotEmpty)
        NoticeCard(
          key: const Key('missing'),
          icon: Icons.edit_notifications,
          title: text.notRecordedToday(missing.join(', ')),
        ),
      if (store && low.isNotEmpty)
        NoticeCard(
          key: const Key('low-stock'),
          icon: Icons.inventory_2_outlined,
          title: '${text.lowStock}: ${low.join(', ')}',
          onTap: () => open(StockScreen(ws: ws)),
        ),
    ];

    return Scaffold(
      appBar: AppBar(leading: brandMark(context), title: Text(text.tabHome)),
      floatingActionButton: dailyEntryButton(context, ws),
      body: RefreshIndicator(
        onRefresh: () async => ws.sync?.sync(),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(Aqua.gutter, 16, Aqua.gutter, 96),
          children: [
            PageTop(ws: ws, title: title),
            if (needs.isNotEmpty) ...[Heading(text.needsAttention), ...needs],
            Heading(text.todayHeading),
            MetricGrid([
              MetricCard(
                value: '${crops.length}',
                label: text.pondsWithCrop,
                meaning: text.outOfPonds(ponds.length),
              ),
              MetricCard(
                value: '${kg(fed)} kg',
                label: text.fedToday,
                meaning: text.fedTodayMeaning,
              ),
              if (can('money.view')) ...[
                MetricCard(
                  value: rupees(weOwe),
                  label: text.youOwe,
                  meaning: text.youOweMeaning,
                ),
                MetricCard(
                  value: rupees(theyOwe),
                  label: text.theyOweYou,
                  meaning: text.theyOweMeaning,
                ),
              ],
            ]),
            LineGroup([
              if (store)
                MenuLine(
                  key: const Key('stock'),
                  icon: Icons.inventory_2_outlined,
                  title: text.stock,
                  onTap: () => open(StockScreen(ws: ws)),
                ),
              if (can('money.view'))
                MenuLine(
                  key: const Key('dealers'),
                  icon: Icons.store_outlined,
                  title: text.dealers,
                  onTap: () => open(DealersScreen(ws: ws)),
                ),
              if (can('task.manage'))
                MenuLine(
                  key: const Key('home-schedule'),
                  icon: Icons.schedule,
                  title: text.setSchedule,
                  onTap: () => open(ScheduleScreen(ws: ws)),
                ),
              if (ws.sync != null && can('staff.manage'))
                MenuLine(
                  key: const Key('members'),
                  icon: Icons.group_outlined,
                  title: text.members,
                  onTap: () => open(MembersScreen(ws: ws)),
                ),
            ]),
          ],
        ),
      ),
    );
  }
}
