import 'package:aquaflow_calc/aquaflow_calc.dart' as calc;
import 'package:flutter/material.dart';

import '../../../core/widgets.dart';
import '../../../core/theme.dart';
import '../../../l10n/app_localizations.dart';
import '../data/repository.dart';
import '../data/workspace.dart';
import '../domain/alerts.dart';
import '../domain/summary.dart';
import 'format.dart';
import 'widgets.dart' show PlaceTitle, pondOf;

const _meals = 6;
const _stepG = 500;

/// Feed, check tray, water and mortality on one screen. Only the parts the user
/// touched are saved. Choosing something already recorded today corrects it.
class QuickEntryScreen extends StatefulWidget {
  const QuickEntryScreen({
    super.key,
    required this.ws,
    required this.cropId,
    this.meal,
    this.session,
  });

  final Workspace ws;
  final String cropId;

  /// Set when opened from a task, so that the entry completes it.
  final int? meal;
  final String? session;

  @override
  State<QuickEntryScreen> createState() => _QuickEntryScreenState();
}

class _QuickEntryScreenState extends State<QuickEntryScreen> {
  late final FarmRepository _repo = widget.ws.repo;
  late final String _date = _repo.today;

  late int _meal = widget.meal ?? _nextMeal();
  final _feed = TextEditingController();

  /// A pre-filled quantity is saved only after the user chooses to.
  bool _saveFeed = false;
  String? _tray;

  /// Feed products, if the farm keeps feed in stock.
  late final List<Map<String, dynamic>> _feeds = _repo.products
      .where((p) => p['type'] == 'feed')
      .toList();
  late String? _product =
      (_repo.latest(widget.cropId, 'feed')?['data'] as Map?)?['productId']
          as String? ??
      (_feeds.length == 1 ? _feeds.single['id'] as String : null);
  late String _session =
      widget.session ?? (_repo.now().hour < 12 ? 'morning' : 'evening');
  final _water = <String, TextEditingController>{
    for (final p in parameters) p.key: TextEditingController(),
  };
  final _colour = TextEditingController();
  bool _more = false;

  /// The safe ranges of this pond's farm.
  late final Map<String, num> _safe = () {
    final crop = _repo.db.find('crop', widget.cropId)!;
    final pond = _repo.db.find('pond', crop['pondId'] as String)!;
    return _repo.limitsOf(pond['farmId'] as String);
  }();
  final _dead = TextEditingController();
  final _symptoms = TextEditingController();
  Set<String> _errors = const {};
  bool _nothing = false;
  bool _saved = false;

  /// The most that can be typed; the safe ranges are separate.
  static const _limits = {
    'doMgL': 30.0,
    'ph': 14.0,
    'tempC': 50.0,
    'salinityPpt': 60.0,
    'ammoniaMgL': 100.0,
    'nitriteMgL': 100.0,
    'alkalinityMgL': 1000.0,
    'transparencyCm': 500.0,
  };

  @override
  void initState() {
    super.initState();
    _prefillFeed();
  }

  @override
  void dispose() {
    for (final c in [_feed, _dead, _symptoms, _colour, ..._water.values]) {
      c.dispose();
    }
    super.dispose();
  }

  Map<String, dynamic>? _recorded(String type, bool Function(Map data) match) {
    return _repo
        .records(widget.cropId, type: type, date: _date)
        .where((r) => match(r['data'] as Map))
        .firstOrNull;
  }

  Map<String, dynamic>? get _recordedFeed =>
      _recorded('feed', (d) => d['mealNo'] == _meal);

  int _nextMeal() {
    final used = _repo
        .records(widget.cropId, type: 'feed', date: _date)
        .map((r) => (r['data'] as Map)['mealNo'] as int)
        .toSet();
    for (var meal = 1; meal <= _meals; meal++) {
      if (!used.contains(meal)) return meal;
    }
    return _meals;
  }

  /// The quantity already recorded for this meal, else the last one fed.
  void _prefillFeed() {
    final recorded = _recordedFeed;
    if (recorded != null) {
      _product = (recorded['data'] as Map)['productId'] as String?;
    }
    final source = recorded ?? _repo.latest(widget.cropId, 'feed');
    final grams = (source?['data'] as Map?)?['quantityG'] as num?;
    _feed.text = grams == null ? '' : kg(grams);
    _saveFeed = false;
  }

  /// A quantity from the latest check tray, when there is one (OPS-02).
  int? get _suggestion {
    final tray = _repo.latest(widget.cropId, 'check_tray');
    final feed = _repo.latest(widget.cropId, 'feed');
    if (tray == null || feed == null) return null;
    final adjust = trayAdjustBp[(tray['data'] as Map)['result']] ?? 0;
    return calc
        .nextFeedG((feed['data'] as Map)['quantityG'] as num, adjust)
        .value
        ?.toInt();
  }

  void _setFeed(int grams) => setState(() {
    _feed.text = kg(grams < 0 ? 0 : grams);
    _saveFeed = true;
  });

  /// Shown under a reading that is outside the safe range. It can still be saved.
  String? _outOfRange(AppLocalizations text, String key, String typed) {
    if (!_water.containsKey(key)) return null;
    final value = parseDecimal(typed);
    final result = value == null ? null : check(key, value, _safe);
    if (result == null) return null;
    final limit = number(result.$3);
    return result.$1 == Breach.low
        ? text.belowRange(limit)
        : text.aboveRange(limit);
  }

  void _save() {
    if (_saved) return;
    final errors = <String>{};
    final records = <NewRecord>[];

    if (_saveFeed) {
      final grams = parseScaled(_feed.text, 1000);
      if (grams == null || grams > 10000000) {
        errors.add('feed');
      } else {
        final old = _recordedFeed;
        final data = old?['data'] as Map?;
        if (data?['quantityG'] != grams || data?['productId'] != _product) {
          records.add(
            NewRecord('feed', {
              'mealNo': _meal,
              'quantityG': grams,
              'productId': ?_product,
            }, supersedes: old?['id'] as String?),
          );
        }
      }
    }
    if (_tray != null) {
      records.add(
        NewRecord(
          'check_tray',
          {'mealNo': _meal, 'result': _tray},
          supersedes:
              _recorded('check_tray', (d) => d['mealNo'] == _meal)?['id']
                  as String?,
        ),
      );
    }
    final water = <String, dynamic>{};
    for (final MapEntry(:key, :value) in _water.entries) {
      if (value.text.trim().isEmpty) continue;
      final n = parseDecimal(value.text);
      if (n == null || n < 0 || n > _limits[key]!) {
        errors.add(key);
      } else {
        water[key] = n;
      }
    }
    if (_colour.text.trim().isNotEmpty) water['colour'] = _colour.text.trim();
    if (water.isNotEmpty) {
      final old = _recorded('water', (d) => d['session'] == _session);
      // A correction keeps the values that were not typed again.
      records.add(
        NewRecord('water', {
          ...?(old?['data'] as Map?)?.cast<String, dynamic>(),
          ...water,
          'session': _session,
        }, supersedes: old?['id'] as String?),
      );
    }
    if (_dead.text.trim().isNotEmpty) {
      final count = int.tryParse(_dead.text.trim());
      if (count == null || count < 0 || count > 100000000) {
        errors.add('dead');
      } else if (count > 0 || _recorded('mortality', (_) => true) == null) {
        final symptoms = _symptoms.text.trim();
        records.add(
          NewRecord('mortality', {
            'count': count,
            if (symptoms.isNotEmpty) 'symptoms': symptoms,
          }),
        );
      }
    }

    setState(() => _errors = errors);
    if (errors.isNotEmpty) return;
    // Shown above the button, where a pop-up message would cover it.
    setState(() => _nothing = records.isEmpty);
    if (records.isEmpty) return;
    _saved = true;
    _repo.addRecords(widget.cropId, _date, records);
    widget.ws.save();
    Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final theme = Theme.of(context).textTheme;
    final recorded = (_recordedFeed?['data'] as Map?)?['quantityG'] as num?;
    final suggestion = _suggestion;
    const gap = SizedBox(height: 12);

    Widget heading(String label) => Padding(
      padding: const EdgeInsets.only(top: 20, bottom: 8),
      child: Text(label, style: theme.titleMedium),
    );
    Widget numberField(String key, TextEditingController c, String label) =>
        TextField(
          key: Key(key),
          controller: c,
          keyboardType: const TextInputType.numberWithOptions(decimal: true),
          onChanged: _water.containsKey(key) ? (_) => setState(() {}) : null,
          decoration: InputDecoration(
            labelText: label,
            errorText: _errors.contains(key)
                ? text.enterNumber
                : _outOfRange(text, key, c.text),
            errorMaxLines: 2,
          ),
        );

    return Scaffold(
      appBar: AppBar(
        title: PlaceTitle(text.dailyEntry, place: pondOf(_repo, widget.cropId)),
      ),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(Aqua.gutter),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    heading(text.meal),
                    Wrap(
                      spacing: 8,
                      children: [
                        for (var meal = 1; meal <= _meals; meal++)
                          ChoiceChip(
                            key: Key('meal-$meal'),
                            label: Text('$meal'),
                            selected: _meal == meal,
                            onSelected: (_) => setState(() {
                              _meal = meal;
                              _tray = null;
                              _prefillFeed();
                            }),
                          ),
                      ],
                    ),
                    gap,
                    Row(
                      children: [
                        IconButton.filledTonal(
                          key: const Key('feed-less'),
                          tooltip: '−0.5 kg',
                          iconSize: 32,
                          onPressed: () => _setFeed(
                            (parseScaled(_feed.text, 1000) ?? 0) - _stepG,
                          ),
                          icon: const Icon(Icons.remove),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: TextField(
                            key: const Key('feed'),
                            controller: _feed,
                            style: theme.headlineSmall,
                            textAlign: TextAlign.center,
                            keyboardType: const TextInputType.numberWithOptions(
                              decimal: true,
                            ),
                            onChanged: (_) => setState(() => _saveFeed = true),
                            decoration: InputDecoration(
                              labelText: text.feedKg,
                              errorText: _errors.contains('feed')
                                  ? text.enterNumber
                                  : null,
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        IconButton.filledTonal(
                          key: const Key('feed-more'),
                          tooltip: '+0.5 kg',
                          iconSize: 32,
                          onPressed: () => _setFeed(
                            (parseScaled(_feed.text, 1000) ?? 0) + _stepG,
                          ),
                          icon: const Icon(Icons.add),
                        ),
                      ],
                    ),
                    if (_feeds.isNotEmpty) ...[
                      Text(text.feedFromStock),
                      Wrap(
                        spacing: 8,
                        children: [
                          for (final feed in _feeds)
                            ChoiceChip(
                              key: Key('product-${feed['name']}'),
                              label: Text(feed['name'] as String),
                              selected: _product == feed['id'],
                              onSelected: (on) => setState(() {
                                _product = on ? feed['id'] as String : null;
                                _saveFeed = true;
                              }),
                            ),
                        ],
                      ),
                    ],
                    CheckboxListTile(
                      key: const Key('save-feed'),
                      contentPadding: EdgeInsets.zero,
                      controlAffinity: ListTileControlAffinity.leading,
                      title: Text(text.recordThisFeed),
                      // Nothing to warn about when no quantity was pre-filled.
                      subtitle: recorded != null
                          ? Text(text.alreadyRecorded(kg(recorded)))
                          : _repo.latest(widget.cropId, 'feed') != null
                          ? Text(text.lastValueCheck)
                          : null,
                      value: _saveFeed,
                      onChanged: (v) => setState(() => _saveFeed = v ?? false),
                    ),
                    if (suggestion != null)
                      Align(
                        alignment: Alignment.centerLeft,
                        child: ActionChip(
                          key: const Key('suggestion'),
                          avatar: const Icon(Icons.lightbulb_outline),
                          label: Text(text.suggestedFeed(kg(suggestion))),
                          onPressed: () => _setFeed(suggestion),
                        ),
                      ),
                    heading(text.checkTray),
                    Wrap(
                      spacing: 8,
                      children: [
                        for (final result in trayAdjustBp.keys)
                          ChoiceChip(
                            key: Key('tray-$result'),
                            label: Text(trayName(text, result)),
                            selected: _tray == result,
                            onSelected: (on) =>
                                setState(() => _tray = on ? result : null),
                          ),
                      ],
                    ),
                    heading(text.water),
                    Wrap(
                      spacing: 8,
                      children: [
                        for (final (value, label) in [
                          ('morning', text.morning),
                          ('evening', text.evening),
                          ('other', text.otherTime),
                        ])
                          ChoiceChip(
                            label: Text(label),
                            selected: _session == value,
                            onSelected: (_) => setState(() => _session = value),
                          ),
                      ],
                    ),
                    gap,
                    for (final p in parameters.take(4)) ...[
                      numberField(
                        p.key,
                        _water[p.key]!,
                        parameterName(text, p.key),
                      ),
                      gap,
                    ],
                    if (!_more)
                      TextButton(
                        key: const Key('more-water'),
                        onPressed: () => setState(() => _more = true),
                        child: Text(text.moreReadings),
                      )
                    else ...[
                      for (final p in parameters.skip(4)) ...[
                        numberField(
                          p.key,
                          _water[p.key]!,
                          parameterName(text, p.key),
                        ),
                        gap,
                      ],
                      TextField(
                        key: const Key('colour'),
                        controller: _colour,
                        maxLength: 40,
                        decoration: InputDecoration(
                          labelText: text.waterColour,
                        ),
                      ),
                    ],
                    heading(text.mortality),
                    numberField('dead', _dead, text.deadCount),
                    gap,
                    TextField(
                      controller: _symptoms,
                      maxLength: 500,
                      decoration: InputDecoration(labelText: text.symptoms),
                    ),
                  ],
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  ErrorText(_nothing ? text.nothingToSave : null),
                  FilledButton(
                    key: const Key('save'),
                    onPressed: _save,
                    child: Text(text.saveEntry),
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
