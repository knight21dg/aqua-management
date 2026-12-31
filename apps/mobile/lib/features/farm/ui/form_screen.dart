import 'package:flutter/material.dart';

import '../../../core/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../data/repository.dart';
import 'widgets.dart' show PlaceTitle, confirm;

enum FieldKind { text, whole, decimal, choice, toggle, date }

/// One question on a form. [check] returns a message when the answer is wrong.
class FormItem {
  const FormItem(
    this.name,
    this.label, {
    this.kind = FieldKind.text,
    this.initial,
    this.choices = const {},
    this.check,
    this.hint,
    this.show,
    this.maxLength = 100,
    this.lines = 1,
    this.ahead = false,
  });

  final String name;
  final String label;
  final FieldKind kind;
  final Object? initial;

  /// Value to label, for [FieldKind.choice].
  final Map<String, String> choices;
  final String? Function(Object? value, Map<String, Object?> all)? check;
  final String? hint;

  /// For [FieldKind.text].
  final int maxLength;

  /// How tall a [FieldKind.text] box starts.
  final int lines;

  /// Whether a [FieldKind.date] may be after today.
  final bool ahead;

  /// Whether the question applies, given the answers so far. Null: always.
  final bool Function(Map<String, Object?> all)? show;
}

/// A scrolling form with one large save button. Used for every simple entry.
class FormScreen extends StatefulWidget {
  const FormScreen({
    super.key,
    required this.title,
    this.place,
    required this.items,
    required this.onSave,
    this.note,
    this.warn,
  });

  final String title;

  /// The pond this is about, if it is about one.
  final String? place;
  final List<FormItem> items;
  final void Function(Map<String, Object?> values) onSave;
  final String? note;

  /// A warning about these answers, which must be agreed to before they are
  /// saved.
  final String? Function(Map<String, Object?> values)? warn;

  @override
  State<FormScreen> createState() => _FormScreenState();
}

class _FormScreenState extends State<FormScreen> {
  late final Map<String, Object?> _values = {
    for (final item in widget.items)
      item.name:
          item.initial ??
          switch (item.kind) {
            FieldKind.toggle => false,
            FieldKind.choice => item.choices.keys.first,
            FieldKind.date => dateOf(DateTime.now()),
            _ => '',
          },
  };
  Map<String, String> _errors = const {};
  bool _saved = false;

  Future<void> _save() async {
    if (_saved) return;
    final errors = <String, String>{
      for (final item in widget.items)
        item.name: ?item.check?.call(_values[item.name], _values),
    };
    setState(() => _errors = errors);
    if (errors.isNotEmpty) return;
    _saved = true; // A double tap must not save twice.
    final warning = widget.warn?.call(_values);
    if (warning != null) {
      final go = await confirm(
        context,
        warning,
        AppLocalizations.of(context).saveAnyway,
      );
      if (!go || !mounted) {
        _saved = false;
        return;
      }
    }
    widget.onSave(_values);
    Navigator.of(context).pop();
  }

  Future<void> _pickDate(FormItem item) async {
    final current = DateTime.parse(_values[item.name] as String);
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: current,
      firstDate: DateTime(now.year - 2),
      lastDate: item.ahead ? now.add(const Duration(days: 60)) : now,
    );
    if (picked != null) setState(() => _values[item.name] = dateOf(picked));
  }

  Widget _field(FormItem item) {
    final error = _errors[item.name];
    switch (item.kind) {
      case FieldKind.toggle:
        return SwitchListTile(
          key: Key(item.name),
          contentPadding: EdgeInsets.zero,
          title: Text(item.label),
          subtitle: item.hint == null ? null : Text(item.hint!),
          value: _values[item.name] as bool,
          onChanged: (v) => setState(() => _values[item.name] = v),
        );
      case FieldKind.choice:
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(item.label),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              children: [
                for (final choice in item.choices.entries)
                  ChoiceChip(
                    key: Key('${item.name}-${choice.key}'),
                    label: Text(choice.value),
                    selected: _values[item.name] == choice.key,
                    onSelected: (_) =>
                        setState(() => _values[item.name] = choice.key),
                  ),
              ],
            ),
            ErrorText(error),
          ],
        );
      case FieldKind.date:
        return Column(
          children: [
            ListTile(
              key: Key(item.name),
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.calendar_today),
              title: Text(item.label),
              subtitle: Text(_values[item.name] as String),
              onTap: () => _pickDate(item),
            ),
            ErrorText(error),
          ],
        );
      case FieldKind.text || FieldKind.whole || FieldKind.decimal:
        return TextFormField(
          key: Key(item.name),
          initialValue: _values[item.name] as String,
          keyboardType: switch (item.kind) {
            FieldKind.whole => TextInputType.number,
            FieldKind.decimal => const TextInputType.numberWithOptions(
              decimal: true,
            ),
            _ when item.lines > 1 => TextInputType.multiline,
            _ => TextInputType.text,
          },
          minLines: item.lines,
          maxLines: item.lines > 1 ? 8 : 1,
          maxLength: item.kind == FieldKind.text ? item.maxLength : null,
          decoration: InputDecoration(
            labelText: item.label,
            errorText: error,
            helperText: item.hint,
            helperMaxLines: 4,
            errorMaxLines: 4,
          ),
          onChanged: (v) => _values[item.name] = v,
        );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: PlaceTitle(widget.title, place: widget.place)),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(24),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (widget.note != null) ...[
                      Text(widget.note!),
                      const SizedBox(height: 16),
                    ],
                    for (final item in widget.items)
                      if (item.show?.call(_values) ?? true) ...[
                        _field(item),
                        const SizedBox(height: 16),
                      ],
                  ],
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 0, 24, 16),
              child: FilledButton(
                key: const Key('save'),
                onPressed: _save,
                child: Text(AppLocalizations.of(context).save),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
