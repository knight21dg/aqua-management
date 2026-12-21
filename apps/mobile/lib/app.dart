import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core/locale_controller.dart';
import 'core/splash.dart';
import 'core/theme.dart';
import 'core/widgets.dart';
import 'features/auth/data/session_controller.dart';
import 'features/auth/domain/session_state.dart';
import 'features/auth/ui/company_screen.dart';
import 'features/auth/ui/login_screen.dart';
import 'features/farm/ui/home_screen.dart';
import 'features/onboarding/ui/signup_screen.dart';
import 'l10n/app_localizations.dart';

final _navigator = GlobalKey<NavigatorState>();

class AquaFlowApp extends ConsumerWidget {
  const AquaFlowApp({super.key, this.splash = false});

  /// Plays the logo animation first. The session loads behind it.
  final bool splash;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    // Signing out, or being signed out, closes every screen opened on top.
    ref.listen(sessionProvider.select((s) => s.runtimeType), (_, _) {
      _navigator.currentState?.popUntil((route) => route.isFirst);
    });
    return MaterialApp(
      navigatorKey: _navigator,
      debugShowCheckedModeBanner: false,
      onGenerateTitle: (context) => AppLocalizations.of(context).appTitle,
      locale: ref.watch(localeProvider),
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      theme: aquaTheme(),
      home: splash
          ? const SplashGate(child: _SessionGate())
          : const _SessionGate(),
    );
  }
}

/// Shows the screen that matches the session.
class _SessionGate extends ConsumerWidget {
  const _SessionGate();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return switch (ref.watch(sessionProvider)) {
      SessionLoading() => const Scaffold(
        body: Center(
          child: Padding(
            padding: EdgeInsets.all(32),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                BrandLogo(),
                SizedBox(height: 24),
                CircularProgressIndicator(),
              ],
            ),
          ),
        ),
      ),
      SignedOut() => const LoginScreen(),
      NeedsCompany(:final invites) => SignupScreen(invites: invites),
      ChooseCompany(:final companies, :final invites) => CompanyScreen(
        companies: companies,
        invites: invites,
      ),
      // The key gives each company and the demo its own screens.
      Ready(:final company) => HomeScreen(
        key: ValueKey(company.tenantId),
        title: company.name,
      ),
      DemoSession() => HomeScreen(
        key: const ValueKey('demo'),
        title: AppLocalizations.of(context).demoMode,
      ),
      LoadFailed() => const _RetryScreen(),
    };
  }
}

class _RetryScreen extends ConsumerWidget {
  const _RetryScreen();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final text = AppLocalizations.of(context);
    final controller = ref.read(sessionProvider.notifier);
    return Scaffold(
      appBar: AppBar(title: Text(text.appTitle)),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(text.couldNotLoad, textAlign: TextAlign.center),
              const SizedBox(height: 16),
              FilledButton(onPressed: controller.load, child: Text(text.retry)),
              TextButton(
                onPressed: controller.logout,
                child: Text(text.signOut),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
