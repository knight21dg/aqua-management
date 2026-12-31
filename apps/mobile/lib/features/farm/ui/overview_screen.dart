import 'package:flutter/material.dart';

import '../../../core/theme.dart';
import '../../../core/water.dart';
import '../../../l10n/app_localizations.dart';
import '../data/workspace.dart';
import '../domain/alerts.dart';
import '../domain/tasks.dart';
import '../domain/visits.dart';
import 'alerts_screen.dart';
import 'attention_screen.dart' show AttentionScreen;
import 'dashboard_screen.dart';
import 'home_screen.dart' show AppTab;
import 'members_screen.dart';
import 'month_screen.dart';
import 'notifications_screen.dart';
import 'parties_screen.dart';
import 'people_card.dart';
import 'photo_widgets.dart';
import 'ponds_screen.dart';
import 'schedule_screen.dart';
import 'stock_forms.dart';
import 'stock_screen.dart';
import 'visits_screen.dart';
import 'format.dart';
import 'widgets.dart';

/// Home for whoever sees farms or money: photos of the main work, what needs a
/// decision, every page as a picture, then how the ponds and the water are.
class OverviewScreen extends StatelessWidget {
  const OverviewScreen({
    super.key,
    required this.ws,
    required this.onTab,
    this.top,
    this.myName,
  });

  final Workspace ws;
  final void Function(AppTab tab) onTab;
  final PreferredSizeWidget? top;
  final String? myName;

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final repo = ws.repo;
    final can = repo.can;
    void open(Widget screen) => Navigator.of(
      context,
    ).push(MaterialPageRoute<void>(builder: (_) => screen));
    void ponds() => onTab(AppTab.ponds);
    void dashboard() => open(DashboardScreen(ws: ws, onTab: onTab));

    final needs = notices(context, ws, onOpenTasks: () => onTab(AppTab.tasks));
    final entry = dailyEntryAction(context, ws);
    final team = can('task.manage');
    final money = can('money.view');

    final farm = PhotoCard(
      key: const Key('photo-ponds'),
      photo: Photos.ponds,
      title: text.farmManagement,
      note: text.farmManagementNote,
      onTap: ponds,
    );
    return Scaffold(
      appBar: top ?? AppBar(title: Text(text.tabHome)),
      body: RefreshIndicator(
        onRefresh: () async => ws.sync?.sync(),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.only(bottom: 24),
          children: [
            // The sky of the top bar goes on behind the photos.
            _Sky(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (entry == null)
                    farm
                  else
                    IntrinsicHeight(
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Expanded(child: farm),
                          const SizedBox(width: 12),
                          Expanded(
                            child: PhotoCard(
                              key: const Key('quick-entry'),
                              photo: Photos.check,
                              title: text.dailyEntry,
                              note: text.dailyEntryNote,
                              onTap: entry,
                            ),
                          ),
                        ],
                      ),
                    ),
                  if (team) ...[
                    const SizedBox(height: 12),
                    PhotoCard(
                      key: const Key('home-schedule'),
                      wide: true,
                      photo: Photos.aerator,
                      title: text.setSchedule,
                      note: text.planNote,
                      onTap: () => open(ScheduleScreen(ws: ws)),
                    ),
                  ],
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: Aqua.gutter),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (needs.isNotEmpty) ...[
                    Heading(text.needsAttention),
                    ...needs,
                  ],
                  const SizedBox(height: 20),
                  LinkCard(
                    key: const Key('home-dashboard'),
                    photo: Photos.check,
                    title: text.trackFarm,
                    link: text.dashboard,
                    onTap: dashboard,
                  ),
                  const SizedBox(height: 12),
                  LinkCard(
                    key: const Key('home-month'),
                    photo: Photos.harvest,
                    title: text.aquaReport,
                    link: text.monthReport,
                    onTap: () => open(MonthScreen(ws: ws)),
                  ),
                  PeopleCard(ws: ws, myName: myName),
                  const SizedBox(height: 20),
                  Text(
                    text.actionCenter,
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                  Text(
                    text.actionCenterNote,
                    textAlign: TextAlign.center,
                    style: Theme.of(
                      context,
                    ).textTheme.titleSmall?.copyWith(color: Aqua.soft),
                  ),
                  const SizedBox(height: 12),
                  ActionGrid([
                    if (can('stock.manage') || money)
                      (
                        key: 'stock',
                        icon: Icons.inventory_2,
                        label: text.stock,
                        count: 0,
                        onTap: () => open(StockScreen(ws: ws)),
                      ),
                    if (can('stock.manage') && can('money.edit'))
                      (
                        key: 'home-purchase',
                        icon: Icons.add_shopping_cart,
                        label: text.addPurchase,
                        count: 0,
                        onTap: () => showPurchase(context, ws),
                      ),
                    (
                      key: 'home-alerts',
                      icon: Icons.water_drop,
                      label: text.waterAlerts,
                      count: waterAlerts(repo).length,
                      onTap: () => open(AlertsScreen(ws: ws)),
                    ),
                    if (can('visit.manage'))
                      (
                        key: 'home-visits',
                        icon: Icons.directions_walk,
                        label: text.pondVisits,
                        count:
                            myVisitsToday(repo).length +
                            visitsToDecide(repo).length,
                        onTap: () => open(VisitsScreen(ws: ws)),
                      ),
                    if (team)
                      (
                        key: 'home-tasks',
                        icon: Icons.event_available,
                        label: text.teamToday,
                        count: TaskCounts(dayTasks(repo), repo.userId).late,
                        onTap: () => onTab(AppTab.tasks),
                      ),
                    (
                      key: 'home-attention',
                      icon: Icons.flag,
                      label: text.toDecide,
                      count: repo.attentionCount,
                      onTap: () => open(AttentionScreen(ws: ws)),
                    ),
                    if (money) ...[
                      (
                        key: 'dealers',
                        icon: Icons.store,
                        label: text.dealers,
                        count: 0,
                        onTap: () => open(DealersScreen(ws: ws)),
                      ),
                      (
                        key: 'home-parties',
                        icon: Icons.handshake,
                        label: text.partiesTitle,
                        count: 0,
                        onTap: () => open(PartiesScreen(ws: ws)),
                      ),
                    ],
                    if (ws.sync != null && can('staff.manage'))
                      (
                        key: 'members',
                        icon: Icons.groups,
                        label: text.members,
                        count: 0,
                        onTap: () => open(MembersScreen(ws: ws)),
                      ),
                  ]),
                  PondStatusCard(ws: ws, onView: ponds),
                  WaterCard(ws: ws),
                  const SizedBox(height: 16),
                  if (money)
                    PhotoCard(
                      key: const Key('photo-money'),
                      wide: true,
                      photo: Photos.harvest,
                      title: text.moneyHeading,
                      note: text.moneyNote(
                        rupees(dues(ws).weOwe),
                        rupees(dues(ws).theyOwe),
                      ),
                      onTap: () => open(PartiesScreen(ws: ws)),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// The sky of the top bar, with water moving under the photos.
class _Sky extends StatelessWidget {
  const _Sky({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => ClipRRect(
    borderRadius: const BorderRadius.vertical(
      bottom: Radius.elliptical(400, 36),
    ),
    child: DecoratedBox(
      decoration: const BoxDecoration(gradient: Aqua.sky),
      child: Stack(
        children: [
          const Positioned.fill(child: WaterMotion(bubbles: 14)),
          const Positioned(
            left: 0,
            right: 0,
            bottom: 10,
            height: 64,
            child: WaterMotion(waves: false, bubbles: 0, shrimp: true),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 68),
            child: child,
          ),
        ],
      ),
    ),
  );
}
