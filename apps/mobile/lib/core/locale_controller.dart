import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'store.dart';

const _localeKey = 'language';
const supportedLanguages = {'te': 'తెలుగు', 'en': 'English', 'hi': 'हिन्दी'};

final localeProvider = NotifierProvider<LocaleController, Locale>(
  LocaleController.new,
);

/// Telugu is the default; the user's choice is remembered on this phone.
class LocaleController extends Notifier<Locale> {
  bool _chosen = false;

  @override
  Locale build() {
    Future.microtask(() async {
      final saved = await ref.read(storeProvider).read(_localeKey);
      if (!_chosen && supportedLanguages.containsKey(saved)) {
        state = Locale(saved!);
      }
    });
    return const Locale('te');
  }

  Future<void> select(String code) async {
    _chosen = true;
    state = Locale(code);
    await ref.read(storeProvider).write(_localeKey, code);
  }
}
