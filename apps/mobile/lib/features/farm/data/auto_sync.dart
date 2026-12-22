import 'dart:async';

import 'package:flutter/widgets.dart';

import 'sync_engine.dart';

/// How often a waiting entry is tried again while the app is on screen.
const retryEvery = Duration(seconds: 30);

/// How often the phone looks for other people's entries when it has none to send.
const refreshEvery = Duration(minutes: 5);

/// Syncs without being asked: when the app comes back to the screen, while
/// entries wait to be sent, and now and then to fetch what others recorded.
/// It does nothing while the app is in the background.
class AutoSync {
  AutoSync(this._engine, {required int Function() pending}) {
    _lifecycle = AppLifecycleListener(
      onResume: () {
        _start();
        _run();
      },
      onHide: _stop,
    );
    _pending = pending;
    _start();
  }

  final SyncEngine _engine;
  late final int Function() _pending;
  late final AppLifecycleListener _lifecycle;
  Timer? _timer;
  var _idle = Duration.zero;

  void _start() {
    _timer ??= Timer.periodic(retryEvery, (_) {
      _idle += retryEvery;
      if (_pending() > 0 || _idle >= refreshEvery) _run();
    });
  }

  void _run() {
    _idle = Duration.zero;
    _engine.sync();
  }

  void _stop() {
    _timer?.cancel();
    _timer = null;
  }

  void dispose() {
    _stop();
    _lifecycle.dispose();
  }
}
