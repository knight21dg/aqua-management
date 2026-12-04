import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../core/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/session_controller.dart';
import '../../auth/domain/session_state.dart';
import '../../auth/ui/invites.dart';
import '../domain/area.dart';
import '../domain/business.dart';

const maxPonds = 200;

/// ACC-03: company, kind of work and language; for those who farm, the farm
/// name, species and ponds.
class SignupScreen extends ConsumerStatefulWidget {
  const SignupScreen({super.key, this.invites = const []});

  final List<Invite> invites;

  @override
  ConsumerState<SignupScreen> createState() => _SignupScreenState();
}

class _SignupScreenState extends ConsumerState<SignupScreen> {
  /// One key for this form, so that retrying cannot create a second company.
  final _signupKey = const Uuid().v4();

  String _company = '';

  /// The kinds of work chosen; a shrimp farm unless the person says otherwise.
  final _types = <String>{'shrimp_farm'};
  String _farm = '';
  String _species = 'vannamei';
  AreaUnit _unit = AreaUnit.acre;
  int _count = 0;
  String _commonSize = '';

  /// Pond index to a size that differs from the common one.
  final _sizes = <int, String>{};

  bool _submitted = false;
  bool _busy = false;
  String? _error;

  double? _area(int pond) {
    final own = _sizes[pond]?.trim() ?? '';
    return parseArea(own.isEmpty ? _commonSize : own, _unit);
  }

  bool get _farming => _types.any(farmTypes.contains);

  bool get _valid =>
      _company.trim().isNotEmpty &&
      _types.isNotEmpty &&
      (!_farming ||
          _farm.trim().isNotEmpty &&
              _count >= 1 &&
              _count <= maxPonds &&
              List.generate(_count, _area).every((a) => a != null));

  Future<void> _submit() async {
    if (_busy) return;
    final text = AppLocalizations.of(context);
    setState(() {
      _submitted = true;
      _error = _valid ? null : text.checkForm;
    });
    if (!_valid) return;

    setState(() => _busy = true);
    try {
      await ref.read(sessionProvider.notifier).createCompany({
        'companyName': _company.trim(),
        'businessTypes': [
          for (final type in businessTypes)
            if (_types.contains(type)) type,
        ],
        'language': Localizations.localeOf(context).languageCode,
        if (_types.contains('shrimp_farm')) 'species': _species,
        if (_farming) ...{
          'farmName': _farm.trim(),
          'ponds': [
            for (var i = 0; i < _count; i++) {'areaM2': _area(i)},
          ],
        },
      }, _signupKey);
    } catch (error) {
      if (mounted) setState(() => _error = describeError(context, error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  String _unitName(AppLocalizations text, AreaUnit unit) => switch (unit) {
    AreaUnit.acre => text.acres,
    AreaUnit.cent => text.cents,
    AreaUnit.squareMetre => text.squareMetres,
  };

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    String? required(String value) =>
        _submitted && value.trim().isEmpty ? text.required : null;
    const gap = SizedBox(height: 16);

    final header = <Widget>[
      Invites(invites: widget.invites),
      TextFormField(
        key: const Key('company'),
        initialValue: _company,
        maxLength: 100,
        textCapitalization: TextCapitalization.words,
        decoration: InputDecoration(
          labelText: text.companyName,
          errorText: required(_company),
        ),
        onChanged: (v) => setState(() => _company = v),
      ),
      Text(text.yourWork, style: Theme.of(context).textTheme.titleMedium),
      const SizedBox(height: 8),
      Wrap(
        spacing: 8,
        children: [
          for (final type in businessTypes)
            FilterChip(
              key: Key('type-$type'),
              label: Text(typeName(text, type)),
              selected: _types.contains(type),
              onSelected: (on) =>
                  setState(() => on ? _types.add(type) : _types.remove(type)),
            ),
        ],
      ),
      if (_submitted && _types.isEmpty) ErrorText(text.chooseWork),
      if (_types.any((t) => t != 'shrimp_farm'))
        Padding(
          padding: const EdgeInsets.only(top: 8),
          child: Text(text.workSoon),
        ),
      gap,
      if (_farming) ...[
        TextFormField(
          key: const Key('farm'),
          initialValue: _farm,
          maxLength: 100,
          textCapitalization: TextCapitalization.words,
          decoration: InputDecoration(
            labelText: text.farmName,
            errorText: required(_farm),
          ),
          onChanged: (v) => setState(() => _farm = v),
        ),
        if (_types.contains('shrimp_farm')) ...[
          Text(text.species),
          const SizedBox(height: 8),
          // Chips wrap onto a second line when the names are long.
          Wrap(
            spacing: 8,
            children: [
              for (final (value, label) in [
                ('vannamei', text.vannamei),
                ('black_tiger', text.blackTiger),
              ])
                ChoiceChip(
                  label: Text(label),
                  selected: _species == value,
                  onSelected: (_) => setState(() => _species = value),
                ),
            ],
          ),
        ],
        gap,
        TextFormField(
          key: const Key('count'),
          initialValue: _count == 0 ? '' : '$_count',
          keyboardType: TextInputType.number,
          inputFormatters: [
            FilteringTextInputFormatter.digitsOnly,
            LengthLimitingTextInputFormatter(3),
          ],
          decoration: InputDecoration(
            labelText: text.pondCount,
            errorText: _submitted && (_count < 1 || _count > maxPonds)
                ? text.pondCountRange(maxPonds)
                : null,
          ),
          onChanged: (v) => setState(() => _count = int.tryParse(v) ?? 0),
        ),
        gap,
        DropdownButtonFormField<AreaUnit>(
          initialValue: _unit,
          isExpanded: true,
          decoration: InputDecoration(labelText: text.sizeUnit),
          items: [
            for (final unit in AreaUnit.values)
              DropdownMenuItem(value: unit, child: Text(_unitName(text, unit))),
          ],
          onChanged: (u) => setState(() => _unit = u ?? _unit),
        ),
        gap,
        TextFormField(
          key: const Key('common-size'),
          initialValue: _commonSize,
          keyboardType: const TextInputType.numberWithOptions(decimal: true),
          decoration: InputDecoration(labelText: text.sizeOfEachPond),
          onChanged: (v) => setState(() => _commonSize = v),
        ),
        gap,
      ],
    ];
    final ponds = _farming ? _count.clamp(0, maxPonds) : 0;

    return Scaffold(
      appBar: AppBar(
        leading: brandMark(context),
        title: Text(_farming ? text.setUpFarm : text.setUpCompany),
        actions: [
          const LanguageButton(),
          IconButton(
            icon: const Icon(Icons.logout),
            tooltip: text.signOut,
            onPressed: () => ref.read(sessionProvider.notifier).logout(),
          ),
        ],
      ),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: ListView.builder(
                padding: const EdgeInsets.all(24),
                itemCount: header.length + ponds,
                itemBuilder: (context, index) {
                  if (index < header.length) return header[index];
                  final pond = index - header.length;
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: TextFormField(
                      key: ValueKey('pond-$pond'),
                      initialValue: _sizes[pond],
                      keyboardType: const TextInputType.numberWithOptions(
                        decimal: true,
                      ),
                      decoration: InputDecoration(
                        labelText: text.pondNumber(pond + 1),
                        // Empty means the common size.
                        hintText: _commonSize,
                        floatingLabelBehavior: FloatingLabelBehavior.always,
                        suffixText: _unitName(text, _unit),
                        errorText: _submitted && _area(pond) == null
                            ? text.invalidSize
                            : null,
                      ),
                      onChanged: (v) => setState(() => _sizes[pond] = v),
                    ),
                  );
                },
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 0, 24, 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  ErrorText(_error),
                  BusyButton(
                    key: const Key('create'),
                    label: _farming ? text.createFarm : text.createCompany,
                    busy: _busy,
                    onPressed: _submit,
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
