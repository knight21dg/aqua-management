import 'package:flutter/material.dart';

import '../../../core/theme.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/ui/invites.dart' show roleName;
import '../data/repository.dart';
import '../data/workspace.dart';
import 'format.dart';
import 'registers_screen.dart';
import 'widgets.dart';

typedef PersonAtWork = ({
  String id,
  Map<String, dynamic> newest,
  List<RegisterRow> rows,
  int today,
});

/// Who made entries in the last seven days, whoever did the latest first. An
/// entry not yet sent has no author: it is this person's own.
List<PersonAtWork> peopleAtWork(FarmRepository repo) {
  final day = DateTime.parse(repo.today).subtract(const Duration(days: 6));
  final since = day.toIso8601String().substring(0, 10);
  final entries = <String, List<RegisterRow>>{};
  for (final entry in repo.db.list('record', status: 'active')) {
    final by = entry['createdBy'] as String? ?? repo.userId;
    if (by == null || (entry['localDate'] as String).compareTo(since) < 0) {
      continue;
    }
    final crop = repo.db.find('crop', entry['cropId'] as String? ?? '');
    (entries[by] ??= []).add((
      entry: entry,
      pond: repo.db.find('pond', crop?['pondId'] as String? ?? ''),
      cropId: crop?['id'] as String?,
    ));
  }
  return [
    for (final MapEntry(:key, :value) in entries.entries)
      (
        id: key,
        newest: (value..sort(newestFirst)).first.entry,
        rows: value,
        today: value.where((r) => r.entry['localDate'] == repo.today).length,
      ),
  ]..sort((a, b) => newestFirst(a.rows.first, b.rows.first));
}

/// The people at work, by name. Each opens what they entered.
class PeopleCard extends StatelessWidget {
  const PeopleCard({super.key, required this.ws, this.myName});

  final Workspace ws;

  /// Known before the server has sent it with an entry.
  final String? myName;

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final people = peopleAtWork(ws.repo);
    if (people.isEmpty) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Heading(text.peopleHeading),
        LineGroup([
          for (final p in people)
            _person(context, text, p, p.id == ws.repo.userId),
        ]),
      ],
    );
  }

  Widget _person(
    BuildContext context,
    AppLocalizations text,
    PersonAtWork p,
    bool me,
  ) {
    // An older entry may carry the name when the newest is not yet sent.
    final author = p.rows
        .map((r) => r.entry['author'] as Map?)
        .nonNulls
        .firstOrNull;
    final known = author == null
        ? null
        : authorOf(text, {'author': author.cast<String, dynamic>()});
    final name = (me ? myName : null) ?? known ?? text.you;
    final role = author?['role'] as String?;
    return ListTile(
      key: Key('person-$name'),
      minTileHeight: 64,
      leading: CircleAvatar(
        backgroundColor: Aqua.tint,
        foregroundColor: Aqua.main,
        child: Text(
          name.characters.first.toUpperCase(),
          textScaler: TextScaler.noScaling,
          style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 18),
        ),
      ),
      title: Text(me && name != text.you ? '$name (${text.you})' : name),
      subtitle: Text(
        [
          if (role != null) roleName(text, role),
          p.today > 0
              ? text.entriesToday(p.today)
              : text.lastEntry(p.newest['localDate'] as String),
        ].join(' · '),
      ),
      trailing: const Icon(Icons.chevron_right),
      onTap: () => Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => WorkspaceListener(
            ws: ws,
            builder: (_) => HistoryPage(
              ws: ws,
              title: name,
              rows:
                  peopleAtWork(
                    ws.repo,
                  ).where((x) => x.id == p.id).firstOrNull?.rows ??
                  const [],
            ),
          ),
        ),
      ),
    );
  }
}
