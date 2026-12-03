import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../l10n/app_localizations.dart';
import 'api_client.dart';
import 'locale_controller.dart';

class LanguageButton extends ConsumerWidget {
  const LanguageButton({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return PopupMenuButton<String>(
      icon: const Icon(Icons.language),
      tooltip: AppLocalizations.of(context).changeLanguage,
      onSelected: (code) => ref.read(localeProvider.notifier).select(code),
      // Each language is listed in its own script, so it is not translated.
      itemBuilder: (context) => [
        for (final entry in supportedLanguages.entries)
          PopupMenuItem(value: entry.key, child: Text(entry.value)),
      ],
    );
  }
}

/// A full-width button that cannot be pressed twice while working.
class BusyButton extends StatelessWidget {
  const BusyButton({
    super.key,
    required this.label,
    required this.busy,
    required this.onPressed,
  });

  final String label;
  final bool busy;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return FilledButton(
      onPressed: busy ? null : onPressed,
      child: busy
          ? const SizedBox.square(
              dimension: 24,
              child: CircularProgressIndicator(strokeWidth: 3),
            )
          : Text(label),
    );
  }
}

class ErrorText extends StatelessWidget {
  const ErrorText(this.message, {super.key});

  final String? message;

  @override
  Widget build(BuildContext context) {
    final value = message;
    if (value == null) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Semantics(
        liveRegion: true,
        child: Text(
          value,
          style: TextStyle(color: Theme.of(context).colorScheme.error),
        ),
      ),
    );
  }
}

/// A message the user can act on, for a failed request.
String describeError(BuildContext context, Object error) {
  final text = AppLocalizations.of(context);
  if (error is NetworkError) return text.noNetwork;
  if (error is ApiError) {
    final language = Localizations.localeOf(context).languageCode;
    return error.message(language) ?? text.somethingWrong;
  }
  return text.somethingWrong;
}

/// The full logo with the name, for pages seen before any farm is open.
class BrandLogo extends StatelessWidget {
  const BrandLogo({super.key});

  @override
  Widget build(BuildContext context) => Center(
    child: ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 320),
      child: Image.asset('assets/brand/logo.png', semanticLabel: 'AquaFlow'),
    ),
  );
}

/// The mark at the start of a first screen's top bar. A page opened on top of
/// another keeps its back button instead.
Widget? brandMark(BuildContext context) => Navigator.of(context).canPop()
    ? null
    : Center(
        child: Container(
          width: 40,
          height: 40,
          padding: const EdgeInsets.all(4),
          decoration: const BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.all(Radius.circular(10)),
          ),
          child: Image.asset(
            'assets/brand/mark.png',
            semanticLabel: 'AquaFlow',
          ),
        ),
      );
