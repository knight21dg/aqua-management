import 'package:flutter/material.dart';

import '../../../core/widgets.dart';
import '../../../core/theme.dart';
import '../../../l10n/app_localizations.dart';
import '../data/workspace.dart';
import 'task_screens.dart';
import 'widgets.dart';

/// What is expected on each pond every day. The times are the farm's own
/// choice, not farming advice.
class ScheduleScreen extends StatelessWidget {
  const ScheduleScreen({super.key, required this.ws});

  final Workspace ws;

  @override
  Widget build(BuildContext context) {
    return WorkspaceListener(
      ws: ws,
      builder: (context) {
        final text = AppLocalizations.of(context);
        return Scaffold(
          appBar: AppBar(title: Text(text.setSchedule)),
          body: ListView(
            padding: const EdgeInsets.all(Aqua.gutter),
            children: [
              Text(text.scheduleNote),
              for (final pond in ws.repo.ponds) ...[
                Padding(
                  padding: const EdgeInsets.only(top: 16),
                  // The button moves below a long name in a large font.
                  child: Wrap(
                    alignment: WrapAlignment.spaceBetween,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      Text(
                        pond['name'] as String,
                        style: Theme.of(context).textTheme.titleMedium,
                      ),
                      TextButton.icon(
                        key: Key('add-task-${pond['name']}'),
                        onPressed: () => Navigator.of(context).push(
                          MaterialPageRoute<void>(
                            builder: (_) =>
                                _PlanForm(ws: ws, pondId: pond['id'] as String),
                          ),
                        ),
                        icon: const Icon(Icons.add),
                        label: Text(text.addTask),
                      ),
                    ],
                  ),
                ),
                for (final plan in ws.repo.plans(pond['id'] as String))
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text(
                      '${plan['time']} · ${taskName(text, plan['type'] as String, plan['slot'] as String)}',
                    ),
                    subtitle: Text(
                      [
                        text.allowedMinutes('${plan['graceMinutes']}'),
                        if (plan['needsCheck'] == true) text.needsCheck,
                      ].join(' · '),
                    ),
                    trailing: IconButton(
                      tooltip: text.remove,
                      icon: const Icon(Icons.delete_outline),
                      onPressed: () {
                        ws.repo.removePlan(plan['id'] as String);
                        ws.save();
                      },
                    ),
                  ),
              ],
            ],
          ),
        );
      },
    );
  }
}

/// A new task of one pond.
class _PlanForm extends StatefulWidget {
  const _PlanForm({required this.ws, required this.pondId});

  final Workspace ws;
  final String pondId;

  @override
  State<_PlanForm> createState() => _PlanFormState();
}

class _PlanFormState extends State<_PlanForm> {
  static const _types = [
    'feed',
    'water',
    'check_tray',
    'mortality',
    'sampling',
  ];

  String _type = 'feed';
  String _slot = '1';
  final _time = TextEditingController();
  final _minutes = TextEditingController(text: '30');
  bool _check = false;
  String? _error;

  @override
  void dispose() {
    _time.dispose();
    _minutes.dispose();
    super.dispose();
  }

  List<String> _slots(String type) => switch (type) {
    'feed' || 'check_tray' => const ['1', '2', '3', '4', '5', '6'],
    'water' => const ['morning', 'evening'],
    _ => const [''],
  };

  void _save() {
    final text = AppLocalizations.of(context);
    final time = _time.text.trim().padLeft(5, '0');
    final minutes = int.tryParse(_minutes.text.trim());
    final taken = widget.ws.repo
        .plans(widget.pondId)
        .any((p) => p['type'] == _type && p['slot'] == _slot);
    final error = !RegExp(r'^([01]\d|2[0-3]):[0-5]\d$').hasMatch(time)
        ? text.invalidTime
        : minutes == null || minutes > 720
        ? text.enterNumber
        : taken
        ? text.taskExists
        : null;
    if (error != null) {
      setState(() => _error = error);
      return;
    }
    widget.ws.repo.savePlan(
      widget.pondId,
      type: _type,
      slot: _slot,
      time: time,
      graceMinutes: minutes!,
      needsCheck: _check,
    );
    widget.ws.save();
    Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final slots = _slots(_type);
    return Scaffold(
      appBar: AppBar(title: Text(text.addTask)),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(Aqua.gutter),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Wrap(
                      spacing: 8,
                      children: [
                        for (final type in _types)
                          ChoiceChip(
                            key: Key('type-$type'),
                            label: Text(switch (type) {
                              'feed' => text.feed,
                              'water' => text.water,
                              'check_tray' => text.checkTray,
                              'mortality' => text.taskDeaths,
                              _ => text.sampling,
                            }),
                            selected: _type == type,
                            onSelected: (_) => setState(() {
                              _type = type;
                              _slot = _slots(type).first;
                            }),
                          ),
                      ],
                    ),
                    if (slots.length > 1) ...[
                      const SizedBox(height: 12),
                      Wrap(
                        spacing: 8,
                        children: [
                          for (final slot in slots)
                            ChoiceChip(
                              key: Key('slot-$slot'),
                              label: Text(switch (slot) {
                                'morning' => text.morning,
                                'evening' => text.evening,
                                _ => '${text.meal} $slot',
                              }),
                              selected: _slot == slot,
                              onSelected: (_) => setState(() => _slot = slot),
                            ),
                        ],
                      ),
                    ],
                    const SizedBox(height: 16),
                    TextField(
                      key: const Key('time'),
                      controller: _time,
                      keyboardType: TextInputType.datetime,
                      decoration: InputDecoration(labelText: text.taskTime),
                    ),
                    const SizedBox(height: 16),
                    TextField(
                      key: const Key('minutes'),
                      controller: _minutes,
                      keyboardType: TextInputType.number,
                      decoration: InputDecoration(
                        labelText: text.minutesAllowed,
                        helperText: text.minutesAllowedHint,
                        helperMaxLines: 3,
                      ),
                    ),
                    SwitchListTile(
                      key: const Key('needs-check'),
                      contentPadding: EdgeInsets.zero,
                      title: Text(text.needsCheck),
                      value: _check,
                      onChanged: (v) => setState(() => _check = v),
                    ),
                    ErrorText(_error),
                  ],
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(16),
              child: FilledButton(
                key: const Key('save-task'),
                onPressed: _save,
                child: Text(text.save),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
