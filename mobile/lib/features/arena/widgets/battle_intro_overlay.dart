import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../models/arena_models.dart';
import 'battle_common_widgets.dart';

/// Full-screen 2.5-second choreographed BATTLE introduction overlay.
///
/// Mirrors Web's `BattleIntroOverlay.jsx`: displays crossed steel longswords,
/// collision sparks & flash, both players VS header, and synchronized phases:
/// `GET READY` -> `CLASH!` (1.15s) -> `FIGHT!` (1.60s) -> fade out (2.50s).
class BattleIntroOverlay extends StatefulWidget {
  final BattlePlayerInfo challenger;
  final BattlePlayerInfo opponent;
  final String modeLabel;
  final VoidCallback onComplete;

  const BattleIntroOverlay({
    super.key,
    required this.challenger,
    required this.opponent,
    this.modeLabel = '1v1 BATTLE ARENA',
    required this.onComplete,
  });

  @override
  State<BattleIntroOverlay> createState() => _BattleIntroOverlayState();
}

class _BattleIntroOverlayState extends State<BattleIntroOverlay>
    with SingleTickerProviderStateMixin {
  String _phaseText = 'GET READY';
  bool _fadingOut = false;
  bool _completed = false;
  late final AnimationController _swordController;
  final List<Timer> _timers = [];

  @override
  void initState() {
    super.initState();
    _swordController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1650),
    )..forward();

    _timers.addAll([
      Timer(const Duration(milliseconds: 1150), () {
        if (!mounted) return;
        HapticFeedback.heavyImpact();
        setState(() => _phaseText = 'CLASH!');
      }),
      Timer(const Duration(milliseconds: 1600), () {
        if (!mounted) return;
        HapticFeedback.mediumImpact();
        setState(() => _phaseText = 'FIGHT!');
      }),
      Timer(const Duration(milliseconds: 2250), () {
        if (!mounted) return;
        setState(() => _fadingOut = true);
      }),
      Timer(const Duration(milliseconds: 2500), _finishIntro),
    ]);
  }

  void _finishIntro() {
    if (_completed) return;
    _completed = true;
    for (final t in _timers) {
      t.cancel();
    }
    widget.onComplete();
  }

  @override
  void dispose() {
    for (final t in _timers) {
      t.cancel();
    }
    _swordController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isFight = _phaseText == 'FIGHT!';
    final isClash = _phaseText == 'CLASH!';

    return AnimatedOpacity(
      opacity: _fadingOut ? 0.0 : 1.0,
      duration: const Duration(milliseconds: 250),
      child: Material(
        color: const Color(0xF0140A0D),
        child: SafeArea(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 6,
                  ),
                  decoration: BoxDecoration(
                    color: AppColors.primary,
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(color: Colors.white24),
                  ),
                  child: Text(
                    widget.modeLabel,
                    style: AppTypography.badgeText.copyWith(
                      color: Colors.white,
                      letterSpacing: 1.5,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                const SizedBox(height: 14),
                Text(
                  'BATTLE',
                  style: TextStyle(
                    fontSize: 36,
                    fontWeight: FontWeight.w900,
                    letterSpacing: 5,
                    color: Colors.white,
                    shadows: [
                      Shadow(
                        color: const Color(0xFFF43F5E).withValues(alpha: 0.7),
                        blurRadius: 18,
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 12),
                SizedBox(
                  height: 132,
                  width: 220,
                  child: AnimatedBuilder(
                    animation: _swordController,
                    builder: (context, _) {
                      return CustomPaint(
                        painter: _CrossedSwordsPainter(
                          progress: _swordController.value,
                        ),
                      );
                    },
                  ),
                ),
                const SizedBox(height: 16),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                  children: [
                    Expanded(
                      child: _IntroPlayerTile(
                        player: widget.challenger,
                        accentColor: const Color(0xFF38BDF8),
                      ),
                    ),
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 10),
                      child: Text(
                        'VS',
                        style: AppTypography.displayMedium.copyWith(
                          color: const Color(0xFFFBBF24),
                          fontWeight: FontWeight.w900,
                        ),
                      ),
                    ),
                    Expanded(
                      child: _IntroPlayerTile(
                        player: widget.opponent,
                        accentColor: const Color(0xFFF43F5E),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 26),
                AnimatedSwitcher(
                  duration: const Duration(milliseconds: 220),
                  child: Text(
                    _phaseText,
                    key: ValueKey(_phaseText),
                    style: TextStyle(
                      fontSize: isFight
                          ? 42
                          : isClash
                          ? 34
                          : 26,
                      fontWeight: FontWeight.w900,
                      color: isFight
                          ? const Color(0xFF4ADE80)
                          : isClash
                          ? const Color(0xFFFBBF24)
                          : Colors.white,
                      letterSpacing: 3,
                    ),
                  ),
                ),
                const SizedBox(height: 20),
                TextButton(
                  onPressed: _finishIntro,
                  child: const Text(
                    'Skip Intro',
                    style: TextStyle(color: Colors.white70),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _CrossedSwordsPainter extends CustomPainter {
  final double progress;

  _CrossedSwordsPainter({required this.progress});

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    // Sweep in during first 70% of animation (at 1.15s)
    final sweep = Curves.easeOutBack.transform(
      (progress / 0.70).clamp(0.0, 1.0),
    );
    final clashBurst = ((progress - 0.65) / 0.35).clamp(0.0, 1.0);

    final dxOffset = (1 - sweep) * 75;
    _drawSword(
      canvas,
      center.translate(-dxOffset, 0),
      angle: -math.pi / 4,
      flip: false,
    );
    _drawSword(
      canvas,
      center.translate(dxOffset, 0),
      angle: math.pi / 4,
      flip: true,
    );

    if (clashBurst > 0 && clashBurst < 1.0) {
      final alpha = (1.0 - clashBurst).clamp(0.0, 1.0);
      final glowPaint = Paint()
        ..color = const Color(0xFFFBBF24).withValues(alpha: alpha * 0.65)
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 14);
      canvas.drawCircle(center, 18 + clashBurst * 22, glowPaint);

      final sparkPaint = Paint()
        ..color = const Color(0xFFFDE68A).withValues(alpha: alpha)
        ..strokeWidth = 2.4
        ..strokeCap = StrokeCap.round;
      for (int i = 0; i < 6; i++) {
        final theta = (i * math.pi / 3) + 0.3;
        final r1 = 10 + clashBurst * 18;
        final r2 = 18 + clashBurst * 36;
        canvas.drawLine(
          center.translate(math.cos(theta) * r1, math.sin(theta) * r1),
          center.translate(math.cos(theta) * r2, math.sin(theta) * r2),
          sparkPaint,
        );
      }
    }
  }

  void _drawSword(
    Canvas canvas,
    Offset center, {
    required double angle,
    required bool flip,
  }) {
    canvas.save();
    canvas.translate(center.dx, center.dy);
    canvas.rotate(angle);

    final bladePaint = Paint()
      ..shader = const LinearGradient(
        colors: [Color(0xFF94A3B8), Color(0xFFF8FAFC), Color(0xFFCBD5E1)],
        begin: Alignment.bottomCenter,
        end: Alignment.topCenter,
      ).createShader(const Rect.fromLTWH(-6, -56, 12, 72));

    final bladePath = Path()
      ..moveTo(-5, 16)
      ..lineTo(-4, -44)
      ..lineTo(0, -58)
      ..lineTo(4, -44)
      ..lineTo(5, 16)
      ..close();
    canvas.drawPath(bladePath, bladePaint);

    final fullerPaint = Paint()
      ..color = const Color(0xFF334155)
      ..strokeWidth = 1.6;
    canvas.drawLine(const Offset(0, -34), const Offset(0, 12), fullerPaint);

    final guardPaint = Paint()..color = const Color(0xFFCBD5E1);
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        const Rect.fromLTWH(-16, 14, 32, 6),
        const Radius.circular(3),
      ),
      guardPaint,
    );

    final gripPaint = Paint()..color = const Color(0xFF44403C);
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        const Rect.fromLTWH(-3.5, 20, 7, 18),
        const Radius.circular(2),
      ),
      gripPaint,
    );

    final pommelPaint = Paint()..color = const Color(0xFFD97706);
    canvas.drawCircle(const Offset(0, 41), 5, pommelPaint);

    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant _CrossedSwordsPainter oldDelegate) {
    return oldDelegate.progress != progress;
  }
}

class _IntroPlayerTile extends StatelessWidget {
  final BattlePlayerInfo player;
  final Color accentColor;

  const _IntroPlayerTile({required this.player, required this.accentColor});

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Container(
          padding: const EdgeInsets.all(3),
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            border: Border.all(color: accentColor, width: 2.5),
          ),
          child: PlayerAvatarBadge(
            name: player.name,
            avatarUrl: player.avatar,
            radius: 30,
          ),
        ),
        const SizedBox(height: 10),
        Text(
          player.name,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: AppTypography.titleMedium.copyWith(
            color: Colors.white,
            fontWeight: FontWeight.w700,
          ),
          textAlign: TextAlign.center,
        ),
        if (player.username != null && player.username!.isNotEmpty)
          Text(
            '@${player.username}',
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: AppTypography.bodySmall.copyWith(color: Colors.white70),
          ),
        const SizedBox(height: 4),
        Text(
          'Rating ${player.rating}',
          style: AppTypography.bodySmall.copyWith(
            color: accentColor,
            fontWeight: FontWeight.w700,
          ),
        ),
      ],
    );
  }
}
