import 'package:flutter/foundation.dart';

/// Set with --dart-define=API_URL=https://host/api/v1.
/// The default reaches a development API on the computer from the Android emulator.
const _apiUrl = String.fromEnvironment(
  'API_URL',
  defaultValue: 'http://10.0.2.2:3100/api/v1',
);

String get apiUrl {
  if (kReleaseMode && !_apiUrl.startsWith('https://')) {
    throw StateError('A release build needs an https API_URL');
  }
  return _apiUrl;
}
