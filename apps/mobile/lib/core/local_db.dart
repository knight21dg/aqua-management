import 'dart:convert';

import 'package:sqlite3/sqlite3.dart';

/// A farm object as the server sends it: farm, pond, crop, record or money.
class Entity {
  const Entity(this.kind, this.data);

  final String kind;
  final Map<String, dynamic> data;

  String get id => data['id'] as String;
}

/// A change waiting to be sent, with what it did to the local copy.
class PendingOp {
  const PendingOp(
    this.opId,
    this.type,
    this.data,
    this.before,
    this.after, [
    this.reason,
  ]);

  final String opId;
  final String type;
  final Map<String, dynamic> data;

  /// Entities as they were. A null value means the entity did not exist.
  final List<(String, String, Map<String, dynamic>?)> before;
  final List<Entity> after;

  /// Why the server rejected it.
  final String? reason;
}

/// The phone's copy of the farm. Screens read only from here; the network layer
/// writes here (ADR-002).
class LocalDb {
  LocalDb(this._db) {
    _db.execute('''
      CREATE TABLE IF NOT EXISTS entity (
        kind TEXT NOT NULL, id TEXT NOT NULL, parent TEXT, type TEXT,
        local_date TEXT, status TEXT, sort TEXT, json TEXT NOT NULL,
        PRIMARY KEY (kind, id));
      CREATE INDEX IF NOT EXISTS entity_parent
        ON entity (kind, parent, type, local_date, sort);
      CREATE TABLE IF NOT EXISTS outbox (
        seq INTEGER PRIMARY KEY AUTOINCREMENT, op_id TEXT NOT NULL UNIQUE,
        type TEXT NOT NULL, data TEXT NOT NULL, changes TEXT NOT NULL,
        rejected TEXT);
      CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    ''');
    // Added with stock. Earlier files have no product entries to copy.
    final columns = _db.select('PRAGMA table_info(entity)');
    if (!columns.any((c) => c['name'] == 'product')) {
      _db.execute('ALTER TABLE entity ADD COLUMN product TEXT');
    }
    _db.execute(
      'CREATE INDEX IF NOT EXISTS entity_product ON entity (kind, product)',
    );
  }

  factory LocalDb.memory() => LocalDb(sqlite3.openInMemory());

  /// Opens an encrypted database file. [hexKey] is 64 hex characters.
  factory LocalDb.open(String path, String hexKey) {
    if (!RegExp(r'^[0-9a-f]{64}$').hasMatch(hexKey)) {
      throw ArgumentError('bad database key');
    }
    final db = sqlite3.open(path);
    try {
      // Refuse to run with a build that would silently store plain text.
      if (db.select('PRAGMA cipher').isEmpty) {
        throw StateError('This SQLite build cannot encrypt');
      }
      db.execute("PRAGMA key = \"x'$hexKey'\"");
      return LocalDb(db);
    } catch (_) {
      db.close();
      rethrow;
    }
  }

  final Database _db;

  void close() => _db.close();

  T transaction<T>(T Function() work) {
    _db.execute('BEGIN IMMEDIATE');
    try {
      final result = work();
      _db.execute('COMMIT');
      return result;
    } catch (_) {
      _db.execute('ROLLBACK');
      rethrow;
    }
  }

  void put(Entity e) {
    final d = e.data;
    _db.execute(
      'INSERT OR REPLACE INTO entity (kind, id, parent, type, local_date, '
      'status, sort, json, product) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        e.kind,
        e.id,
        d['cropId'] ?? d['pondId'] ?? d['farmId'],
        d['type'],
        d['localDate'] ?? d['startDate'],
        d['status'],
        d['occurredAt'] ?? d['createdAt'] ?? d['name'],
        jsonEncode(d),
        switch (d['data']) {
          final Map data when e.kind == 'record' => data['productId'],
          _ => null,
        },
      ],
    );
  }

  /// Drops everything received from the server, so that the next pull starts
  /// from the beginning. Entries still waiting to be sent are kept.
  void clearSynced() {
    _db.execute('DELETE FROM entity');
    setMeta('cursor', '0');
  }

  void delete(String kind, String id) =>
      _db.execute('DELETE FROM entity WHERE kind = ? AND id = ?', [kind, id]);

  Map<String, dynamic>? find(String kind, String id) =>
      _rows('WHERE kind = ? AND id = ?', [kind, id]).firstOrNull;

  /// Counted records that bring in or use stock, oldest first.
  List<Map<String, dynamic>> stockRecords() => _rows(
    "WHERE kind = 'record' AND product IS NOT NULL AND status = 'active' "
    'ORDER BY local_date, sort, id',
    const [],
  );

  /// Oldest first, or newest first with [newest].
  List<Map<String, dynamic>> list(
    String kind, {
    String? parent,
    String? type,
    String? date,
    String? status,
    bool newest = false,
    int? limit,
  }) {
    final where = ['kind = ?'];
    final args = <Object?>[kind];
    void filter(String column, String? value) {
      if (value == null) return;
      where.add('$column = ?');
      args.add(value);
    }

    filter('parent', parent);
    filter('type', type);
    filter('local_date', date);
    filter('status', status);
    final order = newest ? 'DESC' : 'ASC';
    return _rows(
      'WHERE ${where.join(' AND ')} ORDER BY local_date $order, sort $order, id $order'
      '${limit == null ? '' : ' LIMIT $limit'}',
      args,
    );
  }

  List<Map<String, dynamic>> _rows(String clause, List<Object?> args) => [
    for (final row in _db.select('SELECT json FROM entity $clause', args))
      jsonDecode(row['json'] as String) as Map<String, dynamic>,
  ];

  void enqueue(PendingOp op) => _db.execute(
    'INSERT INTO outbox (op_id, type, data, changes) VALUES (?, ?, ?, ?)',
    [
      op.opId,
      op.type,
      jsonEncode(op.data),
      jsonEncode({
        'before': [
          for (final (kind, id, data) in op.before) [kind, id, data],
        ],
        'after': [
          for (final e in op.after) [e.kind, e.data],
        ],
      }),
    ],
  );

  /// In the order the user made them.
  List<PendingOp> pending({int? limit}) => _ops(
    'WHERE rejected IS NULL ORDER BY seq${limit == null ? '' : ' LIMIT $limit'}',
  );

  List<PendingOp> rejected() => _ops('WHERE rejected IS NOT NULL ORDER BY seq');

  int get pendingCount =>
      _db
              .select('SELECT count(*) AS n FROM outbox WHERE rejected IS NULL')
              .first['n']
          as int;

  List<PendingOp> _ops(String clause) =>
      _db.select('SELECT * FROM outbox $clause').map((row) {
        final changes =
            jsonDecode(row['changes'] as String) as Map<String, dynamic>;
        return PendingOp(
          row['op_id'] as String,
          row['type'] as String,
          jsonDecode(row['data'] as String) as Map<String, dynamic>,
          [
            for (final c in changes['before'] as List)
              (
                (c as List)[0] as String,
                c[1] as String,
                c[2] as Map<String, dynamic>?,
              ),
          ],
          [
            for (final c in changes['after'] as List)
              Entity((c as List)[0] as String, c[1] as Map<String, dynamic>),
          ],
          row['rejected'] as String?,
        );
      }).toList();

  void removeOp(String opId) =>
      _db.execute('DELETE FROM outbox WHERE op_id = ?', [opId]);

  void rejectOp(String opId, String reason) => _db.execute(
    'UPDATE outbox SET rejected = ? WHERE op_id = ?',
    [reason, opId],
  );

  String? meta(String key) =>
      _db.select('SELECT value FROM meta WHERE key = ?', [
            key,
          ]).firstOrNull?['value']
          as String?;

  void setMeta(String key, String value) =>
      _db.execute('INSERT OR REPLACE INTO meta VALUES (?, ?)', [key, value]);
}
