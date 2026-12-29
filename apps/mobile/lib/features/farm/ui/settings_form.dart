import 'package:flutter/material.dart';

import '../../../l10n/app_localizations.dart';
import '../data/workspace.dart';
import '../domain/alerts.dart';
import 'form_screen.dart';
import 'format.dart';

const _highest = <String, double>{
  'doMgL': 30,
  'ph': 14,
  'tempC': 50,
  'salinityPpt': 60,
  'ammoniaMgL': 100,
  'nitriteMgL': 100,
  'alkalinityMgL': 1000,
  'transparencyCm': 500,
};

/// A farm's safe ranges and reminder time. An empty limit raises no alert.
void showFarmSettings(BuildContext context, Workspace ws, String farmId) {
  final t = AppLocalizations.of(context);
  final limits = ws.repo.limitsOf(farmId);

  FormItem limit(String key, String label, double highest, {String? below}) =>
      FormItem(
        key,
        label,
        kind: FieldKind.decimal,
        initial: limits[key] == null ? '' : number(limits[key]!),
        check: (value, all) {
          final text = (value as String).trim();
          if (text.isEmpty) return null;
          final n = parseDecimal(text);
          if (n == null || n < 0 || n > highest) return t.enterNumber;
          // A lower bound must not pass its upper bound.
          final upper = below == null
              ? null
              : parseDecimal(all[below] as String);
          return upper != null && n > upper ? t.lowAboveHigh : null;
        },
      );

  // The reminder belongs to the farm's set-up, not to its water limits.
  final setUp = ws.repo.can('farm.manage');
  final items = <FormItem>[
    if (setUp)
      FormItem(
        'reminder',
        t.reminderTime,
        initial: ws.repo.reminderTimeOf(farmId) ?? '',
        check: (value, _) {
          final text = (value as String).trim();
          return text.isEmpty ||
                  RegExp(r'^([01]\d|2[0-3]):[0-5]\d$').hasMatch(text)
              ? null
              : t.invalidTime;
        },
      ),
  ];
  for (final p in parameters) {
    final name = parameterName(t, p.key);
    final highest = _highest[p.key]!;
    if (p.critical != null) {
      items.add(
        limit(p.critical!, '$name · ${t.criticalBelow}', highest, below: p.min),
      );
    }
    if (p.min != null) {
      items.add(limit(p.min!, '$name · ${t.minimum}', highest, below: p.max));
    }
    if (p.max != null) {
      items.add(limit(p.max!, '$name · ${t.maximum}', highest));
    }
    if (p.key == 'ph') items.add(limit('phSwing', t.phSwing, 14));
  }

  Navigator.of(context).push(
    MaterialPageRoute<void>(
      builder: (_) => FormScreen(
        title: t.farmLimits,
        note: t.limitsNote,
        items: items,
        onSave: (v) {
          final reminder = setUp
              ? (v['reminder'] as String).trim()
              : ws.repo.reminderTimeOf(farmId) ?? '';
          ws.repo.saveSettings(
            farmId,
            reminderTime: reminder.isEmpty ? null : reminder,
            limits: {
              for (final item in items.skip(setUp ? 1 : 0))
                item.name: ?parseDecimal(v[item.name] as String),
            },
          );
          ws.save();
        },
      ),
    ),
  );
}
