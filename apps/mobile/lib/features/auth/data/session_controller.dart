import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../core/api_client.dart';
import '../../../core/config.dart';
import '../../../core/store.dart';
import '../domain/session_state.dart';

final apiProvider = Provider<ApiClient>(
  (ref) => ApiClient.forUrl(apiUrl, ref.watch(storeProvider)),
);

final sessionProvider = NotifierProvider<SessionController, SessionState>(
  SessionController.new,
);

const _deviceKey = 'device_id';
const _cacheKey = 'home_cache';

class SessionController extends Notifier<SessionState> {
  ApiClient get _api => ref.read(apiProvider);
  KeyValueStore get _store => ref.read(storeProvider);

  /// Raised on sign-out, so that work still in flight cannot restore the old screen.
  int _epoch = 0;
  String? _lastUserId;

  @override
  SessionState build() {
    Future.microtask(load);
    return const SessionLoading();
  }

  /// Restores the session on start, and retries after a failure.
  Future<void> load() async {
    final epoch = _epoch;
    try {
      if (!await _api.hasSession()) {
        state = const SignedOut();
        return;
      }
      final me = await _api.authed('GET', '/me');
      if (epoch != _epoch) return;
      await _route(_userId(me), _companies(me), _invites(me));
    } on SessionExpired {
      await _signedOut();
    } on NetworkError {
      await _showSaved();
    } on ApiError {
      await _showSaved();
    }
  }

  /// Throws [ApiError] or [NetworkError] for the screen to show.
  Future<void> sendCode(String mobile) =>
      _api.open('/auth/otp/send', {'mobile': mobile});

  /// Throws if the code is refused; any later failure shows the retry screen.
  Future<void> verify(String mobile, String code) async {
    final reply = await _api.open('/auth/otp/verify', {
      'mobile': mobile,
      'code': code,
      'deviceId': await _deviceId(),
    });
    // A previous user's saved farms must never be shown to this one.
    await _store.delete(_cacheKey);
    await _api.startSession(
      reply['accessToken'] as String,
      reply['refreshToken'] as String,
    );
    await _afterSignIn(
      () => _route(_userId(reply), _companies(reply), _invites(reply)),
    );
  }

  /// [key] stays the same across retries, so only one company is created.
  Future<void> createCompany(Map<String, Object?> body, String key) async {
    try {
      final reply = await _api.authed(
        'POST',
        '/tenants',
        body: body,
        headers: {'idempotency-key': key},
      );
      await _api.useTenant(
        reply['tenantId'] as String,
        reply['accessToken'] as String,
      );
    } on SessionExpired {
      await _signedOut();
      return;
    }
    await load();
  }

  /// Joins the company that sent the invitation and opens it. Throws for the
  /// screen to show.
  Future<void> acceptInvite(String id) async {
    try {
      final reply = await _api.authed('POST', '/me/invites/$id/accept');
      final tenantId = reply['tenantId'] as String;
      final switched = await _api.authed(
        'POST',
        '/auth/tenants/switch',
        body: {'tenantId': tenantId},
      );
      await _api.useTenant(tenantId, switched['accessToken'] as String);
    } on SessionExpired {
      await _signedOut();
      return;
    }
    await load();
  }

  Future<void> selectCompany(Company company, List<Company> all) async {
    final userId = _lastUserId;
    if (userId == null) return load();
    await _afterSignIn(() => _open(userId, company, all));
  }

  void startDemo() => state = const DemoSession();

  /// The server no longer accepts this session. Farm data stays on the phone.
  Future<void> expired() => _signedOut();

  Future<void> logout() async {
    if (state is DemoSession) {
      state = const SessionLoading();
      return load();
    }
    try {
      await _api.authed('POST', '/auth/logout');
    } on Exception {
      // Signing out on the phone must work without network.
    }
    await _signedOut();
  }

  Future<void> _signedOut() async {
    _epoch++;
    await _api.endSession();
    await _store.delete(_cacheKey);
    state = const SignedOut();
  }

  Future<void> _afterSignIn(Future<void> Function() step) async {
    try {
      await step();
    } on SessionExpired {
      await _signedOut();
    } on NetworkError {
      await _showSaved();
    } on ApiError {
      await _showSaved();
    }
  }

  Future<void> _route(
    String userId,
    List<Company> companies, [
    List<Invite> invites = const [],
  ]) async {
    _lastUserId = userId;
    // Before anything that can fail, so a removal holds without network too.
    await _forgetUnless((id) => companies.any((c) => c.tenantId == id));
    if (companies.isEmpty) {
      state = NeedsCompany(invites);
      return;
    }
    final saved = await _api.tenantId();
    final current = companies.where((c) => c.tenantId == saved).firstOrNull;
    if (current != null) return _open(userId, current, companies);
    if (companies.length == 1 && invites.isEmpty) {
      return _open(userId, companies.single, companies);
    }
    state = ChooseCompany(companies, invites);
  }

  Future<void> _open(String userId, Company company, List<Company> all) async {
    final epoch = _epoch;
    final Map<String, dynamic> switched;
    try {
      switched = await _api.authed(
        'POST',
        '/auth/tenants/switch',
        body: {'tenantId': company.tenantId},
      );
    } on ApiError catch (error) {
      if (error.status == 403) {
        await _forgetUnless((id) => id != company.tenantId);
      }
      rethrow;
    }
    if (epoch != _epoch) return;
    await _api.useTenant(company.tenantId, switched['accessToken'] as String);
    await _store.write(
      _cacheKey,
      jsonEncode({
        'userId': userId,
        'company': company.toJson(),
        'companies': [for (final c in all) c.toJson()],
      }),
    );
    if (epoch != _epoch) return _store.delete(_cacheKey);
    state = Ready(userId: userId, company: company, companies: all);
  }

  /// Drops the saved screen if the person no longer belongs to its company.
  Future<void> _forgetUnless(bool Function(String tenantId) belongs) async {
    final raw = await _store.read(_cacheKey);
    if (raw == null) return;
    final company = (jsonDecode(raw) as Map)['company'] as Map;
    if (!belongs(company['tenantId'] as String)) await _store.delete(_cacheKey);
  }

  /// Opens with what was saved at the last successful sign-in or start.
  Future<void> _showSaved() async {
    final epoch = _epoch;
    final raw = await _store.read(_cacheKey);
    if (epoch != _epoch) return;
    if (raw == null) {
      state = const LoadFailed();
      return;
    }
    final saved = jsonDecode(raw) as Map<String, dynamic>;
    state = Ready(
      userId: saved['userId'] as String,
      company: Company.fromJson(saved['company'] as Map<String, dynamic>),
      companies: _companies(saved),
      offline: true,
    );
  }

  Future<String> _deviceId() async {
    final existing = await _store.read(_deviceKey);
    if (existing != null) return existing;
    final id = const Uuid().v4();
    await _store.write(_deviceKey, id);
    return id;
  }

  static List<Company> _companies(Map<String, dynamic> json) => [
    for (final c in json['companies'] as List)
      Company.fromJson(c as Map<String, dynamic>),
  ];

  static List<Invite> _invites(Map<String, dynamic> json) => [
    for (final i in json['invites'] as List? ?? const [])
      Invite.fromJson(i as Map<String, dynamic>),
  ];

  static String _userId(Map<String, dynamic> json) =>
      (json['user'] as Map)['id'] as String;
}
