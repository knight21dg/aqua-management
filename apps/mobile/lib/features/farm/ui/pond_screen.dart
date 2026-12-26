import 'package:flutter/material.dart';

import '../../../core/theme.dart';
import '../../../l10n/app_localizations.dart';
import '../data/workspace.dart';
import '../domain/medicine.dart';
import '../domain/summary.dart';
import 'format.dart';
import 'forms.dart';
import 'quick_entry_screen.dart';
import 'stock_forms.dart';
import 'widgets.dart';

/// One pond: the running crop with its figures and entries, and past crops.
class PondScreen extends StatelessWidget {
  const PondScreen({super.key, required this.ws, required this.pondId});

  final Workspace ws;
  final String pondId;

  @override
  Widget build(BuildContext context) {
    return WorkspaceListener(
      ws: ws,
      builder: (context) {
        final text = AppLocalizations.of(context);
        final pond = ws.repo.db.find('pond', pondId);
        if (pond == null) return Scaffold(appBar: AppBar());
        final area = pond['areaM2'] as num;
        final crops = ws.repo.cropsOf(pondId);
        final crop = ws.repo.activeCrop(pondId);
        final past = crops.where((c) => c['status'] == 'closed').toList();

        return Scaffold(
          appBar: AppBar(title: Text(pond['name'] as String)),
          body: ListView(
            padding: const EdgeInsets.only(bottom: 32),
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(
                  Aqua.gutter,
                  12,
                  Aqua.gutter,
                  0,
                ),
                child: SyncChip(ws: ws),
              ),
              if (crop == null && ws.repo.can('crop.manage'))
                Padding(
                  padding: const EdgeInsets.all(Aqua.gutter),
                  child: FilledButton.icon(
                    key: const Key('start-crop'),
                    onPressed: () => showStartCrop(context, ws, pondId),
                    icon: const Icon(Icons.add),
                    label: Text(text.startCrop),
                  ),
                )
              else if (crop != null)
                _ActiveCrop(ws: ws, crop: crop, areaM2: area),
              if (past.isNotEmpty) ...[
                Padding(
                  padding: const EdgeInsets.fromLTRB(
                    Aqua.gutter,
                    24,
                    Aqua.gutter,
                    8,
                  ),
                  child: Text(
                    text.pastCrops,
                    style: Theme.of(context).textTheme.titleMedium,
                  ),
                ),
                for (final old in past)
                  _ClosedCrop(ws: ws, crop: old, areaM2: area),
              ],
            ],
          ),
        );
      },
    );
  }
}

class _ActiveCrop extends StatelessWidget {
  const _ActiveCrop({
    required this.ws,
    required this.crop,
    required this.areaM2,
  });

  final Workspace ws;
  final Map<String, dynamic> crop;
  final num areaM2;

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final id = crop['id'] as String;
    final preparing = crop['status'] == 'preparation';
    final s = CropSummary.of(ws.repo, crop, areaM2);
    String? map(num? value, String Function(num) show) =>
        value == null ? null : show(value);

    Widget action(
      String key,
      IconData icon,
      String label,
      VoidCallback onTap,
    ) => OutlinedButton.icon(
      key: Key(key),
      style: OutlinedButton.styleFrom(minimumSize: const Size(48, 52)),
      onPressed: onTap,
      icon: Icon(icon),
      label: Text(label),
    );

    final can = ws.repo.can;
    final risk = residueRisk(ws.repo, id);
    final money = can('money.view');
    bool removable(String kind, Map<String, dynamic> entry) => kind == 'money'
        // One share of a farm's bill goes with the whole bill, on the website.
        ? can('money.edit') && (entry['data'] as Map)['shared'] == null
        : can('entry.correct') &&
              (entry['type'] != 'harvest' ||
                  can('crop.manage') && can('money.edit'));

    final entries =
        [
          for (final r in ws.repo.records(id)) ('record', r),
          for (final m in ws.repo.money(id))
            if (m['type'] != 'harvest_money') ('money', m),
        ]..sort(
          (a, b) => '${b.$2['localDate']}${b.$2['occurredAt']}'.compareTo(
            '${a.$2['localDate']}${a.$2['occurredAt']}',
          ),
        );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.all(Aqua.gutter),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (risk != null) ...[
                Text(
                  key: const Key('residue'),
                  residueText(text, risk),
                  style: TextStyle(
                    color: Theme.of(context).colorScheme.error,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 12),
              ],
              if (preparing && can('crop.manage')) ...[
                Text(
                  text.inPreparation,
                  style: Theme.of(context).textTheme.titleMedium,
                ),
                const SizedBox(height: 12),
                FilledButton(
                  key: const Key('record-stocking'),
                  onPressed: () => showStartCrop(
                    context,
                    ws,
                    crop['pondId'] as String,
                    preparing: crop,
                  ),
                  child: Text(text.recordStocking),
                ),
              ] else if (!preparing && can('entry.create'))
                FilledButton.icon(
                  key: const Key('daily-entry'),
                  onPressed: () {
                    Navigator.of(context).push(
                      MaterialPageRoute<void>(
                        builder: (_) => QuickEntryScreen(ws: ws, cropId: id),
                      ),
                    );
                  },
                  icon: const Icon(Icons.edit),
                  label: Text(text.dailyEntry),
                ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  if (!preparing && can('entry.create'))
                    action(
                      'sampling',
                      Icons.scale,
                      text.sampling,
                      () => showSampling(context, ws, id),
                    ),
                  if (!preparing && can('crop.manage') && can('money.edit'))
                    action(
                      'harvest',
                      Icons.agriculture,
                      text.harvest,
                      () => showHarvest(context, ws, id),
                    ),
                  if (!preparing && can('entry.create'))
                    action(
                      'treatment',
                      Icons.medication,
                      text.medicineDose,
                      () => showStockUse(context, ws, id, treatment: true),
                    ),
                  if (can('entry.correct'))
                    action(
                      'lab',
                      Icons.biotech,
                      text.labReport,
                      () => showLabReport(context, ws, id),
                    ),
                  if (can('stock.manage'))
                    action(
                      'issue',
                      Icons.outbox,
                      text.issueStock,
                      () => showStockUse(context, ws, id),
                    ),
                  if (can('money.edit'))
                    action(
                      'expense',
                      Icons.currency_rupee,
                      text.addExpense,
                      () => showExpense(context, ws, id),
                    ),
                  if (!preparing && can('money.edit'))
                    action(
                      'price',
                      Icons.sell,
                      text.expectedPrice,
                      () => showExpectedPrice(context, ws, id),
                    ),
                  if (!preparing && can('entry.correct'))
                    action(
                      'survival',
                      Icons.percent,
                      text.survival,
                      () => showSurvival(context, ws, id),
                    ),
                  if (can('crop.manage'))
                    action('close-crop', Icons.block, text.closeCrop, () async {
                      if (await confirm(
                        context,
                        text.closeCropQuestion,
                        text.closeCrop,
                      )) {
                        ws.repo.closeCrop(id);
                        ws.save();
                      }
                    }),
                ],
              ),
              const SizedBox(height: 16),
              Metric(text.cultureDay, s.doc?.toString()),
              Metric(
                text.averageWeight,
                map(s.abwG, (v) => '${number(v)} g'),
                missing: text.needsSampling,
              ),
              Metric(
                text.countPerKg,
                map(s.countPerKg, number),
                missing: text.needsSampling,
              ),
              Metric(
                text.dailyGrowth,
                map(s.adg, (v) => '${number(v)} g'),
                missing: text.needsTwoSamplings,
              ),
              Metric(
                text.survival,
                map(
                  s.survivalBp,
                  (v) =>
                      '${number(v / 100)}% (${s.survivalByOwner ? text.byOwner : text.fromDeaths})',
                ),
              ),
              Metric(
                text.biomass,
                map(s.biomassG, (v) => '${kg(v)} kg'),
                missing: text.needsSampling,
              ),
              Metric(text.feedUsed, '${kg(s.feedG)} kg'),
              Metric('FCR', map(s.fcr, number), missing: text.needsSampling),
              if (money) Metric(text.costSoFar, rupees(s.costPaise)),
              if (money && s.stockCostPaise > 0)
                Metric(text.fromStock, rupees(s.stockCostPaise)),
              if (money && s.costIncomplete)
                Text(
                  text.costIncomplete,
                  style: TextStyle(color: Theme.of(context).colorScheme.error),
                ),
              if (money)
                Metric(
                  text.costPerKg,
                  map(s.costPerKgPaise, rupees),
                  missing: text.needsSampling,
                ),
              if (s.harvestedG > 0) ...[
                Metric(text.harvested, '${kg(s.harvestedG)} kg'),
                if (money) Metric(text.revenue, rupees(s.revenuePaise)),
              ],
              if (money)
                Metric(
                  text.expectedProfit,
                  map(s.expectedProfitPaise, rupees),
                  missing: s.biomassG == null
                      ? text.needsSampling
                      : text.needsPrice,
                ),
              if (money && s.expectedProfitPaise != null)
                Text(
                  text.expectedProfitNote,
                  style: Theme.of(context).textTheme.bodySmall,
                ),
            ],
          ),
        ),
        for (final (kind, entry) in entries)
          ListTile(
            title: Text(describe(text, entry, ws.repo)),
            subtitle: Text(
              [
                entry['localDate'] as String,
                ?authorOf(text, entry),
              ].join(' · '),
            ),
            trailing: !removable(kind, entry)
                ? null
                : IconButton(
                    tooltip: text.remove,
                    icon: const Icon(Icons.delete_outline),
                    onPressed: () async {
                      if (await confirm(
                        context,
                        '${text.removeQuestion}\n\n${describe(text, entry, ws.repo)}',
                        text.remove,
                      )) {
                        ws.repo.voidEntry(kind, entry['id'] as String);
                        ws.save();
                      }
                    },
                  ),
          ),
      ],
    );
  }
}

class _ClosedCrop extends StatelessWidget {
  const _ClosedCrop({
    required this.ws,
    required this.crop,
    required this.areaM2,
  });

  final Workspace ws;
  final Map<String, dynamic> crop;
  final num areaM2;

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final s = CropSummary.of(ws.repo, crop, areaM2);
    String? map(num? value, String Function(num) show) =>
        value == null ? null : show(value);

    final money = ws.repo.can('money.view');

    return Card(
      margin: const EdgeInsets.symmetric(horizontal: Aqua.gutter, vertical: 4),
      child: ExpansionTile(
        title: Text('${crop['startDate']}'),
        subtitle: Text(
          money
              ? '${text.profit}: ${rupees(s.profitPaise ?? 0)}'
              : '${text.harvested}: ${kg(s.harvestedG)} kg',
        ),
        childrenPadding: const EdgeInsets.all(16),
        children: [
          Metric(text.harvested, '${kg(s.harvestedG)} kg'),
          if (money) Metric(text.revenue, rupees(s.revenuePaise)),
          if (money) Metric(text.totalCost, rupees(s.costPaise)),
          if (money && s.costIncomplete) Text(text.costIncomplete),
          if (money) Metric(text.profit, map(s.profitPaise, rupees)),
          if (money) Metric(text.costPerKg, map(s.costPerKgPaise, rupees)),
          if (money)
            Metric(text.profitPerAcre, map(s.profitPerAcrePaise, rupees)),
          if (money) Metric('ROI', map(s.roiPercent, (v) => '${number(v)}%')),
          Metric('FCR', map(s.fcr, number)),
          Metric(
            text.survival,
            map(s.finalSurvivalPercent, (v) => '${number(v)}%'),
          ),
          Metric(text.feedUsed, '${kg(s.feedG)} kg'),
          if (s.stockCostNowPaise case final now?
              when money && ws.repo.can('crop.manage')) ...[
            Text(text.stockCostNow(rupees(now))),
            TextButton(
              key: const Key('recost'),
              onPressed: () {
                ws.repo.recost(crop['id'] as String);
                ws.save();
              },
              child: Text(text.updateStockCost),
            ),
          ],
          if (ws.repo.canReopen(crop) &&
              ws.repo.can('crop.manage') &&
              ws.repo.can('company.manage'))
            TextButton(
              key: const Key('reopen-crop'),
              onPressed: () async {
                if (await confirm(
                  context,
                  text.reopenCropQuestion,
                  text.reopenCrop,
                )) {
                  ws.repo.reopenCrop(crop['id'] as String);
                  ws.save();
                }
              },
              child: Text(text.reopenCrop),
            ),
          if (ws.repo.canUndoHarvest(crop) &&
              ws.repo.can('entry.correct') &&
              ws.repo.can('money.edit'))
            TextButton(
              key: const Key('undo-harvest'),
              onPressed: () async {
                if (await confirm(
                  context,
                  text.undoHarvestQuestion,
                  text.undoHarvest,
                )) {
                  final harvest = ws.repo.finalHarvest(crop['id'] as String)!;
                  ws.repo.voidEntry('record', harvest['id'] as String);
                  ws.save();
                }
              },
              child: Text(text.undoHarvest),
            ),
        ],
      ),
    );
  }
}
