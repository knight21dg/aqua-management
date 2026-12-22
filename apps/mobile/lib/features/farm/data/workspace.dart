import 'dart:math';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:path/path.dart' as path;
import 'package:path_provider/path_provider.dart';

import '../../../core/local_db.dart';
import '../../../core/store.dart';
import '../../auth/data/session_controller.dart';
import '../../auth/domain/session_state.dart';
import 'auto_sync.dart';
import 'demo.dart';
import 'repository.dart';
import 'sync_engine.dart';

/// Opens the database of one user in one company. The same name always returns
/// the same data.
typedef DbOpener = Future<LocalDb> Function(String name);

const _dbKey = 'db_key';

final dbOpenerProvider = Provider<DbOpener>((ref) {
  final store = ref.watch(storeProvider);
  return (name) async {
    // A random key kept in the phone's secure storage; never derived from a PIN.
    var key = await store.read(_dbKey);
    if (key == null) {
      final random = Random.secure();
      key = [
        for (var i = 0; i < 32; i++)
          random.nextInt(256).toRadixString(16).padLeft(2, '0'),
      ].join();
      await store.write(_dbKey, key);
    }
    final folder = await getApplicationSupportDirectory();
    return LocalDb.open(path.join(folder.path, '$name.db'), key);
  };
});

/// What the farm screens work with. [sync] is null in demo mode.
class Workspace {
  const Workspace(this.repo, this.sync);

  final FarmRepository repo;
  final SyncEngine? sync;

  /// Sends changes when possible. Never blocks the screen.
  void save() => sync?.sync();
}

/// One workspace per signed-in company. Data stays on the phone after sign-out,
/// so entries that were never sent are not lost.
final workspaceProvider = FutureProvider<Workspace>((ref) async {
  final identity = ref.watch(
    sessionProvider.select(
      (state) => switch (state) {
        Ready(:final userId, :final company) => (
          userId,
          company.tenantId,
          company.role,
        ),
        DemoSession() => ('demo', 'demo', 'owner'),
        _ => null,
      },
    ),
  );
  if (identity == null) throw StateError('no session');
  final (userId, tenantId, role) = identity;

  if (tenantId == 'demo') {
    final repo = FarmRepository(LocalDb.memory());
    ref.onDispose(repo.db.close);
    loadDemoFarm(repo);
    return Workspace(repo, null);
  }

  if (![userId, tenantId].every(RegExp(r'^[\w-]+$').hasMatch)) {
    throw StateError('unexpected id');
  }
  final db = await ref.watch(dbOpenerProvider)('farm_${tenantId}_$userId');
  final repo = FarmRepository(db, owner: role == 'owner', userId: userId);
  final engine = SyncEngine(
    ref.watch(apiProvider),
    repo,
    onExpired: () => ref.read(sessionProvider.notifier).expired(),
  );
  final auto = AutoSync(engine, pending: () => db.pendingCount);
  ref.onDispose(() {
    auto.dispose();
    engine.stop();
  });
  engine.sync();
  return Workspace(repo, engine);
}, retry: (_, _) => null);
