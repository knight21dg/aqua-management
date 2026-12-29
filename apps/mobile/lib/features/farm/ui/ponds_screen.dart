import 'package:aquaflow_calc/aquaflow_calc.dart' as calc;
import 'package:flutter/material.dart';

import '../../../core/theme.dart';
import '../../../core/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../../onboarding/domain/area.dart';
import '../data/workspace.dart';
import '../domain/alerts.dart';
import '../domain/medicine.dart';
import 'forms.dart';
import 'pond_screen.dart';
import 'quick_entry_screen.dart';
import 'settings_form.dart';
import 'widgets.dart';

void _push(BuildContext context, Widget screen) =>
    Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => screen));

/// Every pond as a card (FRM-11).
class PondsScreen extends StatelessWidget {
  const PondsScreen({super.key, required this.ws, this.top});

  final Workspace ws;
  final PreferredSizeWidget? top;

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final ponds = ws.repo.ponds;
    final alerts = waterAlerts(ws.repo);
    final entry = dailyEntryButton(context, ws);
    return Scaffold(
      appBar:
          top ??
          AppBar(
            leading: brandMark(context),
            title: Text(text.ponds),
            actions: [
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
            ],
          ),
      body: RefreshIndicator(
        onRefresh: () async => ws.sync?.sync(),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(Aqua.gutter),
          children: [
            if (top != null) PageTitle(text.ponds),
            ?entry,
            if (ponds.isEmpty)
              Padding(
                padding: const EdgeInsets.only(top: 16),
                child: Text(text.noPonds),
              ),
            for (final farm in ws.repo.farms) ...[
              Padding(
                padding: const EdgeInsets.only(top: 12, bottom: 4),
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
                ),
            ],
          ],
        ),
      ),
    );
  }
}

/// Opens the daily entry from anywhere: straight away with one stocked pond,
/// otherwise after choosing it. Null for those who cannot enter.
Widget? dailyEntryButton(BuildContext context, Workspace ws) {
  if (!ws.repo.can('entry.create')) return null;
  final stocked = [
    for (final pond in ws.repo.ponds)
      if (ws.repo.activeCrop(pond['id'] as String) case final crop?
          when crop['status'] != 'preparation')
        (pond, crop['id'] as String),
  ];
  if (stocked.isEmpty) return null;
  final text = AppLocalizations.of(context);
  void enter(String cropId) =>
      _push(context, QuickEntryScreen(ws: ws, cropId: cropId));
  return FilledButton.icon(
    key: const Key('quick-entry'),
    icon: const Icon(Icons.edit),
    label: Text(text.dailyEntry),
    onPressed: () async {
      if (stocked.length == 1) return enter(stocked.single.$2);
      final farms = ws.repo.farms.length;
      final chosen = await showChoices<String>(context, text.choosePond, [
        for (final (pond, crop) in stocked)
          Choice(
            key: 'entry-${pond['name']}',
            icon: Icons.water,
            label: pond['name'] as String,
            note: farms > 1
                ? ws.repo.nameOf('farm', pond['farmId'] as String)
                : null,
            value: crop,
          ),
      ]);
      if (chosen != null && context.mounted) enter(chosen);
    },
  );
}

class _PondCard extends StatelessWidget {
  const _PondCard({required this.ws, required this.pond, required this.alerts});

  final Workspace ws;
  final Map<String, dynamic> pond;
  final List<WaterAlert> alerts;

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final theme = Theme.of(context).textTheme;
    final crop = ws.repo.activeCrop(pond['id'] as String);
    final stocked = crop != null && crop['status'] != 'preparation';
    final status = stocked ? _statusOf(ws, crop, alerts) : null;
    final acres = text.areaInAcres(
      toAcres((pond['areaM2'] as num).toDouble()).toStringAsFixed(2),
    );
    final risk = stocked && residueRisk(ws.repo, crop['id'] as String) != null;

    return Card(
      child: InkWell(
        key: Key('pond-card-${pond['name']}'),
        onTap: () =>
            _push(context, PondScreen(ws: ws, pondId: pond['id'] as String)),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  const IconTile(Icons.water),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(pond['name'] as String, style: theme.titleMedium),
                        Text(acres, style: theme.bodySmall),
                      ],
                    ),
                  ),
                  const SizedBox(width: 8),
                  if (status != null)
                    ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 140),
                      child: StatusBadge(status),
                    )
                  else
                    ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 140),
                      child: Text(
                        crop == null ? text.noCrop : text.inPreparation,
                        style: theme.titleSmall?.copyWith(color: Aqua.soft),
                      ),
                    ),
                  const Icon(Icons.chevron_right, color: Aqua.soft),
                ],
              ),
              if (stocked) ...[
                const SizedBox(height: 12),
                PondFacts(ws: ws, crop: crop, areaM2: pond['areaM2'] as num),
              ],
              if (risk) ...[
                const SizedBox(height: 8),
                Text(
                  '⚠ ${text.residueShort}',
                  style: theme.titleSmall?.copyWith(color: Aqua.badInk),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

/// The worst alert decides; "good" needs a recent oxygen reading.
PondStatus _statusOf(
  Workspace ws,
  Map<String, dynamic> crop,
  List<WaterAlert> alerts,
) {
  if (alerts.any((a) => a.severity == Severity.critical)) {
    return PondStatus.critical;
  }
  if (alerts.isNotEmpty) return PondStatus.warning;
  final water = lastOxygen(ws.repo, crop['id'] as String);
  return water != null &&
          calc.doc(water['localDate'] as String, ws.repo.today).value! <= 1
      ? PondStatus.good
      : PondStatus.unknown;
}
