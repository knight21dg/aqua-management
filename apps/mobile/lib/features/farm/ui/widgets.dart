import 'package:aquaflow_calc/aquaflow_calc.dart' as calc;
import 'package:flutter/material.dart';

import '../../../core/theme.dart';
import '../../../l10n/app_localizations.dart';
import '../data/repository.dart';
import '../data/sync_engine.dart';
import '../data/workspace.dart';
import '../domain/alerts.dart';
import '../domain/summary.dart';
import 'format.dart';
import 'registers_screen.dart';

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

/// A page title with the pond it is about underneath, so that nothing is entered
/// for the wrong one.
class PlaceTitle extends StatelessWidget {
  const PlaceTitle(this.title, {super.key, this.place});

  final String title;
  final String? place;

  @override
  Widget build(BuildContext context) => place == null
      ? Text(title)
      : Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(place!, maxLines: 1, overflow: TextOverflow.ellipsis),
            Text(
              title,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w400),
            ),
          ],
        );
}

/// The name of the pond a crop is in.
String pondOf(FarmRepository repo, String cropId) {
  final crop = repo.db.find('crop', cropId)!;
  return repo.db.find('pond', crop['pondId'] as String)!['name'] as String;
}

/// A thin line at the bottom of the farm pages: whether entries have left the
/// phone. A tap sends them now.
class SyncStrip extends StatelessWidget {
  const SyncStrip({super.key, required this.ws});

  final Workspace ws;

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final sync = ws.sync;
    final waiting = ws.repo.db.pendingCount;
    const plain = (Aqua.deep, Aqua.tint);
    const green = (Aqua.goodInk, Aqua.goodGround);
    const amber = (Aqua.warnInk, Aqua.warnGround);
    const red = (Aqua.badInk, Aqua.badGround);
    final (icon, label, (ink, ground)) = switch (sync?.state.value) {
      null => (Icons.science_outlined, text.demoMode, plain),
      SyncState.syncing => (Icons.sync, text.sending, plain),
      SyncState.offline when waiting > 0 => (
        Icons.cloud_off,
        text.savedOnPhoneCount(waiting),
        amber,
      ),
      SyncState.offline => (Icons.cloud_off, text.noNetworkShort, amber),
      SyncState.failed => (Icons.error_outline, text.syncFailed, red),
      SyncState.noAccess => (Icons.lock_outline, text.noAccess, red),
      SyncState.paused => (
        Icons.pause_circle_outline,
        text.companyPaused,
        amber,
      ),
      SyncState.idle when waiting > 0 => (
        Icons.smartphone,
        text.savedOnPhoneCount(waiting),
        amber,
      ),
      SyncState.idle => (Icons.cloud_done, text.synced, green),
    };
    return Material(
      color: ground,
      child: InkWell(
        key: const Key('sync-chip'),
        onTap: sync == null ? null : () => sync.sync(),
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 36),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(icon, size: 18, color: ink),
                const SizedBox(width: 8),
                Flexible(
                  child: Text(
                    label,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: Theme.of(
                      context,
                    ).textTheme.titleSmall?.copyWith(color: ink),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// The strip alone, for a page opened on top of the bottom bar.
class SyncFooter extends StatelessWidget {
  const SyncFooter({super.key, required this.ws});

  final Workspace ws;

  @override
  Widget build(BuildContext context) =>
      SafeArea(top: false, child: SyncStrip(ws: ws));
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
        Aqua.warnInk,
        Aqua.warnGround,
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
  const Metric(this.label, this.value, {super.key, this.missing, this.onTap});

  final String label;
  final String? value;
  final String? missing;

  /// Opens the entries behind the figure.
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: EdgeInsets.symmetric(vertical: onTap == null ? 6 : 10),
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
            if (onTap != null)
              const Icon(Icons.chevron_right, size: 20, color: Aqua.main),
          ],
        ),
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
    this.icon,
    this.onTap,
  });

  final String value;
  final String label;
  final String meaning;

  /// Draws attention when the figure needs action.
  final bool alert;
  final IconData? icon;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final strong = alert ? Aqua.badInk : Aqua.deep;
    final quiet = alert ? Aqua.badInk : Aqua.soft;
    return Card(
      margin: EdgeInsets.zero,
      color: alert ? Aqua.badGround : null,
      shape: alert ? alertShape : null,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (icon != null) ...[
                IconTile(icon!, danger: alert, size: 36),
                const SizedBox(height: 8),
              ],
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

/// The name of a page whose top bar shows the person instead.
class PageTitle extends StatelessWidget {
  const PageTitle(this.label, {super.key});

  final String label;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 12),
    child: Text(label, style: Theme.of(context).textTheme.titleLarge),
  );
}

/// A picture in a soft circle, the way to know a thing without reading.
class IconTile extends StatelessWidget {
  const IconTile(this.icon, {super.key, this.danger = false, this.size = 40});

  final IconData icon;
  final bool danger;
  final double size;

  @override
  Widget build(BuildContext context) => Container(
    width: size,
    height: size,
    decoration: BoxDecoration(
      color: danger ? Aqua.badGround : Aqua.tint,
      shape: BoxShape.circle,
    ),
    child: Icon(
      icon,
      size: size * 0.55,
      color: danger ? Aqua.badInk : Aqua.main,
    ),
  );
}

typedef GridAction = ({
  String key,
  IconData icon,
  String label,
  int count,
  VoidCallback onTap,
});

/// Pages one tap away, as pictures with a word under each, three a row. A red
/// number says how many things wait there.
class ActionGrid extends StatelessWidget {
  const ActionGrid(this.actions, {super.key});

  final List<GridAction> actions;

  @override
  Widget build(BuildContext context) => Column(
    children: [
      for (var i = 0; i < actions.length; i += 3)
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            for (var j = i; j < i + 3; j++)
              Expanded(
                child: j < actions.length
                    ? _GridButton(actions[j])
                    : const SizedBox.shrink(),
              ),
          ],
        ),
    ],
  );
}

class _GridButton extends StatelessWidget {
  const _GridButton(this.action);

  final GridAction action;

  @override
  Widget build(BuildContext context) => InkWell(
    key: Key(action.key),
    borderRadius: BorderRadius.circular(Aqua.radius),
    onTap: action.onTap,
    child: Padding(
      padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 10),
      child: Column(
        children: [
          Badge(
            isLabelVisible: action.count > 0,
            label: Text('${action.count}'),
            backgroundColor: Theme.of(context).colorScheme.error,
            child: IconTile(action.icon, size: 64),
          ),
          const SizedBox(height: 8),
          Text(
            action.label,
            textAlign: TextAlign.center,
            style: Theme.of(
              context,
            ).textTheme.titleSmall?.copyWith(color: Aqua.ink),
          ),
        ],
      ),
    ),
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
      iconColor: urgent ? Aqua.badInk : Aqua.main,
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
    this.onTap,
    this.note,
    this.danger = false,
    this.trailing = Icons.chevron_right,
  });

  final IconData icon;
  final String title;
  final String? note;
  final bool danger;
  final IconData trailing;

  /// Null for a line that only tells something.
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => ListTile(
    minTileHeight: 60,
    textColor: danger ? Aqua.badInk : null,
    leading: IconTile(icon, danger: danger),
    title: Text(title),
    subtitle: note == null ? null : Text(note!),
    trailing: danger || onTap == null ? null : Icon(trailing, color: Aqua.soft),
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
            iconColor: c.danger ? Aqua.badInk : Aqua.main,
            leading: IconTile(c.icon, danger: c.danger),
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
    this.links = false,
  });

  final Workspace ws;
  final Map<String, dynamic> crop;
  final num areaM2;

  /// Whether a figure opens its history. Off inside a card that opens the pond.
  final bool links;

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final theme = Theme.of(context).textTheme;
    final id = crop['id'] as String;
    final s = CropSummary.of(ws.repo, crop, areaM2);
    final water = lastOxygen(ws.repo, id);
    void history(Register register, [String? parameter]) => openRegister(
      context,
      ws,
      register,
      pondId: crop['pondId'] as String,
      parameter: parameter,
    );
    final facts = <(String, String, String?, VoidCallback?)>[
      (text.cultureDay, '${s.doc ?? '—'}', null, null),
      (
        text.weightShort,
        s.abwG == null ? '—' : '${number(s.abwG!)} g',
        null,
        () => history(Register.growth),
      ),
      (
        text.oxygenShort,
        water == null
            ? '—'
            : '${short((water['data'] as Map)['doMgL'] as num)}',
        // An old reading says how old it is.
        water == null || water['localDate'] == ws.repo.today
            ? null
            : water['localDate'] as String,
        () => history(Register.water, 'doMgL'),
      ),
      (
        text.fedToday,
        '${kg(fedOn(ws.repo, id, ws.repo.today))} kg',
        null,
        () => history(Register.feed),
      ),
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
                for (final (label, value, note, open)
                    in facts.skip(i).take(columns))
                  Expanded(
                    child: InkWell(
                      key: links ? Key('fact-$label') : null,
                      onTap: links ? open : null,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(label, style: theme.bodySmall),
                          Text(
                            value,
                            style: theme.titleMedium?.copyWith(
                              fontFeatures: const [
                                FontFeature.tabularFigures(),
                              ],
                              color: links && open != null ? Aqua.main : null,
                            ),
                          ),
                          if (note != null) Text(note, style: theme.bodySmall),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
          ),
      ],
    );
  }
}

/// The worst alert decides; "good" needs a recent oxygen reading.
PondStatus pondStatus(
  FarmRepository repo,
  Map<String, dynamic> crop,
  List<WaterAlert> alerts,
) {
  if (alerts.any((a) => a.severity == Severity.critical)) {
    return PondStatus.critical;
  }
  if (alerts.isNotEmpty) return PondStatus.warning;
  final water = lastOxygen(repo, crop['id'] as String);
  return water != null &&
          calc.doc(water['localDate'] as String, repo.today).value! <= 1
      ? PondStatus.good
      : PondStatus.unknown;
}
