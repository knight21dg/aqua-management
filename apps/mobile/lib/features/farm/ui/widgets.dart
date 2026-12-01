import 'package:flutter/material.dart';

import '../../../l10n/app_localizations.dart';
import '../data/sync_engine.dart';
import '../data/workspace.dart';
import '../domain/summary.dart';

export '../domain/summary.dart' show PondStatus;

/// Rebuilds whenever the local copy or the sync state changes.
class WorkspaceListener extends StatelessWidget {
  const WorkspaceListener({super.key, required this.ws, required this.builder});

  final Workspace ws;
  final WidgetBuilder builder;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: Listenable.merge([ws.repo.revision, ws.sync?.state]),
    builder: (context, _) => builder(context),
  );
}

/// Shows on every farm screen whether entries have left the phone.
class SyncChip extends StatelessWidget {
  const SyncChip({super.key, required this.ws});

  final Workspace ws;

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final sync = ws.sync;
    final waiting = ws.repo.db.pendingCount;
    final (icon, label) = switch (sync?.state.value) {
      null => (Icons.science_outlined, text.demoMode),
      SyncState.syncing => (Icons.sync, text.sending),
      SyncState.offline when waiting > 0 => (
        Icons.cloud_off,
        text.savedOnPhoneCount(waiting),
      ),
      SyncState.offline => (Icons.cloud_off, text.noNetworkShort),
      SyncState.failed => (Icons.error_outline, text.syncFailed),
      SyncState.noAccess => (Icons.lock_outline, text.noAccess),
      SyncState.idle when waiting > 0 => (
        Icons.smartphone,
        text.savedOnPhoneCount(waiting),
      ),
      SyncState.idle => (Icons.cloud_done, text.synced),
    };
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Align(
        alignment: Alignment.centerLeft,
        child: ActionChip(
          key: const Key('sync-chip'),
          avatar: Icon(icon, size: 18),
          label: Text(label, overflow: TextOverflow.ellipsis),
          onPressed: sync == null ? null : () => sync.sync(),
        ),
      ),
    );
  }
}

/// A status is shown by icon and words as well as colour.
class StatusBadge extends StatelessWidget {
  const StatusBadge(this.status, {super.key});

  final PondStatus status;

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final (color, icon, label) = switch (status) {
      PondStatus.unknown => (Colors.grey, Icons.help_outline, text.noReading),
      PondStatus.good => (Colors.green.shade800, Icons.check_circle, text.good),
      PondStatus.warning => (Colors.orange.shade900, Icons.warning, text.watch),
      PondStatus.critical => (Colors.red.shade800, Icons.error, text.danger),
    };
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        // No label of its own, or a screen reader says the status twice.
        Icon(icon, color: color, size: 20),
        const SizedBox(width: 4),
        Flexible(
          child: Text(label, style: TextStyle(color: color)),
        ),
      ],
    );
  }
}

/// A label and its figure. A missing figure says why instead of showing zero.
class Metric extends StatelessWidget {
  const Metric(this.label, this.value, {super.key, this.missing});

  final String label;
  final String? value;
  final String? missing;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(child: Text(label)),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              value ?? missing ?? '—',
              textAlign: TextAlign.end,
              style: value == null ? theme.bodySmall : theme.titleMedium,
            ),
          ),
        ],
      ),
    );
  }
}

Future<bool> confirm(BuildContext context, String question, String yes) async {
  final text = AppLocalizations.of(context);
  final answer = await showDialog<bool>(
    context: context,
    builder: (context) => AlertDialog(
      content: Text(question),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(false),
          child: Text(text.cancel),
        ),
        TextButton(
          key: const Key('confirm'),
          onPressed: () => Navigator.of(context).pop(true),
          child: Text(yes),
        ),
      ],
    ),
  );
  return answer ?? false;
}
