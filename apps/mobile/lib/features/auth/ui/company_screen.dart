import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../data/session_controller.dart';
import '../domain/session_state.dart';
import 'invites.dart';

/// Shown when the user belongs to more than one company.
class CompanyScreen extends ConsumerWidget {
  const CompanyScreen({
    super.key,
    required this.companies,
    this.invites = const [],
  });

  final List<Company> companies;
  final List<Invite> invites;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final text = AppLocalizations.of(context);
    return Scaffold(
      appBar: AppBar(
        leading: brandMark(context),
        title: Text(text.chooseCompany),
        actions: const [LanguageButton()],
      ),
      body: ListView(
        children: [
          Invites(invites: invites),
          for (final company in companies)
            ListTile(
              minTileHeight: 64,
              title: Text(company.name),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => ref
                  .read(sessionProvider.notifier)
                  .selectCompany(company, companies),
            ),
        ],
      ),
    );
  }
}
