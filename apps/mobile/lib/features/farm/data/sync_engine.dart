import 'dart:convert';

import 'package:flutter/foundation.dart';

import '../../../core/api_client.dart';
import '../../../core/local_db.dart';
import 'repository.dart';

enum SyncState { idle, syncing, offline, failed, noAccess, paused }

/// Keeps one request small enough for the server, even with long Telugu notes.
const _batch = 40;

/// Sends queued operations, then fetches what changed (see the offline sync
/// design). Safe to call at any time and from anywhere.
class SyncEngine {
  SyncEngine(this._api, this._repo, {required this.onExpired});

  final ApiClient _api;
  final FarmRepository _repo;
  final void Function() onExpired;

  final state = ValueNotifier(SyncState.idle);
  Future<void>? _running;
  bool _again = false;
  bool _stopped = false;

  LocalDb get _db => _repo.db;

  /// Completes when everything queued so far has been tried.
  Future<void> sync() {
    if (_running != null) {
      _again = true;
      return _running!;
    }
    return _running = _loop().whenComplete(() => _running = null);
  }

  void stop() => _stopped = true;

  Future<void> _loop() async {
    do {
      _again = false;
      if (!await _once()) return;
    } while (_again);
  }

  Future<bool> _once() async {
    if (_stopped) return false;
    state.value = SyncState.syncing;
    try {
      await _company();
      await _push();
      await _pull();
      if (!_stopped) state.value = SyncState.idle;
      return true;
    } on NetworkError {
      return _fail(SyncState.offline);
    } on ApiError catch (error) {
      // A paused company keeps what is on the phone, and unsent entries wait.
      if (error.code == 'COMPANY_SUSPENDED') return _fail(SyncState.paused);
      if (error.status == 403 && !_stopped) {
        // Removed from the company: nothing received from it stays readable.
        _db.transaction(_db.clearSynced);
        _repo.changed();
      }
      return _fail(error.status == 403 ? SyncState.noAccess : SyncState.failed);
    } on SessionExpired {
      if (!_stopped) onExpired();
      return _fail(SyncState.idle);
    }
  }

  bool _fail(SyncState value) {
    if (!_stopped) state.value = value;
    return false;
  }

  /// Which kinds of work the company has switched on.
  Future<void> _company() async {
    final reply = await _api.authed('GET', '/company');
    final on = (reply['packs'] as List).any(
      (p) => (p as Map)['pack'] == 'farm_shrimp' && p['on'] == true,
    );
    final value = on ? 'on' : 'off';
    if (_stopped || _db.meta('farm_pack') == value) return;
    _db.setMeta('farm_pack', value);
    _repo.changed();
  }

  Future<void> _push() async {
    while (!_stopped) {
      final ops = _db.pending(limit: _batch);
      if (ops.isEmpty) return;
      final reply = await _api.authed(
        'POST',
        '/sync/push',
        body: {
          'ops': [
            for (final op in ops)
              {'opId': op.opId, 'type': op.type, 'data': op.data},
          ],
        },
      );
      if (_stopped) return;
      final results = {
        for (final r in reply['results'] as List)
          (r as Map)['opId'] as String: r,
      };
      var answered = 0;
      _db.transaction(() {
        // Newest first, so that undoing restores the oldest state last.
        for (final op in ops.reversed) {
          final result = results[op.opId];
          if (result == null) continue;
          answered++;
          if (result['status'] == 'applied') {
            _db.removeOp(op.opId);
            continue;
          }
          _undo(op);
          if (result['status'] == 'rejected') {
            _db.rejectOp(op.opId, result['reason'] as String? ?? 'invalid');
          } else {
            // Held for review: the server has it, and the pull brings it back.
            _db.removeOp(op.opId);
          }
        }
        // Later changes still waiting must stay visible.
        _replayPending();
      });
      _repo.changed();
      if (answered == 0) throw const ApiError(500, 'NO_RESULTS', {});
    }
  }

  void _undo(PendingOp op) {
    for (final (kind, id, data) in op.before) {
      data == null ? _db.delete(kind, id) : _db.put(Entity(kind, data));
    }
  }

  void _replayPending() {
    for (final op in _db.pending()) {
      op.after.forEach(_db.put);
    }
  }

  Future<void> _pull() async {
    var more = true;
    while (more && !_stopped) {
      final cursor = _db.meta('cursor') ?? '0';
      final reply = await _api.authed('GET', '/sync/pull?cursor=$cursor');
      if (_stopped) return;
      final changes = reply['changes'] as List;
      final access = reply['access'] as Map<String, dynamic>?;
      final known = _db.meta('access');
      if (access != null &&
          known != null &&
          (jsonDecode(known) as Map)['key'] != access['key']) {
        // The role or the places changed. Start again, so that the phone drops
        // what it may no longer hold and receives what it newly may (G-24).
        _db.transaction(() {
          _db.clearSynced();
          _db.setMeta('access', jsonEncode(access));
        });
        _repo.changed();
        more = true;
        continue;
      }
      _db.transaction(() {
        if (access != null) _db.setMeta('access', jsonEncode(access));
        for (final c in changes) {
          final change = c as Map<String, dynamic>;
          _db.put(
            Entity(
              change['entity'] as String,
              change['data'] as Map<String, dynamic>,
            ),
          );
        }
        if (reply['visitors'] case final List visitors) {
          _db.setMeta('visitors', jsonEncode(visitors));
        }
        _replayPending();
        _db.setMeta('cursor', '${reply['cursor']}');
      });
      more = reply['more'] == true;
      if (changes.isNotEmpty) _repo.changed();
    }
  }
}
