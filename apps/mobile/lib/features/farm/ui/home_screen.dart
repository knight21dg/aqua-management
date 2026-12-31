import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/theme.dart';
import '../../../core/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/session_controller.dart';
import '../../auth/domain/session_state.dart' show personOf;
import '../data/workspace.dart';
import '../domain/alerts.dart';
import '../domain/tasks.dart';
import 'alerts_screen.dart';
import 'attention_screen.dart' show AttentionCard;
import 'landing_bar.dart';
import 'members_screen.dart';
import 'more_screen.dart';
import 'overview_screen.dart';
import 'parties_screen.dart';
import 'ponds_screen.dart';
import 'reminder_scheduler.dart';
import 'stock_screen.dart';
import 'task_screens.dart';
import 'visits_screen.dart' show visitNotices;
import 'widgets.dart';

/// The signed-in app. Reads only the copy on the phone.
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
          builder: (context) => ws.repo.farmPack
              ? _Shell(ws: ws, title: title)
              : _ComingSoon(ws: ws, title: title),
        ),
      ),
    );
  }
}

Future<void> _signOut(
  BuildContext context,
  WidgetRef ref,
  Workspace ws, {
  bool everywhere = false,
}) async {
  final text = AppLocalizations.of(context);
  final waiting = ws.sync == null ? 0 : ws.repo.db.pendingCount;
  final question = [
    if (everywhere) text.signOutAllQuestion,
    if (waiting > 0) text.unsentWarning(waiting),
  ];
  if (question.isNotEmpty &&
      !await confirm(context, question.join('\n\n'), text.signOut)) {
    return;
  }
  if (!context.mounted) return;
  if (everywhere) {
    // Every page on top closes by itself once the session has ended.
    try {
      await ref.read(sessionProvider.notifier).logoutEverywhere();
    } on Exception catch (error) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(describeError(context, error))));
    }
    return;
  }
  // Pages opened on top must not stay over the sign-in screen.
  Navigator.of(context).popUntil((route) => route.isFirst);
  await ref.read(sessionProvider.notifier).logout();
}

enum AppTab { home, tasks, ponds, stock, parties, alerts, more }

/// The bottom bar of each kind of work, three to five places. What is left out
/// is under More, or not allowed.
List<AppTab> tabsFor(bool Function(String permission) can) {
  final overview = can('farm.manage') || can('money.view');
  final team = can('task.manage');
  final store = can('stock.manage');
  if (overview) {
    return [
      AppTab.home,
      AppTab.ponds,
      if (team) ...[
        AppTab.tasks,
        AppTab.alerts,
      ] else ...[
        AppTab.stock,
        if (can('money.view')) AppTab.parties,
      ],
      AppTab.more,
    ];
  }
  final tasks = team || can('entry.create');
  return [
    if (tasks) AppTab.tasks else if (store) AppTab.stock,
    AppTab.ponds,
    if (tasks && store) AppTab.stock,
    AppTab.alerts,
    AppTab.more,
  ];
}

/// The bottom bar and the page it has open. Details and forms open on top of
/// it, with a back button.
class _Shell extends StatefulWidget {
  const _Shell({required this.ws, required this.title});

  final Workspace ws;
  final String title;

  @override
  State<_Shell> createState() => _ShellState();
}

class _ShellState extends State<_Shell> {
  AppTab? _tab;

  @override
  Widget build(BuildContext context) {
    final ws = widget.ws;
    final text = AppLocalizations.of(context);
    final tabs = tabsFor(ws.repo.can);
    // The server may take a permission away while its page is open.
    final tab = tabs.contains(_tab) ? _tab! : tabs.first;
    void select(AppTab next) {
      HapticFeedback.selectionClick();
      setState(() => _tab = next);
    }

    Future<void> leave(WidgetRef ref, {bool everywhere = false}) =>
        _signOut(context, ref, ws, everywhere: everywhere);
    // The first page greets the person; the others name themselves.
    final top = tab != tabs.first
        ? null
        : LandingBar(
            ws: ws,
            company: widget.title,
            onOpenTasks: () => select(AppTab.tasks),
            onSignOut: leave,
            joined: tab == AppTab.home,
          );

    final counts = TaskCounts(dayTasks(ws.repo), ws.repo.userId);
    NavigationDestination place(AppTab t) {
      final (icon, open, label, count) = switch (t) {
        AppTab.home => (Icons.home_outlined, Icons.home, text.tabHome, 0),
        AppTab.tasks => (
          Icons.checklist_outlined,
          Icons.checklist,
          text.tabTasks,
          counts.late,
        ),
        AppTab.ponds => (Icons.water_outlined, Icons.water, text.ponds, 0),
        AppTab.stock => (
          Icons.inventory_2_outlined,
          Icons.inventory_2,
          text.stock,
          0,
        ),
        AppTab.parties => (
          Icons.groups_outlined,
          Icons.groups,
          text.partiesTitle,
          0,
        ),
        AppTab.alerts => (
          Icons.notifications_outlined,
          Icons.notifications,
          text.tabAlerts,
          waterAlerts(ws.repo).length,
        ),
        AppTab.more => (Icons.menu, Icons.menu, text.tabMore, 0),
      };
      Widget badge(IconData data) => Badge(
        isLabelVisible: count > 0,
        label: Text('$count'),
        backgroundColor: Theme.of(context).colorScheme.error,
        child: Icon(data),
      );
      return NavigationDestination(
        key: Key('tab-${t.name}'),
        icon: badge(icon),
        selectedIcon: badge(open),
        label: label,
      );
    }

    return PopScope(
      // Back goes to the first page before it leaves the app.
      canPop: tab == tabs.first,
      onPopInvokedWithResult: (left, _) {
        if (!left) select(tabs.first);
      },
      child: Scaffold(
        body: _Appear(
          key: ValueKey(tab),
          child: switch (tab) {
            AppTab.home => Consumer(
              builder: (_, ref, _) => OverviewScreen(
                ws: ws,
                top: top,
                myName: ref.watch(sessionProvider.select(personOf)).name,
                onTab: (next) => tabs.contains(next) ? select(next) : null,
              ),
            ),
            AppTab.tasks => _TasksPage(ws: ws, top: top),
            AppTab.ponds => PondsScreen(ws: ws, top: top),
            AppTab.stock => StockScreen(ws: ws, tab: true, top: top),
            AppTab.parties => PartiesScreen(ws: ws),
            AppTab.alerts => AlertsScreen(ws: ws),
            AppTab.more => MoreScreen(
              ws: ws,
              title: widget.title,
              tabs: tabs,
              onSignOut: leave,
            ),
          },
        ),
        bottomNavigationBar: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            SyncStrip(ws: ws),
            NavigationBar(
              selectedIndex: tabs.indexOf(tab),
              onDestinationSelected: (i) => select(tabs[i]),
              destinations: [for (final t in tabs) place(t)],
            ),
          ],
        ),
      ),
    );
  }
}

/// A page fades in as its tab opens, unless the phone is set to less motion.
class _Appear extends StatelessWidget {
  const _Appear({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => TweenAnimationBuilder<double>(
    tween: Tween(begin: 0, end: 1),
    duration: MediaQuery.disableAnimationsOf(context)
        ? Duration.zero
        : const Duration(milliseconds: 180),
    curve: Curves.easeOut,
    child: child,
    builder: (_, shown, child) => Opacity(opacity: shown, child: child),
  );
}

/// Today's work: the team's for whoever looks after it, or one's own.
class _TasksPage extends StatelessWidget {
  const _TasksPage({required this.ws, this.top});

  final Workspace ws;
  final PreferredSizeWidget? top;

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final team = ws.repo.can('task.manage');
    final name = team ? text.teamToday : text.myWorkToday;
    return Scaffold(
      appBar: top ?? AppBar(title: Text(name)),
      body: RefreshIndicator(
        onRefresh: () async => ws.sync?.sync(),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(Aqua.gutter),
          children: [
            if (top != null) PageTitle(name),
            AttentionCard(ws: ws),
            ...visitNotices(context, ws),
            const SizedBox(height: 8),
            if (team) TeamBody(ws: ws) else WorkerBody(ws: ws),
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
            AttentionCard(ws: ws),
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
      bottomNavigationBar: SyncFooter(ws: ws),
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
