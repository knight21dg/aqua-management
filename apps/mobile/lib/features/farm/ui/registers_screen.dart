import 'package:flutter/material.dart';

import '../../../core/theme.dart';
import '../../../l10n/app_localizations.dart';
import '../data/repository.dart';
import '../data/workspace.dart';
import '../domain/alerts.dart';
import 'alerts_screen.dart';
import 'format.dart';
import 'pond_screen.dart';
import 'ponds_screen.dart';
import 'widgets.dart';

/// One kind of entry, over all ponds and all their crops.
enum Register {
  water(Icons.water_drop, ['water']),
  feed(Icons.restaurant, ['feed', 'check_tray']),
  growth(Icons.show_chart, ['sampling']),
  deaths(Icons.trending_down, ['mortality', 'survival']),
  medicine(Icons.medication, ['treatment', 'issue']),
  lab(Icons.biotech, ['lab']),
  harvest(Icons.agriculture, ['harvest']),
  costs(Icons.currency_rupee, ['expense'], money: true),
  price(Icons.sell, ['expected_price'], money: true);

  const Register(this.icon, this.types, {this.money = false});

  final IconData icon;
  final List<String> types;

  /// Kept with the money, which only some people are sent.
  final bool money;

  String title(AppLocalizations text) => switch (this) {
    water => text.regWater,
    feed => text.regFeed,
    growth => text.regGrowth,
    deaths => text.regDeaths,
    medicine => text.regMedicine,
    lab => text.regLab,
    harvest => text.regHarvest,
    costs => text.regCosts,
    price => text.expectedPrice,
  };
}

typedef RegisterRow = ({
  Map<String, dynamic> entry,
  Map<String, dynamic>? pond,
  String? cropId,
});

int newestFirst(RegisterRow a, RegisterRow b) =>
    '${b.entry['localDate']}${b.entry['occurredAt']}'.compareTo(
      '${a.entry['localDate']}${a.entry['occurredAt']}',
    );

/// The entries of a register, newest first.
List<RegisterRow> registerRows(
  FarmRepository repo,
  Register register, {
  String? pondId,
  String? parameter,
}) => [
  for (final pond in repo.ponds)
    if (pondId == null || pond['id'] == pondId)
      for (final crop in repo.cropsOf(pond['id'] as String))
        for (final type in register.types)
          for (final entry
              in register.money
                  ? repo.money(crop['id'] as String, type: type)
                  : repo.records(crop['id'] as String, type: type))
            if (parameter == null || (entry['data'] as Map)[parameter] != null)
              (entry: entry, pond: pond, cropId: crop['id'] as String),
]..sort(newestFirst);

/// Everything that happened to one product in the store of one farm.
List<RegisterRow> productRows(
  FarmRepository repo,
  String farmId,
  String productId,
) => [
  for (final type in const ['receipt', 'count', 'issue', 'treatment', 'feed'])
    for (final entry in repo.db.list('record', type: type, status: 'active'))
      if ((entry['data'] as Map)['productId'] == productId)
        if (repo.db.find('crop', entry['cropId'] as String? ?? '')
            case final crop)
          if (repo.db.find('pond', crop?['pondId'] as String? ?? '')
              case final pond)
            if ((entry['farmId'] ?? pond?['farmId']) == farmId)
              (entry: entry, pond: pond, cropId: crop?['id'] as String?),
]..sort(newestFirst);

const _units = {
  'doMgL': ' mg/L',
  'tempC': ' °C',
  'salinityPpt': ' ppt',
  'ammoniaMgL': ' mg/L',
  'nitriteMgL': ' mg/L',
  'alkalinityMgL': ' mg/L',
  'transparencyCm': ' cm',
};

/// The history behind a figure: every entry of one kind, a card a day. A line
/// opens the pond it belongs to.
class RegisterScreen extends StatefulWidget {
  const RegisterScreen({
    super.key,
    required this.ws,
    required this.register,
    this.pondId,
    this.parameter,
  });

  final Workspace ws;
  final Register register;

  /// The pond to start with; null for all.
  final String? pondId;

  /// One water reading, for example `ph`; null for all of them.
  final String? parameter;

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  late String? _pond = widget.pondId;
  late String? _parameter = widget.parameter;

  @override
  Widget build(BuildContext context) => WorkspaceListener(
    ws: widget.ws,
    builder: (context) {
      final text = AppLocalizations.of(context);
      final repo = widget.ws.repo;
      final ponds = repo.ponds;
      return HistoryPage(
        ws: widget.ws,
        title: widget.register.title(text),
        rows: registerRows(
          repo,
          widget.register,
          pondId: _pond,
          parameter: _parameter,
        ),
        parameter: _parameter,
        filters: [
          if (widget.register == Register.water)
            _Chips(
              value: _parameter,
              options: [
                (null, text.allReadings),
                for (final p in parameters) (p.key, parameterName(text, p.key)),
              ],
              onChosen: (v) => setState(() => _parameter = v),
            ),
          if (ponds.length > 1)
            _Chips(
              value: _pond,
              options: [
                (null, text.allPonds),
                for (final p in ponds) (p['id'] as String, p['name'] as String),
              ],
              onChosen: (v) => setState(() => _pond = v),
            ),
        ],
      );
    },
  );
}

/// What came in, was counted and was used of one product.
class ProductHistoryScreen extends StatelessWidget {
  const ProductHistoryScreen({
    super.key,
    required this.ws,
    required this.farmId,
    required this.productId,
  });

  final Workspace ws;
  final String farmId;
  final String productId;

  @override
  Widget build(BuildContext context) => WorkspaceListener(
    ws: ws,
    builder: (context) => HistoryPage(
      ws: ws,
      title: ws.repo.nameOf('product', productId),
      rows: productRows(ws.repo, farmId, productId),
    ),
  );
}

class _Chips extends StatelessWidget {
  const _Chips({
    required this.value,
    required this.options,
    required this.onChosen,
  });

  final String? value;
  final List<(String?, String)> options;
  final void Function(String?) onChosen;

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
    scrollDirection: Axis.horizontal,
    padding: const EdgeInsets.symmetric(horizontal: Aqua.gutter),
    child: Row(
      children: [
        for (final (id, name) in options)
          Padding(
            padding: const EdgeInsets.only(right: 8),
            child: ChoiceChip(
              key: Key('filter-${id == null ? 'all' : name}'),
              label: Text(name),
              selected: value == id,
              onSelected: (_) => onChosen(id),
            ),
          ),
      ],
    ),
  );
}

/// Entries grouped by day, with what the day comes to.
class HistoryPage extends StatelessWidget {
  const HistoryPage({
    super.key,
    required this.ws,
    required this.title,
    required this.rows,
    this.filters = const [],
    this.parameter,
  });

  final Workspace ws;
  final String title;
  final List<RegisterRow> rows;
  final List<Widget> filters;
  final String? parameter;

  /// The day's feed, deaths or range of readings.
  String? _dayTotal(AppLocalizations text, List<RegisterRow> day) {
    if (parameter case final p?) {
      final values = [for (final r in day) (r.entry['data'] as Map)[p] as num]
        ..sort();
      return values.first == values.last
          ? null
          : '${number(values.first)} – ${number(values.last)}${_units[p] ?? ''}';
    }
    num sum(String type, String field) => day
        .where((r) => r.entry['type'] == type)
        .fold(0, (sum, r) => sum + ((r.entry['data'] as Map)[field] as num));
    final feed = sum('feed', 'quantityG');
    if (feed > 0) return '${kg(feed)} kg';
    final deaths = sum('mortality', 'count');
    return deaths > 0 ? '${text.mortality}: ${number(deaths)}' : null;
  }

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final days = <String, List<RegisterRow>>{};
    for (final row in rows) {
      (days[row.entry['localDate'] as String] ??= []).add(row);
    }
    final dates = [...days.keys];
    return Scaffold(
      appBar: AppBar(title: Text(title)),
      bottomNavigationBar: SyncFooter(ws: ws),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (final filter in filters)
            Padding(padding: const EdgeInsets.only(top: 8), child: filter),
          Expanded(
            child: rows.isEmpty
                ? Padding(
                    padding: const EdgeInsets.all(Aqua.gutter),
                    child: Text(text.noEntries),
                  )
                : ListView.builder(
                    padding: const EdgeInsets.fromLTRB(
                      Aqua.gutter,
                      0,
                      Aqua.gutter,
                      24,
                    ),
                    itemCount: dates.length,
                    itemBuilder: (context, i) {
                      final date = dates[i];
                      final total = _dayTotal(text, days[date]!);
                      return Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Heading(
                            [
                              if (date == ws.repo.today) text.todayHeading,
                              date,
                              ?total,
                            ].join(' · '),
                          ),
                          LineGroup([
                            for (final row in days[date]!)
                              _Line(ws: ws, row: row, parameter: parameter),
                          ]),
                        ],
                      );
                    },
                  ),
          ),
        ],
      ),
    );
  }
}

class _Line extends StatelessWidget {
  const _Line({required this.ws, required this.row, required this.parameter});

  final Workspace ws;
  final RegisterRow row;
  final String? parameter;

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final (:entry, :pond, :cropId) = row;
    final data = entry['data'] as Map;
    final type = entry['type'] as String;

    // Readings outside the farm's limits, as the limits are today.
    final limits = pond == null || type != 'water'
        ? const <String, num>{}
        : ws.repo.limitsOf(pond['farmId'] as String);
    final outside = [
      for (final p in parameters)
        if (type == 'water' && (parameter == null || p.key == parameter))
          if (data[p.key] case final num value)
            if (check(p.key, value, limits)
                case (final breach, _, final limit)?)
              breach == Breach.low
                  ? text.alertLow(
                      parameterName(text, p.key),
                      number(value),
                      number(limit),
                    )
                  : text.alertHigh(
                      parameterName(text, p.key),
                      number(value),
                      number(limit),
                    ),
    ];
    final session = type != 'water'
        ? null
        : switch (data['session']) {
            'morning' => text.morning,
            'evening' => text.evening,
            _ => null,
          };
    final value = parameter != null
        ? '${number(data[parameter] as num)}${_units[parameter] ?? ''}'
        : type == 'sampling'
        ? '${describe(text, entry, ws.repo)} · ${text.averageWeight} '
              '${number((data['totalWeightG'] as num) / (data['count'] as num))} g'
        : describe(text, entry, ws.repo);
    final quiet = [?session, ?authorOf(text, entry)].join(' · ');
    final running =
        pond != null &&
        ws.repo.activeCrop(pond['id'] as String)?['id'] == cropId;
    return ListTile(
      leading: IconTile(entryIcon(type), danger: outside.isNotEmpty, size: 36),
      title: Text(pond == null ? value : '${pond['name']} · $value'),
      subtitle: quiet.isEmpty && outside.isEmpty
          ? null
          : Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                for (final words in outside)
                  Text(words, style: const TextStyle(color: Aqua.badInk)),
                if (quiet.isNotEmpty) Text(quiet),
              ],
            ),
      trailing: pond == null ? null : const Icon(Icons.chevron_right),
      onTap: pond == null
          ? null
          : () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => PondScreen(
                  ws: ws,
                  pondId: pond['id'] as String,
                  // The entries of the running crop, or the past crops.
                  tab: running ? 1 : 2,
                ),
              ),
            ),
    );
  }
}

/// The running ponds in one state, each with the reason and its readings.
class PondsInStateScreen extends StatelessWidget {
  const PondsInStateScreen({
    super.key,
    required this.ws,
    required this.title,
    required this.states,
  });

  final Workspace ws;
  final String title;
  final Set<PondStatus> states;

  @override
  Widget build(BuildContext context) => WorkspaceListener(
    ws: ws,
    builder: (context) {
      final text = AppLocalizations.of(context);
      final alerts = waterAlerts(ws.repo);
      final shown = [
        for (final pond in ws.repo.ponds)
          if (ws.repo.activeCrop(pond['id'] as String) case final crop?
              when crop['status'] != 'preparation')
            if (alerts.where((a) => a.pondId == pond['id']).toList()
                case final mine
                when states.contains(pondStatus(ws.repo, crop, mine)))
              (pond, mine),
      ];
      return Scaffold(
        appBar: AppBar(title: Text(title)),
        bottomNavigationBar: SyncFooter(ws: ws),
        body: ListView(
          padding: const EdgeInsets.all(Aqua.gutter),
          children: [
            if (shown.isEmpty) Text(text.noPondHere),
            for (final (pond, mine) in shown) ...[
              PondCard(ws: ws, pond: pond, alerts: mine),
              for (final a in mine)
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  child: Text(
                    '${describeAlert(text, a)} · ${a.date}',
                    style: const TextStyle(color: Aqua.badInk),
                  ),
                ),
              Align(
                alignment: Alignment.centerRight,
                child: TextButton.icon(
                  key: Key('readings-${pond['name']}'),
                  onPressed: () => openRegister(
                    context,
                    ws,
                    Register.water,
                    pondId: pond['id'] as String,
                  ),
                  icon: const Icon(Icons.history),
                  label: Text(text.pastReadings),
                ),
              ),
            ],
          ],
        ),
      );
    },
  );
}

void openRegister(
  BuildContext context,
  Workspace ws,
  Register register, {
  String? pondId,
  String? parameter,
}) => Navigator.of(context).push(
  MaterialPageRoute<void>(
    builder: (_) => RegisterScreen(
      ws: ws,
      register: register,
      pondId: pondId,
      parameter: parameter,
    ),
  ),
);

void openPondsInState(
  BuildContext context,
  Workspace ws,
  String title,
  Set<PondStatus> states,
) => Navigator.of(context).push(
  MaterialPageRoute<void>(
    builder: (_) => PondsInStateScreen(ws: ws, title: title, states: states),
  ),
);

/// Every register, each saying when its last entry was made.
class RegisterLines extends StatelessWidget {
  const RegisterLines({super.key, required this.ws});

  final Workspace ws;

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    return LineGroup([
      for (final register in Register.values)
        if (register != Register.price &&
            (!register.money || ws.repo.can('money.view')))
          MenuLine(
            key: Key('register-${register.name}'),
            icon: register.icon,
            title: register.title(text),
            note: switch (registerRows(ws.repo, register).firstOrNull) {
              null => text.noEntries,
              final last => text.lastEntry(last.entry['localDate'] as String),
            },
            onTap: () => openRegister(context, ws, register),
          ),
    ]);
  }
}
