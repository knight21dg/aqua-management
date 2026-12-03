import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';

const splashTime = Duration(milliseconds: 2400);
const _longestStep = Duration(milliseconds: 50);
const _patience = Duration(seconds: 8);

const _leaf = Color(0xFF8DC54C);
const _green = Color(0xFF318A28);
const _teal = Color(0xFF038076);
const _deep = Color(0xFF00402F);

/// The mark the phone shows while starting comes alive: it swims up, the name
/// appears under it and water rises. Then [child] fades in. A tap skips it, and
/// phones set to remove animations never see it.
class SplashGate extends StatefulWidget {
  const SplashGate({super.key, required this.child});

  final Widget child;

  @override
  State<SplashGate> createState() => _SplashGateState();
}

class _SplashGateState extends State<SplashGate>
    with SingleTickerProviderStateMixin {
  /// How far the animation has played, from 0 to 1.
  final _time = ValueNotifier<double>(0);
  late final Ticker _ticker;
  Duration _last = Duration.zero;
  Duration _played = Duration.zero;
  bool _done = false;

  /// A starting phone drops frames, and can hold its own start screen while the
  /// first ones are drawn. Each frame therefore moves the animation by a small
  /// step at most, so that none of it passes unseen.
  void _tick(Duration elapsed) {
    final step = elapsed - _last;
    _last = elapsed;
    _played += step > _longestStep ? _longestStep : step;
    _time.value = (_played.inMicroseconds / splashTime.inMicroseconds).clamp(
      0.0,
      1.0,
    );
    // A very slow phone is not made to wait for it.
    if (_played >= splashTime || elapsed >= _patience) _finish();
  }

  void _finish() {
    if (!mounted || _done) return;
    _ticker.stop();
    setState(() => _done = true);
  }

  @override
  void initState() {
    super.initState();
    _ticker = createTicker(_tick);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_done) return;
    if (MediaQuery.disableAnimationsOf(context)) {
      _done = true;
      _ticker.stop();
    } else if (!_ticker.isActive) {
      _ticker.start();
    }
  }

  @override
  void dispose() {
    _ticker.dispose();
    _time.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedSwitcher(
    duration: const Duration(milliseconds: 400),
    child: _done
        ? widget.child
        : GestureDetector(
            key: const Key('splash'),
            behavior: HitTestBehavior.opaque,
            onTap: _finish,
            child: _Splash(_time),
          ),
  );
}

class _Splash extends StatelessWidget {
  const _Splash(this.time);

  final ValueListenable<double> time;

  /// How far the part of the animation between [from] and [to] has gone.
  double _part(double from, double to, [Curve curve = Curves.easeOutCubic]) =>
      curve.transform(((time.value - from) / (to - from)).clamp(0.0, 1.0));

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: Colors.white,
    body: AnimatedBuilder(
      animation: time,
      builder: (context, _) {
        final lift = _part(0.12, 0.45);
        final name = _part(0.35, 0.65);
        // One breath of growth as it starts to move.
        final swell = math.sin(_part(0, 0.4, Curves.linear) * math.pi);
        // A few small tail beats that die away.
        final swim =
            math.sin(time.value * math.pi * 7) * 0.07 * (1 - _part(0.2, 0.9));
        return Stack(
          fit: StackFit.expand,
          children: [
            CustomPaint(painter: _Water(time.value, _part(0.05, 0.6))),
            Center(
              child: Transform.translate(
                offset: Offset(0, -70 * lift),
                child: Transform.rotate(
                  angle: swim,
                  child: Transform.scale(
                    scale: 1 + 0.08 * swell,
                    child: Image.asset(
                      'assets/brand/mark_large.png',
                      width: 160,
                      semanticLabel: 'AquaFlow',
                    ),
                  ),
                ),
              ),
            ),
            Center(
              child: Transform.translate(
                offset: Offset(0, 66 + 30 * (1 - name)),
                child: Opacity(
                  opacity: name,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 40),
                    child: Image.asset(
                      'assets/brand/word.png',
                      width: 280,
                      excludeFromSemantics: true,
                    ),
                  ),
                ),
              ),
            ),
          ],
        );
      },
    ),
  );
}

/// Three waves that rise from the bottom edge and roll sideways.
class _Water extends CustomPainter {
  const _Water(this.time, this.rise);

  final double time;
  final double rise;

  @override
  void paint(Canvas canvas, Size size) {
    void wave(List<Color> colours, double height, double phase, double swell) {
      final top = size.height - height * rise;
      final path = Path()..moveTo(0, size.height);
      for (var x = 0.0; x <= size.width + 8; x += 8) {
        final turn = x / size.width * 2 * math.pi + phase + time * 5;
        path.lineTo(x, top + math.sin(turn) * swell * rise);
      }
      path
        ..lineTo(size.width, size.height)
        ..close();
      canvas.drawPath(
        path,
        Paint()
          ..shader = LinearGradient(
            colors: colours,
          ).createShader(Rect.fromLTWH(0, top, size.width, height + swell)),
      );
    }

    final deepest = size.height * 0.17;
    wave(const [_leaf, _green], deepest, 0, 18);
    wave(const [Color(0xFF35B597), _teal], deepest * 0.74, 2.1, 15);
    wave(const [_deep, _teal], deepest * 0.48, 4.2, 12);
  }

  @override
  bool shouldRepaint(_Water old) => old.time != time;
}
