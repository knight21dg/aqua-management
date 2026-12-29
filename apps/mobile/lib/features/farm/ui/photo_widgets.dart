import 'package:flutter/material.dart';

import '../../../core/theme.dart';
import '../../../l10n/app_localizations.dart';
import '../data/repository.dart';
import '../data/workspace.dart';
import '../domain/alerts.dart';
import 'format.dart';
import 'registers_screen.dart';
import 'widgets.dart';

/// Photos of real ponds and shrimp, kept in the app so they show without
/// network. Free licences; the sources are in assets/photos/README.md.
abstract final class Photos {
  static const ponds = 'assets/photos/ponds.jpg';
  static const check = 'assets/photos/check.jpg';
  static const aerator = 'assets/photos/aerator.jpg';
  static const harvest = 'assets/photos/catch.jpg';
  static const pondRound = 'assets/photos/pond_round.jpg';
  static const shrimpRound = 'assets/photos/shrimp_round.jpg';
}

/// A photo that opens a page. The words stand on a white fade, so they stay
/// readable over any picture.
class PhotoCard extends StatelessWidget {
  const PhotoCard({
    super.key,
    required this.photo,
    required this.title,
    required this.note,
    required this.onTap,
    this.wide = false,
  });

  final String photo;
  final String title;
  final String note;
  final VoidCallback? onTap;

  /// Words beside the picture instead of above it.
  final bool wide;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    final words = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(title, style: theme.titleMedium?.copyWith(color: Aqua.deep)),
        const SizedBox(height: 2),
        Text(note, style: theme.titleSmall?.copyWith(color: Aqua.ink)),
      ],
    );
    return Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(18),
      clipBehavior: Clip.antiAlias,
      elevation: 2,
      shadowColor: Aqua.deep.withValues(alpha: 0.3),
      child: InkWell(
        onTap: onTap,
        child: wide
            ? Stack(
                children: [
                  Positioned.fill(
                    child: Row(
                      children: [
                        const Spacer(flex: 2),
                        Expanded(
                          flex: 3,
                          child: _Faded(photo, from: Alignment.centerLeft),
                        ),
                      ],
                    ),
                  ),
                  ConstrainedBox(
                    constraints: const BoxConstraints(minHeight: 104),
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: FractionallySizedBox(
                        alignment: Alignment.centerLeft,
                        widthFactor: 0.5,
                        child: words,
                      ),
                    ),
                  ),
                ],
              )
            : Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(14, 12, 10, 0),
                    child: words,
                  ),
                  SizedBox(
                    height: 112,
                    child: _Faded(photo, from: Alignment.topCenter),
                  ),
                ],
              ),
      ),
    );
  }
}

/// A photo with words beside it and, in blue, the page it opens.
class LinkCard extends StatelessWidget {
  const LinkCard({
    super.key,
    required this.photo,
    required this.title,
    required this.link,
    required this.onTap,
  });

  final String photo;
  final String title;
  final String link;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    return Material(
      color: Colors.white,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(18),
        side: const BorderSide(color: Aqua.edge),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 104),
          child: IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                SizedBox(
                  width: 136,
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(17),
                    child: Image.asset(
                      photo,
                      height: 104,
                      fit: BoxFit.cover,
                      excludeFromSemantics: true,
                    ),
                  ),
                ),
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(title, style: theme.titleMedium),
                        const SizedBox(height: 4),
                        Row(
                          children: [
                            Flexible(
                              child: Text(
                                link,
                                style: theme.titleMedium?.copyWith(
                                  color: Aqua.main,
                                ),
                              ),
                            ),
                            const Icon(Icons.chevron_right, color: Aqua.main),
                          ],
                        ),
                      ],
                    ),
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

/// A picture that comes out of white on one side.
class _Faded extends StatelessWidget {
  const _Faded(this.photo, {required this.from});

  final String photo;
  final Alignment from;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    position: DecorationPosition.foreground,
    decoration: BoxDecoration(
      gradient: LinearGradient(
        begin: from,
        end: -from,
        stops: const [0, 0.45],
        colors: [Colors.white, Colors.white.withValues(alpha: 0)],
      ),
    ),
    child: Padding(
      // The white covers the edge of the picture, so no line shows there.
      padding: from == Alignment.topCenter
          ? const EdgeInsets.only(top: 1)
          : const EdgeInsets.only(left: 1),
      child: Image.asset(photo, fit: BoxFit.cover, excludeFromSemantics: true),
    ),
  );
}

/// A round photo with a tick or a warning on it.
class RoundPhoto extends StatelessWidget {
  const RoundPhoto(this.photo, {super.key, this.good, this.size = 72});

  final String photo;

  /// Null shows no mark.
  final bool? good;
  final double size;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
    child: _Marked(
      good: good,
      size: size,
      child: ClipOval(
        child: Image.asset(photo, width: size, height: size, fit: BoxFit.cover),
      ),
    ),
  );
}

class _Marked extends StatelessWidget {
  const _Marked({required this.good, required this.size, required this.child});

  final bool? good;
  final double size;
  final Widget child;

  @override
  Widget build(BuildContext context) => SizedBox(
    width: size,
    height: size,
    child: Stack(
      clipBehavior: Clip.none,
      children: [
        child,
        if (good != null)
          Positioned(
            right: -4,
            bottom: -2,
            child: Container(
              decoration: const BoxDecoration(
                color: Colors.white,
                shape: BoxShape.circle,
              ),
              padding: const EdgeInsets.all(1.5),
              child: Icon(
                good! ? Icons.check_circle : Icons.error,
                size: size * 0.32,
                color: good! ? Aqua.good : Aqua.bad,
              ),
            ),
          ),
      ],
    ),
  );
}

/// A card with a name, a way to see all of it, and two halves.
class TwoHalves extends StatelessWidget {
  const TwoHalves({
    super.key,
    required this.title,
    required this.when,
    required this.left,
    required this.right,
    this.onView,
    this.note,
    this.onNote,
  });

  final String title;
  final String when;
  final Widget left;
  final Widget right;
  final VoidCallback? onView;
  final String? note;
  final VoidCallback? onNote;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    return Card(
      margin: const EdgeInsets.only(top: 16),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 8, 8, 16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(title, style: theme.titleMedium),
                      Text(when, style: theme.bodySmall),
                    ],
                  ),
                ),
                if (onView != null)
                  TextButton(
                    onPressed: onView,
                    child: Text(AppLocalizations.of(context).view),
                  ),
              ],
            ),
            const Divider(height: 17, endIndent: 8),
            IntrinsicHeight(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(child: left),
                  const VerticalDivider(width: 17),
                  Expanded(child: right),
                ],
              ),
            ),
            if (note != null)
              InkWell(
                onTap: onNote,
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(0, 10, 8, 6),
                  child: Text(
                    onNote == null ? note! : '$note ›',
                    textAlign: TextAlign.center,
                    style: theme.bodySmall?.copyWith(
                      color: onNote == null ? null : Aqua.main,
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// A picture, a figure and what it is; one half of [TwoHalves].
class Half extends StatelessWidget {
  const Half({
    super.key,
    this.photo,
    this.icon,
    required this.value,
    required this.label,
    this.good,
    this.onTap,
  });

  final String? photo;
  final IconData? icon;
  final String value;
  final String label;
  final bool? good;

  /// Opens the history of this figure.
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(Aqua.radius),
      child: Column(
        children: [
          if (photo != null)
            RoundPhoto(photo!, good: good)
          else
            _Marked(good: good, size: 72, child: IconTile(icon!, size: 72)),
          const SizedBox(height: 10),
          Text(value, textAlign: TextAlign.center, style: theme.titleLarge),
          Text(
            label,
            textAlign: TextAlign.center,
            style: theme.titleSmall?.copyWith(color: Aqua.soft),
          ),
          if (onTap != null)
            const Icon(Icons.keyboard_arrow_right, size: 20, color: Aqua.main),
        ],
      ),
    );
  }
}

/// How many running ponds are good, need a look, or have no recent reading.
({int good, int issues, int unknown}) pondCounts(FarmRepository repo) {
  final alerts = waterAlerts(repo);
  var good = 0;
  var issues = 0;
  var unknown = 0;
  for (final pond in repo.ponds) {
    final crop = repo.activeCrop(pond['id'] as String);
    if (crop == null || crop['status'] == 'preparation') continue;
    switch (pondStatus(
      repo,
      crop,
      alerts.where((a) => a.pondId == pond['id']).toList(),
    )) {
      case PondStatus.good:
        good++;
      case PondStatus.unknown:
        unknown++;
      case PondStatus.warning || PondStatus.critical:
        issues++;
    }
  }
  return (good: good, issues: issues, unknown: unknown);
}

/// The ponds card on Home and the Dashboard.
class PondStatusCard extends StatelessWidget {
  const PondStatusCard({super.key, required this.ws, required this.onView});

  final Workspace ws;
  final VoidCallback onView;

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final counts = pondCounts(ws.repo);
    return TwoHalves(
      title: text.pondStatus,
      when: text.todayHeading,
      onView: onView,
      left: Half(
        photo: Photos.pondRound,
        good: counts.good > 0 ? true : null,
        value: '${counts.good}',
        label: text.pondsGood,
        onTap: () =>
            openPondsInState(context, ws, text.pondsGood, {PondStatus.good}),
      ),
      right: Half(
        photo: Photos.pondRound,
        good: counts.issues > 0 ? false : null,
        value: '${counts.issues}',
        label: text.pondsIssue,
        onTap: () => openPondsInState(context, ws, text.pondsIssue, {
          PondStatus.warning,
          PondStatus.critical,
        }),
      ),
      note: counts.unknown > 0 ? text.pondsNoReading(counts.unknown) : null,
      onNote: () =>
          openPondsInState(context, ws, text.pondsUnread, {PondStatus.unknown}),
    );
  }
}

/// The latest value of one reading in every running pond, today's or
/// yesterday's only, lowest first.
List<num> latestReadings(FarmRepository repo, String parameter) {
  final now = repo.now();
  final since = dateOf(DateTime(now.year, now.month, now.day - 1, 12));
  return [
    for (final pond in repo.ponds)
      if (repo.activeCrop(pond['id'] as String) case final crop?)
        ?(repo
                    .records(crop['id'] as String, type: 'water')
                    .reversed
                    .where(
                      (r) =>
                          (r['localDate'] as String).compareTo(since) >= 0 &&
                          (r['data'] as Map)[parameter] != null,
                    )
                    .firstOrNull?['data']
                as Map?)?[parameter]
            as num?,
  ]..sort();
}

/// "7.6" or "7.6 – 8.1", or null without a reading.
String? readingRange(List<num> values) => values.isEmpty
    ? null
    : values.first == values.last
    ? number(values.first)
    : '${number(values.first)} – ${number(values.last)}';

/// The water card on Home and the Dashboard.
class WaterCard extends StatelessWidget {
  const WaterCard({super.key, required this.ws});

  final Workspace ws;

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final alerts = waterAlerts(ws.repo);
    final ph = latestReadings(ws.repo, 'ph');
    final oxygen = latestReadings(ws.repo, 'doMgL');
    bool? good(List<num> values, String parameter) =>
        values.isEmpty ? null : !alerts.any((a) => a.parameter == parameter);
    return TwoHalves(
      title: text.waterQuality,
      when: text.lastTwoDays,
      onView: () => openRegister(context, ws, Register.water),
      left: Half(
        icon: Icons.water_drop,
        good: good(ph, 'ph'),
        value: readingRange(ph) ?? '–',
        label: ph.isEmpty ? 'pH · ${text.noReading}' : 'pH',
        onTap: () => openRegister(context, ws, Register.water, parameter: 'ph'),
      ),
      right: Half(
        icon: Icons.bubble_chart,
        good: good(oxygen, 'doMgL'),
        value: oxygen.isEmpty ? '–' : '${number(oxygen.first)} mg/L',
        label: oxygen.isEmpty
            ? '${text.oxygenShort} · ${text.noReading}'
            : text.lowestOxygen,
        onTap: () =>
            openRegister(context, ws, Register.water, parameter: 'doMgL'),
      ),
    );
  }
}
