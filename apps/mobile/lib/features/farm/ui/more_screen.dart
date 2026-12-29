import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/locale_controller.dart';
import '../../../core/theme.dart';
import '../../../core/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../data/workspace.dart';
import '../domain/alerts.dart';
import 'alerts_screen.dart';
import 'attention_screen.dart';
import 'home_screen.dart' show AppTab;
import 'members_screen.dart';
import 'parties_screen.dart';
import 'schedule_screen.dart';
import 'stock_screen.dart';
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
  final void Function(WidgetRef ref) onSignOut;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final text = AppLocalizations.of(context);
    final can = ws.repo.can;
    void open(Widget screen) => Navigator.of(
      context,
    ).push(MaterialPageRoute<void>(builder: (_) => screen));
    final waiting = ws.repo.attentionCount;
    final alerts = waterAlerts(ws.repo).length;
    final language = ref.watch(localeProvider).languageCode;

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
      if (ws.sync != null && can('staff.manage'))
        MenuLine(
          key: const Key('more-members'),
          icon: Icons.group_outlined,
          title: text.members,
          onTap: () => open(MembersScreen(ws: ws)),
        ),
    ];
    return Scaffold(
      appBar: AppBar(leading: brandMark(context), title: Text(text.tabMore)),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(Aqua.gutter, 16, Aqua.gutter, 24),
        children: [
          PageTop(ws: ws, title: title),
          Heading(text.farmHeading),
          LineGroup(farm),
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
          Heading(text.appHeading),
          LineGroup([
            MenuLine(
              key: const Key('language'),
              icon: Icons.language,
              title: text.language,
              note: supportedLanguages[language],
              onTap: () async {
                final code = await showChoices<String>(context, text.language, [
                  // Each language is in its own script, so not translated.
                  for (final e in supportedLanguages.entries)
                    Choice(
                      key: 'language-${e.key}',
                      icon: e.key == language
                          ? Icons.radio_button_checked
                          : Icons.radio_button_off,
                      label: e.value,
                      value: e.key,
                    ),
                ]);
                if (code != null) {
                  await ref.read(localeProvider.notifier).select(code);
                }
              },
            ),
            MenuLine(
              key: const Key('sign-out'),
              icon: Icons.logout,
              title: ws.sync == null ? text.leaveDemo : text.signOut,
              danger: true,
              onTap: () => onSignOut(ref),
            ),
          ]),
        ],
      ),
    );
  }
}
