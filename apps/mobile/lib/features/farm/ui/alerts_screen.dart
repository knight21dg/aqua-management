import 'package:flutter/material.dart';

import '../../../core/theme.dart';
import '../../../l10n/app_localizations.dart';
import '../data/workspace.dart';
import '../domain/alerts.dart';
import 'format.dart';
import 'pond_screen.dart';
import 'settings_form.dart';
import 'visits_screen.dart';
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
                        _Seen(ws: ws, alert: a),
                        AlertVisits(
                          ws: ws,
                          alert: a,
                          reason: describeAlert(text, a),
                        ),
                      ],
                    ),
                    onTap: () => Navigator.of(context).push(
                      MaterialPageRoute<void>(
                        builder: (_) => PondScreen(ws: ws, pondId: a.pondId),
                      ),
                    ),
                  ),
                ),
              if (ws.repo.can('limits.manage'))
                for (final farm in ws.repo.farms)
                  Padding(
                    padding: const EdgeInsets.only(top: 12),
                    child: OutlinedButton.icon(
                      key: Key('set-limits-${farm['name']}'),
                      onPressed: () =>
                          showFarmSettings(context, ws, farm['id'] as String),
                      icon: const Icon(Icons.tune),
                      label: Text('${text.farmLimits} · ${farm['name']}'),
                    ),
                  ),
            ],
          ),
        );
      },
    );
  }
}

/// Whether someone has seen an alert, and the button to say so. Nothing until
/// the server has raised it.
class _Seen extends StatelessWidget {
  const _Seen({required this.ws, required this.alert});

  final Workspace ws;
  final WaterAlert alert;

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final stored = ws.repo.openAlert(
      alert.pondId,
      alert.parameter,
      alert.breach.name,
    );
    if (stored == null) return const SizedBox.shrink();
    if (stored['ackedAt'] != null) return Text(text.alertSeen);
    if (!ws.repo.can('entry.create')) return const SizedBox.shrink();
    return OutlinedButton(
      key: Key('ack-${alert.parameter}'),
      onPressed: () => ws.repo.acknowledgeAlert(stored['id'] as String),
      child: Text(text.alertAck),
    );
  }
}
