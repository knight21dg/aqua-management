import 'package:aquaflow/app.dart';
import 'package:aquaflow/core/local_db.dart';
import 'package:aquaflow/core/reminders.dart';
import 'package:aquaflow/core/store.dart';
import 'package:aquaflow/features/auth/data/session_controller.dart';
import 'package:aquaflow/features/farm/data/workspace.dart';
import 'package:aquaflow/features/farm/ui/home_screen.dart' show tabsFor;
import 'package:aquaflow/features/farm/ui/contact.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fake_server.dart';

void main() {
  late FakeServer server;
  late MemoryStore store;
  late Map<String, LocalDb> databases;
  late FakeReminders reminders;

  setUp(() {
    server = FakeServer();
    store = MemoryStore();
    databases = {};
    reminders = FakeReminders();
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
          remindersProvider.overrideWithValue(reminders),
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

  /// Opens a place in the bottom bar.
  Future<void> go(WidgetTester tester, String tab) =>
      tapKey(tester, 'tab-$tab');

  Future<void> pond(WidgetTester tester, String name) async {
    await go(tester, 'ponds');
    await tapKey(tester, 'pond-card-$name');
  }

  /// Opens something from a pond's "More" list.
  Future<void> act(WidgetTester tester, String key) async {
    await tapKey(tester, 'pond-actions');
    await tapKey(tester, key);
  }

  Future<void> signOut(WidgetTester tester) async {
    await go(tester, 'more');
    await tapKey(tester, 'sign-out');
  }

  Future<void> type(WidgetTester tester, String key, String value) async {
    final field = find.byKey(Key(key));
    if (field.evaluate().isEmpty) {
      await tester.scrollUntilVisible(
        field,
        200,
        scrollable: find.byType(Scrollable).first,
      );
    }
    await tester.ensureVisible(field);
    await tester.enterText(field, value);
    await tester.pump();
  }

  Future<void> seen(WidgetTester tester, String text) async {
    // `first` throws while nothing is found, so it cannot be scrolled to.
    if (find.text(text).evaluate().isEmpty) {
      await tester.scrollUntilVisible(
        find.text(text),
        150,
        scrollable: find.byType(Scrollable).first,
      );
    }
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
    await settle(tester);
  }

  test('each kind of work gets its own bottom bar', () {
    String bar(List<String> allowed) =>
        tabsFor(allowed.contains).map((t) => t.name).join(' ');
    const view = 'farm.view';
    const entry = 'entry.create';
    expect(
      bar([view, entry, 'farm.manage', 'money.view', 'task.manage']),
      'home ponds tasks alerts more',
    );
    expect(bar([view, 'money.view']), 'home ponds stock parties more');
    expect(
      bar([view, entry, 'task.manage', 'stock.manage']),
      'tasks ponds stock alerts more',
    );
    expect(bar([view, entry]), 'tasks ponds alerts more');
    expect(bar([view, 'stock.manage']), 'stock ponds alerts more');
    expect(bar([view]), 'ponds alerts more');
  });

  testWidgets('the first page shows the name, which its owner can change', (
    tester,
  ) async {
    store.values['language'] = 'en';
    server.addCompany('Ravi Aqua', role: 'worker');
    server
      ..allow(['farm.view', 'entry.create'])
      ..addPond('Pond 1', 4000);
    await open(tester);
    await signIn(tester);
    expect(find.text('Add your name'), findsOneWidget);

    await tapKey(tester, 'profile');
    expect(find.text('Pond worker'), findsOneWidget);
    expect(find.text('+919000000001'), findsOneWidget);
    await tapKey(tester, 'edit-name');
    await tapKey(tester, 'save-name');
    expect(server.count('PATCH /me'), 0);

    // Without network it says so and keeps what was typed.
    server.offline = true;
    await type(tester, 'your-name', ' Ravi Kumar ');
    await tapKey(tester, 'save-name');
    expect(find.textContaining('No network. Check'), findsOneWidget);
    server.offline = false;
    await tapKey(tester, 'save-name');
    expect(server.name, 'Ravi Kumar');
    expect(find.text('Ravi Kumar'), findsWidgets);
    // The whole page fits in large text too.
    tester.platformDispatcher.textScaleFactorTestValue = 1.6;
    await settle(tester);
    tester.platformDispatcher.clearTextScaleFactorTestValue();
    await settle(tester);

    // The name is there on the next start too, also without network.
    await back(tester);
    expect(find.text('Ravi Kumar'), findsOneWidget);
    server.offline = true;
    await tester.pumpWidget(const SizedBox());
    await open(tester);
    expect(find.text('Ravi Kumar'), findsOneWidget);
  });

  testWidgets('signing out everywhere asks first and needs network', (
    tester,
  ) async {
    store.values['language'] = 'en';
    server.addCompany('Ravi Aqua');
    await open(tester);
    await signIn(tester);
    await tapKey(tester, 'profile');
    server.offline = true;
    await tapKey(tester, 'sign-out-all');
    expect(find.textContaining('every other phone'), findsOneWidget);
    await tapKey(tester, 'confirm');
    expect(find.textContaining('No network. Check'), findsOneWidget);
    expect(server.revoked, isFalse);
    expect(find.text('Profile'), findsOneWidget);

    // The message covers the line until it goes away.
    await tester.pump(const Duration(seconds: 5));
    await settle(tester);
    server.offline = false;
    await tapKey(tester, 'sign-out-all');
    await tapKey(tester, 'confirm');
    expect(server.count('POST /auth/logout-all'), 1);
    expect(find.byKey(const Key('mobile')), findsOneWidget);
  });

  testWidgets('the bell lists late work and opens it', (tester) async {
    store.values['language'] = 'en';
    server
      ..addCompany('Ravi Aqua')
      ..addPond('Pond 1', 4000)
      ..change('crop', {
        'id': 'c1',
        'pondId': 'p1',
        'species': 'vannamei',
        'status': 'stocked',
        'startDate': '2026-01-01',
        'stockingDate': '2026-01-01',
        'plCount': 100000,
      })
      ..change('plan', {
        'id': 't1',
        'pondId': 'p1',
        'type': 'feed',
        'slot': '2',
        'time': '00:00',
        'graceMinutes': 0,
        'needsCheck': false,
        'deleted': false,
      });
    await open(tester);
    await signIn(tester);
    await tapKey(tester, 'bell');
    expect(find.text('Notifications'), findsOneWidget);
    await tapKey(tester, 'late-tasks');
    expect(find.text('Notifications'), findsNothing);
    expect(find.text('Today’s work'), findsOneWidget);
  });

  testWidgets('opens in English, switches to Telugu and remembers it', (
    tester,
  ) async {
    await open(tester);
    expect(find.text('Mobile number'), findsOneWidget);
    // Opening the app does not write down a choice nobody made.
    expect(store.values['language'], isNull);

    await tester.tap(find.byIcon(Icons.language));
    await settle(tester);
    await tester.tap(find.text('తెలుగు'));
    await settle(tester);
    expect(find.text('మొబైల్ నంబర్'), findsOneWidget);
    expect(store.values['language'], 'te');
  });

  testWidgets('a shop needs no farm and opens to coming soon', (tester) async {
    store.values['language'] = 'en';
    await open(tester);
    await signIn(tester);
    await type(tester, 'company', 'Sri Traders');
    await tapKey(tester, 'type-shrimp_farm');
    await tapKey(tester, 'create');
    expect(find.text('Check the highlighted fields'), findsOneWidget);
    // It sits under the choices, which may be just out of view.
    expect(
      find.text('Choose at least one kind of work', skipOffstage: false),
      findsOneWidget,
    );

    await tapKey(tester, 'type-feed_dealer');
    expect(find.text('Set up your company'), findsOneWidget);
    expect(find.byKey(const Key('farm')), findsNothing);
    await tapKey(tester, 'create');

    final body = server.bodies['POST /tenants'] as Map;
    expect(body['businessTypes'], ['feed_dealer']);
    expect(body.containsKey('ponds'), isFalse);
    expect(body.containsKey('farmName'), isFalse);
    expect(find.text('Coming soon'), findsOneWidget);
  });

  testWidgets('a paused company keeps its ponds on the phone', (tester) async {
    store.values['language'] = 'en';
    server.addCompany('Ravi Aqua');
    server.addPond('Pond 1', 4000);
    await open(tester);
    await signIn(tester);
    await go(tester, 'ponds');
    expect(find.text('Pond 1'), findsOneWidget);

    server.paused = true;
    await tapKey(tester, 'sync-chip');
    expect(find.textContaining('This company is paused'), findsOneWidget);
    expect(find.text('Pond 1'), findsOneWidget);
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
    expect(find.text('OTP sent to +91 9000000001'), findsOneWidget);
    expect(find.textContaining('Send again in'), findsOneWidget);

    // Five digits send nothing; the sixth sends the code by itself.
    await type(tester, 'code', '00000');
    expect(server.count('POST /auth/otp/verify'), 0);
    await type(tester, 'code', '000000');
    await settle(tester);
    expect(server.count('POST /auth/otp/verify'), 1);
    expect(find.text('Server says OTP_INVALID'), findsOneWidget);
    expect(
      tester.widget<TextField>(find.byKey(const Key('code'))).controller!.text,
      isEmpty,
    );

    await type(tester, 'code', '123456');
    await settle(tester);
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

    await tapKey(tester, 'profile');
    expect(find.text('Ravi Aqua'), findsOneWidget);
    await back(tester);
    await go(tester, 'ponds');
    expect(find.text('Pond 1'), findsOneWidget);
    expect(find.textContaining('2.00 acres'), findsOneWidget);

    await signOut(tester);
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
    await pond(tester, 'Pond 1');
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

    await act(tester, 'sampling');
    await type(tester, 'count', '100');
    await type(tester, 'weight', '1250');
    await tapKey(tester, 'save');
    await act(tester, 'expense');
    await type(tester, 'amount', '50000');
    await tapKey(tester, 'save');
    await act(tester, 'price');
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
    await signOut(tester);
    expect(find.textContaining('have not been sent'), findsOneWidget);
    await tap(tester, find.text('Cancel'));

    server.offline = false;
    await go(tester, 'home');
    await tapKey(tester, 'sync-chip');
    expect(find.text('All sent'), findsOneWidget);
    expect(server.ops.map((o) => o['type']).toSet(), {
      'crop.start',
      'record.create',
      'money.create',
    });
  });

  testWidgets('a waiting entry is sent by itself once the network returns', (
    tester,
  ) async {
    store.values['language'] = 'en';
    server
      ..addCompany('Ravi Aqua')
      ..addPond('Pond 1', 4046.86);
    await open(tester);
    await signIn(tester);

    server.offline = true;
    await pond(tester, 'Pond 1');
    await tapKey(tester, 'start-crop');
    await type(tester, 'count', '100000');
    await tapKey(tester, 'save');
    await back(tester);
    expect(server.ops, isEmpty);

    server.offline = false;
    await tester.pump(const Duration(seconds: 31));
    await settle(tester);
    expect(server.ops.single['type'], 'crop.start');
    expect(find.text('All sent'), findsOneWidget);
  });

  testWidgets('a banned medicine warns until a later lab report is clear', (
    tester,
  ) async {
    store.values['language'] = 'en';
    server
      ..addCompany('Ravi Aqua')
      ..addPond('Pond 1', 4046.86);
    await open(tester);
    await signIn(tester);
    final warning = find.textContaining('contains Nitrofurans');

    await tapKey(tester, 'stock');
    await tapKey(tester, 'add-product');
    await type(tester, 'name', 'Aqua Cure');
    expect(find.byKey(const Key('contents')), findsNothing);
    await tapKey(tester, 'type-medicine');
    await type(tester, 'contents', 'Furazolidone 10%');
    await tapKey(tester, 'save');
    expect(warning, findsOneWidget);
    // Going back keeps the form, and it can still be saved.
    await tap(tester, find.text('Cancel'));
    await tapKey(tester, 'save');
    await tapKey(tester, 'confirm');
    await back(tester);

    await pond(tester, 'Pond 1');
    await tapKey(tester, 'start-crop');
    await type(tester, 'count', '100000');
    await tapKey(tester, 'save');
    await act(tester, 'treatment');
    expect(find.textContaining('Aqua Cure (kg) · Banned'), findsOneWidget);
    await type(tester, 'quantity', '1');
    await tapKey(tester, 'save');
    expect(find.textContaining('Write why it was given'), findsOneWidget);
    await type(tester, 'note', 'Vibrio');
    await tapKey(tester, 'save');
    await tapKey(tester, 'confirm');
    expect(find.byKey(const Key('residue')), findsOneWidget);
    await tap(tester, find.widgetWithText(Tab, 'Entries'));
    expect(find.textContaining('Banned: Nitrofurans'), findsOneWidget);

    await act(tester, 'harvest');
    await type(tester, 'weight', '100');
    await type(tester, 'count', '50');
    await type(tester, 'price', '300');
    await tapKey(tester, 'save');
    expect(find.textContaining('harvest may be rejected'), findsOneWidget);
    await tap(tester, find.text('Cancel'));
    await back(tester);

    await act(tester, 'lab');
    await tapKey(tester, 'save');
    expect(find.text('Required'), findsOneWidget);
    await tapKey(tester, 'result-found');
    await type(tester, 'found', 'AOZ 1.2 ppb');
    await tapKey(tester, 'save');
    await tap(tester, find.widgetWithText(Tab, 'Summary'));
    expect(find.textContaining('found residue: AOZ 1.2 ppb'), findsOneWidget);
    await back(tester);
    expect(find.textContaining('Harvest may be rejected'), findsOneWidget);
  });

  testWidgets('buy feed on credit, feed from stock and pay the dealer', (
    tester,
  ) async {
    store.values['language'] = 'en';
    server
      ..addCompany('Ravi Aqua')
      ..addPond('Pond 1', 4046.86);
    await open(tester);
    await signIn(tester);

    await tapKey(tester, 'stock');
    await tapKey(tester, 'add-product');
    await type(tester, 'name', 'Feed 2mm');
    await tapKey(tester, 'save');
    await tapKey(tester, 'add-product');
    await type(tester, 'name', 'Probiotic X');
    await tapKey(tester, 'type-probiotic');
    await tapKey(tester, 'save');
    await back(tester);
    await tapKey(tester, 'dealers');
    await tapKey(tester, 'add-dealer');
    await type(tester, 'name', 'Sri');
    await type(tester, 'mobile', '123');
    await tapKey(tester, 'save');
    expect(find.text('Enter a 10-digit mobile number'), findsOneWidget);
    await type(tester, 'mobile', '9000000009');
    await tapKey(tester, 'save');
    await back(tester);

    await tapKey(tester, 'stock');
    await tapKey(tester, 'add-purchase');
    await type(tester, 'quantity', '100');
    await type(tester, 'price', '9000');
    await tap(tester, find.text('On credit'));
    await tapKey(tester, 'save');
    expect(
      find.text('Choose the dealer for a credit purchase'),
      findsOneWidget,
    );
    await tap(tester, find.widgetWithText(ChoiceChip, 'Sri'));
    await tapKey(tester, 'save');
    expect(find.textContaining('100 kg'), findsWidgets);
    await back(tester);

    await pond(tester, 'Pond 1');
    await tapKey(tester, 'start-crop');
    await type(tester, 'count', '100000');
    await tapKey(tester, 'save');
    await tapKey(tester, 'daily-entry');
    await type(tester, 'feed', '10');
    await tapKey(tester, 'save');
    await act(tester, 'treatment');
    await tap(tester, find.widgetWithText(ChoiceChip, 'Probiotic X (kg)'));
    await type(tester, 'quantity', '1');
    await type(tester, 'days', '10');
    await tapKey(tester, 'save');

    // Feed is already in stock, so it cannot be typed in again.
    await act(tester, 'expense');
    await tapKey(tester, 'category-feed');
    await type(tester, 'amount', '5');
    await tapKey(tester, 'save');
    expect(find.textContaining('This is bought into stock'), findsOneWidget);
    await back(tester);

    // Harvest inside the withdrawal period warns, and the owner may go on.
    await act(tester, 'harvest');
    final warning = find.textContaining('Medicine withdrawal runs until');
    // The reason shows beside the override before anything is saved.
    expect(warning, findsOneWidget);
    await type(tester, 'weight', '100');
    await type(tester, 'count', '50');
    await type(tester, 'price', '300');
    await tapKey(tester, 'save');
    expect(warning, findsNWidgets(2)); // and beside the date, which blocks
    await back(tester);

    // 10 kg at Rs 90; the probiotic has no purchase.
    await seen(tester, '₹900');
    await seen(
      tester,
      'Some stock used has no purchase price yet, so cost is too low.',
    );
    await back(tester);

    await go(tester, 'home');
    await tapKey(tester, 'dealers');
    await tapKey(tester, 'dealer-Sri');
    expect(find.text('You owe: ₹9,000'), findsOneWidget);
    await tapKey(tester, 'pay');
    await type(tester, 'amount', '4000');
    await tapKey(tester, 'save');
    expect(find.text('You owe: ₹5,000'), findsOneWidget);

    expect(server.ops.map((o) => o['type']).toSet(), {
      'product.create',
      'dealer.create',
      'crop.start',
      'record.create',
      'money.create',
    });
  });

  testWidgets('add a party with an opening balance, change it and hide it', (
    tester,
  ) async {
    store.values['language'] = 'en';
    server
      ..addCompany('Ravi Aqua')
      ..addPond('Pond 1', 4046.86);
    await open(tester);
    await signIn(tester);

    await go(tester, 'more');
    await tapKey(tester, 'parties');
    expect(find.text('No contacts yet'), findsOneWidget);
    await tapKey(tester, 'add-party');
    await type(tester, 'name', 'Ravi Traders');
    await type(tester, 'gstin', 'BAD');
    await tapKey(tester, 'save');
    expect(find.text('Enter the 15-character GSTIN'), findsOneWidget);
    await type(tester, 'gstin', '36ABCDE1234F1Z5');
    await tapKey(tester, 'save');
    await tapKey(tester, 'party-Ravi Traders');
    await tapKey(tester, 'edit-party');
    await type(tester, 'village', 'Bhimavaram');
    await tapKey(tester, 'save');
    expect(find.text('Bhimavaram'), findsOneWidget);
    await tapKey(tester, 'hide-party');
    await tapKey(tester, 'confirm');
    expect(find.text('Hidden'), findsOneWidget);

    expect(
      server.ops.map((o) => o['type']),
      containsAllInOrder(['party.create', 'party.update', 'party.hide']),
    );
  });

  testWidgets('water outside the safe range is marked, listed and cleared', (
    tester,
  ) async {
    store.values['language'] = 'en';
    server
      ..addCompany('Ravi Aqua')
      ..addPond('Pond 1', 4046.86);
    await open(tester);
    await signIn(tester);
    expect(reminders.current, isEmpty);

    await pond(tester, 'Pond 1');
    await tapKey(tester, 'start-crop');
    await type(tester, 'count', '100000');
    await tapKey(tester, 'save');
    // A stocked pond gets a daily reminder.
    expect(reminders.current.single.body, 'Main farm: Pond 1');

    await tapKey(tester, 'daily-entry');
    await type(tester, 'doMgL', '3.5');
    expect(find.text('Below the safe limit of 4'), findsOneWidget);
    await type(tester, 'ph', '8');
    expect(find.textContaining('safe limit of 7.5'), findsNothing);
    await tapKey(tester, 'more-water');
    await type(tester, 'ammoniaMgL', '2');
    await tapKey(tester, 'save');
    await back(tester);

    // Ammonia has a starting limit of 1.
    expect(find.text('Watch'), findsOneWidget);
    await go(tester, 'home');
    await seen(tester, '2 water alerts');
    await go(tester, 'ponds');

    // The farm sets its own limits.
    await tapKey(tester, 'limits-Main farm');
    await type(tester, 'reminder', '25:00');
    await tapKey(tester, 'save');
    expect(find.text('Enter the time as HH:MM'), findsOneWidget);
    await type(tester, 'reminder', '');
    await type(tester, 'ammoniaMax', '1.5');
    await tapKey(tester, 'save');
    expect(reminders.current, isEmpty);
    await go(tester, 'home');
    await seen(tester, '2 water alerts');

    await tapKey(tester, 'alerts');
    expect(find.text('Dissolved oxygen (mg/L) 3.5, below 4'), findsOneWidget);
    expect(find.text('Ammonia (mg/L) 2, above 1.5'), findsOneWidget);
    await back(tester);

    // A newer reading within range clears the alert.
    await pond(tester, 'Pond 1');
    await tapKey(tester, 'daily-entry');
    await type(tester, 'doMgL', '5');
    await tapKey(tester, 'more-water');
    await type(tester, 'ammoniaMgL', '0.5');
    await tapKey(tester, 'save');
    await back(tester);
    expect(find.text('Good'), findsOneWidget);
    await go(tester, 'home');
    expect(find.byKey(const Key('alerts')), findsNothing);
    expect(server.ops.map((o) => o['type']), contains('settings.save'));

    await signOut(tester);
    expect(reminders.current, isEmpty);
  });

  testWidgets('an invited worker joins and sees no money or owner actions', (
    tester,
  ) async {
    store.values['language'] = 'en';
    server
      ..addPond('Pond 1', 4046.86)
      ..allow(['farm.view', 'entry.create'])
      ..invites.add({'id': 'i1', 'company': 'Ravi Aqua', 'role': 'worker'});
    server.change('crop', {
      'id': 'c1',
      'pondId': 'p1',
      'species': 'vannamei',
      'status': 'stocked',
      'startDate': '2026-11-01',
      'stockingDate': '2026-11-01',
      'plCount': 100000,
    });
    await open(tester);
    await signIn(tester);

    expect(find.text('Ravi Aqua invited you as Pond worker'), findsOneWidget);
    await tapKey(tester, 'accept-Ravi Aqua');

    // A worker starts with today's work; the ponds are one tap away.
    expect(find.text('My work today'), findsOneWidget);
    for (final hidden in ['tab-home', 'tab-stock', 'tab-parties']) {
      expect(find.byKey(Key(hidden)), findsNothing, reason: hidden);
    }
    await go(tester, 'more');
    for (final hidden in [
      'more-stock',
      'more-dealers',
      'parties',
      'more-members',
      'more-schedule',
    ]) {
      expect(find.byKey(Key(hidden)), findsNothing, reason: hidden);
    }
    await go(tester, 'ponds');
    expect(find.byKey(const Key('add-menu')), findsNothing);
    await pond(tester, 'Pond 1');
    expect(find.byKey(const Key('daily-entry')), findsOneWidget);
    await tapKey(tester, 'pond-actions');
    expect(find.byKey(const Key('sampling')), findsOneWidget);
    for (final hidden in [
      'harvest',
      'expense',
      'price',
      'survival',
      'close-crop',
      'reopen-crop',
      'issue',
    ]) {
      expect(find.byKey(Key(hidden)), findsNothing, reason: hidden);
    }
    expect(find.textContaining('₹'), findsNothing);
    expect(find.text('Cost so far'), findsNothing);
  });

  /// A stocked pond with a feed task long past and a water task far ahead.
  void scheduled() {
    server.addPond('Pond 1', 4046.86);
    server.change('crop', {
      'id': 'c1',
      'pondId': 'p1',
      'species': 'vannamei',
      'status': 'stocked',
      'startDate': '2026-11-01',
      'stockingDate': '2026-11-01',
      'plCount': 100000,
    });
    for (final (id, type, slot, time, check) in [
      ('t1', 'feed', '2', '00:00', false),
      ('t2', 'water', 'evening', '23:59', true),
    ]) {
      server.change('plan', {
        'id': id,
        'pondId': 'p1',
        'type': type,
        'slot': slot,
        'time': time,
        'graceMinutes': 0,
        'needsCheck': check,
        'deleted': false,
      });
    }
  }

  testWidgets('a worker sees late work, says why, and does it', (tester) async {
    store.values['language'] = 'en';
    server
      ..addCompany('Ravi Aqua', role: 'worker')
      ..allow(['farm.view', 'entry.create']);
    scheduled();
    await open(tester);
    await signIn(tester);

    expect(find.text('0/2'), findsOneWidget);
    expect(
      find.text('Late · was due 00:00 · no record received'),
      findsOneWidget,
    );
    expect(
      find.text(
        'Time has passed and no record is here. The work may still have been done.',
      ),
      findsOneWidget,
    );

    await tapKey(tester, 'why-feed-2-Pond 1');
    await type(tester, 'reason', 'power cut');
    await tapKey(tester, 'reason-ok');
    expect(find.text('Reason given: power cut'), findsOneWidget);

    // The task opens the entry on its own meal.
    await tapKey(tester, 'do-feed-2-Pond 1');
    await type(tester, 'feed', '12');
    await tapKey(tester, 'save');
    expect(find.text('1/2'), findsOneWidget);
    expect(find.textContaining('Done late'), findsOneWidget);
    expect(
      server.ops.map((o) => (o['data'] as Map)['type']),
      containsAll(['delay', 'feed']),
    );
  });

  testWidgets('a supervisor refuses an entry and sets a task', (tester) async {
    store.values['language'] = 'en';
    server
      ..addCompany('Ravi Aqua', role: 'supervisor')
      ..allow(['farm.view', 'entry.create', 'entry.correct', 'task.manage']);
    scheduled();
    final now = DateTime.now();
    server.change('record', {
      'id': 'r1',
      'cropId': 'c1',
      'type': 'water',
      'localDate': now.toIso8601String().substring(0, 10),
      'occurredAt': now.toUtc().toIso8601String(),
      'data': {'session': 'evening', 'doMgL': 5.0},
      'status': 'active',
      'createdBy': 'someone-else',
      'verifiedAt': null,
    });
    await open(tester);
    await signIn(tester);

    expect(find.text('Today’s work'), findsOneWidget);
    expect(find.text('50%'), findsOneWidget); // one in time, one late
    await tapKey(tester, 'reject-water-Pond 1');
    await type(tester, 'reason', 'meter not rinsed');
    await tapKey(tester, 'reason-ok');
    expect(
      find.textContaining('Entry sent back: meter not rinsed'),
      findsWidgets,
    );
    expect(server.ops.last['type'], 'record.reject');

    await tapKey(tester, 'schedule');
    await tapKey(tester, 'add-task-Pond 1');
    await tapKey(tester, 'type-mortality');
    await type(tester, 'time', '9');
    await tapKey(tester, 'save-task');
    expect(find.text('Enter the time as HH:MM'), findsOneWidget);
    await type(tester, 'time', '9:30');
    await tapKey(tester, 'save-task');
    expect(find.text('09:30 · Mortality check'), findsOneWidget);
    expect(server.ops.last['type'], 'plan.save');
  });

  Map<String, Object?> entryBy(
    String id,
    String by,
    String? name,
    String role,
    String type,
    Map<String, Object?> data,
  ) {
    final now = DateTime.now();
    return {
      'id': id,
      'cropId': 'c1',
      'type': type,
      'localDate': now.toIso8601String().substring(0, 10),
      'occurredAt': now.toUtc().toIso8601String(),
      'data': data,
      'status': 'active',
      'createdBy': by,
      'author': {'name': name, 'role': role, 'ref': '0003'},
      'verifiedAt': null,
    };
  }

  testWidgets('the figure to check opens entries with their buttons', (
    tester,
  ) async {
    store.values['language'] = 'en';
    server
      ..addCompany('Ravi Aqua', role: 'supervisor')
      ..allow(['farm.view', 'entry.create', 'entry.correct', 'task.manage']);
    scheduled();
    server.change(
      'record',
      entryBy('r1', 'someone-else', 'Ramu', 'worker', 'water', {
        'session': 'evening',
        'doMgL': 5.0,
      }),
    );
    await open(tester);
    await signIn(tester);

    await tap(
      tester,
      find.text('Entries by others waiting for you to accept or send back.'),
    );
    expect(find.textContaining('Ramu'), findsOneWidget);
    await tapKey(tester, 'verify-water-Pond 1');
    expect(server.ops.last['type'], 'record.verify');
    expect(find.byKey(const Key('verify-water-Pond 1')), findsNothing);
  });

  testWidgets('an unlikely shrimp weight is questioned before it is saved', (
    tester,
  ) async {
    store.values['language'] = 'en';
    server
      ..addCompany('Ravi Aqua', role: 'worker')
      ..allow(['farm.view', 'entry.create']);
    scheduled();
    final before = DateTime.now().subtract(const Duration(days: 7));
    server.change('record', {
      ...entryBy('s1', 'someone-else', 'Ramu', 'worker', 'sampling', {
        'count': 50,
        'totalWeightG': 420,
      }),
      'localDate': before.toIso8601String().substring(0, 10),
      'occurredAt': before.toUtc().toIso8601String(),
    });
    await open(tester);
    await signIn(tester);
    await pond(tester, 'Pond 1');

    // Each form says which pond it is for.
    await tapKey(tester, 'daily-entry');
    expect(find.widgetWithText(AppBar, 'Pond 1'), findsOneWidget);
    expect(find.widgetWithText(AppBar, 'Add daily entry'), findsOneWidget);
    await back(tester);

    await act(tester, 'sampling');
    expect(find.widgetWithText(AppBar, 'Pond 1'), findsOneWidget);
    await type(tester, 'count', '36');
    await type(tester, 'weight', '1');
    await tapKey(tester, 'save');
    expect(
      find.textContaining('0.03 g each. The last sample was 8.4 g each'),
      findsOneWidget,
    );
    await tap(tester, find.text('Cancel'));
    expect(server.ops, isEmpty);
    await type(tester, 'weight', '360');
    await tapKey(tester, 'save');
    expect((server.ops.single['data'] as Map)['type'], 'sampling');
  });

  testWidgets('a technician adds a lab report and sets limits, no more', (
    tester,
  ) async {
    store.values['language'] = 'en';
    server
      ..addCompany('Ravi Aqua', role: 'technician')
      ..allow(['farm.view', 'entry.create', 'lab.add', 'limits.manage']);
    scheduled();
    await open(tester);
    await signIn(tester);

    await go(tester, 'ponds');
    await pond(tester, 'Pond 1');
    await tapKey(tester, 'pond-actions');
    expect(find.byKey(const Key('lab')), findsOneWidget);
    expect(find.byKey(const Key('survival')), findsNothing);
    expect(find.byKey(const Key('expense')), findsNothing);
    await tester.binding.handlePopRoute();
    await settle(tester);
    await back(tester);

    await go(tester, 'alerts');
    await tester.tap(find.textContaining('Water limits').first);
    await settle(tester);
    // The reminder time is the farm's set-up: not shown, and sent back as is.
    expect(find.byKey(const Key('reminder')), findsNothing);
    await type(tester, 'doMin', '4.5');
    await tapKey(tester, 'save');
    final sent = server.ops.last;
    expect(sent['type'], 'settings.save');
    expect((sent['data'] as Map)['reminderTime'], '18:00');
    expect(((sent['data'] as Map)['limits'] as Map)['doMin'], 4.5);
  });

  testWidgets('a technician plans visits from an alert', (tester) async {
    store.values['language'] = 'en';
    server
      ..addCompany('Ravi Aqua', role: 'technician')
      ..allow(['farm.view', 'entry.create', 'visit.manage']);
    scheduled();
    final now = DateTime.now();
    final today = now.toIso8601String().substring(0, 10);
    server
      ..change('record', {
        'id': 'r1',
        'cropId': 'c1',
        'type': 'water',
        'localDate': today,
        'occurredAt': now.toUtc().toIso8601String(),
        'data': {'session': 'evening', 'doMgL': 2.5},
        'status': 'active',
      })
      ..change('alert', {
        'id': 'a1',
        'pondId': 'p0',
        'cropId': 'c1',
        'parameter': 'doMgL',
        'breach': 'low',
        'severity': 'critical',
        'value': 2.5,
        'limit': 3,
        'date': today,
        'raisedAt': now.toUtc().toIso8601String(),
        'clearedAt': null,
        'ackedAt': null,
      });
    final pondId =
        server.changes.firstWhere((c) => c['entity'] == 'pond')['data'] as Map;
    (server.changes.last['data'] as Map)['pondId'] = pondId['id'];
    Map<String, Object?> person(String id, String name, String role) => {
      'id': id,
      'name': name,
      'role': role,
      'ref': '0003',
      'ponds': [pondId['id']],
    };
    server.visitors = [
      person('u1', 'Kiran', 'technician'),
      person('u2', 'Ramu', 'worker'),
    ];
    await open(tester);
    await signIn(tester);

    await go(tester, 'alerts');
    await tapKey(tester, 'plan-visits-doMgL');
    await type(tester, 'days', '61');
    await tapKey(tester, 'save');
    expect(find.text('Enter 1 to 60 days'), findsOneWidget);
    await type(tester, 'days', '4');
    await tapKey(tester, 'save');
    final sent = server.ops.last;
    expect(sent['type'], 'visit.plan');
    final data = sent['data'] as Map;
    expect(data['alertId'], 'a1');
    expect(data['days'], 4);
    expect(data['every'], 1);
    expect(data['personId'], 'u1');
    expect(data['reason'], contains('Dissolved oxygen'));

    // The alert stays, and now leads to the visits.
    await tapKey(tester, 'visits-doMgL');
    expect(find.text('$today · Today'), findsOneWidget);
    expect(find.textContaining('Planned'), findsNWidgets(3));

    await tapKey(tester, 'write-visit-Pond 1');
    await tapKey(tester, 'save');
    expect(find.text('Write what you found'), findsOneWidget);
    await type(tester, 'found', 'Two aerators were off');
    await type(tester, 'advice', 'Run all at night');
    await tapKey(tester, 'save');
    expect(server.ops.last['type'], 'visit.done');
    expect((server.ops.last['data'] as Map)['date'], today);
    await seen(tester, 'Two aerators were off');
    await seen(tester, 'To do: Run all at night');

    await tapKey(tester, 'visits-extend-Pond 1');
    await type(tester, 'more', '2');
    await tapKey(tester, 'save');
    expect((server.ops.last['data'] as Map)['days'], 6);

    await tapKey(tester, 'visits-solved-Pond 1');
    await tapKey(tester, 'confirm');
    expect((server.ops.last['data'] as Map)['outcome'], 'solved');
    await seen(tester, 'Past visits');
    expect(find.byKey(const Key('visits-solved-Pond 1')), findsNothing);
  });

  testWidgets('a worker does the visit given to them without network', (
    tester,
  ) async {
    store.values['language'] = 'en';
    server
      ..addCompany('Ravi Aqua', role: 'worker')
      ..allow(['farm.view', 'entry.create']);
    scheduled();
    final now = DateTime.now();
    final pondId =
        (server.changes.firstWhere((c) => c['entity'] == 'pond')['data']
            as Map)['id'];
    server.change('visit', {
      'id': 'v1',
      'pondId': pondId,
      'alertId': null,
      'reason': 'Slow growth',
      'personId': 'u1',
      'person': {'name': 'Ramu', 'role': 'worker', 'ref': '0003'},
      'startDate': now.toIso8601String().substring(0, 10),
      'days': 2,
      'every': 1,
      'status': 'open',
      'closedOn': null,
      'done': <Object>[],
    });
    await open(tester);
    await signIn(tester);

    // It is on the first page, with the pond and the reason.
    await seen(tester, '1 pond visit for you today');
    server.offline = true;
    await tapKey(tester, 'visits-today');
    // A worker does the visit; planning stays with others.
    expect(find.byKey(const Key('plan-visits')), findsNothing);
    expect(find.byKey(const Key('visits-solved-Pond 1')), findsNothing);
    await tapKey(tester, 'write-visit-Pond 1');
    await type(tester, 'found', 'Feed left in the trays');
    await tapKey(tester, 'save');
    await seen(tester, 'Feed left in the trays');
    expect(server.ops, isEmpty);
    await back(tester);
    expect(find.byKey(const Key('visits-today')), findsNothing);

    await go(tester, 'more');
    server.offline = false;
    await tapKey(tester, 'more-visits');
    expect(find.textContaining('Slow growth'), findsOneWidget);
    // The next save sends what was waiting.
    await tester.tap(find.byTooltip('Change'));
    await settle(tester);
    await type(tester, 'found', 'Feed left in two trays');
    await tapKey(tester, 'save');
    expect(server.ops.map((o) => o['type']), ['visit.done', 'visit.done']);
  });

  testWidgets('the monthly report adds up the entries and opens them', (
    tester,
  ) async {
    store.values['language'] = 'en';
    server
      ..addCompany('Ravi Aqua', role: 'owner')
      ..allow(['farm.view', 'farm.manage', 'money.view', 'entry.create']);
    scheduled();
    server.change(
      'record',
      entryBy('m1', 'u-ramu', 'Ramu', 'worker', 'mortality', {'count': 37}),
    );
    await open(tester);
    await signIn(tester);
    await tapKey(tester, 'home-month');
    await tester.tap(find.widgetWithText(InkWell, '37').first);
    await settle(tester);
    expect(find.textContaining('Mortality: 37'), findsWidgets);
    await back(tester);
    await tapKey(tester, 'month-before');
    expect(find.text('No entries yet'), findsOneWidget);
  });

  testWidgets('support: answers without network, and an issue for WhatsApp', (
    tester,
  ) async {
    store.values['language'] = 'en';
    server
      ..addCompany('Ravi Aqua', role: 'worker')
      ..allow(['farm.view', 'entry.create']);
    scheduled();
    final opened = <Uri>[];
    final before = openLink;
    openLink = (uri) async {
      opened.add(uri);
      return true;
    };
    addTearDown(() => openLink = before);
    await open(tester);
    await signIn(tester);
    await go(tester, 'more');
    await tapKey(tester, 'resources');
    await tester.tap(find.text('What does red mean?'));
    await settle(tester);
    expect(find.textContaining('outside the safe range'), findsOneWidget);
    await seen(tester, '7.5 – 8.5');
    await back(tester);
    await tapKey(tester, 'raise-issue');
    await tapKey(tester, 'send-issue');
    expect(find.text('Write a few words first'), findsOneWidget);
    expect(opened, isEmpty);
    await type(tester, 'issue', 'Pump & motor stopped');
    await tapKey(tester, 'send-issue');
    expect(opened.single.host, 'wa.me');
    expect(
      opened.single.queryParameters['text'],
      'AquaFlow: Pump & motor stopped',
    );
  });

  testWidgets('home names the people at work, and each opens their entries', (
    tester,
  ) async {
    store.values['language'] = 'en';
    server
      ..addCompany('Ravi Aqua', role: 'owner')
      ..allow(['farm.view', 'farm.manage', 'money.view', 'entry.create']);
    scheduled();
    server
      ..change(
        'record',
        entryBy('p1', 'u-ramu', 'Ramu', 'worker', 'mortality', {'count': 7}),
      )
      ..change(
        'record',
        entryBy('p2', 'u-other', null, 'worker', 'water', {
          'session': 'other',
          'ph': 8.0,
        }),
      );
    await open(tester);
    await signIn(tester);
    await seen(tester, 'Ramu');
    await seen(tester, 'Pond worker ··0003');
    await tapKey(tester, 'person-Ramu');
    expect(find.widgetWithText(AppBar, 'Ramu'), findsOneWidget);
    expect(find.textContaining('Pond 1 · '), findsOneWidget);
    expect(find.textContaining('8'), findsNothing);
  });

  testWidgets('a storekeeper records a delivery and is asked no price', (
    tester,
  ) async {
    store.values['language'] = 'en';
    server
      ..addCompany('Ravi Aqua', role: 'storekeeper')
      ..addPond('Pond 1', 4046.86)
      ..change('product', {
        'id': 'feed',
        'name': 'Feed 2mm',
        'type': 'feed',
        'unit': 'kg',
      })
      ..allow(['farm.view', 'stock.manage']);
    await open(tester);
    await signIn(tester);

    // The store is a storekeeper's first page.
    expect(find.byKey(const Key('add-purchase')), findsNothing);
    await tapKey(tester, 'add-delivery');
    expect(find.byKey(const Key('price')), findsNothing);
    expect(find.byKey(const Key('dealer')), findsNothing);
    await type(tester, 'quantity', '100');
    await tapKey(tester, 'save');
    await seen(tester, 'Delivery: Feed 2mm 100 kg');
    expect(find.text('Waiting for a price'), findsNothing);
    final sent = server.ops.single;
    expect(sent['type'], 'record.create');
    expect((sent['data'] as Map).containsKey('money'), isFalse);
  });

  testWidgets('a storekeeper counts the stock and says why it differs', (
    tester,
  ) async {
    store.values['language'] = 'en';
    server
      ..addCompany('Ravi Aqua', role: 'storekeeper')
      ..addPond('Pond 1', 4046.86)
      ..change('product', {
        'id': 'feed',
        'name': 'Feed 2mm',
        'type': 'feed',
        'unit': 'kg',
        'minQuantity': 95000,
      })
      ..change('record', {
        'id': 'r1',
        'farmId': 'f1',
        'type': 'receipt',
        'localDate': '2026-11-20',
        'occurredAt': '2026-11-20T04:00:00.000Z',
        'status': 'active',
        'data': {'productId': 'feed', 'quantity': 100000},
      })
      ..allow(['farm.view', 'stock.manage']);
    await open(tester);
    await signIn(tester);

    // The store is a storekeeper's first page.
    expect(find.text('Low stock'), findsNothing);
    await tapKey(tester, 'count-stock');
    await type(tester, 'quantity', '90');
    await tapKey(tester, 'save');
    expect(find.textContaining('The entries say 100 kg'), findsOneWidget);
    await tap(tester, find.widgetWithText(ChoiceChip, 'Spoiled or damaged'));
    await tapKey(tester, 'save');
    await seen(tester, 'Low stock');
    await seen(tester, 'Counted: Feed 2mm 90 kg · Spoiled or damaged');
    expect(find.textContaining('Difference -10'), findsOneWidget);
    final sent = server.ops.single;
    expect(sent['type'], 'record.create');
    expect((sent['data'] as Map)['type'], 'count');
    expect(((sent['data'] as Map)['data'] as Map)['quantity'], 90000);
  });

  testWidgets('an accountant adds the price of a delivery', (tester) async {
    store.values['language'] = 'en';
    server
      ..addCompany('Ravi Aqua', role: 'accountant')
      ..addPond('Pond 1', 4046.86)
      ..change('product', {
        'id': 'feed',
        'name': 'Feed 2mm',
        'type': 'feed',
        'unit': 'kg',
      })
      ..change('record', {
        'id': 'r1',
        'farmId': 'f1',
        'type': 'receipt',
        'localDate': '2026-11-20',
        'occurredAt': '2026-11-20T04:00:00.000Z',
        'status': 'active',
        'data': {'productId': 'feed', 'quantity': 100000},
      })
      ..allow(['farm.view', 'money.view', 'money.edit']);
    await open(tester);
    await signIn(tester);

    await go(tester, 'stock');
    expect(find.byKey(const Key('add-delivery')), findsNothing);
    await seen(tester, 'Waiting for a price');
    await tapKey(tester, 'price-r1');
    await tapKey(tester, 'save');
    expect(find.text('Enter a valid number'), findsOneWidget);
    await type(tester, 'price', '9000');
    await tapKey(tester, 'save');
    expect(find.text('Waiting for a price'), findsNothing);
    await seen(tester, 'Delivery: Feed 2mm 100 kg');
    expect(server.ops.single['type'], 'money.price');
    expect((server.ops.single['data'] as Map)['totalPaise'], 900000);
  });

  testWidgets('the owner invites a worker to one pond', (tester) async {
    store.values['language'] = 'en';
    server
      ..addCompany('Ravi Aqua')
      ..addPond('Pond 1', 4046.86);
    await open(tester);
    await signIn(tester);

    await tapKey(tester, 'members');
    await tapKey(tester, 'invite');
    await type(tester, 'invite-mobile', '12');
    await tapKey(tester, 'send-invite');
    expect(find.text('Enter a 10-digit mobile number'), findsOneWidget);
    await type(tester, 'invite-mobile', '9876543210');
    await tapKey(tester, 'send-invite');
    expect(find.text('Choose at least one farm or pond'), findsOneWidget);
    await tapKey(tester, 'place-Pond 1');
    await tapKey(tester, 'send-invite');

    final body = server.bodies['POST /invites'] as Map;
    expect(body['role'], 'worker');
    expect(body['scopes'], [
      {'kind': 'pond', 'targetId': 'p1'},
    ]);
    expect(find.textContaining('+919876543210'), findsOneWidget);
  });

  testWidgets('a held entry waits for the owner', (tester) async {
    store.values['language'] = 'en';
    server
      ..addCompany('Ravi Aqua')
      ..addPond('Pond 1', 4046.86);
    await open(tester);
    await signIn(tester);
    await pond(tester, 'Pond 1');
    server.answers['crop.start'] = 'rejected:pond_has_active_crop';
    await tapKey(tester, 'start-crop');
    await type(tester, 'count', '1000');
    await tapKey(tester, 'save');
    await back(tester);

    await go(tester, 'home');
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
    await pond(tester, 'Pond 3');
    await tapKey(tester, 'daily-entry');
    await type(tester, 'doMgL', '5');
    await tapKey(tester, 'save');
    await back(tester);
    await pond(tester, 'Pond 5');
    await seen(tester, 'Past crops');
    await back(tester);
    await signOut(tester);
    expect(find.text('Mobile number'), findsOneWidget);
    expect(server.calls, isEmpty);
    expect(databases, isEmpty);
  });

  testWidgets('the bottom bar opens each place and back returns home', (
    tester,
  ) async {
    store.values['language'] = 'en';
    await open(tester);
    await tapKey(tester, 'demo');
    for (final (tab, title) in [
      ('ponds', 'Ponds'),
      ('tasks', 'Today’s work'),
      ('alerts', 'Water alerts'),
      ('more', 'More'),
    ]) {
      await go(tester, tab);
      expect(find.widgetWithText(AppBar, title), findsOneWidget);
      expect(find.byType(NavigationBar), findsOneWidget);
      expect(find.byType(BackButton), findsNothing);
    }
    await tester.binding.handlePopRoute();
    await settle(tester);
    expect(find.byKey(const Key('bell')), findsOneWidget);

    // The daily entry asks for the pond, then opens its form.
    await tapKey(tester, 'quick-entry');
    await tapKey(tester, 'entry-Pond 3');
    expect(find.byKey(const Key('save')), findsOneWidget);
    await back(tester);

    await go(tester, 'more');
    await tapKey(tester, 'language');
    await tapKey(tester, 'language-te');
    expect(find.text('హోమ్'), findsOneWidget);
  });

  testWidgets('a figure opens the entries behind it, then the pond', (
    tester,
  ) async {
    store.values['language'] = 'en';
    await open(tester);
    await tapKey(tester, 'demo');
    Future<void> tapText(String text) async {
      await tester.scrollUntilVisible(
        find.text(text),
        150,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.ensureVisible(find.text(text));
      await settle(tester);
      await tester.tap(find.text(text));
      await settle(tester);
    }

    // The ponds behind "with a problem", and why they are there.
    await tapText('Ponds with a problem');
    expect(find.byKey(const Key('pond-card-Pond 4')), findsOneWidget);
    expect(find.byKey(const Key('pond-card-Pond 1')), findsNothing);
    await tapKey(tester, 'readings-Pond 4');
    expect(find.widgetWithText(AppBar, 'Water readings'), findsOneWidget);
    expect(find.textContaining('Pond 4 · '), findsWidgets);
    expect(find.textContaining('Pond 1 · '), findsNothing);
    await back(tester);
    await back(tester);

    // Oxygen of every pond; the low reading says so. A line opens its pond.
    await tapText('Lowest oxygen');
    expect(find.text('Pond 4 · 2.8 mg/L'), findsOneWidget);
    expect(find.textContaining('2.8, below 3'), findsOneWidget);
    await tester.tap(find.text('Pond 4 · 2.8 mg/L'));
    await settle(tester);
    expect(find.widgetWithText(AppBar, 'Pond 4'), findsOneWidget);
    await back(tester);
    await back(tester);

    // Registers, and what happened to one product.
    await go(tester, 'more');
    await tapKey(tester, 'register-feed');
    expect(find.widgetWithText(AppBar, 'Feed register'), findsOneWidget);
    expect(find.textContaining('Feed 1'), findsWidgets);
    await back(tester);
    await go(tester, 'tasks');
    await tester.tap(find.text('Late').first);
    await settle(tester);
    expect(find.widgetWithText(AppBar, 'Late'), findsOneWidget);
  });

  testWidgets('sign-in fits with Telugu text at a large font size', (
    tester,
  ) async {
    tester.platformDispatcher.textScaleFactorTestValue = 1.6;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    store.values['language'] = 'te';
    await open(tester);
    await type(tester, 'mobile', '9000000001');
    await tapKey(tester, 'send');
    await type(tester, 'code', '000000');
    await settle(tester);
    expect(find.text('సర్వర్ OTP_INVALID'), findsOneWidget);
    await tapKey(tester, 'change-number');
    expect(find.byKey(const Key('mobile')), findsOneWidget);
  });

  testWidgets('screens fit with Telugu text at a large font size', (
    tester,
  ) async {
    tester.platformDispatcher.textScaleFactorTestValue = 1.6;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    store.values['language'] = 'te';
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
    for (final screen in ['bell', 'profile']) {
      await tapKey(tester, screen);
      await scrollThrough();
      await back(tester);
    }
    await pond(tester, 'Pond 2');
    await scrollThrough();
    await tapKey(tester, 'daily-entry');
    expect(find.byKey(const Key('save')), findsOneWidget);
    await scrollThrough();
    await back(tester);
    for (final screen in [
      'sampling',
      'harvest',
      'expense',
      'price',
      'survival',
    ]) {
      await act(tester, screen);
      expect(find.byKey(const Key('save')), findsOneWidget, reason: screen);
      await scrollThrough();
      await back(tester);
    }
    for (final screen in ['treatment', 'issue', 'lab']) {
      await act(tester, screen);
      await scrollThrough();
      await back(tester);
    }
    for (final tab in ['నమోదులు', 'గత పంటలు', 'సారాంశం']) {
      await tap(tester, find.widgetWithText(Tab, tab));
      await scrollThrough();
    }
    await back(tester);
    await scrollThrough(); // The list may be scrolled past the top.
    await tapKey(tester, 'limits-Demo farm');
    await scrollThrough();
    await back(tester);
    for (final tab in ['tasks', 'alerts', 'more']) {
      await go(tester, tab);
      await scrollThrough();
    }
    await tapKey(tester, 'more-schedule');
    await scrollThrough();
    await back(tester);
    await tapKey(tester, 'more-visits');
    await tapKey(tester, 'plan-visits');
    await tapKey(tester, 'visit-pond-Pond 2');
    await scrollThrough();
    await type(tester, 'reason', 'తనిఖీ');
    await tapKey(tester, 'save');
    await scrollThrough();
    await tapKey(tester, 'write-visit-Pond 2');
    await scrollThrough();
    await back(tester);
    await back(tester);
    await go(tester, 'home');
    await scrollThrough();
    await tapKey(tester, 'stock');
    await scrollThrough();
    for (final screen in ['add-purchase', 'add-product']) {
      await tapKey(tester, screen);
      await scrollThrough();
      await back(tester);
    }
    await back(tester);
    await scrollThrough();
    await tapKey(tester, 'dealers');
    await tap(tester, find.byType(ListTile).first);
    await scrollThrough();
    await tapKey(tester, 'pay');
    await scrollThrough();
    await back(tester);
    await back(tester);
    await back(tester);
    await go(tester, 'ponds');
    await tester.tap(find.byKey(const Key('add-menu')));
    await settle(tester);
    await tap(tester, find.byType(PopupMenuItem<String>).first);
    await scrollThrough();
    expect(tester.takeException(), isNull);
  });
}

class FakeReminders implements Reminders {
  List<Reminder> current = [];

  @override
  Future<void> replace(List<Reminder> reminders) async => current = reminders;
}

/// Lets pending requests finish. pumpAndSettle would wait on the resend timer
/// and on spinners.
Future<void> settle(WidgetTester tester) async {
  for (var i = 0; i < 10; i++) {
    await tester.pump(const Duration(milliseconds: 100));
  }
}
