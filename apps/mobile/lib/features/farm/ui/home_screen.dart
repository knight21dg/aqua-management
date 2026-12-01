import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/session_controller.dart';
import '../../onboarding/domain/area.dart';
import '../data/workspace.dart';
import '../domain/summary.dart';
import 'attention_screen.dart';
import 'format.dart';
import 'forms.dart';
import 'pond_screen.dart';
import 'stock_screen.dart';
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
      data: (ws) => WorkspaceListener(
        ws: ws,
        builder: (context) => _Ponds(ws: ws, title: title),
      ),
    );
  }
}

class _Ponds extends ConsumerWidget {
  const _Ponds({required this.ws, required this.title});

  final Workspace ws;
  final String title;

  Future<void> _signOut(BuildContext context, WidgetRef ref) async {
    final text = AppLocalizations.of(context);
    final waiting = ws.sync == null ? 0 : ws.repo.db.pendingCount;
    if (waiting > 0 &&
        !await confirm(context, text.unsentWarning(waiting), text.signOut)) {
      return;
    }
    await ref.read(sessionProvider.notifier).logout();
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final text = AppLocalizations.of(context);
    final ponds = ws.repo.ponds;
    final farms = ws.repo.farms;
    final attention = ws.repo.attentionCount;
    void open(Widget screen) => Navigator.of(
      context,
    ).push(MaterialPageRoute<void>(builder: (_) => screen));

    return Scaffold(
      appBar: AppBar(
        title: Text(text.myPonds),
        actions: [
          const LanguageButton(),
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
            onPressed: () => _signOut(context, ref),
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
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
              child: Text(title, style: Theme.of(context).textTheme.titleLarge),
            ),
            SyncChip(ws: ws),
            Card(
              margin: const EdgeInsets.fromLTRB(16, 4, 16, 4),
              child: ListTile(
                key: const Key('stock'),
                leading: const Icon(Icons.inventory_2_outlined),
                title: Text(text.stockAndDealers),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => open(StockScreen(ws: ws)),
              ),
            ),
            if (attention > 0)
              Card(
                margin: const EdgeInsets.symmetric(horizontal: 16),
                color: Theme.of(context).colorScheme.errorContainer,
                child: ListTile(
                  key: const Key('attention'),
                  leading: const Icon(Icons.flag),
                  title: Text(text.attentionCount(attention)),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => open(AttentionScreen(ws: ws)),
                ),
              ),
            if (ponds.isEmpty)
              Padding(
                padding: const EdgeInsets.all(16),
                child: Text(text.noPonds),
              ),
            for (final farm in farms) ...[
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
                child: Text(
                  farm['name'] as String,
                  style: Theme.of(context).textTheme.titleMedium,
                ),
              ),
              for (final pond in ponds.where((p) => p['farmId'] == farm['id']))
                _PondCard(
                  ws: ws,
                  pond: pond,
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

class _PondCard extends StatelessWidget {
  const _PondCard({required this.ws, required this.pond, required this.onTap});

  final Workspace ws;
  final Map<String, dynamic> pond;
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
      status = statusForDo(oxygen);
      final fed = ws.repo
          .records(id, type: 'feed', date: ws.repo.today)
          .fold(0, (sum, r) => sum + ((r['data'] as Map)['quantityG'] as int));
      lines.add(
        [
          '${text.cultureDay} ${s.doc ?? '—'}',
          if (s.abwG != null) '${number(s.abwG!)} g',
          if (oxygen != null) 'DO $oxygen (${water!['localDate']})',
        ].join(' · '),
      );
      lines.add('${text.fedToday}: ${kg(fed)} kg');
    }

    return Card(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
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
