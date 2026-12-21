import 'package:aquaflow/core/api_client.dart';
import 'package:aquaflow/core/store.dart';
import 'package:aquaflow/features/auth/data/session_controller.dart';
import 'package:aquaflow/features/auth/domain/session_state.dart';
import 'package:aquaflow/features/onboarding/domain/area.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fake_server.dart';

void main() {
  late FakeServer server;
  late MemoryStore store;

  setUp(() {
    server = FakeServer();
    store = MemoryStore();
  });

  /// A fresh app start against the same phone storage.
  Future<ProviderContainer> start() async {
    final container = ProviderContainer(
      overrides: [
        storeProvider.overrideWithValue(store),
        apiProvider.overrideWithValue(server.client(store)),
      ],
    );
    addTearDown(container.dispose);
    container.listen(sessionProvider, (_, _) {});
    await Future<void>.delayed(const Duration(milliseconds: 60));
    return container;
  }

  Future<ProviderContainer> signedIn() async {
    server.addCompany('Ravi Aqua');
    final app = await start();
    await app.read(sessionProvider.notifier).verify('9000000001', '123456');
    return app;
  }

  test('starts signed out', () async {
    final app = await start();
    expect(app.read(sessionProvider), isA<SignedOut>());
  });

  test('a new user is sent to company set-up', () async {
    final app = await start();
    await app.read(sessionProvider.notifier).verify('9000000001', '123456');
    expect(app.read(sessionProvider), isA<NeedsCompany>());
  });

  test('a wrong code is reported and nothing is saved', () async {
    final app = await start();
    await expectLater(
      app.read(sessionProvider.notifier).verify('9000000001', '000000'),
      throwsA(isA<ApiError>().having((e) => e.code, 'code', 'OTP_INVALID')),
    );
    expect(store.values.containsKey('refresh_token'), isFalse);
  });

  test('several companies ask the user to choose, then remember', () async {
    server.addCompany('First');
    server.addCompany('Second');
    final app = await start();
    await app.read(sessionProvider.notifier).verify('9000000001', '123456');
    final choose = app.read(sessionProvider) as ChooseCompany;
    await app
        .read(sessionProvider.notifier)
        .selectCompany(choose.companies[1], choose.companies);
    expect((app.read(sessionProvider) as Ready).company.name, 'Second');

    final restarted = await start();
    expect((restarted.read(sessionProvider) as Ready).company.name, 'Second');
  });

  test('without network the app opens signed in', () async {
    await signedIn();
    server.offline = true;
    final app = await start();
    final ready = app.read(sessionProvider) as Ready;
    expect(ready.offline, isTrue);
    expect((ready.userId, ready.company.name), ('u1', 'Ravi Aqua'));
    expect(store.values.containsKey('refresh_token'), isTrue);
  });

  /// What the next start without network shows.
  Future<SessionState> offlineStart() async {
    server.offline = true;
    final app = await start();
    return app.read(sessionProvider);
  }

  test('removed from the only company, nothing saved opens it', () async {
    await signedIn();
    server.companies.clear();
    final app = await start();
    expect(app.read(sessionProvider), isA<NeedsCompany>());
    expect(await offlineStart(), isA<LoadFailed>());
  });

  test(
    'removed from the open company, the others do not bring it back',
    () async {
      server.addCompany('First');
      server.addCompany('Second');
      server.addCompany('Third');
      final app = await start();
      await app.read(sessionProvider.notifier).verify('9000000001', '123456');
      final choose = app.read(sessionProvider) as ChooseCompany;
      await app
          .read(sessionProvider.notifier)
          .selectCompany(choose.companies.first, choose.companies);
      server.companies.removeAt(0);
      final again = await start();
      expect(again.read(sessionProvider), isA<ChooseCompany>());
      expect(await offlineStart(), isA<LoadFailed>());
    },
  );

  test('a refused company is not opened from what was saved', () async {
    final app = await signedIn();
    final ready = app.read(sessionProvider) as Ready;
    server.companies.clear();
    await app
        .read(sessionProvider.notifier)
        .selectCompany(ready.company, ready.companies);
    expect(app.read(sessionProvider), isA<LoadFailed>());
    expect(store.values.containsKey('home_cache'), isFalse);
  });

  test('a server fault does not sign the user out', () async {
    await signedIn();
    server.refreshFailure = 503;
    final app = await start();
    expect((app.read(sessionProvider) as Ready).offline, isTrue);
    expect(store.values.containsKey('refresh_token'), isTrue);
  });

  test('a rejected session signs out and forgets the saved session', () async {
    await signedIn();
    server.revoked = true;
    final app = await start();
    expect(app.read(sessionProvider), isA<SignedOut>());
    expect(store.values.containsKey('refresh_token'), isFalse);
    expect(store.values.containsKey('home_cache'), isFalse);
  });

  test('concurrent calls renew the token only once', () async {
    await signedIn();
    final api = server.client(store);
    server.calls.clear();
    await Future.wait([for (var i = 0; i < 5; i++) api.authed('GET', '/me')]);
    expect(server.count('POST /auth/refresh'), 1);
    expect(server.revoked, isFalse);

    // The same when the access token expires under several calls at once.
    server.expireAccessTokens();
    server.calls.clear();
    await Future.wait([for (var i = 0; i < 5; i++) api.authed('GET', '/me')]);
    expect(server.count('POST /auth/refresh'), 1);
    expect(server.revoked, isFalse);
    expect(store.values['refresh_token'], server.refreshToken);
  });

  test('sign-out works without network', () async {
    final app = await signedIn();
    server.offline = true;
    await app.read(sessionProvider.notifier).logout();
    expect(app.read(sessionProvider), isA<SignedOut>());
    expect(store.values.containsKey('refresh_token'), isFalse);
    expect(store.values.containsKey('home_cache'), isFalse);
  });

  test('a refresh that finishes after sign-out saves nothing', () async {
    await signedIn();
    final api = server.client(store);
    final pending = api.refresh();
    await Future<void>.delayed(const Duration(milliseconds: 1));
    await api.endSession();
    await expectLater(pending, throwsA(isA<SessionExpired>()));
    expect(store.values.containsKey('refresh_token'), isFalse);
  });

  test('pond sizes convert to square metres', () {
    expect(parseArea('1', AreaUnit.acre), 4046.86);
    expect(parseArea('2,5', AreaUnit.cent), 101.17);
    expect(parseArea('1 acre', AreaUnit.acre), 4046.86);
    expect(parseArea('50 cents', AreaUnit.acre), isNull);
    expect(parseArea('500', AreaUnit.squareMetre), 500);
    for (final bad in ['', 'abc', '0', '-1', 'NaN', 'Infinity', '300']) {
      expect(parseArea(bad, AreaUnit.acre), isNull, reason: bad);
    }
  });
}
