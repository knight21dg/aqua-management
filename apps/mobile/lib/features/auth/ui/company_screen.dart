import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../data/session_controller.dart';
import '../domain/session_state.dart';

/// Shown when the user belongs to more than one company.
class CompanyScreen extends ConsumerWidget {
  const CompanyScreen({super.key, required this.companies});

  final List<Company> companies;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final text = AppLocalizations.of(context);
    return Scaffold(
      appBar: AppBar(
        title: Text(text.chooseCompany),
        actions: const [LanguageButton()],
      ),
      body: ListView(
        children: [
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
