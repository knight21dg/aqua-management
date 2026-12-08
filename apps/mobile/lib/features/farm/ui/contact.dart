import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../l10n/app_localizations.dart';

/// How a link is opened. Tests put their own in its place.
Future<bool> Function(Uri) openLink = (uri) =>
    launchUrl(uri, mode: LaunchMode.externalApplication);

final _stored = RegExp(r'^\+91[6-9]\d{9}$');

/// Call and WhatsApp for one person. They open the phone's own apps: nothing
/// goes through AquaFlow, and no message is written for the person.
/// Shows nothing without a mobile number as the server stores it.
class ContactButtons extends StatelessWidget {
  const ContactButtons({super.key, required this.mobile});

  final String? mobile;

  Future<void> _open(BuildContext context, String link) async {
    final messenger = ScaffoldMessenger.of(context);
    final failed = AppLocalizations.of(context).openFailed;
    var opened = false;
    try {
      opened = await openLink(Uri.parse(link));
    } on Exception {
      opened = false;
    }
    if (!opened) messenger.showSnackBar(SnackBar(content: Text(failed)));
  }

  @override
  Widget build(BuildContext context) {
    final number = mobile;
    if (number == null || !_stored.hasMatch(number)) {
      return const SizedBox.shrink();
    }
    final t = AppLocalizations.of(context);
    final style = OutlinedButton.styleFrom(minimumSize: const Size(48, 48));
    return Wrap(
      spacing: 8,
      children: [
        OutlinedButton.icon(
          key: Key('call-$number'),
          style: style,
          onPressed: () => _open(context, 'tel:$number'),
          icon: const Icon(Icons.call),
          label: Text(t.call),
        ),
        OutlinedButton.icon(
          key: Key('whatsapp-$number'),
          style: style,
          onPressed: () =>
              _open(context, 'https://wa.me/${number.substring(1)}'),
          icon: const Icon(Icons.chat),
          label: Text(t.whatsapp),
        ),
      ],
    );
  }
}
