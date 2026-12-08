import 'package:aquaflow/features/farm/ui/contact.dart';
import 'package:aquaflow/l10n/app_localizations.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

Future<void> _show(WidgetTester tester, String? mobile) => tester.pumpWidget(
  MaterialApp(
    localizationsDelegates: AppLocalizations.localizationsDelegates,
    supportedLocales: AppLocalizations.supportedLocales,
    home: Scaffold(body: ContactButtons(mobile: mobile)),
  ),
);

void main() {
  final real = openLink;
  tearDown(() => openLink = real);

  testWidgets('Call and WhatsApp open the number', (tester) async {
    final opened = <String>[];
    openLink = (uri) async {
      opened.add('$uri');
      return true;
    };
    await _show(tester, '+919876543210');
    await tester.tap(find.text('Call'));
    await tester.tap(find.text('WhatsApp'));
    await tester.pump();
    expect(opened, ['tel:+919876543210', 'https://wa.me/919876543210']);
    expect(find.byType(SnackBar), findsNothing);
  });

  testWidgets('A phone that cannot open the link says so', (tester) async {
    openLink = (uri) async => false;
    await _show(tester, '+919876543210');
    await tester.tap(find.text('WhatsApp'));
    await tester.pump();
    expect(find.text('Could not open it on this phone'), findsOneWidget);
  });

  testWidgets('No buttons without a stored mobile number', (tester) async {
    for (final bad in [null, '', '9876543210', '+915876543210']) {
      await _show(tester, bad);
      expect(find.byType(OutlinedButton), findsNothing, reason: '$bad');
    }
  });
}
