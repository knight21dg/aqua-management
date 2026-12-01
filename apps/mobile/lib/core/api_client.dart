import 'package:dio/dio.dart';

import 'store.dart';

/// The server answered with an error.
class ApiError implements Exception {
  const ApiError(this.status, this.code, this.messages);

  final int status;
  final String code;

  /// Language code to message, as sent by the server.
  final Map<String, String> messages;

  String? message(String language) => messages[language] ?? messages['en'];

  @override
  String toString() => 'ApiError($status, $code)';
}

/// The server could not be reached, or did not answer in time.
class NetworkError implements Exception {
  const NetworkError();
}

/// There is no usable session; the user must sign in again.
class SessionExpired implements Exception {
  const SessionExpired();
}

const _refreshKey = 'refresh_token';
const _tenantKey = 'tenant_id';

/// HTTP calls and tokens. The access token stays in memory; the refresh token is stored encrypted.
class ApiClient {
  ApiClient(this._dio, this._store);

  factory ApiClient.forUrl(String baseUrl, KeyValueStore store) => ApiClient(
    Dio(
      BaseOptions(
        baseUrl: baseUrl,
        connectTimeout: const Duration(seconds: 15),
        sendTimeout: const Duration(seconds: 15),
        receiveTimeout: const Duration(seconds: 15),
      ),
    ),
    store,
  );

  final Dio _dio;
  final KeyValueStore _store;
  String? _access;
  Future<void>? _refreshing;

  /// Changes on sign-in and sign-out, so a late refresh cannot restore an old session.
  int _generation = 0;

  Future<bool> hasSession() async => await _store.read(_refreshKey) != null;

  Future<String?> tenantId() => _store.read(_tenantKey);

  Future<void> startSession(String access, String refresh) async {
    _generation++;
    _access = access;
    await _store.delete(_tenantKey);
    await _store.write(_refreshKey, refresh);
  }

  Future<void> useTenant(String tenantId, String access) async {
    _access = access;
    await _store.write(_tenantKey, tenantId);
  }

  Future<void> endSession() async {
    _generation++;
    _access = null;
    await _store.delete(_refreshKey);
    await _store.delete(_tenantKey);
  }

  /// A call that needs no sign-in.
  Future<Map<String, dynamic>> open(String path, Object body) =>
      _send('POST', path, body: body);

  /// A signed-in call. Renews the access token once if the server rejects it.
  Future<Map<String, dynamic>> authed(
    String method,
    String path, {
    Object? body,
    Map<String, String>? headers,
  }) async {
    if (_access == null) await refresh();
    final used = _access;
    try {
      return await _send(
        method,
        path,
        body: body,
        headers: headers,
        token: used,
      );
    } on ApiError catch (error) {
      if (error.status != 401) rethrow;
    }
    // Another call may already have renewed it.
    if (_access == used) await refresh();
    try {
      return await _send(
        method,
        path,
        body: body,
        headers: headers,
        token: _access,
      );
    } on ApiError catch (error) {
      if (error.status != 401) rethrow;
      await endSession();
      throw const SessionExpired();
    }
  }

  /// Each refresh token works once, so concurrent callers share one request.
  Future<void> refresh() =>
      _refreshing ??= _refresh().whenComplete(() => _refreshing = null);

  Future<void> _refresh() async {
    final generation = _generation;
    final token = await _store.read(_refreshKey);
    if (token == null) throw const SessionExpired();
    final tenant = await _store.read(_tenantKey);
    final Map<String, dynamic> reply;
    try {
      reply = await _send(
        'POST',
        '/auth/refresh',
        body: {'refreshToken': token, 'tenantId': ?tenant},
      );
    } on ApiError catch (error) {
      // Only a rejected token ends the session. A server fault must not sign the user out.
      if (error.status != 401) rethrow;
      if (generation == _generation) await endSession();
      throw const SessionExpired();
    }
    if (generation != _generation) throw const SessionExpired();
    // Saved before anything else: the old token is now dead.
    await _store.write(_refreshKey, reply['refreshToken'] as String);
    _access = reply['accessToken'] as String;
    if (reply['tenantId'] == null) await _store.delete(_tenantKey);
  }

  Future<Map<String, dynamic>> _send(
    String method,
    String path, {
    Object? body,
    Map<String, String>? headers,
    String? token,
  }) async {
    try {
      final response = await _dio.request<Object?>(
        path,
        data: body,
        options: Options(
          method: method,
          headers: {
            ...?headers,
            if (token != null) 'authorization': 'Bearer $token',
          },
        ),
      );
      final data = response.data;
      return data is Map<String, dynamic> ? data : <String, dynamic>{};
    } on DioException catch (error) {
      final response = error.response;
      if (response == null) throw const NetworkError();
      final data = response.data;
      final map = data is Map ? data : const <Object?, Object?>{};
      final message = map['message'];
      throw ApiError(
        response.statusCode ?? 0,
        map['code'] is String ? map['code'] as String : 'INTERNAL',
        message is Map
            ? {for (final e in message.entries) '${e.key}': '${e.value}'}
            : const {},
      );
    }
  }
}
