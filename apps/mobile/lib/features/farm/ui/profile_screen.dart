import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api_client.dart';
import '../../../core/locale_controller.dart';
import '../../../core/theme.dart';
import '../../../core/water.dart';
import '../../../core/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/session_controller.dart';
import '../../auth/domain/session_state.dart';
import '../../auth/ui/invites.dart' show roleName;
import '../data/workspace.dart';
import 'help_screen.dart';
import 'widgets.dart';

/// Signs out here, or with [everywhere] on every phone and browser.
typedef SignOut = Future<void> Function(WidgetRef ref, {bool everywhere});

/// The first letter of a name in a circle, or a person when there is none yet.
class Avatar extends StatelessWidget {
  const Avatar({super.key, required this.name, this.size = 48});

  final String? name;
  final double size;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
    child: CircleAvatar(
      radius: size / 2,
      backgroundColor: Colors.white,
      foregroundColor: Aqua.main,
      child: name == null
          ? Icon(Icons.person, size: size * 0.6)
          : Text(
              name!.characters.first.toUpperCase(),
              textScaler: TextScaler.noScaling,
              style: TextStyle(
                fontSize: size * 0.45,
                fontWeight: FontWeight.w700,
              ),
            ),
    ),
  );
}

/// The header's colour with moving water behind the name.
class _Water extends StatelessWidget {
  const _Water({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => ClipRRect(
    borderRadius: const BorderRadius.vertical(bottom: Radius.circular(24)),
    child: DecoratedBox(
      decoration: const BoxDecoration(gradient: Aqua.header),
      child: Stack(
        children: [
          const Positioned.fill(child: WaterMotion()),
          Padding(
            padding: const EdgeInsets.fromLTRB(Aqua.gutter, 8, Aqua.gutter, 36),
            child: Center(child: child),
          ),
        ],
      ),
    ),
  );
}

/// Who is signed in, and what belongs to them rather than to the farm.
class ProfileScreen extends ConsumerWidget {
  const ProfileScreen({
    super.key,
    required this.ws,
    required this.company,
    required this.onSignOut,
  });

  final Workspace ws;
  final String company;
  final SignOut onSignOut;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final text = AppLocalizations.of(context);
    final theme = Theme.of(context).textTheme;
    final person = ref.watch(sessionProvider.select(personOf));
    final demo = ws.sync == null;
    void edit() => showDialog<void>(
      context: context,
      builder: (_) => _NameDialog(name: person.name ?? ''),
    );

    return Scaffold(
      // No line under it: the header below carries on from it.
      appBar: AppBar(title: Text(text.profile), shape: const Border()),
      body: ListView(
        padding: const EdgeInsets.only(bottom: 24),
        children: [
          _Water(
            child: Column(
              children: [
                Avatar(name: person.name, size: 84),
                const SizedBox(height: 12),
                Text(
                  demo ? company : person.name ?? text.noNameYet,
                  textAlign: TextAlign.center,
                  style: theme.headlineSmall?.copyWith(color: Colors.white),
                ),
                const SizedBox(height: 8),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 5,
                  ),
                  decoration: const BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.all(Radius.circular(20)),
                  ),
                  child: Text(
                    roleName(text, person.role),
                    style: theme.titleSmall?.copyWith(color: Aqua.main),
                  ),
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: Aqua.gutter),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (!demo) ...[
                  Heading(text.myDetails),
                  LineGroup([
                    MenuLine(
                      key: const Key('edit-name'),
                      icon: Icons.badge_outlined,
                      title: text.yourName,
                      note: person.name ?? text.addYourName,
                      trailing: Icons.edit_outlined,
                      onTap: edit,
                    ),
                    if (person.mobile case final mobile?)
                      MenuLine(
                        icon: Icons.phone_android,
                        title: text.mobileNumber,
                        note: mobile,
                      ),
                    MenuLine(
                      icon: Icons.business_outlined,
                      title: text.companyLabel,
                      note: company,
                    ),
                    MenuLine(
                      icon: Icons.water_outlined,
                      title: text.pondsYouSee,
                      note: '${ws.repo.ponds.length}',
                    ),
                  ]),
                ],
                Heading(text.supportSettings),
                AppLines(ws: ws, onSignOut: onSignOut),
                if (!demo) ...[
                  Heading(text.securityHeading),
                  LineGroup([
                    MenuLine(
                      key: const Key('sign-out-all'),
                      icon: Icons.phonelink_erase,
                      title: text.signOutAll,
                      note: text.signOutAllNote,
                      danger: true,
                      onTap: () => onSignOut(ref, everywhere: true),
                    ),
                  ]),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Help, the language and the way out, on both the Profile and the More page.
class AppLines extends ConsumerWidget {
  const AppLines({super.key, required this.ws, required this.onSignOut});

  final Workspace ws;
  final SignOut onSignOut;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final text = AppLocalizations.of(context);
    final language = ref.watch(localeProvider).languageCode;
    void open(Widget screen) => Navigator.of(
      context,
    ).push(MaterialPageRoute<void>(builder: (_) => screen));
    return LineGroup([
      MenuLine(
        key: const Key('resources'),
        icon: Icons.menu_book,
        title: text.resources,
        onTap: () => open(ResourcesScreen(ws: ws)),
      ),
      MenuLine(
        key: const Key('raise-issue'),
        icon: Icons.headset_mic_outlined,
        title: text.raiseIssue,
        onTap: () => open(const RaiseIssueScreen()),
      ),
      MenuLine(
        key: const Key('language'),
        icon: Icons.language,
        title: text.language,
        note: supportedLanguages[language],
        onTap: () async {
          final code = await showChoices<String>(context, text.language, [
            // Each language is in its own script, so not translated.
            for (final e in supportedLanguages.entries)
              Choice(
                key: 'language-${e.key}',
                icon: e.key == language
                    ? Icons.radio_button_checked
                    : Icons.radio_button_off,
                label: e.value,
                value: e.key,
              ),
          ]);
          if (code != null) {
            await ref.read(localeProvider.notifier).select(code);
          }
        },
      ),
      MenuLine(
        key: const Key('sign-out'),
        icon: Icons.logout,
        title: ws.sync == null ? text.leaveDemo : text.signOut,
        danger: true,
        onTap: () => onSignOut(ref),
      ),
    ]);
  }
}

/// Saved on the server at once, so it needs network.
class _NameDialog extends ConsumerStatefulWidget {
  const _NameDialog({required this.name});

  final String name;

  @override
  ConsumerState<_NameDialog> createState() => _NameDialogState();
}

class _NameDialogState extends ConsumerState<_NameDialog> {
  late final _name = TextEditingController(text: widget.name);
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final name = _name.text.trim();
    if (name.isEmpty) {
      setState(() => _error = AppLocalizations.of(context).addYourName);
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(sessionProvider.notifier).rename(name);
      if (mounted) Navigator.of(context).pop();
    } on SessionExpired {
      // The sign-in page is already on its way.
    } on Exception catch (error) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = describeError(context, error);
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final text = AppLocalizations.of(context);
    return AlertDialog(
      title: Text(text.yourName),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(text.yourNameNote),
            const SizedBox(height: 12),
            TextField(
              key: const Key('your-name'),
              controller: _name,
              autofocus: true,
              maxLength: 80,
              textCapitalization: TextCapitalization.words,
              onSubmitted: (_) => _busy ? null : _save(),
            ),
            ErrorText(_error),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: _busy ? null : () => Navigator.of(context).pop(),
          child: Text(text.cancel),
        ),
        TextButton(
          key: const Key('save-name'),
          onPressed: _busy ? null : _save,
          child: Text(text.save),
        ),
      ],
    );
  }
}
