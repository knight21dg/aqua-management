import 'package:flutter/material.dart';

import '../../../core/theme.dart';
import '../../../l10n/app_localizations.dart';
import '../data/workspace.dart';
import '../domain/alerts.dart';
import 'format.dart';
import 'pond_screen.dart';
import 'widgets.dart';

String describeAlert(AppLocalizations text, WaterAlert a) {
  final name = parameterName(text, a.parameter);
  final value = number(a.value);
  final limit = number(a.limit);
  return switch (a.breach) {
    Breach.low => text.alertLow(name, value, limit),
    Breach.high => text.alertHigh(name, value, limit),
    Breach.swing => text.alertSwing(value, limit),
  };
}

/// Every pond whose latest water readings are outside the farm's safe range.
class AlertsScreen extends StatelessWidget {
  const AlertsScreen({super.key, required this.ws});

  final Workspace ws;

  @override
  Widget build(BuildContext context) {
    return WorkspaceListener(
      ws: ws,
      builder: (context) {
        final text = AppLocalizations.of(context);
        final alerts = waterAlerts(ws.repo);
        return Scaffold(
          appBar: AppBar(title: Text(text.waterAlerts)),
          body: ListView(
            padding: const EdgeInsets.all(Aqua.gutter),
            children: [
              if (alerts.isEmpty) Text(text.noAlerts),
              for (final a in alerts)
                Card(
                  child: ListTile(
                    minTileHeight: 64,
                    title: Text(ws.repo.nameOf('pond', a.pondId)),
                    subtitle: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        StatusBadge(
                          a.severity == Severity.critical
                              ? PondStatus.critical
                              : PondStatus.warning,
                        ),
                        Text(describeAlert(text, a)),
                        Text(a.date),
                      ],
                    ),
                    onTap: () => Navigator.of(context).push(
                      MaterialPageRoute<void>(
                        builder: (_) => PondScreen(ws: ws, pondId: a.pondId),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        );
      },
    );
  }
}
