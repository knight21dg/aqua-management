import 'package:flutter/material.dart';

import '../../../core/theme.dart';
import '../../../l10n/app_localizations.dart';
import '../data/repository.dart';
import '../data/workspace.dart';
import 'contact.dart';
import 'form_screen.dart';
import 'format.dart';
import 'stock_screen.dart' show DealerScreen;
import 'widgets.dart';

final _gstin = RegExp(r'^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$');
final _mobile = RegExp(r'^[6-9]\d{9}$');

void _push(BuildContext context, Widget screen) =>
    Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => screen));

String kindName(AppLocalizations t, String kind) => switch (kind) {
  'farmer' => t.kindFarmer,
  'dealer' => t.kindDealer,
  'supplier' => t.kindSupplier,
  'buyer' => t.kindBuyer,
  'lab' => t.kindLab,
  'technician' => t.kindTechnician,
  _ => t.kindOther,
};

String _digits(String s) =>
    s.replaceAll(RegExp(r'[\s-]'), '').replaceFirst(RegExp(r'^\+91'), '');

String _text(Map<String, Object?> v, String name) =>
    (v[name] as String? ?? '').trim();

String? _optional(Map<String, Object?> v, String name) {
  final value = _text(v, name);
  return value.isEmpty ? null : value;
}

String? _checkMobile(AppLocalizations t, Object? v) {
  final number = _digits(v as String);
  return number.isEmpty || _mobile.hasMatch(number) ? null : t.invalidMobile;
}

String? _checkGstin(AppLocalizations t, Object? v) {
  final text = (v as String).trim().toUpperCase();
  return text.isEmpty || _gstin.hasMatch(text) ? null : t.invalidGstin;
}

String? _checkMoney(AppLocalizations t, Object? v) {
  final text = (v as String).trim();
  return text.isEmpty || parseScaled(text, 100, allowZero: true) != null
      ? null
      : t.enterNumber;
}

/// What the company owes the party, or is owed by it. Dealers, suppliers and buyers have a running account.
int partyBalance(FarmRepository repo, Map<String, dynamic> party) =>
    party['kind'] == 'dealer' || party['kind'] == 'supplier'
    ? repo.dealerBalance(party['id'] as String)
    : party['kind'] == 'buyer'
    ? -repo.buyerBalance(party['id'] as String)
    : (party['openingBalancePaise'] as int?) ?? 0;

String _owing(AppLocalizations t, int paise) => paise == 0
    ? rupees(0)
    : paise > 0
    ? '${t.youOwe}: ${rupees(paise)}'
    : '${t.theyOweYou}: ${rupees(-paise)}';

/// Everyone the company trades with: farmers, dealers, suppliers, buyers, labs and technicians.
class PartiesScreen extends StatefulWidget {
  const PartiesScreen({super.key, required this.ws});

  final Workspace ws;

  @override
  State<PartiesScreen> createState() => _PartiesScreenState();
}

class _PartiesScreenState extends State<PartiesScreen> {
  String _kind = '';
  String _search = '';
  bool _hidden = false;

  @override
  Widget build(BuildContext context) {
    final ws = widget.ws;
    return WorkspaceListener(
      ws: ws,
      builder: (context) {
        final t = AppLocalizations.of(context);
        final all = ws.repo.parties;
        final shared = <String, int>{
          for (final p in all)
            if (p['mobile'] != null) p['mobile'] as String: 0,
        };
        for (final p in all) {
          final m = p['mobile'] as String?;
          if (m != null) shared[m] = shared[m]! + 1;
        }
        final needle = _search.trim().toLowerCase();
        final rows = [
          for (final p in all)
            if ((_hidden || p['hidden'] != true) &&
                (_kind.isEmpty || p['kind'] == _kind) &&
                (needle.isEmpty ||
                    [p['name'], p['mobile'], p['village']].any(
                      (v) =>
                          (v as String?)?.toLowerCase().contains(needle) ??
                          false,
                    )))
              p,
        ];
        return Scaffold(
          appBar: AppBar(title: Text(t.partiesTitle)),
          body: ListView(
            padding: const EdgeInsets.all(Aqua.gutter),
            children: [
              if (ws.repo.can('money.edit'))
                OutlinedButton.icon(
                  key: const Key('add-party'),
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size(48, 52),
                  ),
                  onPressed: () => showAddParty(context, ws),
                  icon: const Icon(Icons.person_add),
                  label: Text(t.addParty),
                ),
              const SizedBox(height: 12),
              TextField(
                key: const Key('party-search'),
                decoration: InputDecoration(
                  prefixIcon: const Icon(Icons.search),
                  hintText: t.searchParty,
                ),
                onChanged: (v) => setState(() => _search = v),
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                children: [
                  for (final k in ['', ...FarmRepository.partyKinds])
                    ChoiceChip(
                      key: Key('kind-${k.isEmpty ? 'all' : k}'),
                      label: Text(k.isEmpty ? t.allKinds : kindName(t, k)),
                      selected: _kind == k,
                      onSelected: (_) => setState(() => _kind = k),
                    ),
                ],
              ),
              SwitchListTile(
                key: const Key('show-hidden'),
                contentPadding: EdgeInsets.zero,
                title: Text(t.showHidden),
                value: _hidden,
                onChanged: (v) => setState(() => _hidden = v),
              ),
              if (rows.isEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 16),
                  child: Text(t.noParties),
                ),
              for (final p in rows)
                Card(
                  child: ListTile(
                    key: Key('party-${p['name']}'),
                    minTileHeight: 64,
                    title: Text(p['name'] as String),
                    subtitle: Text(
                      [
                        kindName(t, p['kind'] as String),
                        if (p['village'] != null) p['village'] as String,
                        if (p['mobile'] != null) p['mobile'] as String,
                        if (p['hidden'] == true) t.hiddenParty,
                        if (p['mobile'] != null && shared[p['mobile']]! > 1)
                          t.sharedMobile,
                      ].join(' · '),
                    ),
                    trailing: Text(_owing(t, partyBalance(ws.repo, p))),
                    onTap: () => _push(
                      context,
                      PartyScreen(ws: ws, partyId: p['id'] as String),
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

/// One party: its details, and for a dealer or supplier the account.
class PartyScreen extends StatelessWidget {
  const PartyScreen({super.key, required this.ws, required this.partyId});

  final Workspace ws;
  final String partyId;

  @override
  Widget build(BuildContext context) {
    return WorkspaceListener(
      ws: ws,
      builder: (context) {
        final t = AppLocalizations.of(context);
        final p = ws.repo.parties.where((x) => x['id'] == partyId).firstOrNull;
        if (p == null) return Scaffold(appBar: AppBar());
        final kind = p['kind'] as String;
        final limit = p['creditLimitPaise'] as int?;
        Widget row(String label, String? value) => value == null
            ? const SizedBox.shrink()
            : ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(label),
                subtitle: Text(value),
              );
        return Scaffold(
          appBar: AppBar(title: Text(p['name'] as String)),
          body: ListView(
            padding: const EdgeInsets.all(Aqua.gutter),
            children: [
              Text(
                _owing(t, partyBalance(ws.repo, p)),
                style: Theme.of(context).textTheme.headlineSmall,
              ),
              row(t.partyKind, kindName(t, kind)),
              row(t.mobileNumber, p['mobile'] as String?),
              ContactButtons(mobile: p['mobile'] as String?),
              row(t.village, p['village'] as String?),
              row(t.gstin, p['gstin'] as String?),
              row(t.creditLimit, limit == null ? null : rupees(limit)),
              if (p['hidden'] == true) row(t.partyKind, t.hiddenParty),
              const SizedBox(height: 12),
              if (kind == 'dealer' || kind == 'supplier')
                OutlinedButton.icon(
                  key: const Key('open-account'),
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size(48, 52),
                  ),
                  onPressed: () =>
                      _push(context, DealerScreen(ws: ws, dealerId: partyId)),
                  icon: const Icon(Icons.receipt_long),
                  label: Text(t.dealers),
                ),
              if (ws.repo.can('money.edit')) ...[
                const SizedBox(height: 8),
                OutlinedButton.icon(
                  key: const Key('edit-party'),
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size(48, 52),
                  ),
                  onPressed: () => showEditParty(context, ws, p),
                  icon: const Icon(Icons.edit),
                  label: Text(t.editParty),
                ),
                const SizedBox(height: 8),
                OutlinedButton.icon(
                  key: const Key('hide-party'),
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size(48, 52),
                  ),
                  onPressed: () async {
                    final hide = p['hidden'] != true;
                    if (hide &&
                        !await confirm(
                          context,
                          t.hidePartyQuestion,
                          t.hideParty,
                        )) {
                      return;
                    }
                    ws.repo.setPartyHidden(partyId, hide);
                    ws.save();
                  },
                  icon: Icon(
                    p['hidden'] == true
                        ? Icons.visibility
                        : Icons.visibility_off,
                  ),
                  label: Text(p['hidden'] == true ? t.showParty : t.hideParty),
                ),
              ],
            ],
          ),
        );
      },
    );
  }
}

void showAddParty(BuildContext context, Workspace ws) {
  final t = AppLocalizations.of(context);
  _push(
    context,
    FormScreen(
      title: t.addParty,
      items: [
        FormItem(
          'kind',
          t.partyKind,
          kind: FieldKind.choice,
          choices: {
            for (final k in FarmRepository.partyKinds) k: kindName(t, k),
          },
        ),
        FormItem(
          'name',
          t.partyName,
          check: (v, _) => (v as String).trim().isEmpty ? t.required : null,
        ),
        FormItem('mobile', t.mobileNumber, check: (v, _) => _checkMobile(t, v)),
        FormItem('village', t.village),
        FormItem('gstin', t.gstin, check: (v, _) => _checkGstin(t, v)),
        FormItem(
          'side',
          t.openingSide,
          kind: FieldKind.choice,
          choices: {
            'none': t.openNone,
            'we_owe': t.openWeOwe,
            'they_owe': t.openTheyOwe,
          },
        ),
        FormItem(
          'amount',
          t.openingAmount,
          kind: FieldKind.decimal,
          show: (all) => all['side'] != 'none',
          check: (v, all) =>
              all['side'] != 'none' && parseScaled(v as String, 100) == null
              ? t.enterNumber
              : null,
        ),
        FormItem(
          'limit',
          t.creditLimit,
          kind: FieldKind.decimal,
          check: (v, _) => _checkMoney(t, v),
        ),
      ],
      onSave: (v) {
        final number = _digits(_text(v, 'mobile'));
        final amount = v['side'] == 'none'
            ? 0
            : parseScaled(_text(v, 'amount'), 100)!;
        final limit = _optional(v, 'limit');
        ws.repo.addParty(
          v['kind'] as String,
          _text(v, 'name'),
          mobile: number.isEmpty ? null : '+91$number',
          village: _optional(v, 'village'),
          gstin: _optional(v, 'gstin')?.toUpperCase(),
          openingBalancePaise: v['side'] == 'we_owe' ? amount : -amount,
          creditLimitPaise: limit == null
              ? null
              : parseScaled(limit, 100, allowZero: true),
        );
        ws.save();
      },
    ),
  );
}

void showEditParty(
  BuildContext context,
  Workspace ws,
  Map<String, dynamic> party,
) {
  final t = AppLocalizations.of(context);
  final limit = party['creditLimitPaise'] as int?;
  _push(
    context,
    FormScreen(
      title: t.editParty,
      note: party['name'] as String,
      items: [
        FormItem(
          'name',
          t.partyName,
          initial: party['name'],
          check: (v, _) => (v as String).trim().isEmpty ? t.required : null,
        ),
        FormItem(
          'mobile',
          t.mobileNumber,
          initial: ((party['mobile'] as String?) ?? '').replaceFirst('+91', ''),
          check: (v, _) => _checkMobile(t, v),
        ),
        FormItem('village', t.village, initial: party['village'] ?? ''),
        FormItem(
          'gstin',
          t.gstin,
          initial: party['gstin'] ?? '',
          check: (v, _) => _checkGstin(t, v),
        ),
        FormItem(
          'limit',
          t.creditLimit,
          kind: FieldKind.decimal,
          initial: limit == null ? '' : number(limit / 100),
          check: (v, _) => _checkMoney(t, v),
        ),
      ],
      onSave: (v) {
        final number = _digits(_text(v, 'mobile'));
        final limitText = _optional(v, 'limit');
        final next = <String, dynamic>{
          'name': _text(v, 'name'),
          'mobile': number.isEmpty ? null : '+91$number',
          'village': _optional(v, 'village'),
          'gstin': _optional(v, 'gstin')?.toUpperCase(),
          'creditLimitPaise': limitText == null
              ? null
              : parseScaled(limitText, 100, allowZero: true),
        };
        // Only what changed is sent.
        final changes = {
          for (final e in next.entries)
            if (e.value != party[e.key]) e.key: e.value,
        };
        if (changes.isEmpty) return;
        ws.repo.updateParty(party['id'] as String, changes);
        ws.save();
      },
    ),
  );
}
