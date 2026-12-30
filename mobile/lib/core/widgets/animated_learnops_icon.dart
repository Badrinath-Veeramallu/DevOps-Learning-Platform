import 'dart:ui' as ui;

import 'package:flutter/material.dart';

/// Native Flutter animated LearnOps icon recreating the SVG path-drawing,
/// node-pop, and pulse-ring motion from `learnops-icon-animated.svg`.
class AnimatedLearnOpsIcon extends StatelessWidget {
  final double size;
  final double startDotProgress;
  final double lineDrawProgress;
  final double endDotProgress;
  final double pulseProgress;

  const AnimatedLearnOpsIcon({
    super.key,
    this.size = 96,
    this.startDotProgress = 1.0,
    this.lineDrawProgress = 1.0,
    this.endDotProgress = 1.0,
    this.pulseProgress = 0.0,
  });

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: 'LearnOps icon',
      image: true,
      child: SizedBox(
        width: size,
        height: size,
        child: CustomPaint(
          painter: _LearnOpsIconPainter(
            startDotProgress: startDotProgress,
            lineDrawProgress: lineDrawProgress,
            endDotProgress: endDotProgress,
            pulseProgress: pulseProgress,
          ),
        ),
      ),
    );
  }
}

class _LearnOpsIconPainter extends CustomPainter {
  final double startDotProgress;
  final double lineDrawProgress;
  final double endDotProgress;
  final double pulseProgress;

  _LearnOpsIconPainter({
    required this.startDotProgress,
    required this.lineDrawProgress,
    required this.endDotProgress,
    required this.pulseProgress,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final scaleFactor = size.width / 512.0;
    canvas.save();
    canvas.scale(scaleFactor, scaleFactor);

    // Rounded burgundy gradient background
    final bgRect = RRect.fromRectAndRadius(
      const Rect.fromLTWH(0, 0, 512, 512),
      const Radius.circular(116),
    );
    final bgPaint = Paint()
      ..shader = ui.Gradient.linear(
        const Offset(0, 0),
        const Offset(512, 512),
        const [Color(0xFF60343D), Color(0xFF3B1F24)],
      );
    canvas.drawRRect(bgRect, bgPaint);

    // Inner artwork transform matching SVG: translate(256 256) scale(1.08) translate(-267 -246)
    canvas.save();
    canvas.translate(256, 256);
    canvas.scale(1.08, 1.08);
    canvas.translate(-267, -246);

    // Save layer so the start circle hole punches through cleanly
    canvas.saveLayer(const Rect.fromLTWH(0, 0, 512, 512), Paint());

    // Stem path: M180 118 V318 Q180 372 234 372 H330
    final clampedLine = lineDrawProgress.clamp(0.0, 1.0);
    if (clampedLine > 0.0) {
      final fullPath = Path()
        ..moveTo(180, 118)
        ..lineTo(180, 318)
        ..quadraticBezierTo(180, 372, 234, 372)
        ..lineTo(330, 372);

      final stemPaint = Paint()
        ..color = Colors.white
        ..style = PaintingStyle.stroke
        ..strokeWidth = 66
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round;

      for (final metric in fullPath.computeMetrics()) {
        final extracted = metric.extractPath(0, metric.length * clampedLine);
        canvas.drawPath(extracted, stemPaint);
      }
    }

    // Start circle at (180, 118) with pop scale
    final clampedStart = startDotProgress.clamp(0.0, 1.0);
    if (clampedStart > 0.0) {
      final startPaint = Paint()..color = Colors.white;
      canvas.drawCircle(const Offset(180, 118), 50 * clampedStart, startPaint);

      // Punch out inner hole (r = 21)
      final holePaint = Paint()..blendMode = BlendMode.dstOut;
      canvas.drawCircle(const Offset(180, 118), 21 * clampedStart, holePaint);
    }

    canvas.restore(); // end saveLayer

    // Subtle outward pulse ring around end node
    final clampedPulse = pulseProgress.clamp(0.0, 1.0);
    if (clampedPulse > 0.0 && clampedPulse < 1.0) {
      final ringAlpha = (1.0 - clampedPulse) * 0.65;
      final ringScale = 1.0 + (clampedPulse * 0.75);
      final pulsePaint = Paint()
        ..color = const Color(0xFFB88A91).withValues(alpha: ringAlpha)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 8;
      canvas.drawCircle(const Offset(352, 372), 52 * ringScale, pulsePaint);
    }

    // End soft rose node at (352, 372)
    final clampedEnd = endDotProgress.clamp(0.0, 1.0);
    if (clampedEnd > 0.0) {
      final endPaint = Paint()..color = const Color(0xFFB88A91);
      canvas.drawCircle(const Offset(352, 372), 52 * clampedEnd, endPaint);
    }

    canvas.restore(); // inner transform
    canvas.restore(); // outer scale
  }

  @override
  bool shouldRepaint(covariant _LearnOpsIconPainter oldDelegate) {
    return oldDelegate.startDotProgress != startDotProgress ||
        oldDelegate.lineDrawProgress != lineDrawProgress ||
        oldDelegate.endDotProgress != endDotProgress ||
        oldDelegate.pulseProgress != pulseProgress;
  }
}
