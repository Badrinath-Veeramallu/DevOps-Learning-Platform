import 'dart:async';

import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../models/arena_models.dart';
import 'battle_common_widgets.dart';

/// Full-screen 3-second pre-battle VS countdown overlay.
///
/// Mirrors Web's `BattleIntroOverlay.jsx`: displays both challengers and
/// counts down `3 -> 2 -> 1 -> FIGHT!` before dismissing automatically.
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

class _BattleIntroOverlayState extends State<BattleIntroOverlay> {
  int _step = 3;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(milliseconds: 700), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      if (_step > 1) {
        setState(() => _step -= 1);
      } else if (_step == 1) {
        setState(() => _step = 0);
      } else {
        timer.cancel();
        widget.onComplete();
      }
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final stepText = _step > 0 ? '$_step' : 'FIGHT!';

    return Material(
      color: const Color(0xEE180B0E),
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 32),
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
              const SizedBox(height: 28),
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
              const SizedBox(height: 36),
              AnimatedSwitcher(
                duration: const Duration(milliseconds: 220),
                child: Text(
                  stepText,
                  key: ValueKey(stepText),
                  style: TextStyle(
                    fontSize: _step == 0 ? 44 : 64,
                    fontWeight: FontWeight.w900,
                    color: _step == 0 ? const Color(0xFF4ADE80) : Colors.white,
                    letterSpacing: 2,
                  ),
                ),
              ),
              const SizedBox(height: 24),
              TextButton(
                onPressed: () {
                  _timer?.cancel();
                  widget.onComplete();
                },
                child: const Text(
                  'Skip Intro',
                  style: TextStyle(color: Colors.white70),
                ),
              ),
            ],
          ),
        ),
      ),
    );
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
