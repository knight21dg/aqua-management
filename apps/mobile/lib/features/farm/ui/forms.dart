import 'package:flutter/material.dart';

import '../../../l10n/app_localizations.dart';
import '../../onboarding/domain/area.dart';
import '../data/repository.dart';
import '../data/workspace.dart';
import '../domain/medicine.dart';
import '../domain/summary.dart';
import 'form_screen.dart';
import 'format.dart';
import 'widgets.dart' show pondOf;

void _open(BuildContext context, FormScreen screen) =>
    Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => screen));

String _text(Map<String, Object?> v, String name) =>
    (v[name] as String? ?? '').trim();

String? _optionalText(Map<String, Object?> v, String name) {
  final value = _text(v, name);
  return value.isEmpty ? null : value;
}

typedef _Check = String? Function(Object?, Map<String, Object?>);

_Check _required(AppLocalizations t) =>
    (value, _) => (value as String).trim().isEmpty ? t.required : null;

_Check _whole(AppLocalizations t, int max, {int min = 1}) => (value, _) {
  final n = int.tryParse((value as String).trim());
  return n == null || n < min || n > max ? t.enterNumber : null;
};

_Check _amount(
  AppLocalizations t,
  int scale,
  int max, {
  bool allowZero = false,
}) => (value, _) {
  final n = parseScaled(value as String, scale, allowZero: allowZero);
  return n == null || n > max ? t.enterNumber : null;
};

void showStartCrop(
  BuildContext context,
  Workspace ws,
  String pondId, {
  Map<String, dynamic>? preparing,
}) {
  final t = AppLocalizations.of(context);
  bool stocked(Map<String, Object?> v) =>
      preparing != null || v['stocked'] == true;
  _open(
    context,
    FormScreen(
      title: preparing == null ? t.startCrop : t.recordStocking,
      place: ws.repo.db.find('pond', pondId)!['name'] as String,
      items: [
        if (preparing == null) ...[
          FormItem(
            'species',
            t.species,
            kind: FieldKind.choice,
            choices: {'vannamei': t.vannamei, 'black_tiger': t.blackTiger},
          ),
          FormItem(
            'stocked',
            t.alreadyStocked,
            kind: FieldKind.toggle,
            initial: true,
          ),
        ],
        FormItem('date', t.stockingDate, kind: FieldKind.date),
        FormItem(
          'count',
          t.seedCount,
          kind: FieldKind.whole,
          check: (value, all) =>
              stocked(all) ? _whole(t, 100000000)(value, all) : null,
        ),
        FormItem('hatchery', t.hatchery),
      ],
      onSave: (v) {
        final date = v['date'] as String;
        final count = stocked(v) ? int.parse(_text(v, 'count')) : null;
        if (preparing != null) {
          ws.repo.stockCrop(
            preparing['id'] as String,
            date,
            count!,
            hatchery: _optionalText(v, 'hatchery'),
          );
        } else {
          ws.repo.startCrop(
            pondId,
            v['species'] as String,
            stockingDate: count == null ? null : date,
            plCount: count,
            hatchery: count == null ? null : _optionalText(v, 'hatchery'),
          );
        }
        ws.save();
      },
    ),
  );
}

/// Asks to look again at a sample whose average weight is hard to believe.
String? _sampleWarning(
  AppLocalizations t,
  FarmRepository repo,
  String cropId,
  String date,
  int count,
  int weightG,
) {
  // A sample of the same day is replaced, so it is not compared with.
  final before = repo
      .records(cropId, type: 'sampling')
      .where((r) => (r['localDate'] as String).compareTo(date) < 0)
      .lastOrNull;
  final data = before?['data'] as Map?;
  final odd = unlikelySample(
    count,
    weightG,
    date,
    stockingDate: repo.db.find('crop', cropId)?['stockingDate'] as String?,
    previous: data == null
        ? null
        : (
            date: before!['localDate'] as String,
            averageG: (data['totalWeightG'] as num) / (data['count'] as num),
          ),
  );
  if (odd == null) return null;
  final average = number(odd.averageG);
  return switch (odd.previousG) {
    final last? => t.oddSampleAfter(count, weightG, average, number(last)),
    null => t.oddSample(count, weightG, average),
  };
}

void showSampling(BuildContext context, Workspace ws, String cropId) {
  final t = AppLocalizations.of(context);
  _open(
    context,
    FormScreen(
      title: t.addSampling,
      place: pondOf(ws.repo, cropId),
      note: t.samplingNote,
      items: [
        FormItem('date', t.date, kind: FieldKind.date),
        FormItem(
          'count',
          t.sampleCount,
          kind: FieldKind.whole,
          check: _whole(t, 100000),
        ),
        FormItem(
          'weight',
          t.sampleWeight,
          kind: FieldKind.whole,
          check: _whole(t, 10000000),
        ),
      ],
      warn: (v) => _sampleWarning(
        t,
        ws.repo,
        cropId,
        v['date'] as String,
        int.parse(_text(v, 'count')),
        int.parse(_text(v, 'weight')),
      ),
      onSave: (v) {
        final date = v['date'] as String;
        final existing = ws.repo
            .records(cropId, type: 'sampling', date: date)
            .firstOrNull;
        ws.repo.addRecords(cropId, date, [
          NewRecord('sampling', {
            'count': int.parse(_text(v, 'count')),
            'totalWeightG': int.parse(_text(v, 'weight')),
          }, supersedes: existing?['id'] as String?),
        ]);
        ws.save();
      },
    ),
  );
}

void showHarvest(BuildContext context, Workspace ws, String cropId) {
  final t = AppLocalizations.of(context);
  final freeFrom = ws.repo.withdrawalEnds(cropId);
  bool inWithdrawal(Object? date) =>
      freeFrom != null && (date as String).compareTo(freeFrom) < 0;
  _open(
    context,
    FormScreen(
      title: t.addHarvest,
      place: pondOf(ws.repo, cropId),
      items: [
        FormItem(
          'date',
          t.date,
          kind: FieldKind.date,
          // OPS-08: warn, and let the owner decide.
          check: (value, all) => inWithdrawal(value) && all['anyway'] != true
              ? t.withdrawalWarning(freeFrom!)
              : null,
        ),
        if (freeFrom != null)
          // The reason is shown with the switch, before anything is saved.
          // A backdated harvest can fall inside a period that has since ended.
          FormItem(
            'anyway',
            t.harvestAnyway,
            kind: FieldKind.toggle,
            hint: t.withdrawalWarning(freeFrom),
            show: (all) => inWithdrawal(all['date']),
          ),
        FormItem(
          'weight',
          t.weightKg,
          kind: FieldKind.decimal,
          check: _amount(t, 1000, 1000000000),
        ),
        FormItem(
          'count',
          t.countPerKg,
          kind: FieldKind.decimal,
          check: (value, _) {
            final n = parseDecimal(value as String);
            return n == null || n < 1 || n > 10000 ? t.enterNumber : null;
          },
        ),
        FormItem(
          'price',
          t.pricePerKg,
          kind: FieldKind.decimal,
          check: _amount(t, 100, 10000000, allowZero: true),
        ),
        FormItem(
          'deductions',
          t.deductions,
          kind: FieldKind.decimal,
          initial: '0',
          check: _amount(t, 100, 1000000000000, allowZero: true),
        ),
        FormItem('buyer', t.buyer),
        FormItem('final', t.finalHarvest, kind: FieldKind.toggle),
      ],
      note: t.finalHarvestNote,
      warn: (_) => switch (residueRisk(ws.repo, cropId)) {
        final risk? => residueText(t, risk),
        null => null,
      },
      onSave: (v) {
        ws.repo.addHarvest(
          cropId,
          v['date'] as String,
          weightG: parseScaled(_text(v, 'weight'), 1000)!,
          countPerKg: parseDecimal(_text(v, 'count'))!,
          isFinal: v['final'] as bool,
          pricePerKgPaise: parseScaled(
            _text(v, 'price'),
            100,
            allowZero: true,
          )!,
          deductionsPaise: parseScaled(
            _text(v, 'deductions'),
            100,
            allowZero: true,
          )!,
          buyer: _optionalText(v, 'buyer'),
        );
        ws.save();
      },
    ),
  );
}

/// What a laboratory reported on the crop.
void showLabReport(BuildContext context, Workspace ws, String cropId) {
  final t = AppLocalizations.of(context);
  bool found(Map<String, Object?> v) => v['result'] == 'found';
  _open(
    context,
    FormScreen(
      title: t.addLab,
      place: pondOf(ws.repo, cropId),
      items: [
        FormItem(
          'test',
          t.labTest,
          kind: FieldKind.choice,
          choices: {for (final k in labTests) k: labTestName(t, k)},
        ),
        // Nothing is chosen beforehand: a clear report ends a warning.
        FormItem(
          'result',
          t.labResult,
          kind: FieldKind.choice,
          initial: '',
          choices: {'clear': t.labClear, 'found': t.labFound},
          check: (v, _) => v == '' ? t.required : null,
        ),
        FormItem(
          'found',
          t.labWhat,
          show: found,
          check: (v, all) =>
              found(all) && (v as String).trim().isEmpty ? t.required : null,
        ),
        FormItem('date', t.sampleDate, kind: FieldKind.date),
        FormItem('lab', t.labName),
        FormItem('report', t.reportNumber, maxLength: 60),
      ],
      onSave: (v) {
        ws.repo.addRecords(cropId, v['date'] as String, [
          NewRecord('lab', {
            'test': v['test'],
            'result': v['result'],
            if (found(v)) 'found': _text(v, 'found'),
            'lab': ?_optionalText(v, 'lab'),
            'reportNo': ?_optionalText(v, 'report'),
          }),
        ]);
        ws.save();
      },
    ),
  );
}

void showExpense(BuildContext context, Workspace ws, String cropId) {
  final t = AppLocalizations.of(context);
  final pondId = ws.repo.db.find('crop', cropId)!['pondId'] as String;
  final farmId = ws.repo.db.find('pond', pondId)!['farmId'] as String;
  _open(
    context,
    FormScreen(
      title: t.addExpense,
      place: pondOf(ws.repo, cropId),
      items: [
        FormItem(
          'category',
          t.category,
          kind: FieldKind.choice,
          choices: {for (final c in expenseCategories) c: categoryName(t, c)},
          check: (value, _) => ws.repo.boughtIntoStock(farmId, value as String)
              ? t.useStock
              : null,
        ),
        FormItem(
          'amount',
          t.amountRupees,
          kind: FieldKind.decimal,
          check: _amount(t, 100, 1000000000000),
        ),
        FormItem('date', t.date, kind: FieldKind.date),
        FormItem('note', t.note),
      ],
      onSave: (v) {
        ws.repo.addMoney(cropId, 'expense', {
          'category': v['category'],
          'amountPaise': parseScaled(_text(v, 'amount'), 100),
          'note': ?_optionalText(v, 'note'),
        }, date: v['date'] as String);
        ws.save();
      },
    ),
  );
}

void showExpectedPrice(BuildContext context, Workspace ws, String cropId) {
  final t = AppLocalizations.of(context);
  final last = ws.repo.money(cropId, type: 'expected_price').lastOrNull;
  final data = last?['data'] as Map?;
  _open(
    context,
    FormScreen(
      title: t.setPrice,
      place: pondOf(ws.repo, cropId),
      note: t.expectedPriceNote,
      items: [
        FormItem(
          'price',
          t.pricePerKg,
          kind: FieldKind.decimal,
          initial: data == null
              ? ''
              : number((data['pricePerKgPaise'] as num) / 100),
          check: _amount(t, 100, 10000000),
        ),
        FormItem(
          'deduction',
          t.deductionPercent,
          kind: FieldKind.decimal,
          initial: data == null
              ? '0'
              : number((data['deductionBp'] as num) / 100),
          check: _amount(t, 100, 10000, allowZero: true),
        ),
      ],
      onSave: (v) {
        ws.repo.addMoney(cropId, 'expected_price', {
          'pricePerKgPaise': parseScaled(_text(v, 'price'), 100),
          'deductionBp': parseScaled(
            _text(v, 'deduction'),
            100,
            allowZero: true,
          ),
        });
        ws.save();
      },
    ),
  );
}

void showSurvival(BuildContext context, Workspace ws, String cropId) {
  final t = AppLocalizations.of(context);
  _open(
    context,
    FormScreen(
      title: t.setSurvival,
      place: pondOf(ws.repo, cropId),
      note: t.survivalNote,
      items: [
        FormItem(
          'percent',
          t.survivalPercentLabel,
          kind: FieldKind.decimal,
          check: _amount(t, 100, 10000, allowZero: true),
        ),
      ],
      onSave: (v) {
        final today = ws.repo.today;
        final existing = ws.repo
            .records(cropId, type: 'survival', date: today)
            .firstOrNull;
        ws.repo.addRecords(cropId, today, [
          NewRecord('survival', {
            'survivalBp': parseScaled(
              _text(v, 'percent'),
              100,
              allowZero: true,
            ),
          }, supersedes: existing?['id'] as String?),
        ]);
        ws.save();
      },
    ),
  );
}

void showAddPond(BuildContext context, Workspace ws) {
  final t = AppLocalizations.of(context);
  final farms = {
    for (final f in ws.repo.farms) f['id'] as String: f['name'] as String,
  };
  if (farms.isEmpty) return;
  _open(
    context,
    FormScreen(
      title: t.addPond,
      items: [
        FormItem('farm', t.farmName, kind: FieldKind.choice, choices: farms),
        FormItem('name', t.pondName, check: _required(t)),
        FormItem(
          'unit',
          t.sizeUnit,
          kind: FieldKind.choice,
          choices: {
            AreaUnit.acre.name: t.acres,
            AreaUnit.cent.name: t.cents,
            AreaUnit.squareMetre.name: t.squareMetres,
          },
        ),
        FormItem(
          'size',
          t.pondSize,
          kind: FieldKind.decimal,
          check: (value, all) =>
              parseArea(
                    value as String,
                    AreaUnit.values.byName(all['unit'] as String),
                  ) ==
                  null
              ? t.invalidSize
              : null,
        ),
        FormItem(
          'depth',
          t.depthM,
          kind: FieldKind.decimal,
          check: (value, _) {
            final text = (value as String).trim();
            if (text.isEmpty) return null;
            final n = parseScaled(text, 100);
            return n == null || n < 10 || n > 2000 ? t.enterNumber : null;
          },
        ),
        FormItem(
          'type',
          t.pondType,
          kind: FieldKind.choice,
          choices: {'earthen': t.earthen, 'lined': t.lined},
        ),
        FormItem(
          'aerators',
          t.aerators,
          kind: FieldKind.whole,
          check: (value, all) => (value as String).trim().isEmpty
              ? null
              : _whole(t, 200, min: 0)(value, all),
        ),
      ],
      onSave: (v) {
        final depth = parseScaled(_text(v, 'depth'), 100);
        ws.repo.addPond(
          v['farm'] as String,
          _text(v, 'name'),
          parseArea(
            _text(v, 'size'),
            AreaUnit.values.byName(v['unit'] as String),
          )!,
          depthM: depth == null ? null : depth / 100,
          pondType: v['type'] as String,
          aeratorCount: int.tryParse(_text(v, 'aerators')),
        );
        ws.save();
      },
    ),
  );
}

void showAddFarm(BuildContext context, Workspace ws) {
  final t = AppLocalizations.of(context);
  _open(
    context,
    FormScreen(
      title: t.addFarm,
      items: [
        FormItem('name', t.farmName, check: _required(t)),
        FormItem('place', t.place),
      ],
      onSave: (v) {
        ws.repo.addFarm(_text(v, 'name'), place: _optionalText(v, 'place'));
        ws.save();
      },
    ),
  );
}
