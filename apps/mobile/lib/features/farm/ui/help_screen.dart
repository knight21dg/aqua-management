import 'package:flutter/material.dart';

import '../../../core/theme.dart';
import '../../../l10n/app_localizations.dart';
import '../data/workspace.dart';
import '../domain/alerts.dart';
import 'contact.dart';
import 'format.dart';
import 'widgets.dart';

/// Short answers on using the app, and what each farm counts as safe water.
/// All of it is on the phone, so it opens without network.
class ResourcesScreen extends StatelessWidget {
  const ResourcesScreen({super.key, required this.ws});

  final Workspace ws;

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final answers = [
      (Icons.edit_note, text.helpEntry, text.helpEntryAnswer),
      (Icons.cloud_off, text.helpOffline, text.helpOfflineAnswer),
      (Icons.warning_amber, text.helpRed, text.helpRedAnswer),
      (Icons.undo, text.helpMistake, text.helpMistakeAnswer),
    ];
    return Scaffold(
      appBar: AppBar(title: Text(text.resources)),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(Aqua.gutter, 0, Aqua.gutter, 24),
        children: [
          Heading(text.howTo),
          LineGroup([
            for (final (icon, question, answer) in answers)
              ExpansionTile(
                leading: IconTile(icon),
                title: Text(question),
                shape: const Border(),
                expandedCrossAxisAlignment: CrossAxisAlignment.start,
                childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                children: [Text(answer)],
              ),
          ]),
          for (final farm in ws.repo.farms) ...[
            Heading('${text.safeWater} · ${farm['name']}'),
            Card(
              margin: EdgeInsets.zero,
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 8,
                ),
                child: Column(
                  children: [
                    for (final p in parameters)
                      if (_range(
                            text,
                            ws.repo.limitsOf(farm['id'] as String),
                            p,
                          )
                          case final range?)
                        Metric(parameterName(text, p.key), range),
                  ],
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  String? _range(AppLocalizations text, Map<String, num> limits, Parameter p) =>
      switch ((limits[p.min], limits[p.max])) {
        (final low?, final high?) => '${number(low)} – ${number(high)}',
        (final low?, null) => text.atLeast(number(low)),
        (null, final high?) => text.atMost(number(high)),
        _ => null,
      };
}

/// Writes a problem down and hands it to WhatsApp, where the person picks who
/// gets it. Nothing is sent by the app itself.
class RaiseIssueScreen extends StatefulWidget {
  const RaiseIssueScreen({super.key});

  @override
  State<RaiseIssueScreen> createState() => _RaiseIssueScreenState();
}

class _RaiseIssueScreenState extends State<RaiseIssueScreen> {
  final _words = TextEditingController();
  bool _empty = false;

  @override
  void dispose() {
    _words.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final words = _words.text.trim();
    setState(() => _empty = words.isEmpty);
    if (words.isEmpty) return;
    final messenger = ScaffoldMessenger.of(context);
    final failed = AppLocalizations.of(context).openFailed;
    var opened = false;
    try {
      opened = await openLink(
        Uri.https('wa.me', '/', {'text': 'AquaFlow: $words'}),
      );
    } on Exception {
      opened = false;
    }
    if (!opened) messenger.showSnackBar(SnackBar(content: Text(failed)));
  }

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(text.raiseIssue)),
      body: ListView(
        padding: const EdgeInsets.all(Aqua.gutter),
        children: [
          Text(text.raiseIssueNote),
          const SizedBox(height: 16),
          TextField(
            key: const Key('issue'),
            controller: _words,
            minLines: 4,
            maxLines: 8,
            maxLength: 600,
            textCapitalization: TextCapitalization.sentences,
            decoration: InputDecoration(
              labelText: text.issueLabel,
              alignLabelWithHint: true,
              errorText: _empty ? text.issueEmpty : null,
            ),
          ),
          const SizedBox(height: 12),
          FilledButton.icon(
            key: const Key('send-issue'),
            onPressed: _send,
            icon: const Icon(Icons.chat),
            label: Text(text.sendWhatsapp),
          ),
        ],
      ),
    );
  }
}
