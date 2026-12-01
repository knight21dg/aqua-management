import 'package:aquaflow/app.dart';
import 'package:aquaflow/core/local_db.dart';
import 'package:aquaflow/core/store.dart';
import 'package:aquaflow/features/auth/data/session_controller.dart';
import 'package:aquaflow/features/farm/data/workspace.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fake_server.dart';

void main() {
  late FakeServer server;
  late MemoryStore store;
  late Map<String, LocalDb> databases;

  setUp(() {
    server = FakeServer();
    store = MemoryStore();
    databases = {};
  });

  Future<void> open(WidgetTester tester) async {
    // A small, narrow phone.
    tester.view.physicalSize = const Size(720, 1280);
    tester.view.devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          storeProvider.overrideWithValue(store),
          apiProvider.overrideWithValue(server.client(store)),
          dbOpenerProvider.overrideWithValue(
            (name) async => databases.putIfAbsent(name, LocalDb.memory),
          ),
        ],
        child: const AquaFlowApp(),
      ),
    );
    await settle(tester);
  }

  /// Scrolls to a widget if needed, then taps it.
  Future<void> tap(WidgetTester tester, Finder finder) async {
    if (finder.evaluate().isEmpty) {
      await tester.scrollUntilVisible(
        finder,
        200,
        scrollable: find.byType(Scrollable).first,
      );
    }
    await tester.ensureVisible(finder);
    await tester.pump();
    await tester.tap(finder);
    await settle(tester);
  }

  Future<void> tapKey(WidgetTester tester, String key) =>
      tap(tester, find.byKey(Key(key)));

  Future<void> type(WidgetTester tester, String key, String value) async {
    final field = find.byKey(Key(key));
    await tester.ensureVisible(field);
    await tester.enterText(field, value);
    await tester.pump();
  }

  Future<void> seen(WidgetTester tester, String text) async {
    await tester.scrollUntilVisible(
      find.text(text),
      150,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text(text), findsWidgets);
  }

  Future<void> back(WidgetTester tester) async {
    // pageBack() looks for the English tooltip, so it fails in Telugu.
    await tester.tap(find.byType(BackButton));
    await settle(tester);
  }

  Future<void> signIn(WidgetTester tester) async {
    await type(tester, 'mobile', '9000000001');
    await tapKey(tester, 'send');
    await type(tester, 'code', '123456');
    await tapKey(tester, 'verify');
  }

  testWidgets('opens in Telugu, switches language and remembers it', (
    tester,
  ) async {
    await open(tester);
    expect(find.text('మొబైల్ నంబర్'), findsOneWidget);

    await tester.tap(find.byIcon(Icons.language));
    await settle(tester);
    await tester.tap(find.text('English'));
    await settle(tester);
    expect(find.text('Mobile number'), findsOneWidget);
    expect(store.values['language'], 'en');
  });

  testWidgets('sign in, set up a farm and see the ponds', (tester) async {
    store.values['language'] = 'en';
    await open(tester);

    await type(tester, 'mobile', '12345');
    await tapKey(tester, 'send');
    expect(find.text('Enter a 10-digit mobile number'), findsOneWidget);
    expect(server.calls, isEmpty);

    await type(tester, 'mobile', '9000000001');
    await tapKey(tester, 'send');
    expect(find.text('Code sent to +91 9000000001'), findsOneWidget);
    expect(find.textContaining('Send again in'), findsOneWidget);

    await type(tester, 'code', '000000');
    await tapKey(tester, 'verify');
    expect(find.text('Server says OTP_INVALID'), findsOneWidget);

    await type(tester, 'code', '123456');
    await tapKey(tester, 'verify');
    expect(find.text('Set up your farm'), findsOneWidget);

    await tapKey(tester, 'create');
    expect(find.text('Check the highlighted fields'), findsOneWidget);
    expect(server.count('POST /tenants'), 0);

    await type(tester, 'company', 'Ravi Aqua');
    await type(tester, 'farm', 'Main farm');
    await type(tester, 'count', '3');
    await type(tester, 'common-size', '1');
    await tester.drag(find.byType(ListView), const Offset(0, -600));
    await settle(tester);
    await type(tester, 'pond-1', '2');

    // The first attempt fails without network; the retry uses the same key.
    server.offline = true;
    await tapKey(tester, 'create');
    expect(find.textContaining('No network'), findsOneWidget);
    server.offline = false;
    await tapKey(tester, 'create');

    final body = server.bodies['POST /tenants'] as Map;
    expect(
      [for (final p in body['ponds'] as List) (p as Map)['areaM2']],
      [4046.86, 8093.72, 4046.86],
    );
    expect(body['language'], 'en');
    expect(body.containsKey('tenantId'), isFalse);
    expect(server.headers['POST /tenants']!['idempotency-key'], isNotEmpty);

    expect(find.text('Ravi Aqua'), findsOneWidget);
    expect(find.text('Pond 1'), findsOneWidget);
    expect(find.textContaining('2.00 acres'), findsOneWidget);

    await tapKey(tester, 'sign-out');
    expect(find.text('Mobile number'), findsOneWidget);
  });

  testWidgets('a day on a pond works without network, then is sent', (
    tester,
  ) async {
    store.values['language'] = 'en';
    server
      ..addCompany('Ravi Aqua')
      ..addPond('Pond 1', 4046.86);
    await open(tester);
    await signIn(tester);
    expect(find.text('All sent'), findsOneWidget);

    server.offline = true;
    await tapKey(tester, 'pond-card-Pond 1');
    await tapKey(tester, 'start-crop');
    await tapKey(tester, 'save');
    expect(find.text('Enter a valid number'), findsOneWidget);
    await type(tester, 'count', '100000');
    await tapKey(tester, 'save');

    await tapKey(tester, 'daily-entry');
    await tapKey(tester, 'save');
    expect(find.text('Nothing to save yet'), findsOneWidget);
    await type(tester, 'feed', '25');
    await tapKey(tester, 'tray-empty');
    await type(tester, 'doMgL', '99');
    await tapKey(tester, 'save');
    expect(find.text('Enter a valid number'), findsOneWidget);
    await type(tester, 'doMgL', '2.8');
    await type(tester, 'dead', '12');
    await tapKey(tester, 'save');
    expect(
      find.textContaining('On phone, not sent:', skipOffstage: false),
      findsWidgets,
    );

    // The next meal is offered, pre-filled but not saved by itself.
    await tapKey(tester, 'daily-entry');
    expect(
      tester.widget<ChoiceChip>(find.byKey(const Key('meal-2'))).selected,
      isTrue,
    );
    expect(
      tester.widget<TextField>(find.byKey(const Key('feed'))).controller!.text,
      '25',
    );
    expect(
      tester.widget<CheckboxListTile>(find.byKey(const Key('save-feed'))).value,
      isFalse,
    );
    expect(find.text('Suggested from check tray: 26.3 kg'), findsOneWidget);
    await tapKey(tester, 'suggestion');
    await tapKey(tester, 'save');

    // Choosing a recorded meal corrects it.
    await tapKey(tester, 'daily-entry');
    await tapKey(tester, 'meal-1');
    expect(find.textContaining('Already recorded: 25 kg'), findsOneWidget);
    await tapKey(tester, 'feed-more');
    await tapKey(tester, 'save');

    await tapKey(tester, 'sampling');
    await type(tester, 'count', '100');
    await type(tester, 'weight', '1250');
    await tapKey(tester, 'save');
    await tapKey(tester, 'expense');
    await type(tester, 'amount', '50000');
    await tapKey(tester, 'save');
    await tapKey(tester, 'price');
    await type(tester, 'price', '300');
    await tapKey(tester, 'save');

    await seen(tester, '12.5 g');
    await seen(tester, '51.8 kg'); // 25.5 + 26.3 kg of feed
    await seen(tester, '₹50,000');
    await seen(tester, 'Expected profit');

    await back(tester);
    expect(find.text('Danger'), findsOneWidget);
    expect(server.ops, isEmpty);

    // Signing out with unsent work asks first.
    await tapKey(tester, 'sign-out');
    expect(find.textContaining('have not been sent'), findsOneWidget);
    await tap(tester, find.text('Cancel'));

    server.offline = false;
    await tapKey(tester, 'sync-chip');
    expect(find.text('All sent'), findsOneWidget);
    expect(server.ops.map((o) => o['type']).toSet(), {
      'crop.start',
      'record.create',
      'money.create',
    });
  });

  testWidgets('a held entry waits for the owner', (tester) async {
    store.values['language'] = 'en';
    server
      ..addCompany('Ravi Aqua')
      ..addPond('Pond 1', 4046.86);
    await open(tester);
    await signIn(tester);
    await tapKey(tester, 'pond-card-Pond 1');
    server.answers['crop.start'] = 'rejected:pond_has_active_crop';
    await tapKey(tester, 'start-crop');
    await type(tester, 'count', '1000');
    await tapKey(tester, 'save');
    await back(tester);

    await tapKey(tester, 'attention');
    expect(
      find.textContaining('This pond already has a crop.'),
      findsOneWidget,
    );
    await tap(tester, find.byIcon(Icons.close));
    await tapKey(tester, 'confirm');
    expect(find.text('Nothing is waiting'), findsOneWidget);
  });

  testWidgets('the demo farm works with no account and no network', (
    tester,
  ) async {
    store.values['language'] = 'en';
    server.offline = true;
    await open(tester);
    await tapKey(tester, 'demo');
    expect(find.text('Demo farm'), findsWidgets);
    await tapKey(tester, 'pond-card-Pond 3');
    await tapKey(tester, 'daily-entry');
    await type(tester, 'doMgL', '5');
    await tapKey(tester, 'save');
    await back(tester);
    await tapKey(tester, 'pond-card-Pond 5');
    await seen(tester, 'Past crops');
    await back(tester);
    await tapKey(tester, 'sign-out');
    expect(find.text('Mobile number'), findsOneWidget);
    expect(server.calls, isEmpty);
    expect(databases, isEmpty);
  });

  testWidgets('screens fit with Telugu text at a large font size', (
    tester,
  ) async {
    tester.platformDispatcher.textScaleFactorTestValue = 1.6;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    await open(tester);
    await tapKey(tester, 'demo');

    Future<void> scrollThrough() async {
      for (var i = 0; i < 12; i++) {
        await tester.drag(find.byType(Scrollable).first, const Offset(0, -500));
        await tester.pump();
      }
      for (var i = 0; i < 14; i++) {
        await tester.drag(find.byType(Scrollable).first, const Offset(0, 500));
        await tester.pump();
      }
      await settle(tester);
    }

    await scrollThrough();
    await tapKey(tester, 'pond-card-Pond 2');
    await scrollThrough();
    for (final screen in [
      'daily-entry',
      'sampling',
      'harvest',
      'expense',
      'price',
      'survival',
    ]) {
      await tapKey(tester, screen);
      expect(find.byKey(const Key('save')), findsOneWidget, reason: screen);
      await scrollThrough();
      await back(tester);
    }
    await back(tester);
    await tester.tap(find.byKey(const Key('add-menu')));
    await settle(tester);
    await tap(tester, find.byType(PopupMenuItem<String>).first);
    await scrollThrough();
    expect(tester.takeException(), isNull);
  });
}

/// Lets pending requests finish. pumpAndSettle would wait on the resend timer
/// and on spinners.
Future<void> settle(WidgetTester tester) async {
  for (var i = 0; i < 10; i++) {
    await tester.pump(const Duration(milliseconds: 100));
  }
}
