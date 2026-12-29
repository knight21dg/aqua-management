import 'package:flutter/material.dart';

import '../../../core/theme.dart';
import '../../../l10n/app_localizations.dart';
import '../data/repository.dart';
import '../data/sync_engine.dart';
import '../data/workspace.dart';
import '../domain/summary.dart';
import 'format.dart';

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
      SyncState.paused => (Icons.pause_circle_outline, text.companyPaused),
      SyncState.idle when waiting > 0 => (
        Icons.smartphone,
        text.savedOnPhoneCount(waiting),
      ),
      SyncState.idle => (Icons.cloud_done, text.synced),
    };
    return Align(
      alignment: Alignment.centerLeft,
      child: ActionChip(
        key: const Key('sync-chip'),
        avatar: Icon(icon, size: 18),
        label: Text(label, overflow: TextOverflow.ellipsis),
        onPressed: sync == null ? null : () => sync.sync(),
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
    final (color, ground, icon, label) = switch (status) {
      PondStatus.unknown => (
        Aqua.soft,
        Aqua.page,
        Icons.help_outline,
        text.noReading,
      ),
      PondStatus.good => (
        Aqua.goodInk,
        Aqua.goodGround,
        Icons.check_circle,
        text.good,
      ),
      PondStatus.warning => (
        const Color(0xFF7A4100),
        const Color(0xFFFFF0D9),
        Icons.warning,
        text.watch,
      ),
      PondStatus.critical => (
        Aqua.badInk,
        Aqua.badGround,
        Icons.error,
        text.danger,
      ),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: ground,
        borderRadius: const BorderRadius.all(Radius.circular(20)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          // No label of its own, or a screen reader says the status twice.
          Icon(icon, color: color, size: 18),
          const SizedBox(width: 4),
          Flexible(
            child: Text(
              label,
              style: Theme.of(
                context,
              ).textTheme.titleSmall?.copyWith(color: color),
            ),
          ),
        ],
      ),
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

/// A figure with its name and, underneath, what it counts.
class MetricCard extends StatelessWidget {
  const MetricCard({
    super.key,
    required this.value,
    required this.label,
    required this.meaning,
    this.alert = false,
  });

  final String value;
  final String label;
  final String meaning;

  /// Draws attention when the figure needs action.
  final bool alert;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final strong = alert ? Aqua.badInk : Aqua.deep;
    final quiet = alert ? Aqua.badInk : Aqua.soft;
    return Card(
      margin: EdgeInsets.zero,
      color: alert ? Aqua.badGround : null,
      shape: alert ? alertShape : null,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              label,
              style: theme.textTheme.titleSmall?.copyWith(color: quiet),
            ),
            const SizedBox(height: 4),
            Text(
              value,
              style: theme.textTheme.headlineMedium?.copyWith(
                color: strong,
                fontFeatures: const [FontFeature.tabularFigures()],
              ),
            ),
            const SizedBox(height: 4),
            Text(
              meaning,
              style: theme.textTheme.bodySmall?.copyWith(color: quiet),
            ),
          ],
        ),
      ),
    );
  }
}

const alertShape = RoundedRectangleBorder(
  borderRadius: BorderRadius.all(Radius.circular(Aqua.radius)),
  side: BorderSide(color: Aqua.badEdge),
);

/// Lines that belong together share one card, parted by thin rules.
class LineGroup extends StatelessWidget {
  const LineGroup(this.lines, {super.key});

  final List<Widget> lines;

  @override
  Widget build(BuildContext context) => Card(
    margin: EdgeInsets.zero,
    child: Column(
      children: [
        for (var i = 0; i < lines.length; i++) ...[
          if (i > 0) const Divider(height: 1, indent: 16, endIndent: 16),
          lines[i],
        ],
      ],
    ),
  );
}

/// Two cards a row, each as tall as its words need.
class MetricGrid extends StatelessWidget {
  const MetricGrid(this.cards, {super.key});

  final List<Widget> cards;

  @override
  Widget build(BuildContext context) => Column(
    children: [
      for (var i = 0; i < cards.length; i += 2)
        Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Expanded(child: cards[i]),
                const SizedBox(width: 12),
                Expanded(
                  child: i + 1 < cards.length
                      ? cards[i + 1]
                      : const SizedBox.shrink(),
                ),
              ],
            ),
          ),
        ),
    ],
  );
}

/// The company's name and whether everything is sent, at the top of a page.
class PageTop extends StatelessWidget {
  const PageTop({super.key, required this.ws, required this.title});

  final Workspace ws;
  final String title;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      // The demo's chip already carries its name.
      if (ws.sync != null)
        Text(title, style: Theme.of(context).textTheme.titleLarge),
      SyncChip(ws: ws),
    ],
  );
}

/// The name of a group of cards or lines.
class Heading extends StatelessWidget {
  const Heading(this.label, {super.key});

  final String label;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 20, bottom: 8),
    child: Text(
      label,
      style: Theme.of(context).textTheme.titleSmall?.copyWith(color: Aqua.soft),
    ),
  );
}

/// Something to look at now. Red when it is [urgent].
class NoticeCard extends StatelessWidget {
  const NoticeCard({
    super.key,
    required this.icon,
    required this.title,
    this.note,
    this.urgent = false,
    this.onTap,
  });

  final IconData icon;
  final String title;
  final String? note;
  final bool urgent;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => Card(
    margin: const EdgeInsets.only(bottom: 8),
    color: urgent ? Aqua.badGround : null,
    shape: urgent ? alertShape : null,
    child: ListTile(
      textColor: urgent ? Aqua.badInk : null,
      iconColor: urgent ? Aqua.badInk : Aqua.green,
      leading: Icon(icon),
      title: Text(title),
      subtitle: note == null ? null : Text(note!),
      trailing: onTap == null ? null : const Icon(Icons.chevron_right),
      onTap: onTap,
    ),
  );
}

/// One way to another page, in a [LineGroup].
class MenuLine extends StatelessWidget {
  const MenuLine({
    super.key,
    required this.icon,
    required this.title,
    required this.onTap,
    this.note,
    this.danger = false,
  });

  final IconData icon;
  final String title;
  final String? note;
  final bool danger;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => ListTile(
    minTileHeight: 56,
    textColor: danger ? Aqua.badInk : null,
    iconColor: danger ? Aqua.badInk : Aqua.green,
    leading: Icon(icon),
    title: Text(title),
    subtitle: note == null ? null : Text(note!),
    trailing: danger ? null : const Icon(Icons.chevron_right),
    onTap: onTap,
  );
}

class Choice<T> {
  const Choice({
    required this.key,
    required this.icon,
    required this.label,
    required this.value,
    this.note,
    this.danger = false,
  });

  final String key;
  final IconData icon;
  final String label;
  final String? note;
  final T value;
  final bool danger;
}

/// A list that slides up from the bottom. Null when closed without choosing.
Future<T?> showChoices<T>(
  BuildContext context,
  String title,
  List<Choice<T>> choices,
) => showModalBottomSheet<T>(
  context: context,
  useSafeArea: true,
  isScrollControlled: true,
  showDragHandle: true,
  backgroundColor: Colors.white,
  builder: (context) => SingleChildScrollView(
    padding: const EdgeInsets.only(bottom: 16),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
          child: Text(title, style: Theme.of(context).textTheme.titleMedium),
        ),
        for (final c in choices)
          ListTile(
            key: Key(c.key),
            minTileHeight: 56,
            textColor: c.danger ? Aqua.badInk : null,
            iconColor: c.danger ? Aqua.badInk : Aqua.green,
            leading: Icon(c.icon),
            title: Text(c.label),
            subtitle: c.note == null ? null : Text(c.note!),
            onTap: () => Navigator.of(context).pop(c.value),
          ),
      ],
    ),
  ),
);

/// Grams of feed given on one day.
int fedOn(FarmRepository repo, String cropId, String date) => repo
    .records(cropId, type: 'feed', date: date)
    .fold(0, (sum, r) => sum + ((r['data'] as Map)['quantityG'] as int));

/// The newest water record that has an oxygen reading.
Map<String, dynamic>? lastOxygen(FarmRepository repo, String cropId) => repo
    .records(cropId, type: 'water')
    .reversed
    .where((r) => (r['data'] as Map)['doMgL'] != null)
    .firstOrNull;

/// The four figures asked for most, side by side; two a row in large text.
class PondFacts extends StatelessWidget {
  const PondFacts({
    super.key,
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
    final theme = Theme.of(context).textTheme;
    final id = crop['id'] as String;
    final s = CropSummary.of(ws.repo, crop, areaM2);
    final water = lastOxygen(ws.repo, id);
    final facts = <(String, String, String?)>[
      (text.cultureDay, '${s.doc ?? '—'}', null),
      (text.weightShort, s.abwG == null ? '—' : '${number(s.abwG!)} g', null),
      (
        text.oxygenShort,
        water == null
            ? '—'
            : '${short((water['data'] as Map)['doMgL'] as num)}',
        // An old reading says how old it is.
        water == null || water['localDate'] == ws.repo.today
            ? null
            : water['localDate'] as String,
      ),
      (text.fedToday, '${kg(fedOn(ws.repo, id, ws.repo.today))} kg', null),
    ];
    final columns = MediaQuery.textScalerOf(context).scale(10) > 12 ? 2 : 4;
    return Column(
      children: [
        for (var i = 0; i < facts.length; i += columns)
          Padding(
            padding: EdgeInsets.only(top: i == 0 ? 0 : 8),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                for (final (label, value, note) in facts.skip(i).take(columns))
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(label, style: theme.bodySmall),
                        Text(
                          value,
                          style: theme.titleMedium?.copyWith(
                            fontFeatures: const [FontFeature.tabularFigures()],
                          ),
                        ),
                        if (note != null) Text(note, style: theme.bodySmall),
                      ],
                    ),
                  ),
              ],
            ),
          ),
      ],
    );
  }
}
