import 'package:flutter/material.dart';

import '../../../core/theme.dart';
import '../../../l10n/app_localizations.dart';
import '../data/workspace.dart';
import '../domain/medicine.dart';
import '../domain/summary.dart';
import 'format.dart';
import 'forms.dart';
import 'quick_entry_screen.dart';
import 'registers_screen.dart';
import 'stock_forms.dart';
import 'visits_screen.dart';
import 'widgets.dart';

/// One pond in three parts: how the crop stands, what was entered, and past
/// crops. The daily entry is always in reach at the bottom.
class PondScreen extends StatefulWidget {
  const PondScreen({
    super.key,
    required this.ws,
    required this.pondId,
    this.tab = 0,
  });

  final Workspace ws;
  final String pondId;

  /// The part to start with: summary, entries or past crops.
  final int tab;

  @override
  State<PondScreen> createState() => _PondScreenState();
}

class _PondScreenState extends State<PondScreen>
    with SingleTickerProviderStateMixin {
  late final _tabs = TabController(
    length: 3,
    vsync: this,
    initialIndex: widget.tab,
  )..addListener(() => setState(() {}));

  @override
  void dispose() {
    _tabs.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final ws = widget.ws;
    return WorkspaceListener(
      ws: ws,
      builder: (context) {
        final text = AppLocalizations.of(context);
        final pond = ws.repo.db.find('pond', widget.pondId);
        if (pond == null) return Scaffold(appBar: AppBar());
        final area = pond['areaM2'] as num;
        final crop = ws.repo.activeCrop(widget.pondId);
        final past = ws.repo
            .cropsOf(widget.pondId)
            .where((c) => c['status'] == 'closed')
            .toList();

        return Scaffold(
          appBar: AppBar(
            title: Text(pond['name'] as String),
            bottom: TabBar(
              controller: _tabs,
              tabs: [
                Tab(text: text.summaryTab),
                Tab(text: text.entriesTab),
                Tab(text: text.pastCrops),
              ],
            ),
          ),
          bottomNavigationBar: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (_bottom(context, crop) case final bottom?) ...[
                SyncStrip(ws: ws),
                bottom,
              ] else
                SyncFooter(ws: ws),
            ],
          ),
          body: ListView(
            key: ValueKey(_tabs.index),
            padding: const EdgeInsets.fromLTRB(
              Aqua.gutter,
              12,
              Aqua.gutter,
              24,
            ),
            children: switch (_tabs.index) {
              0 => [
                if (crop == null)
                  Padding(
                    padding: const EdgeInsets.only(top: 16),
                    child: Text(text.noCrop),
                  )
                else
                  _Summary(ws: ws, crop: crop, areaM2: area),
              ],
              1 =>
                crop == null
                    ? [Text(text.noEntries)]
                    : _entries(context, ws, crop['id'] as String),
              _ => [
                if (past.isEmpty) Text(text.noPastCrops),
                for (final old in past)
                  _ClosedCrop(ws: ws, crop: old, areaM2: area),
              ],
            },
          ),
        );
      },
    );
  }

  /// The one thing to do next, and the rest behind "More".
  Widget? _bottom(BuildContext context, Map<String, dynamic>? crop) {
    final ws = widget.ws;
    final can = ws.repo.can;
    final text = AppLocalizations.of(context);
    final preparing = crop?['status'] == 'preparation';
    final id = crop?['id'] as String?;

    final Widget? main;
    if (crop == null) {
      main = !can('crop.manage')
          ? null
          : FilledButton.icon(
              key: const Key('start-crop'),
              onPressed: () => showStartCrop(context, ws, widget.pondId),
              icon: const Icon(Icons.add),
              label: Text(text.startCrop),
            );
    } else if (preparing) {
      main = !can('crop.manage')
          ? null
          : FilledButton(
              key: const Key('record-stocking'),
              onPressed: () =>
                  showStartCrop(context, ws, widget.pondId, preparing: crop),
              child: Text(text.recordStocking),
            );
    } else {
      main = !can('entry.create')
          ? null
          : FilledButton.icon(
              key: const Key('daily-entry'),
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => QuickEntryScreen(ws: ws, cropId: id!),
                ),
              ),
              icon: const Icon(Icons.edit),
              label: Text(text.dailyEntry),
            );
    }

    final actions = id == null
        ? const <Choice<VoidCallback>>[]
        : _actions(context, id, preparing: preparing);
    if (main == null && actions.isEmpty) return null;
    return Material(
      color: Colors.white,
      shape: const Border(top: BorderSide(color: Aqua.line)),
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(
            horizontal: Aqua.gutter,
            vertical: 10,
          ),
          child: Row(
            children: [
              if (main != null) Expanded(flex: 3, child: main),
              if (main != null && actions.isNotEmpty) const SizedBox(width: 8),
              if (actions.isNotEmpty)
                Expanded(
                  flex: 2,
                  child: OutlinedButton.icon(
                    key: const Key('pond-actions'),
                    style: OutlinedButton.styleFrom(
                      minimumSize: const Size(48, 52),
                    ),
                    onPressed: () async {
                      final run = await showChoices(
                        context,
                        text.otherWork,
                        actions,
                      );
                      run?.call();
                    },
                    icon: const Icon(Icons.more_horiz),
                    label: Text(text.otherWork),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  List<Choice<VoidCallback>> _actions(
    BuildContext context,
    String id, {
    required bool preparing,
  }) {
    final ws = widget.ws;
    final can = ws.repo.can;
    final text = AppLocalizations.of(context);
    Choice<VoidCallback> action(
      String key,
      IconData icon,
      String label,
      VoidCallback onTap, {
      bool danger = false,
    }) => Choice(
      key: key,
      icon: icon,
      label: label,
      value: onTap,
      danger: danger,
    );
    return [
      if (can('visit.manage') || can('entry.create'))
        action(
          'visits',
          Icons.directions_walk,
          text.pondVisits,
          () => Navigator.of(context).push(
            MaterialPageRoute<void>(
              builder: (_) => VisitsScreen(ws: ws, pondId: widget.pondId),
            ),
          ),
        ),
      if (!preparing && can('entry.create'))
        action(
          'sampling',
          Icons.scale,
          text.addSampling,
          () => showSampling(context, ws, id),
        ),
      if (!preparing && can('crop.manage') && can('money.edit'))
        action(
          'harvest',
          Icons.agriculture,
          text.addHarvest,
          () => showHarvest(context, ws, id),
        ),
      if (!preparing && can('entry.create'))
        action(
          'treatment',
          Icons.medication,
          text.addMedicine,
          () => showStockUse(context, ws, id, treatment: true),
        ),
      if (can('lab.add'))
        action(
          'lab',
          Icons.biotech,
          text.addLab,
          () => showLabReport(context, ws, id),
        ),
      if (can('stock.manage'))
        action(
          'issue',
          Icons.outbox,
          text.useStockHere,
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
          text.setPrice,
          () => showExpectedPrice(context, ws, id),
        ),
      if (!preparing && can('entry.correct'))
        action(
          'survival',
          Icons.percent,
          text.setSurvival,
          () => showSurvival(context, ws, id),
        ),
      if (can('crop.manage'))
        action('close-crop', Icons.block, text.closeCrop, () async {
          if (await confirm(context, text.closeCropQuestion, text.closeCrop)) {
            ws.repo.closeCrop(id);
            ws.save();
          }
        }, danger: true),
    ];
  }
}

/// How the running crop stands. Money only for those who may see it.
class _Summary extends StatelessWidget {
  const _Summary({required this.ws, required this.crop, required this.areaM2});

  final Workspace ws;
  final Map<String, dynamic> crop;
  final num areaM2;

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final id = crop['id'] as String;
    final preparing = crop['status'] == 'preparation';
    final s = CropSummary.of(ws.repo, crop, areaM2);
    final risk = residueRisk(ws.repo, id);
    final money = ws.repo.can('money.view');
    // Each figure opens the entries it is worked out from.
    VoidCallback to(Register register) =>
        () => openRegister(
          context,
          ws,
          register,
          pondId: crop['pondId'] as String,
        );
    String? map(num? value, String Function(num) show) =>
        value == null ? null : show(value);
    Widget box(List<Widget> children) => Card(
      margin: EdgeInsets.zero,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: children,
        ),
      ),
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const SizedBox(height: 4),
        if (risk != null)
          NoticeCard(
            key: const Key('residue'),
            icon: Icons.warning,
            title: residueText(text, risk),
            urgent: true,
          ),
        if (preparing)
          Text(
            text.inPreparation,
            style: Theme.of(context).textTheme.titleMedium,
          )
        else
          box([PondFacts(ws: ws, crop: crop, areaM2: areaM2, links: true)]),
        Heading(text.shrimpHeading),
        box([
          Metric(
            text.averageWeight,
            map(s.abwG, (v) => '${number(v)} g'),
            missing: text.needsSampling,
            onTap: to(Register.growth),
          ),
          Metric(
            text.countPerKg,
            map(s.countPerKg, number),
            missing: text.needsSampling,
            onTap: to(Register.growth),
          ),
          Metric(
            text.dailyGrowth,
            map(s.adg, (v) => '${number(v)} g'),
            missing: text.needsTwoSamplings,
            onTap: to(Register.growth),
          ),
          Metric(
            text.survival,
            map(
              s.survivalBp,
              (v) =>
                  '${number(v / 100)}% (${s.survivalByOwner ? text.byOwner : text.fromDeaths})',
            ),
            onTap: to(Register.deaths),
          ),
          Metric(
            text.biomass,
            map(s.biomassG, (v) => '${kg(v)} kg'),
            missing: text.needsSampling,
            onTap: to(Register.growth),
          ),
          Metric(text.feedUsed, '${kg(s.feedG)} kg', onTap: to(Register.feed)),
          Metric(
            'FCR',
            map(s.fcr, number),
            missing: text.needsSampling,
            onTap: to(Register.feed),
          ),
          if (s.harvestedG > 0)
            Metric(
              text.harvested,
              '${kg(s.harvestedG)} kg',
              onTap: to(Register.harvest),
            ),
        ]),
        if (money) ...[
          Heading(text.moneyHeading),
          box([
            Metric(
              text.costSoFar,
              rupees(s.costPaise),
              onTap: to(Register.costs),
            ),
            if (s.stockCostPaise > 0)
              Metric(
                text.fromStock,
                rupees(s.stockCostPaise),
                onTap: to(Register.medicine),
              ),
            if (s.costIncomplete)
              Text(
                text.costIncomplete,
                style: TextStyle(color: Theme.of(context).colorScheme.error),
              ),
            Metric(
              text.costPerKg,
              map(s.costPerKgPaise, rupees),
              missing: text.needsSampling,
            ),
            if (s.harvestedG > 0)
              Metric(
                text.revenue,
                rupees(s.revenuePaise),
                onTap: to(Register.harvest),
              ),
            Metric(
              text.expectedProfit,
              map(s.expectedProfitPaise, rupees),
              missing: s.biomassG == null
                  ? text.needsSampling
                  : text.needsPrice,
              onTap: to(Register.price),
            ),
            if (s.expectedProfitPaise != null)
              Text(
                text.expectedProfitNote,
                style: Theme.of(context).textTheme.bodySmall,
              ),
          ]),
        ],
      ],
    );
  }
}

IconData entryIcon(String type) => switch (type) {
  'feed' || 'check_tray' => Icons.restaurant,
  'water' => Icons.water_drop_outlined,
  'mortality' => Icons.trending_down,
  'sampling' => Icons.scale,
  'harvest' => Icons.agriculture,
  'treatment' => Icons.medication,
  'issue' => Icons.outbox,
  'lab' => Icons.biotech,
  'expense' => Icons.currency_rupee,
  'expected_price' => Icons.sell,
  'survival' => Icons.percent,
  _ => Icons.notes,
};

/// Every entry of the crop, newest first, one card a day.
List<Widget> _entries(BuildContext context, Workspace ws, String id) {
  final text = AppLocalizations.of(context);
  final can = ws.repo.can;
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
  if (entries.isEmpty) return [Text(text.noEntries)];

  final days = <String, List<Widget>>{};
  for (final (kind, entry) in entries) {
    final by = authorOf(text, entry);
    (days[entry['localDate'] as String] ??= []).add(
      ListTile(
        leading: Icon(entryIcon(entry['type'] as String), color: Aqua.main),
        title: Text(describe(text, entry, ws.repo)),
        subtitle: by == null ? null : Text(by),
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
    );
  }
  return [
    for (final MapEntry(key: day, value: lines) in days.entries) ...[
      Heading(day == ws.repo.today ? '${text.todayHeading} · $day' : day),
      LineGroup(lines),
    ],
  ];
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
    VoidCallback to(Register register) =>
        () => openRegister(
          context,
          ws,
          register,
          pondId: crop['pondId'] as String,
        );

    return Card(
      child: ExpansionTile(
        title: Text('${crop['startDate']}'),
        subtitle: Text(
          money
              ? '${text.profit}: ${rupees(s.profitPaise ?? 0)}'
              : '${text.harvested}: ${kg(s.harvestedG)} kg',
        ),
        childrenPadding: const EdgeInsets.all(16),
        children: [
          Metric(
            text.harvested,
            '${kg(s.harvestedG)} kg',
            onTap: to(Register.harvest),
          ),
          if (money)
            Metric(
              text.revenue,
              rupees(s.revenuePaise),
              onTap: to(Register.harvest),
            ),
          if (money)
            Metric(
              text.totalCost,
              rupees(s.costPaise),
              onTap: to(Register.costs),
            ),
          if (money && s.costIncomplete) Text(text.costIncomplete),
          if (money) Metric(text.profit, map(s.profitPaise, rupees)),
          if (money) Metric(text.costPerKg, map(s.costPerKgPaise, rupees)),
          if (money)
            Metric(text.profitPerAcre, map(s.profitPerAcrePaise, rupees)),
          if (money) Metric('ROI', map(s.roiPercent, (v) => '${number(v)}%')),
          Metric('FCR', map(s.fcr, number), onTap: to(Register.feed)),
          Metric(
            text.survival,
            map(s.finalSurvivalPercent, (v) => '${number(v)}%'),
            onTap: to(Register.deaths),
          ),
          Metric(text.feedUsed, '${kg(s.feedG)} kg', onTap: to(Register.feed)),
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
