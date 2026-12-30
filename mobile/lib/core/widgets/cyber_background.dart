import 'package:flutter/material.dart';

import '../theme/app_colors.dart';

/// Renders the website's signature subtle grid and pale blush ambient background.
///
/// Matches the web application's `BackgroundGrid` component.
class CyberBackground extends StatelessWidget {
  final Widget child;
  final bool warmSurface;

  const CyberBackground({
    super.key,
    required this.child,
    this.warmSurface = false,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      color: warmSurface ? AppColors.surfaceAlt : AppColors.background,
      child: Stack(
        children: [
          // Ambient Radial Gradient - Top Right (Pale blush glow matching Web)
          Positioned(
            top: -120,
            right: -100,
            child: Container(
              width: 320,
              height: 320,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: RadialGradient(
                  colors: [
                    AppColors.paleBlush.withValues(alpha: warmSurface ? 0.6 : 0.45),
                    Colors.transparent,
                  ],
                ),
              ),
            ),
          ),

          // Ambient Radial Gradient - Bottom Left (Soft blush grid glow matching Web)
          Positioned(
            bottom: -100,
            left: -80,
            child: Container(
              width: 280,
              height: 280,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: RadialGradient(
                  colors: [
                    (warmSurface ? AppColors.paleBlush : AppColors.gridLine)
                        .withValues(alpha: warmSurface ? 0.45 : 0.65),
                    Colors.transparent,
                  ],
                ),
              ),
            ),
          ),

          if (warmSurface) ...[
            Positioned(
              top: 72,
              left: -36,
              child: Transform.rotate(
                angle: 0.25,
                child: Container(
                  width: 112,
                  height: 112,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(28),
                    color: AppColors.paleBlush.withValues(alpha: 0.22),
                    border: Border.all(
                      color: AppColors.primaryBorder.withValues(alpha: 0.4),
                    ),
                  ),
                ),
              ),
            ),
            Positioned(
              bottom: 96,
              right: -28,
              child: Transform.rotate(
                angle: -0.2,
                child: Container(
                  width: 96,
                  height: 96,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(24),
                    color: AppColors.lightAccent.withValues(alpha: 0.14),
                    border: Border.all(
                      color: AppColors.primaryBorder.withValues(alpha: 0.35),
                    ),
                  ),
                ),
              ),
            ),
          ],

          // Subtle Blush Architectural Grid Overlay
          Positioned.fill(child: CustomPaint(painter: _GridPainter())),

          // Content
          SafeArea(child: child),
        ],
      ),
    );
  }
}

class _GridPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = AppColors.gridLine.withValues(alpha: 0.55)
      ..strokeWidth = 1.0;

    const double step = 32.0;

    // Vertical lines
    for (double x = 0; x < size.width; x += step) {
      canvas.drawLine(Offset(x, 0), Offset(x, size.height), paint);
    }

    // Horizontal lines
    for (double y = 0; y < size.height; y += step) {
      canvas.drawLine(Offset(0, y), Offset(size.width, y), paint);
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
