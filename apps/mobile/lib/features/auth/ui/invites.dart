import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../data/session_controller.dart';
import '../domain/session_state.dart';

/// The roles a company starts with.
const roleKeys = [
  'worker',
  'supervisor',
  'manager',
  'technician',
  'storekeeper',
  'accountant',
  'owner',
];

String roleName(AppLocalizations text, String key) => switch (key) {
  'owner' => text.roleOwner,
  'manager' => text.roleManager,
  'supervisor' => text.roleSupervisor,
  'worker' => text.roleWorker,
  'technician' => text.roleTechnician,
  'storekeeper' => text.roleStorekeeper,
  'accountant' => text.roleAccountant,
  _ => key,
};

/// Companies that invited this number, each with a button to join.
class Invites extends ConsumerStatefulWidget {
  const Invites({super.key, required this.invites});

  final List<Invite> invites;

  @override
  ConsumerState<Invites> createState() => _InvitesState();
}

class _InvitesState extends ConsumerState<Invites> {
  bool _busy = false;
  Object? _error;

  Future<void> _accept(Invite invite) async {
    setState(() => _busy = true);
    try {
      await ref.read(sessionProvider.notifier).acceptInvite(invite.id);
    } on Exception catch (error) {
      if (mounted) setState(() => _error = error);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    if (widget.invites.isEmpty) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final invite in widget.invites)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    text.invitedAs(invite.company, roleName(text, invite.role)),
                    style: Theme.of(context).textTheme.titleMedium,
                  ),
                  const SizedBox(height: 12),
                  FilledButton(
                    key: Key('accept-${invite.company}'),
                    onPressed: _busy ? null : () => _accept(invite),
                    child: Text(text.joinCompany),
                  ),
                ],
              ),
            ),
          ),
        if (_error != null) ErrorText(describeError(context, _error!)),
      ],
    );
  }
}
