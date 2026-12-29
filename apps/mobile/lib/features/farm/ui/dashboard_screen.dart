import 'package:flutter/material.dart';

import '../../../core/theme.dart';
import '../../../l10n/app_localizations.dart';
import '../data/workspace.dart';
import '../domain/summary.dart';
import '../domain/tasks.dart';
import 'stock_screen.dart';
import 'format.dart';
import 'home_screen.dart' show AppTab;
import 'parties_screen.dart';
import 'photo_widgets.dart';
import 'registers_screen.dart';
import 'widgets.dart';

/// What is owed to dealers and others, and what buyers and others owe.
({int weOwe, int theyOwe}) dues(Workspace ws) {
  final repo = ws.repo;
  var weOwe = 0;
  var theyOwe = 0;
  // A dealer added on this phone has no party until it is sent.
  final dealers = {for (final d in repo.dealers) d['id'] as String};
  for (final balance in [
    for (final id in dealers) repo.dealerBalance(id),
    for (final party in repo.parties)
      if (!dealers.contains(party['id'])) partyBalance(repo, party),
  ]) {
    balance > 0 ? weOwe += balance : theyOwe -= balance;
  }
  return (weOwe: weOwe, theyOwe: theyOwe);
}

/// The whole farm in one page. Every figure comes from records on the phone;
/// one that cannot be known shows a dash.
class DashboardScreen extends StatelessWidget {
  const DashboardScreen({super.key, required this.ws, required this.onTab});

  final Workspace ws;

  /// Opens a page of the bottom bar.
  final void Function(AppTab tab) onTab;

  @override
  Widget build(BuildContext context) => WorkspaceListener(
    ws: ws,
    builder: (context) {
      final text = AppLocalizations.of(context);
      final theme = Theme.of(context).textTheme;
      final repo = ws.repo;
      final can = repo.can;
      void open(Widget screen) => Navigator.of(
        context,
      ).push(MaterialPageRoute<void>(builder: (_) => screen));
      void tab(AppTab tab) {
        Navigator.of(context).pop();
        onTab(tab);
      }

      void ponds() => tab(AppTab.ponds);

      final all = repo.ponds;
      final running = [
        for (final pond in all)
          if (repo.activeCrop(pond['id'] as String) case final crop?
              when crop['status'] != 'preparation')
            (crop, pond['areaM2'] as num),
      ];
      final counts = pondCounts(repo);
      final summaries = [
        for (final (crop, area) in running) CropSummary.of(repo, crop, area),
      ];
      final biomass = [for (final s in summaries) ?s.biomassG];
      final fed = running.fold(
        0,
        (sum, c) => sum + fedOn(repo, c.$1['id'] as String, repo.today),
      );
      final tasks = can('task.manage')
          ? TaskCounts(dayTasks(repo), repo.userId)
          : null;
      final oxygen = latestReadings(repo, 'doMgL');
      final money = can('money.view') ? dues(ws) : null;

      Widget row(
        IconData icon,
        String label,
        String? value,
        VoidCallback onTap, {
        bool? good,
      }) {
        final colour = value == null
            ? Aqua.soft
            : good == null
            ? Aqua.main
            : good
            ? Aqua.goodInk
            : Aqua.badInk;
        return InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(14, 8, 8, 8),
            child: Row(
              children: [
                IconTile(icon),
                const SizedBox(width: 12),
                Expanded(child: Text(label)),
                const SizedBox(width: 8),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 5,
                  ),
                  decoration: BoxDecoration(
                    border: Border.all(color: colour, width: 1.5),
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Text(
                    value ?? text.noReading,
                    style: theme.titleSmall?.copyWith(color: colour),
                  ),
                ),
                const Icon(Icons.chevron_right, color: Aqua.soft),
              ],
            ),
          ),
        );
      }

      final temperature = readingRange(latestReadings(repo, 'tempC'));
      return Scaffold(
        appBar: AppBar(title: Text(text.dashboard)),
        bottomNavigationBar: SyncFooter(ws: ws),
        body: ListView(
          padding: const EdgeInsets.all(Aqua.gutter),
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(text.farmOverview, style: theme.titleLarge),
                ),
                Text(repo.today, style: theme.titleSmall),
              ],
            ),
            const SizedBox(height: 12),
            LineGroup([
              row(
                Icons.water,
                text.pondsWithCrop,
                '${running.length} / ${all.length}',
                ponds,
              ),
              row(
                Icons.health_and_safety,
                text.pondsIssue,
                running.isNotEmpty && counts.unknown == running.length
                    ? null
                    : '${counts.issues}',
                () => openPondsInState(context, ws, text.pondsIssue, {
                  PondStatus.warning,
                  PondStatus.critical,
                }),
                good: counts.issues == 0,
              ),
              row(
                Icons.bubble_chart,
                text.lowestOxygen,
                oxygen.isEmpty ? null : '${number(oxygen.first)} mg/L',
                () => openRegister(
                  context,
                  ws,
                  Register.water,
                  parameter: 'doMgL',
                ),
              ),
              row(
                Icons.thermostat,
                text.waterTemperature,
                temperature == null ? null : '$temperature °C',
                () => openRegister(
                  context,
                  ws,
                  Register.water,
                  parameter: 'tempC',
                ),
              ),
              if (tasks != null)
                row(
                  Icons.event_available,
                  text.tasksDoneToday,
                  '${tasks.done} / ${tasks.total}',
                  () => tab(AppTab.tasks),
                  good: tasks.late == 0,
                ),
            ]),
            PondStatusCard(ws: ws, onView: ponds),
            TwoHalves(
              title: text.growthHeading,
              when: text.todayHeading,
              onView: () => openRegister(context, ws, Register.growth),
              left: Half(
                photo: Photos.shrimpRound,
                value: biomass.isEmpty
                    ? '–'
                    : '${kg(biomass.reduce((a, b) => a + b))} kg',
                label: text.biomass,
                onTap: () => openRegister(context, ws, Register.growth),
              ),
              right: Half(
                icon: Icons.restaurant,
                value: '${kg(fed)} kg',
                label: text.fedToday,
                onTap: () => openRegister(context, ws, Register.feed),
              ),
              note: biomass.length < running.length
                  ? text.biomassFrom(biomass.length, running.length)
                  : null,
            ),
            WaterCard(ws: ws),
            if (money != null) ...[
              const SizedBox(height: 16),
              MetricGrid([
                MetricCard(
                  icon: Icons.north_east,
                  value: rupees(money.weOwe),
                  label: text.youOwe,
                  meaning: text.youOweMeaning,
                  onTap: () => open(DealersScreen(ws: ws)),
                ),
                MetricCard(
                  icon: Icons.south_west,
                  value: rupees(money.theyOwe),
                  label: text.theyOweYou,
                  meaning: text.theyOweMeaning,
                  onTap: () => open(PartiesScreen(ws: ws)),
                ),
              ]),
            ],
          ],
        ),
      );
    },
  );
}
