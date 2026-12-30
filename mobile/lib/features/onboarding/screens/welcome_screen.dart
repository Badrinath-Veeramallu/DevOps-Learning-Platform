import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../../core/router/route_names.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/app_button.dart';
import '../../../core/widgets/cyber_background.dart';
import '../../../core/widgets/learnops_logo.dart';
import '../../../providers/auth_provider.dart';

/// LearnOps Sign-In landing screen (Stage 3).
///
/// Presents the LearnOps horizontal logo, welcome messaging, and two primary actions:
/// 1. Sign In
/// 2. Verify Invite Email
class WelcomeScreen extends StatefulWidget {
  const WelcomeScreen({super.key});

  @override
  State<WelcomeScreen> createState() => _WelcomeScreenState();
}

class _WelcomeScreenState extends State<WelcomeScreen>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final Animation<double> _logoOpacity;
  late final Animation<Offset> _logoSlide;
  late final Animation<double> _copyOpacity;
  late final Animation<Offset> _copySlide;
  late final Animation<double> _actionsOpacity;
  late final Animation<Offset> _actionsSlide;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 650),
    );

    _logoOpacity = CurvedAnimation(
      parent: _controller,
      curve: const Interval(0.0, 0.55, curve: Curves.easeOut),
    );
    _logoSlide =
        Tween<Offset>(begin: const Offset(0, 0.08), end: Offset.zero).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.0, 0.55, curve: Curves.easeOutCubic),
      ),
    );

    _copyOpacity = CurvedAnimation(
      parent: _controller,
      curve: const Interval(0.20, 0.75, curve: Curves.easeOut),
    );
    _copySlide =
        Tween<Offset>(begin: const Offset(0, 0.10), end: Offset.zero).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.20, 0.75, curve: Curves.easeOutCubic),
      ),
    );

    _actionsOpacity = CurvedAnimation(
      parent: _controller,
      curve: const Interval(0.38, 1.0, curve: Curves.easeOut),
    );
    _actionsSlide =
        Tween<Offset>(begin: const Offset(0, 0.12), end: Offset.zero).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.38, 1.0, curve: Curves.easeOutCubic),
      ),
    );

    _controller.forward();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isInviteOnly = context.watch<AuthProvider>().isInviteOnly;
    final screenWidth = MediaQuery.sizeOf(context).width;
    final logoHeight = screenWidth < 360 ? 44.0 : 54.0;

    return Scaffold(
      backgroundColor: AppColors.surfaceAlt,
      body: CyberBackground(
        warmSurface: true,
        child: LayoutBuilder(
          builder: (context, constraints) {
            return SingleChildScrollView(
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 28),
              child: ConstrainedBox(
                constraints: BoxConstraints(
                  minHeight:
                      (constraints.maxHeight - 56).clamp(0, double.infinity),
                ),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const SizedBox(height: 16),

                    // Center Hero Content
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        FadeTransition(
                          opacity: _logoOpacity,
                          child: SlideTransition(
                            position: _logoSlide,
                            child: Center(
                              child: ConstrainedBox(
                                constraints: BoxConstraints(
                                  maxWidth: screenWidth - 48,
                                ),
                                child: LearnOpsLogo.horizontal(
                                  height: logoHeight,
                                ),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(height: 36),

                        FadeTransition(
                          opacity: _copyOpacity,
                          child: SlideTransition(
                            position: _copySlide,
                            child: Column(
                              children: [
                                Text(
                                  'Welcome to LearnOps',
                                  style: AppTypography.displayMedium.copyWith(
                                    color: AppColors.textMain,
                                    fontWeight: FontWeight.w700,
                                  ),
                                  textAlign: TextAlign.center,
                                ),
                                const SizedBox(height: 10),
                                Text(
                                  'Build practical skills. Grow with every step.',
                                  style: AppTypography.bodyLarge.copyWith(
                                    color: AppColors.textMuted,
                                  ),
                                  textAlign: TextAlign.center,
                                ),
                              ],
                            ),
                          ),
                        ),
                        const SizedBox(height: 44),

                        FadeTransition(
                          opacity: _actionsOpacity,
                          child: SlideTransition(
                            position: _actionsSlide,
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                // Primary Action: Sign In
                                AppButton(
                                  text: 'Sign In',
                                  variant: ButtonVariant.primary,
                                  onPressed: () =>
                                      context.push(RouteNames.login),
                                ),
                                const SizedBox(height: 14),

                                // Secondary Outlined Action: Verify Invite Email
                                AppButton(
                                  text: 'Verify Invite Email',
                                  variant: ButtonVariant.secondary,
                                  onPressed: () => context.push(
                                    isInviteOnly
                                        ? RouteNames.login
                                        : RouteNames.register,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),

                    // Bottom Invite-Only Beta Access Badge
                    FadeTransition(
                      opacity: _actionsOpacity,
                      child: Padding(
                        padding: const EdgeInsets.only(top: 32, bottom: 8),
                        child: Center(
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 14,
                              vertical: 6,
                            ),
                            decoration: BoxDecoration(
                              color: AppColors.primarySubtle,
                              borderRadius: BorderRadius.circular(999),
                              border: Border.all(
                                color: AppColors.primaryBorder,
                              ),
                            ),
                            child: Text(
                              'Invite-only beta access',
                              style: AppTypography.badgeText.copyWith(
                                color: AppColors.primary,
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            );
          },
        ),
      ),
    );
  }
}
