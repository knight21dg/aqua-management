import 'package:flutter/material.dart';

import '../../../core/theme.dart';
import '../../../l10n/app_localizations.dart';
import '../data/workspace.dart';
import 'format.dart';
import 'widgets.dart';

/// Leads to the entries waiting for a decision. Nothing when there are none.
class AttentionCard extends StatelessWidget {
  const AttentionCard({super.key, required this.ws});

  final Workspace ws;

  @override
  Widget build(BuildContext context) {
    final count = ws.repo.attentionCount;
    if (count == 0) return const SizedBox.shrink();
    return NoticeCard(
      key: const Key('attention'),
      icon: Icons.flag,
      title: AppLocalizations.of(context).attentionCount(count),
      urgent: true,
      onTap: () => Navigator.of(
        context,
      ).push(MaterialPageRoute<void>(builder: (_) => AttentionScreen(ws: ws))),
    );
  }
}

/// Nothing is dropped silently: entries held for review and changes the server
/// refused wait here until the owner decides.
class AttentionScreen extends StatelessWidget {
  const AttentionScreen({super.key, required this.ws});

  final Workspace ws;

  @override
  Widget build(BuildContext context) {
    return WorkspaceListener(
      ws: ws,
      builder: (context) {
        final text = AppLocalizations.of(context);
        String pondOf(String? cropId) {
          final crop = cropId == null ? null : ws.repo.db.find('crop', cropId);
          final pond = crop == null
              ? null
              : ws.repo.db.find('pond', crop['pondId'] as String);
          return pond?['name'] as String? ?? '';
        }

        String reason(String? code) => switch (code) {
          'duplicate' => text.reasonDuplicate,
          'crop_closed' => text.reasonClosed,
          'already_corrected' => text.reasonCorrected,
          'pond_has_active_crop' => text.reasonActiveCrop,
          'use_stock' => text.useStock,
          'forbidden' => text.reasonForbidden,
          'pack_off' => text.reasonPackOff,
          'duplicate_purchase' => text.reasonDuplicatePurchase,
          'duplicate_money' => text.reasonDuplicateMoney,
          'bought_into_stock' => text.reasonBoughtIntoStock,
          'already_priced' => text.reasonAlreadyPriced,
          'price_needed' => text.reasonPriceNeeded,
          'shared_cost' => text.reasonSharedCost,
          'server_error' => text.reasonServerError,
          'pond_has_newer_crop' => text.reasonNewerCrop,
          'person_no_access' => text.reasonPersonNoAccess,
          'visit_exists' => text.reasonVisitExists,
          'visit_done' => text.reasonVisitDone,
          'visit_closed' => text.reasonVisitClosed,
          _ => '${text.reasonOther} (${code ?? '?'})',
        };

        final held = ws.repo.held;
        final rejected = ws.repo.db.rejected();
        return Scaffold(
          appBar: AppBar(title: Text(text.needsAttention)),
          body: ListView(
            padding: const EdgeInsets.all(Aqua.gutter),
            children: [
              if (held.isEmpty && rejected.isEmpty) Text(text.nothingWaiting),
              for (final (kind, entry) in held)
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '${pondOf(entry['cropId'] as String?)} · ${entry['localDate']}',
                        ),
                        Text(
                          describe(text, entry, ws.repo),
                          style: Theme.of(context).textTheme.titleMedium,
                        ),
                        if (authorOf(text, entry) case final by?) Text(by),
                        Text(reason(entry['reviewReason'] as String?)),
                        Wrap(
                          spacing: 8,
                          children: [
                            if (ws.repo.can(
                              kind == 'money' ? 'money.edit' : 'entry.correct',
                            ))
                              FilledButton.tonal(
                                onPressed: () {
                                  ws.repo.acceptEntry(
                                    kind,
                                    entry['id'] as String,
                                  );
                                  ws.save();
                                },
                                child: Text(text.useThis),
                              ),
                            if (ws.repo.can(
                              kind == 'money' ? 'money.edit' : 'entry.correct',
                            ))
                              TextButton(
                                onPressed: () {
                                  ws.repo.voidEntry(
                                    kind,
                                    entry['id'] as String,
                                  );
                                  ws.save();
                                },
                                child: Text(text.discard),
                              ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
              for (final op in rejected)
                Card(
                  child: ListTile(
                    leading: const Icon(Icons.error_outline),
                    title: Text(
                      op.data['data'] is Map
                          ? describe(text, op.data, ws.repo)
                          : op.type.startsWith('visit.')
                          // What was found must stay readable.
                          ? '${text.pondVisits}: ${op.data['found'] ?? op.data['reason'] ?? ''}'
                          : '${text.notAccepted}: ${op.type}',
                    ),
                    subtitle: Text('${text.notAccepted}. ${reason(op.reason)}'),
                    trailing: IconButton(
                      tooltip: text.discard,
                      icon: const Icon(Icons.close),
                      onPressed: () async {
                        if (await confirm(
                          context,
                          text.dismissQuestion,
                          text.discard,
                        )) {
                          ws.repo.dismissRejected(op.opId);
                        }
                      },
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
