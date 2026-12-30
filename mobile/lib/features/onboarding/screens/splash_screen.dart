import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/animated_learnops_icon.dart';
import '../../../core/widgets/cyber_background.dart';
import '../../../core/widgets/learnops_logo.dart';

/// Two-stage animated LearnOps launch screen:
/// Stage 1: Centered icon fade-in (800ms), scale (1000ms), and native line-drawing (1200ms).
/// Stage 2: Smooth upward icon shift + staggered wordmark, tagline, and subtitle reveal + 1000ms hold.
class SplashScreen extends StatefulWidget {
  final VoidCallback? onAnimationComplete;

  const SplashScreen({super.key, this.onAnimationComplete});

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  // Stage 1: Icon entrance & native line-drawing (~1850ms)
  late final Animation<double> _iconOpacity;
  late final Animation<double> _iconScale;
  late final Animation<double> _startDotProgress;
  late final Animation<double> _lineDrawProgress;
  late final Animation<double> _endDotProgress;
  late final Animation<double> _pulseProgress;
  late final Animation<double> _glowScale;

  // Stage 2: Smooth upward lift + staggered brand reveal (1750ms -> 2950ms) + 1000ms hold
  late final Animation<double> _iconLift;
  late final Animation<double> _wordmarkOpacity;
  late final Animation<Offset> _wordmarkSlide;
  late final Animation<double> _taglineOpacity;
  late final Animation<Offset> _taglineSlide;
  late final Animation<double> _subtitleOpacity;
  late final Animation<Offset> _subtitleSlide;

  bool _notifiedComplete = false;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 3950),
    );

    // 0ms -> 800ms fade-in
    _iconOpacity = CurvedAnimation(
      parent: _controller,
      curve: const Interval(0.0, 0.20, curve: Curves.easeOut),
    );

    // 0ms -> 1000ms scale
    _iconScale = Tween<double>(begin: 0.78, end: 1.0).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.0, 0.25, curve: Curves.easeOutCubic),
      ),
    );

    // Subtle ambient glow breathing
    _glowScale = Tween<double>(begin: 0.90, end: 1.12).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.0, 0.85, curve: Curves.easeInOut),
      ),
    );

    // Start dot pop: 150ms -> 550ms
    _startDotProgress = CurvedAnimation(
      parent: _controller,
      curve: const Interval(0.04, 0.14, curve: Curves.easeOutBack),
    );

    // Stem line drawing: 350ms -> 1550ms (1200ms)
    _lineDrawProgress = CurvedAnimation(
      parent: _controller,
      curve: const Interval(0.09, 0.39, curve: Curves.easeInOutCubic),
    );

    // End dot pop: 1380ms -> 1780ms
    _endDotProgress = CurvedAnimation(
      parent: _controller,
      curve: const Interval(0.35, 0.45, curve: Curves.easeOutBack),
    );

    // Subtle pulse ring: 1500ms -> 2300ms
    _pulseProgress = CurvedAnimation(
      parent: _controller,
      curve: const Interval(0.38, 0.58, curve: Curves.easeOut),
    );

    // Stage 2: Smooth upward lift from dead center (1700ms -> 2300ms)
    _iconLift = Tween<double>(begin: 0.0, end: -78.0).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.43, 0.58, curve: Curves.easeOutCubic),
      ),
    );

    // Wordmark reveal (1850ms -> 2350ms)
    _wordmarkOpacity = CurvedAnimation(
      parent: _controller,
      curve: const Interval(0.47, 0.60, curve: Curves.easeOut),
    );
    _wordmarkSlide =
        Tween<Offset>(begin: const Offset(0, 0.20), end: Offset.zero).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.47, 0.60, curve: Curves.easeOutCubic),
      ),
    );

    // Tagline reveal (2200ms -> 2650ms)
    _taglineOpacity = CurvedAnimation(
      parent: _controller,
      curve: const Interval(0.56, 0.67, curve: Curves.easeOut),
    );
    _taglineSlide =
        Tween<Offset>(begin: const Offset(0, 0.16), end: Offset.zero).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.56, 0.67, curve: Curves.easeOutCubic),
      ),
    );

    // Subtitle reveal (2550ms -> 2950ms), followed by 1000ms hold -> 3950ms
    _subtitleOpacity = CurvedAnimation(
      parent: _controller,
      curve: const Interval(0.65, 0.75, curve: Curves.easeOut),
    );
    _subtitleSlide =
        Tween<Offset>(begin: const Offset(0, 0.12), end: Offset.zero).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.65, 0.75, curve: Curves.easeOutCubic),
      ),
    );

    _controller.addStatusListener((status) {
      if (status == AnimationStatus.completed && !_notifiedComplete) {
        _notifiedComplete = true;
        widget.onAnimationComplete?.call();
      }
    });

    _controller.forward();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final screenWidth = MediaQuery.sizeOf(context).width;
    final iconSize = screenWidth < 360 ? 86.0 : 102.0;
    final wordmarkHeight = screenWidth < 360 ? 44.0 : 52.0;

    return Scaffold(
      backgroundColor: AppColors.surfaceAlt,
      body: CyberBackground(
        warmSurface: true,
        child: Center(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 28),
            child: SizedBox(
              width: double.infinity,
              height: 340,
              child: Stack(
                alignment: Alignment.center,
                children: [
                  // Stage 1: Dead-center icon that lifts smoothly in Stage 2
                  AnimatedBuilder(
                    animation: _controller,
                    builder: (context, _) {
                      return Transform.translate(
                        offset: Offset(0, _iconLift.value),
                        child: Stack(
                          alignment: Alignment.center,
                          children: [
                            Transform.scale(
                              scale: _glowScale.value,
                              child: Container(
                                width: iconSize * 1.65,
                                height: iconSize * 1.65,
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  gradient: RadialGradient(
                                    colors: [
                                      AppColors.paleBlush.withValues(
                                        alpha: 0.55,
                                      ),
                                      Colors.transparent,
                                    ],
                                  ),
                                ),
                              ),
                            ),
                            Opacity(
                              opacity: _iconOpacity.value,
                              child: Transform.scale(
                                scale: _iconScale.value,
                                child: Container(
                                  decoration: BoxDecoration(
                                    borderRadius: BorderRadius.circular(24),
                                    boxShadow: [
                                      BoxShadow(
                                        color: AppColors.primary.withValues(
                                          alpha: 0.16,
                                        ),
                                        blurRadius: 24,
                                        offset: const Offset(0, 10),
                                      ),
                                    ],
                                  ),
                                  child: AnimatedLearnOpsIcon(
                                    size: iconSize,
                                    startDotProgress: _startDotProgress.value,
                                    lineDrawProgress: _lineDrawProgress.value,
                                    endDotProgress: _endDotProgress.value,
                                    pulseProgress: _pulseProgress.value,
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                      );
                    },
                  ),

                  // Stage 2: Wordmark, tagline, and subtitle revealed below icon
                  Positioned(
                    top: 164,
                    left: 0,
                    right: 0,
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        FadeTransition(
                          opacity: _wordmarkOpacity,
                          child: SlideTransition(
                            position: _wordmarkSlide,
                            child: LearnOpsLogo.wordmark(
                              height: wordmarkHeight,
                            ),
                          ),
                        ),
                        const SizedBox(height: 18),
                        FadeTransition(
                          opacity: _taglineOpacity,
                          child: SlideTransition(
                            position: _taglineSlide,
                            child: Text(
                              'Learn. Build. Operate.',
                              style: AppTypography.titleLarge.copyWith(
                                color: AppColors.primary,
                                fontWeight: FontWeight.w700,
                                letterSpacing: -0.2,
                              ),
                              textAlign: TextAlign.center,
                            ),
                          ),
                        ),
                        const SizedBox(height: 8),
                        FadeTransition(
                          opacity: _subtitleOpacity,
                          child: SlideTransition(
                            position: _subtitleSlide,
                            child: Text(
                              'Your DevOps journey starts here.',
                              style: AppTypography.bodyMedium.copyWith(
                                color: AppColors.textMuted,
                              ),
                              textAlign: TextAlign.center,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
