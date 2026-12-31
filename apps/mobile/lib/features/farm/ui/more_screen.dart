import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/theme.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/session_controller.dart';
import '../../auth/domain/session_state.dart';
import '../../auth/ui/invites.dart' show roleName;
import '../data/workspace.dart';
import '../domain/alerts.dart';
import 'alerts_screen.dart';
import 'attention_screen.dart';
import 'home_screen.dart' show AppTab;
import 'members_screen.dart';
import 'month_screen.dart';
import 'parties_screen.dart';
import 'profile_screen.dart';
import 'registers_screen.dart';
import 'schedule_screen.dart';
import 'stock_screen.dart';
import 'visits_screen.dart';
import 'widgets.dart';

/// Everything that has no place of its own in the bottom bar.
class MoreScreen extends ConsumerWidget {
  const MoreScreen({
    super.key,
    required this.ws,
    required this.title,
    required this.tabs,
    required this.onSignOut,
  });

  final Workspace ws;
  final String title;
  final List<AppTab> tabs;
  final SignOut onSignOut;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final text = AppLocalizations.of(context);
    final can = ws.repo.can;
    void open(Widget screen) => Navigator.of(
      context,
    ).push(MaterialPageRoute<void>(builder: (_) => screen));
    final waiting = ws.repo.attentionCount;
    final alerts = waterAlerts(ws.repo).length;
    final person = ref.watch(sessionProvider.select(personOf));

    final farm = [
      MenuLine(
        key: const Key('more-attention'),
        icon: Icons.flag_outlined,
        title: text.needsAttention,
        note: waiting == 0 ? text.nothingWaiting : text.attentionCount(waiting),
        onTap: () => open(AttentionScreen(ws: ws)),
      ),
      if (!tabs.contains(AppTab.alerts))
        MenuLine(
          key: const Key('more-alerts'),
          icon: Icons.notifications_outlined,
          title: text.waterAlerts,
          note: alerts == 0 ? text.noAlerts : text.alertCount(alerts),
          onTap: () => open(AlertsScreen(ws: ws)),
        ),
      if (can('visit.manage') || can('entry.create'))
        MenuLine(
          key: const Key('more-visits'),
          icon: Icons.directions_walk,
          title: text.pondVisits,
          onTap: () => open(VisitsScreen(ws: ws)),
        ),
      if (can('task.manage'))
        MenuLine(
          key: const Key('more-schedule'),
          icon: Icons.schedule,
          title: text.setSchedule,
          onTap: () => open(ScheduleScreen(ws: ws)),
        ),
      if (!tabs.contains(AppTab.stock) &&
          (can('stock.manage') || can('money.view')))
        MenuLine(
          key: const Key('more-stock'),
          icon: Icons.inventory_2_outlined,
          title: text.stock,
          onTap: () => open(StockScreen(ws: ws)),
        ),
      if (ws.repo.ponds.isNotEmpty)
        MenuLine(
          key: const Key('more-month'),
          icon: Icons.summarize_outlined,
          title: text.monthReport,
          onTap: () => open(MonthScreen(ws: ws)),
        ),
      if (ws.sync != null && can('staff.manage'))
        MenuLine(
          key: const Key('more-members'),
          icon: Icons.group_outlined,
          title: text.members,
          onTap: () => open(MembersScreen(ws: ws)),
        ),
    ];
    return Scaffold(
      appBar: AppBar(title: Text(text.tabMore)),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(Aqua.gutter, 16, Aqua.gutter, 24),
        children: [
          Material(
            color: Aqua.main,
            borderRadius: BorderRadius.circular(Aqua.radius),
            clipBehavior: Clip.antiAlias,
            child: ListTile(
              key: const Key('more-profile'),
              contentPadding: const EdgeInsets.symmetric(
                horizontal: 16,
                vertical: 6,
              ),
              leading: Avatar(name: person.name),
              textColor: Colors.white,
              iconColor: Colors.white,
              title: Text(
                ws.sync == null ? title : person.name ?? text.addYourName,
              ),
              subtitle: Text(
                '${roleName(text, person.role)} · ${text.profile}',
              ),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => open(
                ProfileScreen(ws: ws, company: title, onSignOut: onSignOut),
              ),
            ),
          ),
          Heading(text.farmHeading),
          LineGroup(farm),
          if (ws.repo.ponds.isNotEmpty) ...[
            Heading(text.registers),
            RegisterLines(ws: ws),
          ],
          if (can('money.view')) ...[
            Heading(text.moneyHeading),
            LineGroup([
              MenuLine(
                key: const Key('more-dealers'),
                icon: Icons.store_outlined,
                title: text.dealers,
                onTap: () => open(DealersScreen(ws: ws)),
              ),
              if (!tabs.contains(AppTab.parties))
                MenuLine(
                  key: const Key('parties'),
                  icon: Icons.groups_outlined,
                  title: text.partiesTitle,
                  onTap: () => open(PartiesScreen(ws: ws)),
                ),
            ]),
          ],
          Heading(text.supportSettings),
          AppLines(ws: ws, onSignOut: onSignOut),
        ],
      ),
    );
  }
}
