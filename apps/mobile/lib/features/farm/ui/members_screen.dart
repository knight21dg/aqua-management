import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api_client.dart';
import '../../../core/widgets.dart';
import '../../../core/theme.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/session_controller.dart';
import '../../auth/ui/invites.dart';
import '../data/workspace.dart';
import 'contact.dart';
import 'widgets.dart';

/// Who works in the company, and inviting more (ACC-05). Needs a network,
/// because who may see what is decided on the server.
class MembersScreen extends ConsumerStatefulWidget {
  const MembersScreen({super.key, required this.ws});

  final Workspace ws;

  @override
  ConsumerState<MembersScreen> createState() => _MembersScreenState();
}

class _MembersScreenState extends ConsumerState<MembersScreen> {
  Map<String, dynamic>? _data;
  Object? _error;

  ApiClient get _api => ref.read(apiProvider);

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() => _run(() async {});

  /// Does a change, then shows the list as the server now has it.
  Future<void> _run(Future<void> Function() change) async {
    try {
      await change();
      final data = await _api.authed('GET', '/members');
      if (mounted) {
        setState(() {
          _data = data;
          _error = null;
        });
      }
    } on SessionExpired {
      await ref.read(sessionProvider.notifier).expired();
    } on Exception catch (error) {
      if (mounted) setState(() => _error = error);
    }
  }

  String _where(AppLocalizations text, List<dynamic> scopes) {
    final repo = widget.ws.repo;
    return [
      for (final s in scopes.cast<Map<String, dynamic>>())
        s['kind'] == 'company'
            ? text.wholeCompany
            : repo.nameOf(s['kind'] as String, s['targetId'] as String),
    ].join(', ');
  }

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final data = _data;
    final members = (data?['members'] as List?)?.cast<Map<String, dynamic>>();
    final invites = (data?['invites'] as List?)?.cast<Map<String, dynamic>>();
    return Scaffold(
      appBar: AppBar(title: Text(text.members)),
      body: RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(Aqua.gutter),
          children: [
            if (_error != null) ...[
              ErrorText(describeError(context, _error!)),
              TextButton(onPressed: _load, child: Text(text.retry)),
            ],
            if (data == null && _error == null)
              const Center(child: CircularProgressIndicator()),
            if (data != null)
              FilledButton.icon(
                key: const Key('invite'),
                onPressed: () async {
                  final body = await Navigator.of(context)
                      .push<Map<String, Object?>>(
                        MaterialPageRoute(
                          builder: (_) => _InviteForm(ws: widget.ws),
                        ),
                      );
                  if (body != null) {
                    await _run(
                      () => _api.authed('POST', '/invites', body: body),
                    );
                  }
                },
                icon: const Icon(Icons.person_add),
                label: Text(text.inviteMember),
              ),
            for (final m in members ?? const <Map<String, dynamic>>[])
              Card(
                child: ListTile(
                  key: Key('member-${m['mobile']}'),
                  title: Text(
                    m['you'] == true
                        ? '${m['mobile']} (${text.you})'
                        : '${m['mobile']}',
                  ),
                  subtitle: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${roleName(text, m['role'] as String)} · '
                        '${_where(text, m['scopes'] as List)}',
                      ),
                      if (m['you'] != true)
                        ContactButtons(mobile: m['mobile'] as String?),
                    ],
                  ),
                  trailing: m['you'] == true
                      ? null
                      : IconButton(
                          tooltip: text.remove,
                          icon: const Icon(Icons.person_remove),
                          onPressed: () async {
                            if (await confirm(
                              context,
                              text.removeMemberQuestion('${m['mobile']}'),
                              text.remove,
                            )) {
                              await _run(
                                () => _api.authed(
                                  'DELETE',
                                  '/members/${m['id']}',
                                ),
                              );
                            }
                          },
                        ),
                ),
              ),
            if (invites != null && invites.isNotEmpty) ...[
              const SizedBox(height: 16),
              Text(
                text.invitesWaiting,
                style: Theme.of(context).textTheme.titleMedium,
              ),
              Text(text.inviteNote),
              for (final i in invites)
                Card(
                  child: ListTile(
                    title: Text('${i['mobile']}'),
                    subtitle: Text(
                      '${roleName(text, i['role'] as String)} · '
                      '${_where(text, i['scopes'] as List)}',
                    ),
                    trailing: IconButton(
                      tooltip: text.remove,
                      icon: const Icon(Icons.close),
                      onPressed: () => _run(
                        () => _api.authed('DELETE', '/invites/${i['id']}'),
                      ),
                    ),
                  ),
                ),
            ],
          ],
        ),
      ),
    );
  }
}

/// Mobile number, role and place. Returns the request, or nothing if left.
class _InviteForm extends StatefulWidget {
  const _InviteForm({required this.ws});

  final Workspace ws;

  @override
  State<_InviteForm> createState() => _InviteFormState();
}

class _InviteFormState extends State<_InviteForm> {
  final _mobile = TextEditingController();
  String _role = 'worker';
  bool _everywhere = false;

  /// "farm:id" or "pond:id".
  final _places = <String>{};
  String? _error;

  @override
  void dispose() {
    _mobile.dispose();
    super.dispose();
  }

  void _save() {
    final text = AppLocalizations.of(context);
    final digits = _mobile.text.replaceAll(RegExp(r'\D'), '');
    final everywhere = _everywhere || _role == 'owner';
    final error = !RegExp(r'^[6-9]\d{9}$').hasMatch(digits)
        ? text.invalidMobile
        : !everywhere && _places.isEmpty
        ? text.choosePlace
        : null;
    if (error != null) {
      setState(() => _error = error);
      return;
    }
    Navigator.of(context).pop<Map<String, Object?>>({
      'mobile': digits,
      'role': _role,
      'scopes': everywhere
          ? [
              {'kind': 'company'},
            ]
          : [
              for (final place in _places)
                {
                  'kind': place.split(':').first,
                  'targetId': place.split(':').last,
                },
            ],
    });
  }

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    final repo = widget.ws.repo;
    Widget place(String key, String name, {bool indented = false}) =>
        CheckboxListTile(
          key: Key('place-$name'),
          contentPadding: EdgeInsets.only(left: indented ? 24 : 0),
          controlAffinity: ListTileControlAffinity.leading,
          title: Text(name),
          value: _places.contains(key),
          onChanged: (on) => setState(
            () => on == true ? _places.add(key) : _places.remove(key),
          ),
        );
    return Scaffold(
      appBar: AppBar(title: Text(text.inviteMember)),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(Aqua.gutter),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    TextField(
                      key: const Key('invite-mobile'),
                      controller: _mobile,
                      keyboardType: TextInputType.phone,
                      decoration: InputDecoration(
                        labelText: text.mobileNumber,
                        prefixText: '+91 ',
                      ),
                    ),
                    const SizedBox(height: 16),
                    Wrap(
                      spacing: 8,
                      children: [
                        for (final role in roleKeys)
                          ChoiceChip(
                            key: Key('role-$role'),
                            label: Text(roleName(text, role)),
                            selected: _role == role,
                            onSelected: (_) => setState(() => _role = role),
                          ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    if (_role != 'owner') ...[
                      SwitchListTile(
                        key: const Key('everywhere'),
                        contentPadding: EdgeInsets.zero,
                        title: Text(text.wholeCompany),
                        value: _everywhere,
                        onChanged: (v) => setState(() => _everywhere = v),
                      ),
                      if (!_everywhere)
                        for (final farm in repo.farms) ...[
                          place('farm:${farm['id']}', farm['name'] as String),
                          for (final pond in repo.ponds.where(
                            (p) => p['farmId'] == farm['id'],
                          ))
                            place(
                              'pond:${pond['id']}',
                              pond['name'] as String,
                              indented: true,
                            ),
                        ],
                    ],
                    ErrorText(_error),
                  ],
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(16),
              child: FilledButton(
                key: const Key('send-invite'),
                onPressed: _save,
                child: Text(text.inviteMember),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
