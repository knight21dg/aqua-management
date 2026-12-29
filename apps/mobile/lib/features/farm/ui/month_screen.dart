import 'package:flutter/material.dart';

import '../../../core/theme.dart';
import '../../../l10n/app_localizations.dart';
import '../data/workspace.dart';
import '../domain/month.dart';
import 'format.dart';
import 'registers_screen.dart';
import 'widgets.dart';

/// The monthly report: what each pond was fed, lost and gave, from the entries.
class MonthScreen extends StatefulWidget {
  const MonthScreen({super.key, required this.ws});

  final Workspace ws;

  @override
  State<MonthScreen> createState() => _MonthScreenState();
}

class _MonthScreenState extends State<MonthScreen> {
  late DateTime _month = _thisMonth;

  DateTime get _thisMonth {
    final now = widget.ws.repo.now();
    return DateTime(now.year, now.month);
  }

  @override
  Widget build(BuildContext context) => WorkspaceListener(
    ws: widget.ws,
    builder: (context) {
      final text = AppLocalizations.of(context);
      final theme = Theme.of(context).textTheme;
      final ws = widget.ws;
      final key = _month.toIso8601String().substring(0, 7);
      final name = MaterialLocalizations.of(context).formatMonthYear(_month);
      final rows = monthReport(ws.repo, key);
      int total(int Function(PondMonth) of) =>
          rows.fold(0, (sum, r) => sum + of(r));

      /// The month's entries behind a figure.
      void open(Register register, [PondMonth? one]) =>
          Navigator.of(context).push(
            MaterialPageRoute<void>(
              builder: (_) => WorkspaceListener(
                ws: ws,
                builder: (_) => HistoryPage(
                  ws: ws,
                  title: '${register.title(text)} · $name',
                  rows: [
                    for (final r in registerRows(
                      ws.repo,
                      register,
                      pondId: one?.pond['id'] as String?,
                    ))
                      if ((r.entry['localDate'] as String).startsWith('$key-'))
                        r,
                  ],
                ),
              ),
            ),
          );

      List<Widget> figures(
        int feedG,
        int deaths,
        int readings,
        int harvestedG,
        PondMonth? one,
      ) => [
        Metric(
          text.feedUsed,
          '${kg(feedG)} kg',
          onTap: () => open(Register.feed, one),
        ),
        Metric(
          text.mortality,
          '$deaths',
          onTap: () => open(Register.deaths, one),
        ),
        Metric(
          text.regWater,
          '$readings',
          onTap: () => open(Register.water, one),
        ),
        Metric(
          text.harvested,
          '${kg(harvestedG)} kg',
          onTap: () => open(Register.harvest, one),
        ),
        if (one != null)
          Metric(
            text.averageWeight,
            one.weightG == null ? null : '${number(one.weightG!)} g',
            missing: text.noSample,
            onTap: () => open(Register.growth, one),
          ),
      ];

      Widget card(String title, List<Widget> lines) => Card(
        margin: const EdgeInsets.only(top: 12),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 14, 8, 8),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(title, style: theme.titleMedium),
              ...lines,
            ],
          ),
        ),
      );

      void move(int by) =>
          setState(() => _month = DateTime(_month.year, _month.month + by));

      return Scaffold(
        appBar: AppBar(title: Text(text.monthReport)),
        bottomNavigationBar: SyncFooter(ws: ws),
        body: ListView(
          padding: const EdgeInsets.all(Aqua.gutter),
          children: [
            Row(
              children: [
                IconButton.outlined(
                  color: Aqua.main,
                  key: const Key('month-before'),
                  tooltip: text.monthBefore,
                  onPressed: () => move(-1),
                  icon: const Icon(Icons.chevron_left),
                ),
                Expanded(
                  child: Text(
                    name,
                    key: const Key('month'),
                    textAlign: TextAlign.center,
                    style: theme.titleLarge,
                  ),
                ),
                IconButton.outlined(
                  color: Aqua.main,
                  key: const Key('month-after'),
                  tooltip: text.monthAfter,
                  onPressed: _month == _thisMonth ? null : () => move(1),
                  icon: const Icon(Icons.chevron_right),
                ),
              ],
            ),
            if (rows.isEmpty)
              Padding(
                padding: const EdgeInsets.only(top: 24),
                child: Text(text.noEntries, textAlign: TextAlign.center),
              )
            else ...[
              if (rows.length > 1)
                card(
                  text.allPonds,
                  figures(
                    total((r) => r.feedG),
                    total((r) => r.deaths),
                    total((r) => r.waterReadings),
                    total((r) => r.harvestedG),
                    null,
                  ),
                ),
              for (final r in rows)
                card(
                  r.pond['name'] as String,
                  figures(r.feedG, r.deaths, r.waterReadings, r.harvestedG, r),
                ),
            ],
          ],
        ),
      );
    },
  );
}
