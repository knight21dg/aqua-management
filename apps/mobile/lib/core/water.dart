import 'dart:math';

import 'package:flutter/material.dart';

/// Moving water behind a header: waves along the bottom, rising bubbles and,
/// when asked for, a shrimp swimming past. Decoration only: it takes no taps,
/// is not read out, and stands still on a phone set to less motion.
class WaterMotion extends StatefulWidget {
  const WaterMotion({
    super.key,
    this.colour = Colors.white,
    this.waves = true,
    this.bubbles = 9,
    this.shrimp = false,
  });

  final Color colour;
  final bool waves;
  final int bubbles;
  final bool shrimp;

  @override
  State<WaterMotion> createState() => _WaterMotionState();
}

class _WaterMotionState extends State<WaterMotion>
    with SingleTickerProviderStateMixin {
  late final _time = AnimationController(
    vsync: this,
    duration: const Duration(seconds: 16),
    value: 0.3,
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (MediaQuery.disableAnimationsOf(context)) {
      _time.stop();
    } else if (!_time.isAnimating) {
      _time.repeat();
    }
  }

  @override
  void dispose() {
    _time.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => IgnorePointer(
    child: ExcludeSemantics(
      child: RepaintBoundary(
        child: ClipRect(
          child: CustomPaint(
            painter: _WaterPainter(_time, widget),
            size: Size.infinite,
          ),
        ),
      ),
    ),
  );
}

class _WaterPainter extends CustomPainter {
  _WaterPainter(this.time, this.look) : super(repaint: time);

  final Animation<double> time;
  final WaterMotion look;

  static const _turn = 2 * pi;

  @override
  void paint(Canvas canvas, Size size) {
    if (look.shrimp) _shrimp(canvas, size);
    _bubbles(canvas, size);
    if (look.waves) {
      // Whole turns each round, so the end meets the beginning.
      _wave(canvas, size, turns: 2, height: 20, swell: 5, strength: 0.14);
      _wave(canvas, size, turns: -3, height: 12, swell: 4, strength: 0.22);
    }
  }

  void _wave(
    Canvas canvas,
    Size size, {
    required int turns,
    required double height,
    required double swell,
    required double strength,
  }) {
    final path = Path()..moveTo(0, size.height);
    for (double x = 0; x <= size.width + 6; x += 6) {
      path.lineTo(
        x,
        size.height -
            height -
            swell * sin(x / 34 + _turn * turns * time.value) -
            swell * 0.5 * sin(x / 19 - _turn * turns * time.value),
      );
    }
    path
      ..lineTo(size.width + 6, size.height)
      ..close();
    canvas.drawPath(
      path,
      Paint()..color = look.colour.withValues(alpha: strength),
    );
  }

  void _bubbles(Canvas canvas, Size size) {
    final random = Random(7);
    for (var i = 0; i < look.bubbles; i++) {
      final x = random.nextDouble() * size.width;
      final radius = 2 + random.nextDouble() * 5;
      final start = random.nextDouble();
      final rise = (time.value * (1 + i % 2) + start) % 1;
      final centre = Offset(
        x + 5 * sin(_turn * (rise * 2 + start)),
        size.height * (1 - rise),
      );
      // Appears near the floor and bursts below the surface.
      final shown = sin(pi * rise);
      canvas.drawCircle(
        centre,
        radius,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1.3
          ..color = look.colour.withValues(alpha: 0.45 * shown),
      );
      canvas.drawCircle(
        centre.translate(-radius * 0.35, -radius * 0.35),
        radius * 0.22,
        Paint()..color = look.colour.withValues(alpha: 0.6 * shown),
      );
    }
  }

  /// Swims from right to left once a round.
  void _shrimp(Canvas canvas, Size size) {
    final x = size.width + 60 - (size.width + 120) * time.value;
    final y = size.height * 0.62 + 5 * sin(_turn * 4 * time.value);
    final fill = Paint()..color = look.colour.withValues(alpha: 0.4);
    final line = Paint()
      ..color = look.colour.withValues(alpha: 0.45)
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeWidth = 1.2;
    canvas
      ..save()
      ..translate(x, y)
      ..rotate(-0.12 + 0.05 * sin(_turn * 8 * time.value));
    // The body, bent from the head on the left to the tail.
    Offset at(double part) {
      final angle = pi * (1.12 + 0.78 * part);
      return Offset(20 * cos(angle), 15 * sin(angle) + 8);
    }

    for (var i = 0; i <= 14; i++) {
      final part = i / 14;
      canvas.drawCircle(at(part), 6.2 - 3.6 * part, fill);
    }
    final head = at(0);
    final tail = at(1);
    canvas
      ..drawPath(
        Path()
          ..moveTo(tail.dx - 2, tail.dy)
          ..lineTo(tail.dx + 9, tail.dy + 3)
          ..lineTo(tail.dx + 5, tail.dy + 6)
          ..lineTo(tail.dx + 4, tail.dy + 11)
          ..close(),
        fill,
      )
      ..drawPath(
        Path()
          ..moveTo(head.dx - 4, head.dy - 3)
          ..quadraticBezierTo(head.dx - 14, head.dy - 14, head.dx - 2, -24)
          ..moveTo(head.dx - 5, head.dy - 1)
          ..quadraticBezierTo(head.dx - 20, head.dy - 6, head.dx - 24, 10),
        line,
      );
    final stroke = 2 * sin(_turn * 24 * time.value);
    for (var i = 1; i <= 5; i++) {
      final from = at(i / 8);
      canvas.drawLine(
        from.translate(0, 4),
        from.translate(-2 + stroke, 11),
        line,
      );
    }
    canvas
      ..drawCircle(
        head.translate(-2, -1),
        1.2,
        Paint()..color = const Color(0xFF004A8F),
      )
      ..restore();
  }

  @override
  bool shouldRepaint(_WaterPainter old) =>
      old.look.colour != look.colour || old.look.waves != look.waves;
}
