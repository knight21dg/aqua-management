import 'dart:convert';
import 'dart:typed_data';

import 'package:aquaflow/core/api_client.dart';
import 'package:aquaflow/core/store.dart';
import 'package:dio/dio.dart';

/// Stands in for the API, with the rules the app depends on: rotating refresh
/// tokens, expiring access tokens and repeat-safe sign-up.
class FakeServer implements HttpClientAdapter {
  bool offline = false;

  /// The person's own name, as the server has it.
  String? name;
  int refreshFailure = 0;
  final calls = <String>[];
  final bodies = <String, Object?>{};
  final headers = <String, Map<String, dynamic>>{};

  final companies = <Map<String, Object?>>[];

  /// What a pull returns, in order; the cursor is the position in this list.
  final changes = <Map<String, Object?>>[];

  /// What the person may do; sent with every pull when set.
  Map<String, Object?>? access;

  /// Whom this person can send to a pond; sent with every pull when set.
  List<Map<String, Object?>>? visitors;

  final invites = <Map<String, Object?>>[];

  /// Whether the company has the shrimp farm pack on, and whether it is paused.
  bool farmPack = true;
  bool paused = false;

  void allow(List<String> permissions) =>
      access = {'permissions': permissions, 'key': permissions.join(' ')};

  /// Operations received, and the answer to give for a type (default applied).
  final ops = <Map<String, dynamic>>[];
  final answers = <String, String>{};

  void change(String entity, Map<String, Object?> data) =>
      changes.add({'entity': entity, 'data': data});

  void addPond(String name, double areaM2) {
    if (!changes.any((c) => c['entity'] == 'farm')) {
      change('farm', {'id': 'f1', 'name': 'Main farm', 'deleted': false});
    }
    final id = 'p${changes.length}';
    change('pond', {
      'id': id,
      'farmId': 'f1',
      'name': name,
      'areaM2': areaM2,
      'createdAt':
          '2026-01-01T00:00:${changes.length.toString().padLeft(2, '0')}Z',
      'deleted': false,
    });
  }

  String refreshToken = 'refresh-0';
  int _issued = 0;
  final _validAccess = <String>{};
  bool revoked = false;

  String _newAccess() {
    final token = 'access-${++_issued}';
    _validAccess.add(token);
    return token;
  }

  void expireAccessTokens() => _validAccess.clear();

  void addCompany(String name, {String role = 'owner'}) => companies.add({
    'tenantId': 'tenant-${companies.length + 1}',
    'name': name,
    'role': role,
  });

  int count(String call) => calls.where((c) => c == call).length;

  ApiClient client(KeyValueStore store) => ApiClient(
    Dio(BaseOptions(baseUrl: 'http://fake'))..httpClientAdapter = this,
    store,
  );

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    final call = '${options.method} ${options.path}';
    if (offline) {
      throw DioException.connectionError(
        requestOptions: options,
        reason: 'offline',
      );
    }
    calls.add(call);
    bodies[call] = options.data;
    headers[call] = Map.of(options.headers);
    final body = (options.data as Map?) ?? const {};
    final bearer = (options.headers['authorization'] as String?)
        ?.split(' ')
        .last;

    ResponseBody reply(int status, [Object? data]) => ResponseBody.fromString(
      data == null ? '' : jsonEncode(data),
      status,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
    ResponseBody fail(int status, String code) => reply(status, {
      'code': code,
      'message': {'en': 'Server says $code', 'te': 'సర్వర్ $code'},
      'fields': <String>[],
    });

    switch (call) {
      case 'POST /auth/otp/send':
        return reply(202, {'sent': true});
      case 'POST /auth/otp/verify':
        if (body['code'] != '123456') return fail(401, 'OTP_INVALID');
        revoked = false;
        return reply(200, {
          'accessToken': _newAccess(),
          'refreshToken': refreshToken,
          'user': {'id': 'u1', 'mobile': '+919000000001', 'name': name},
          'companies': companies,
          'invites': invites,
        });
      case 'POST /auth/refresh':
        // Let concurrent callers pile up.
        await Future<void>.delayed(const Duration(milliseconds: 10));
        if (refreshFailure != 0) return fail(refreshFailure, 'INTERNAL');
        if (revoked || body['refreshToken'] != refreshToken) {
          revoked = true;
          return fail(401, 'UNAUTHENTICATED');
        }
        refreshToken = 'refresh-${++_issued}';
        return reply(200, {
          'accessToken': _newAccess(),
          'refreshToken': refreshToken,
          'tenantId': body['tenantId'],
        });
    }

    if (revoked || !_validAccess.contains(bearer)) {
      return fail(401, 'UNAUTHENTICATED');
    }
    if (paused &&
        (options.path == '/company' || options.path.startsWith('/sync/'))) {
      return fail(403, 'COMPANY_SUSPENDED');
    }
    if (call == 'GET /company') {
      return reply(200, {
        'packs': [
          {'pack': 'farm_shrimp', 'on': farmPack},
        ],
      });
    }
    if (options.method == 'GET' && options.path.startsWith('/sync/pull')) {
      final cursor = int.parse(options.path.split('=').last);
      return reply(200, {
        'access': ?access,
        'visitors': ?visitors,
        'changes': changes.sublist(cursor),
        'cursor': changes.length,
        'more': false,
      });
    }
    switch (call) {
      case 'GET /me':
        return reply(200, {
          'user': {'id': 'u1', 'mobile': '+919000000001', 'name': name},
          'companies': companies,
          'invites': invites,
        });
      case 'POST /me/invites/i1/accept':
        invites.clear();
        companies.add({
          'tenantId': 'tenant-1',
          'name': 'Ravi Aqua',
          'role': 'worker',
        });
        return reply(200, {'tenantId': 'tenant-1'});
      case 'GET /members':
        return reply(200, {
          'members': [
            {
              'id': 'm1',
              'mobile': '+919000000001',
              'role': 'owner',
              'you': true,
              'scopes': [
                {'kind': 'company', 'targetId': null},
              ],
            },
          ],
          'invites': invites,
        });
      case 'POST /invites':
        invites.add({
          'id': 'i1',
          'mobile': '+91${body['mobile']}',
          'role': body['role'],
          'scopes': body['scopes'],
        });
        return reply(201, {'id': 'i1'});
      case 'POST /tenants':
        if (companies.isEmpty) {
          addCompany(body['companyName'] as String);
          farmPack = (body['businessTypes'] as List).contains('shrimp_farm');
          for (final (i, pond) in (body['ponds'] as List? ?? []).indexed) {
            addPond(
              'Pond ${i + 1}',
              ((pond as Map)['areaM2'] as num).toDouble(),
            );
          }
        }
        return reply(201, {
          'tenantId': 'tenant-1',
          'accessToken': _newAccess(),
        });
      case 'POST /auth/tenants/switch':
        if (!companies.any((c) => c['tenantId'] == body['tenantId'])) {
          return fail(403, 'FORBIDDEN');
        }
        return reply(200, {
          'tenantId': body['tenantId'],
          'accessToken': _newAccess(),
        });
      case 'POST /sync/push':
        final results = <Object>[];
        for (final op in (body['ops'] as List).cast<Map<String, dynamic>>()) {
          ops.add(op);
          final answer = answers[op['type']] ?? 'applied';
          results.add({
            'opId': op['opId'],
            'status': answer.split(':').first,
            if (answer.contains(':')) 'reason': answer.split(':').last,
          });
        }
        return reply(200, {'results': results});
      case 'PATCH /me':
        name = body['name'] as String;
        return reply(204);
      case 'POST /auth/logout':
      case 'POST /auth/logout-all':
        revoked = true;
        return reply(204);
    }
    return fail(404, 'NOT_FOUND');
  }

  @override
  void close({bool force = false}) {}
}
