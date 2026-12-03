import 'package:aquaflow/core/splash.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  const next = Text('next screen');

  testWidgets('the splash plays, then gives way', (tester) async {
    await tester.pumpWidget(const MaterialApp(home: SplashGate(child: next)));
    await tester.pump(const Duration(seconds: 1));
    expect(find.byKey(const Key('splash')), findsOneWidget);
    expect(find.text('next screen'), findsNothing);

    await tester.pumpAndSettle();
    expect(find.byKey(const Key('splash')), findsNothing);
    expect(find.text('next screen'), findsOneWidget);
  });

  testWidgets('one long pause does not skip the animation', (tester) async {
    await tester.pumpWidget(const MaterialApp(home: SplashGate(child: next)));
    await tester.pump();
    await tester.pump(const Duration(seconds: 5));
    expect(find.byKey(const Key('splash')), findsOneWidget);
    await tester.pumpAndSettle();
    expect(find.text('next screen'), findsOneWidget);
  });

  testWidgets('a tap skips the splash', (tester) async {
    await tester.pumpWidget(const MaterialApp(home: SplashGate(child: next)));
    await tester.tap(find.byKey(const Key('splash')));
    await tester.pumpAndSettle();
    expect(find.text('next screen'), findsOneWidget);
  });

  testWidgets('a phone with animations removed goes straight in', (
    tester,
  ) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: MediaQuery(
          data: MediaQueryData(disableAnimations: true),
          child: SplashGate(child: next),
        ),
      ),
    );
    expect(find.text('next screen'), findsOneWidget);
    expect(find.byKey(const Key('splash')), findsNothing);
  });
}
