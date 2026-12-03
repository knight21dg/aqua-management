import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:timezone/timezone.dart' as tz;

class Reminder {
  const Reminder(this.when, this.title, this.body);

  final DateTime when;
  final String title;
  final String body;
}

/// Notifications set on the phone, so they work with no network.
abstract class Reminders {
  /// Replaces every reminder set earlier.
  Future<void> replace(List<Reminder> reminders);
}

class PhoneReminders implements Reminders {
  final _plugin = FlutterLocalNotificationsPlugin();
  Future<void>? _ready;
  bool _asked = false;

  /// One change at a time, so an older list cannot overtake a newer one.
  Future<void> _last = Future.value();

  @override
  Future<void> replace(List<Reminder> reminders) =>
      _last = _last.then((_) => _replace(reminders)).catchError((Object _) {
        // A phone that refuses notifications must not break the app. The home
        // screen still shows what is missing.
      });

  Future<void> _replace(List<Reminder> reminders) async {
    await (_ready ??= _plugin.initialize(
      settings: const InitializationSettings(
        android: AndroidInitializationSettings('@drawable/ic_stat_aqua'),
      ),
    ));
    await _plugin.cancelAll();
    if (reminders.isEmpty) return;
    if (!_asked) {
      _asked = true;
      await _plugin
          .resolvePlatformSpecificImplementation<
            AndroidFlutterLocalNotificationsPlugin
          >()
          ?.requestNotificationsPermission();
    }
    for (final (id, reminder) in reminders.indexed) {
      if (!reminder.when.isAfter(DateTime.now())) continue;
      await _plugin.zonedSchedule(
        id: id,
        title: reminder.title,
        body: reminder.body,
        // The moment itself, so the phone's time zone name is not needed.
        scheduledDate: tz.TZDateTime.from(reminder.when.toUtc(), tz.UTC),
        notificationDetails: const NotificationDetails(
          android: AndroidNotificationDetails(
            'daily-entry',
            'Daily entry',
            importance: Importance.high,
            priority: Priority.high,
          ),
        ),
        // May arrive a few minutes late, and needs no exact-alarm permission.
        androidScheduleMode: AndroidScheduleMode.inexactAllowWhileIdle,
      );
    }
  }
}

final remindersProvider = Provider<Reminders>((ref) => PhoneReminders());
