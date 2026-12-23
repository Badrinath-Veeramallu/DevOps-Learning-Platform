import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../../core/router/route_names.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/app_bottom_nav_bar.dart';
import '../../../core/widgets/app_header_bar.dart';
import '../../../models/learning_points_model.dart';
import '../../../models/streak_model.dart';
import '../../../providers/auth_provider.dart';
import '../../pathway/data/progress_service.dart';
import '../models/learning_path_track.dart';
import '../widgets/continue_learning_card.dart';
import '../widgets/learning_streak_pill.dart';
import '../widgets/learning_track_card.dart';

/// Full feature and UI parity Dashboard matching Web's `Dashboard.jsx`.
class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key});

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  StreakModel? _streak;
  bool _isLoadingStreak = true;
  String? _lastSyncedUserId;

  @override
  void initState() {
    super.initState();
    ProgressService().addListener(_onProgressChanged);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final userId = context.read<AuthProvider>().user?.id ?? 'guest';
    if (_lastSyncedUserId != userId) {
      _lastSyncedUserId = userId;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) {
          ProgressService().syncDashboardProgress(userId);
          _fetchStreak();
          _fetchWallet();
        }
      });
    }
  }

  @override
  void dispose() {
    ProgressService().removeListener(_onProgressChanged);
    super.dispose();
  }

  Future<void> _fetchWallet() async {
    try {
      final authProvider = context.read<AuthProvider>();
      final res = await authProvider.apiClient.getLpWallet();
      if (mounted && res['wallet'] is Map) {
        authProvider.updateWallet(
          LpWalletModel.fromJson(
            Map<String, dynamic>.from(res['wallet'] as Map),
          ),
        );
      }
    } catch (_) {
      // Quiet fallback when offline
    }
  }

  Future<void> _fetchStreak() async {
    try {
      final authProvider = context.read<AuthProvider>();
      final client = authProvider.apiClient;
      final res = await client.getStreak();
      if (res['success'] == true && res['streak'] is Map<String, dynamic>) {
        if (mounted) {
          setState(() {
            _streak = StreakModel.fromJson(
              res['streak'] as Map<String, dynamic>,
            );
            _isLoadingStreak = false;
          });
        }
        return;
      }
    } catch (_) {
      // Quiet fallback if offline or backend route pending
    }
    if (mounted) {
      setState(() => _isLoadingStreak = false);
    }
  }

  void _onProgressChanged() {
    if (mounted) {
      setState(() {});
      _fetchStreak();
    }
  }

  String _resolveDisplayName(String? fullName) {
    if (fullName == null || fullName.trim().isEmpty) {
      return 'Learner';
    }
    final trimmed = fullName.trim();
    final first = trimmed.split(RegExp(r'\s+')).first;
    if (first.isEmpty) return 'Learner';
    return first[0].toUpperCase() + first.substring(1);
  }

  Future<void> _handleSelectTrack(String trackId) async {
    final authProvider = context.read<AuthProvider>();
    final userId = authProvider.user?.id ?? 'guest';
    final isUnlocked = ProgressService().isPathwayUnlocked(
      pathway: trackId,
      userId: userId,
    );

    if (!isUnlocked) {
      final reason = ProgressService().getPathwayLockReason(
        pathway: trackId,
        userId: userId,
      );
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            reason ?? 'This pathway is locked. Complete prerequisite pathways to unlock.',
          ),
          backgroundColor: const Color(0xFF92400E),
          duration: const Duration(seconds: 2),
        ),
      );
      return;
    }

    await ProgressService().recordPathwayActivity(userId, pathway: trackId);
    if (!mounted) return;

    if (trackId == 'git') {
      await context.push(RouteNames.gitPathway);
    } else if (trackId == 'linux') {
      await context.push(RouteNames.linuxPathway);
    } else if (trackId == 'docker') {
      await context.push(RouteNames.dockerPathway);
    } else if (trackId == 'cicd') {
      await context.push(RouteNames.cicdPathway);
    } else if (trackId == 'aws') {
      await context.push(RouteNames.awsPathway);
    } else if (trackId == 'kubernetes') {
      await context.push(RouteNames.kubernetesPathway);
    } else if (trackId == 'terraform') {
      await context.push(RouteNames.terraformPathway);
    }
    if (mounted) {
      ProgressService().syncDashboardProgress(userId);
    }
  }

  Future<void> _handleContinue(
    LearningPathTrack track, {
    String? targetModuleId,
  }) async {
    final authProvider = context.read<AuthProvider>();
    final userId = authProvider.user?.id ?? 'guest';
    final isUnlocked = ProgressService().isPathwayUnlocked(
      pathway: track.id,
      userId: userId,
    );

    if (!isUnlocked) {
      final reason = ProgressService().getPathwayLockReason(
        pathway: track.id,
        userId: userId,
      );
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            reason ?? 'This pathway is locked. Complete prerequisite pathways to unlock.',
          ),
          backgroundColor: const Color(0xFF92400E),
          duration: const Duration(seconds: 2),
        ),
      );
      return;
    }

    await ProgressService().recordPathwayActivity(userId, pathway: track.id);
    if (!mounted) return;

    final suffix = targetModuleId != null ? '/$targetModuleId' : '';
    if (track.id == 'git') {
      await context.push('${RouteNames.gitPathway}$suffix');
    } else if (track.id == 'linux') {
      await context.push('${RouteNames.linuxPathway}$suffix');
    } else if (track.id == 'docker') {
      await context.push('${RouteNames.dockerPathway}$suffix');
    } else if (track.id == 'cicd') {
      await context.push('${RouteNames.cicdPathway}$suffix');
    } else if (track.id == 'aws') {
      await context.push('${RouteNames.awsPathway}$suffix');
    } else if (track.id == 'kubernetes') {
      await context.push('${RouteNames.kubernetesPathway}$suffix');
    } else if (track.id == 'terraform') {
      await context.push('${RouteNames.terraformPathway}$suffix');
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Continuing ${track.title}'),
          backgroundColor: AppColors.surfaceElevated,
          duration: const Duration(seconds: 2),
        ),
      );
    }
    if (mounted) {
      ProgressService().syncDashboardProgress(userId);
    }
  }

  Widget _buildLpPill(int balance) {
    final safeBalance = balance < 0 ? 0 : balance;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4.5),
      decoration: BoxDecoration(
        color: AppColors.primarySubtle,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: AppColors.primaryBorder, width: 1),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          const Icon(Icons.stars_rounded, size: 15, color: AppColors.secondary),
          const SizedBox(width: 4.5),
          Text(
            '$safeBalance',
            style: const TextStyle(
              color: AppColors.primary,
              fontWeight: FontWeight.w700,
              fontSize: 13.5,
              height: 1.0,
            ),
          ),
          const SizedBox(width: 3.5),
          const Text(
            'LP',
            style: TextStyle(
              color: AppColors.primary,
              fontWeight: FontWeight.w500,
              fontSize: 12.5,
              height: 1.0,
              letterSpacing: 0.1,
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _handleOpenAssignments(LearningPathTrack track) async {
    await context.push('/pathways/${track.id}/assignments');
  }

  void _handleBottomNavTap(int index) {
    switch (index) {
      case 0:
        // Already on Dashboard
        break;
      case 1:
        context.push(RouteNames.learningPaths);
        break;
      case 2:
        context.push(RouteNames.profile);
        break;
    }
  }

  @override
  Widget build(BuildContext context) {
    final authProvider = context.watch<AuthProvider>();
    final user = authProvider.user;
    final userId = user?.id ?? 'guest';
    final displayName = _resolveDisplayName(user?.name);

    final tracks = LearningPathTrack.defaultTracks;
    final recommendation = ProgressService().getContinueLearningRecommendation(
      userId,
    );
    final activeTrackId =
        recommendation.state == ContinueLearningState.allCompleted
        ? null
        : recommendation.pathwayId;
    final activeTrack = tracks.firstWhere(
      (t) => t.id == recommendation.pathwayId,
      orElse: () => tracks.first,
    );

    final isActiveTrackUnlocked = ProgressService().isPathwayUnlocked(
      pathway: activeTrack.id,
      userId: userId,
    );
    final activeTrackLockReason = ProgressService().getPathwayLockReason(
      pathway: activeTrack.id,
      userId: userId,
    );
    final String? nextLessonLabel = recommendation.nextModuleNumber != null
        ? (recommendation.state == ContinueLearningState.notStarted
              ? 'Next: Stop 1 · Get started with ${activeTrack.title}'
              : 'Next: Stop ${recommendation.nextModuleNumber} of ${recommendation.totalModules}')
        : null;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppHeaderBar(user: user, authProvider: authProvider),
      bottomNavigationBar: AppBottomNavBar(
        currentIndex: 0,
        onTabSelected: _handleBottomNavTap,
      ),
      body: SafeArea(
        top: false,
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Welcome Header with Learning Streak Pill
              LayoutBuilder(
                builder: (context, constraints) {
                  final isVeryCompact = constraints.maxWidth < 340;
                  if (isVeryCompact) {
                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Welcome back, $displayName',
                          style: AppTypography.displayMedium.copyWith(
                            color: AppColors.textMain,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        const SizedBox(height: 8),
                        LearningStreakPill(
                          streak: _streak,
                          isLoading: _isLoadingStreak,
                        ),
                        const SizedBox(height: 8),
                        _buildLpPill(user?.learningPoints.balance ?? 0),
                        const SizedBox(height: 8),
                        Text(
                          'Continue learning or choose a learning path to get started.',
                          style: AppTypography.bodyMedium.copyWith(
                            color: AppColors.textMuted,
                            height: 1.4,
                          ),
                        ),
                      ],
                    );
                  }

                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.center,
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: Text(
                              'Welcome back, $displayName',
                              style: AppTypography.displayMedium.copyWith(
                                color: AppColors.textMain,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                          const SizedBox(width: 12),
                          LearningStreakPill(
                            streak: _streak,
                            isLoading: _isLoadingStreak,
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text(
                        'Continue learning or choose a learning path to get started.',
                        style: AppTypography.bodyMedium.copyWith(
                          color: AppColors.textMuted,
                          height: 1.4,
                        ),
                      ),
                    ],
                  );
                },
              ),
              const SizedBox(height: 28),

              // Continue Learning Section
              Text(
                'Continue Learning',
                style: AppTypography.titleLarge.copyWith(
                  color: AppColors.textMain,
                  fontWeight: FontWeight.w700,
                  fontSize: 20,
                ),
              ),
              const SizedBox(height: 12),
              ContinueLearningCard(
                track: activeTrack,
                isLocked: !isActiveTrackUnlocked,
                lockReason: activeTrackLockReason,
                isNotStarted:
                    recommendation.state == ContinueLearningState.notStarted,
                isAllCompleted:
                    recommendation.state == ContinueLearningState.allCompleted,
                completedCount: recommendation.completedCount,
                totalCount: recommendation.totalModules,
                percentage: recommendation.percentage,
                nextLessonLabel: nextLessonLabel,
                onContinue: () => _handleContinue(
                  activeTrack,
                  targetModuleId:
                      recommendation.state == ContinueLearningState.inProgress
                      ? recommendation.nextModuleId
                      : null,
                ),
              ),
              const SizedBox(height: 32),

              // DevOps Arena & 1v1 Battles Banner
              _buildArenaQuickCard(context, user),
              const SizedBox(height: 32),

              // Available Learning Paths Section
              Text(
                'Available Learning Paths',
                style: AppTypography.titleLarge.copyWith(
                  color: AppColors.textMain,
                  fontWeight: FontWeight.w700,
                  fontSize: 20,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                'Complete each foundational track sequentially to unlock subsequent intermediate and advanced technologies.',
                style: AppTypography.bodySmall.copyWith(
                  color: AppColors.textMuted,
                ),
              ),
              const SizedBox(height: 16),

              // Tracks List
              ListView.separated(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: tracks.length,
                separatorBuilder: (ctx, i) => const SizedBox(height: 14),
                itemBuilder: (ctx, i) {
                  final track = tracks[i];
                  final isActive =
                      activeTrackId != null && track.id == activeTrackId;
                  final isUnlocked = ProgressService().isPathwayUnlocked(
                    pathway: track.id,
                    userId: userId,
                  );
                  final lockReason = ProgressService().getPathwayLockReason(
                    pathway: track.id,
                    userId: userId,
                  );

                  return LearningTrackCard(
                    track: track,
                    isActive: isActive,
                    isLocked: !isUnlocked,
                    lockReason: lockReason,
                    onSelect: () => _handleSelectTrack(track.id),
                    onAssignments: () => _handleOpenAssignments(track),
                  );
                },
              ),
              const SizedBox(height: 24),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildArenaQuickCard(BuildContext context, dynamic user) {
    final bool hasUsername = user?.hasUsername == true;
    final int lpBalance = (user?.learningPoints?.balance as int?) ?? 0;
    final int lpEarned = (user?.learningPoints?.totalEarned as int?) ?? 0;

    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [Color(0xFF3B1F24), Color(0xFF241116)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: AppColors.primaryBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(9),
                decoration: BoxDecoration(
                  color: Colors.white12,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: const Icon(
                  Icons.emoji_events_rounded,
                  color: Color(0xFFFBBF24),
                  size: 22,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'DevOps Arena & 1v1 Battles',
                      style: AppTypography.titleMedium.copyWith(
                        color: Colors.white,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    Text(
                      hasUsername
                          ? '$lpBalance LP available · $lpEarned LP total earned'
                          : 'Claim your @username to duel friends & earn LP',
                      style: AppTypography.bodySmall.copyWith(
                        color: Colors.white70,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              ElevatedButton.icon(
                onPressed: () {
                  final target = hasUsername
                      ? RouteNames.arena
                      : RouteNames.usernameSetup;
                  GoRouter.maybeOf(context)?.push(target);
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFFF43F5E),
                  foregroundColor: Colors.white,
                ),
                icon: const Icon(Icons.bolt_rounded, size: 18),
                label: Text(hasUsername ? 'Open Arena' : 'Claim @username'),
              ),
              OutlinedButton.icon(
                onPressed: () {
                  GoRouter.maybeOf(context)?.push(
                    hasUsername
                        ? RouteNames.quickBattleLobby
                        : RouteNames.usernameSetup,
                  );
                },
                style: OutlinedButton.styleFrom(
                  foregroundColor: Colors.white,
                  side: const BorderSide(color: Colors.white24),
                ),
                icon: const Icon(Icons.quiz_outlined, size: 16),
                label: const Text('Quick Battle'),
              ),
              OutlinedButton.icon(
                onPressed: () {
                  GoRouter.maybeOf(context)?.push(
                    hasUsername
                        ? RouteNames.terminalBattleLobby
                        : RouteNames.usernameSetup,
                  );
                },
                style: OutlinedButton.styleFrom(
                  foregroundColor: Colors.white,
                  side: const BorderSide(color: Colors.white24),
                ),
                icon: const Icon(Icons.terminal_rounded, size: 16),
                label: const Text('Terminal Battle'),
              ),
              OutlinedButton.icon(
                onPressed: () {
                  GoRouter.maybeOf(context)?.push(
                    hasUsername
                        ? RouteNames.incidentResponseLobby
                        : RouteNames.usernameSetup,
                  );
                },
                style: OutlinedButton.styleFrom(
                  foregroundColor: Colors.white,
                  side: const BorderSide(color: Colors.white24),
                ),
                icon: const Icon(Icons.health_and_safety_rounded, size: 16),
                label: const Text('Incident Response'),
              ),
              OutlinedButton.icon(
                onPressed: () {
                  GoRouter.maybeOf(context)?.push(
                    hasUsername ? RouteNames.friends : RouteNames.usernameSetup,
                  );
                },
                style: OutlinedButton.styleFrom(
                  foregroundColor: Colors.white,
                  side: const BorderSide(color: Colors.white24),
                ),
                icon: const Icon(Icons.group_outlined, size: 16),
                label: const Text('Friends'),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
