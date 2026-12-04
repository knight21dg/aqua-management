import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/reminders.dart';
import '../../../l10n/app_localizations.dart';
import '../data/workspace.dart';
import '../domain/alerts.dart';

/// Keeps the phone's daily entry reminders in step with the farm (NTF-03):
/// again after every change and when the language changes, none after sign-out.
/// The demo farm sets none.
class ReminderScheduler extends ConsumerStatefulWidget {
  const ReminderScheduler({super.key, required this.ws, required this.child});

  final Workspace ws;
  final Widget child;

  @override
  ConsumerState<ReminderScheduler> createState() => _ReminderSchedulerState();
}

class _ReminderSchedulerState extends ConsumerState<ReminderScheduler> {
  late final Reminders _reminders = ref.read(remindersProvider);
  late AppLocalizations _text;

  bool get _active => widget.ws.sync != null;

  @override
  void initState() {
    super.initState();
    if (_active) widget.ws.repo.revision.addListener(_schedule);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _text = AppLocalizations.of(context);
    _schedule();
  }

  void _schedule() {
    if (!_active) return;
    final repo = widget.ws.repo;
    _reminders.replace([
      for (final farm in repo.farmPack ? repo.farms : const [])
        if (nextReminder(repo, farm['id'] as String) case (
          final due,
          final ponds,
        ))
          Reminder(
            due,
            _text.reminderTitle,
            '${farm['name']}: ${ponds.join(', ')}',
          ),
    ]);
  }

  @override
  void dispose() {
    if (_active) {
      widget.ws.repo.revision.removeListener(_schedule);
      _reminders.replace(const []);
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
