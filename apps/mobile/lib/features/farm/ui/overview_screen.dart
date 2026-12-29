import 'package:flutter/material.dart';

import '../../../core/theme.dart';
import '../../../core/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../data/workspace.dart';
import 'format.dart';
import 'home_screen.dart' show AppTab;
import 'members_screen.dart';
import 'notifications_screen.dart';
import 'parties_screen.dart';
import 'ponds_screen.dart';
import 'schedule_screen.dart';
import 'stock_screen.dart';
import 'widgets.dart';

/// Home for whoever sees farms or money: what needs a decision, then today's
/// figures, then short ways to the other pages.
class OverviewScreen extends StatelessWidget {
  const OverviewScreen({
    super.key,
    required this.ws,
    required this.onTab,
    this.top,
  });

  final Workspace ws;
  final void Function(AppTab tab) onTab;
  final PreferredSizeWidget? top;

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final repo = ws.repo;
    final can = repo.can;
    void open(Widget screen) => Navigator.of(
      context,
    ).push(MaterialPageRoute<void>(builder: (_) => screen));

    final store = can('stock.manage') || can('money.view');

    final all = repo.ponds;
    final crops = [
      for (final pond in all) ?repo.activeCrop(pond['id'] as String),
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

    final needs = notices(context, ws, onOpenTasks: () => onTab(AppTab.tasks));
    final entry = dailyEntryButton(context, ws);
    void ponds() => onTab(AppTab.ponds);

    return Scaffold(
      appBar:
          top ?? AppBar(leading: brandMark(context), title: Text(text.tabHome)),
      body: RefreshIndicator(
        onRefresh: () async => ws.sync?.sync(),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(Aqua.gutter),
          children: [
            ?entry,
            if (needs.isNotEmpty) ...[Heading(text.needsAttention), ...needs],
            Heading(text.todayHeading),
            MetricGrid([
              MetricCard(
                icon: Icons.water,
                value: '${crops.length}',
                label: text.pondsWithCrop,
                meaning: text.outOfPonds(all.length),
                onTap: ponds,
              ),
              MetricCard(
                icon: Icons.restaurant,
                value: '${kg(fed)} kg',
                label: text.fedToday,
                meaning: text.fedTodayMeaning,
                onTap: ponds,
              ),
              if (can('money.view')) ...[
                MetricCard(
                  icon: Icons.north_east,
                  value: rupees(weOwe),
                  label: text.youOwe,
                  meaning: text.youOweMeaning,
                  onTap: () => open(DealersScreen(ws: ws)),
                ),
                MetricCard(
                  icon: Icons.south_west,
                  value: rupees(theyOwe),
                  label: text.theyOweYou,
                  meaning: text.theyOweMeaning,
                  onTap: () => open(PartiesScreen(ws: ws)),
                ),
              ],
            ]),
            Heading(text.quickLinks),
            QuickLinks([
              if (store)
                (
                  key: 'stock',
                  icon: Icons.inventory_2_outlined,
                  label: text.stock,
                  onTap: () => open(StockScreen(ws: ws)),
                ),
              if (can('money.view'))
                (
                  key: 'dealers',
                  icon: Icons.store_outlined,
                  label: text.dealers,
                  onTap: () => open(DealersScreen(ws: ws)),
                ),
              if (can('task.manage'))
                (
                  key: 'home-schedule',
                  icon: Icons.schedule,
                  label: text.setSchedule,
                  onTap: () => open(ScheduleScreen(ws: ws)),
                ),
              if (ws.sync != null && can('staff.manage'))
                (
                  key: 'members',
                  icon: Icons.group_outlined,
                  label: text.members,
                  onTap: () => open(MembersScreen(ws: ws)),
                ),
            ]),
          ],
        ),
      ),
    );
  }
}
