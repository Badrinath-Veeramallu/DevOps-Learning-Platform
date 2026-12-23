import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../../core/api/api_exceptions.dart';
import '../../../core/router/route_names.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/app_bottom_nav_bar.dart';
import '../../../core/widgets/app_header_bar.dart';
import '../../../models/arena_models.dart';
import '../../../providers/auth_provider.dart';
import '../../arena/widgets/battle_common_widgets.dart';

/// Public profile screen for both `/friends/:identifier` and `/arena/player/:userId`.
///
/// Respects backend privacy controls (`canViewLearningProgress`, `canViewStreaks`).
class FriendProfileScreen extends StatefulWidget {
  final String identifier;
  final bool isArenaProfile;

  const FriendProfileScreen({
    super.key,
    required this.identifier,
    this.isArenaProfile = false,
  });

  @override
  State<FriendProfileScreen> createState() => _FriendProfileScreenState();
}

class _FriendProfileScreenState extends State<FriendProfileScreen> {
  bool _loading = true;
  bool _busy = false;
  String? _error;
  String? _statusMsg;
  FriendPublicProfile? _profile;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _loadProfile());
  }

  Future<void> _loadProfile() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    final api = context.read<AuthProvider>().apiClient;
    try {
      final profile = widget.isArenaProfile
          ? await api.getArenaPlayerProfile(widget.identifier)
          : await api.getFriendPublicProfile(widget.identifier);
      if (!mounted) return;
      setState(() => _profile = profile);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (_) {
      if (mounted) setState(() => _error = 'Failed to load player profile.');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _runFriendAction(
    Future<void> Function() fn,
    String successMessage,
  ) async {
    setState(() {
      _busy = true;
      _error = null;
      _statusMsg = null;
    });
    try {
      await fn();
      if (!mounted) return;
      setState(() => _statusMsg = successMessage);
      await _loadProfile();
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _challengeFriend(String battleMode) async {
    final p = _profile;
    if (p == null) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    final api = context.read<AuthProvider>().apiClient;
    try {
      final inv = await api.sendBattleInvitation(
        opponentId: p.id,
        battleMode: battleMode,
      );
      if (!mounted) return;
      final modeLabel = battleModeDisplayName(battleMode);
      setState(() {
        _statusMsg = '$modeLabel invitation sent to ${p.name}!';
      });
      if (inv.id.isNotEmpty) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('$modeLabel challenge sent to ${p.name}!'),
            backgroundColor: AppColors.primary,
          ),
        );
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final authProvider = context.watch<AuthProvider>();
    final currentUser = authProvider.user;
    final p = _profile;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppHeaderBar(user: currentUser, authProvider: authProvider),
      bottomNavigationBar: AppBottomNavBar(
        currentIndex: 0,
        onTabSelected: (idx) {
          if (idx == 0) context.go(RouteNames.dashboard);
          if (idx == 1) context.go(RouteNames.learningPaths);
          if (idx == 2) context.push(RouteNames.profile);
        },
      ),
      body: SafeArea(
        top: false,
        child: _loading && p == null
            ? const Center(child: CircularProgressIndicator())
            : RefreshIndicator(
                onRefresh: _loadProfile,
                child: ListView(
                  padding: const EdgeInsets.all(20),
                  children: [
                    Align(
                      alignment: Alignment.centerLeft,
                      child: TextButton.icon(
                        onPressed: () => context.canPop()
                            ? context.pop()
                            : context.go(RouteNames.friends),
                        icon: const Icon(
                          Icons.arrow_back_ios_new_rounded,
                          size: 14,
                        ),
                        label: const Text('Back'),
                      ),
                    ),
                    if (_error != null) ...[
                      Container(
                        padding: const EdgeInsets.all(12),
                        margin: const EdgeInsets.only(bottom: 12),
                        decoration: BoxDecoration(
                          color: AppColors.errorBg,
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: AppColors.errorBorder),
                        ),
                        child: Text(
                          _error!,
                          style: AppTypography.bodySmall.copyWith(
                            color: AppColors.errorText,
                          ),
                        ),
                      ),
                    ],
                    if (_statusMsg != null) ...[
                      Container(
                        padding: const EdgeInsets.all(12),
                        margin: const EdgeInsets.only(bottom: 12),
                        decoration: BoxDecoration(
                          color: AppColors.successBg,
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: AppColors.successBorder),
                        ),
                        child: Text(
                          _statusMsg!,
                          style: AppTypography.bodySmall.copyWith(
                            color: AppColors.success,
                          ),
                        ),
                      ),
                    ],
                    if (p != null) ...[
                      Container(
                        padding: const EdgeInsets.all(20),
                        decoration: BoxDecoration(
                          color: AppColors.surface,
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(color: AppColors.primaryBorder),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                PlayerAvatarBadge(
                                  name: p.name,
                                  avatarUrl: p.avatar,
                                  radius: 28,
                                ),
                                const SizedBox(width: 14),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        p.name,
                                        style: AppTypography.titleLarge
                                            .copyWith(
                                              fontWeight: FontWeight.w700,
                                            ),
                                      ),
                                      Text(
                                        [
                                          if (p.username != null)
                                            '@${p.username}',
                                          if (p.friendId != null) p.friendId!,
                                        ].join(' · '),
                                        style: AppTypography.bodySmall.copyWith(
                                          color: AppColors.textMuted,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                            if (p.bio.isNotEmpty) ...[
                              const SizedBox(height: 12),
                              Text(p.bio, style: AppTypography.bodyMedium),
                            ],
                            if (p.relationshipStatus != 'self' &&
                                !p.isBlockedByMe &&
                                !widget.isArenaProfile) ...[
                              const SizedBox(height: 6),
                              Text(
                                '${p.mutualFriendsCount} mutual ${p.mutualFriendsCount == 1 ? 'friend' : 'friends'}',
                                style: AppTypography.bodySmall.copyWith(
                                  color: AppColors.textMuted,
                                ),
                              ),
                            ],
                            const SizedBox(height: 16),
                            if (p.id != currentUser?.id &&
                                p.relationshipStatus != 'self')
                              Wrap(
                                spacing: 8,
                                runSpacing: 8,
                                children: [
                                  if (p.relationshipStatus == 'friends') ...[
                                    ElevatedButton.icon(
                                      onPressed: _busy
                                          ? null
                                          : () => _challengeFriend(
                                              'quick_battle',
                                            ),
                                      style: ElevatedButton.styleFrom(
                                        backgroundColor: AppColors.primary,
                                        foregroundColor: Colors.white,
                                      ),
                                      icon: const Icon(
                                        Icons.bolt_rounded,
                                        size: 18,
                                      ),
                                      label: const Text('Quick Battle'),
                                    ),
                                    OutlinedButton.icon(
                                      onPressed: _busy
                                          ? null
                                          : () => _challengeFriend(
                                              'terminal_battle',
                                            ),
                                      icon: const Icon(
                                        Icons.terminal_rounded,
                                        size: 18,
                                      ),
                                      label: const Text('Terminal Battle'),
                                    ),
                                    OutlinedButton.icon(
                                      onPressed: _busy
                                          ? null
                                          : () => _challengeFriend(
                                              'incident_response',
                                            ),
                                      icon: const Icon(
                                        Icons.health_and_safety_rounded,
                                        size: 18,
                                      ),
                                      label: const Text('Incident Response'),
                                    ),
                                    OutlinedButton(
                                      onPressed: _busy
                                          ? null
                                          : () => _runFriendAction(
                                              () => context
                                                  .read<AuthProvider>()
                                                  .apiClient
                                                  .removeFriend(p.id),
                                              'Friend removed.',
                                            ),
                                      child: const Text('Remove Friend'),
                                    ),
                                  ] else if (p.relationshipStatus ==
                                      'none') ...[
                                    ElevatedButton.icon(
                                      onPressed: _busy
                                          ? null
                                          : () => _runFriendAction(
                                              () => context
                                                  .read<AuthProvider>()
                                                  .apiClient
                                                  .sendFriendRequest(
                                                    targetUserId: p.id,
                                                  ),
                                              'Friend request sent.',
                                            ),
                                      style: ElevatedButton.styleFrom(
                                        backgroundColor: AppColors.primary,
                                        foregroundColor: Colors.white,
                                      ),
                                      icon: const Icon(
                                        Icons.person_add_alt_1_rounded,
                                        size: 18,
                                      ),
                                      label: const Text('Add Friend'),
                                    ),
                                  ] else if (p.relationshipStatus ==
                                      'request_sent') ...[
                                    OutlinedButton(
                                      onPressed: _busy || p.friendshipId == null
                                          ? null
                                          : () => _runFriendAction(
                                              () => context
                                                  .read<AuthProvider>()
                                                  .apiClient
                                                  .cancelFriendRequest(
                                                    p.friendshipId!,
                                                  ),
                                              'Friend request cancelled.',
                                            ),
                                      child: const Text(
                                        'Request Sent (Cancel)',
                                      ),
                                    ),
                                  ] else if (p.relationshipStatus ==
                                      'request_received') ...[
                                    ElevatedButton(
                                      onPressed: _busy || p.friendshipId == null
                                          ? null
                                          : () => _runFriendAction(
                                              () => context
                                                  .read<AuthProvider>()
                                                  .apiClient
                                                  .acceptFriendRequest(
                                                    p.friendshipId!,
                                                  ),
                                              'Friend request accepted.',
                                            ),
                                      style: ElevatedButton.styleFrom(
                                        backgroundColor: AppColors.primary,
                                        foregroundColor: Colors.white,
                                      ),
                                      child: const Text('Accept Request'),
                                    ),
                                    OutlinedButton(
                                      onPressed: _busy || p.friendshipId == null
                                          ? null
                                          : () => _runFriendAction(
                                              () => context
                                                  .read<AuthProvider>()
                                                  .apiClient
                                                  .rejectFriendRequest(
                                                    p.friendshipId!,
                                                  ),
                                              'Friend request declined.',
                                            ),
                                      child: const Text('Reject'),
                                    ),
                                  ] else if (p.relationshipStatus ==
                                      'rejected_cooldown') ...[
                                    const Chip(
                                      label: Text('Declined Recently'),
                                    ),
                                  ],
                                  if (p.isBlockedByMe)
                                    OutlinedButton(
                                      onPressed: _busy
                                          ? null
                                          : () => _runFriendAction(
                                              () => context
                                                  .read<AuthProvider>()
                                                  .apiClient
                                                  .unblockUser(p.id),
                                              'User unblocked.',
                                            ),
                                      child: const Text('Unblock'),
                                    )
                                  else
                                    TextButton.icon(
                                      onPressed: _busy
                                          ? null
                                          : () => _runFriendAction(
                                              () => context
                                                  .read<AuthProvider>()
                                                  .apiClient
                                                  .blockUser(p.id),
                                              'User blocked.',
                                            ),
                                      icon: const Icon(
                                        Icons.block_rounded,
                                        size: 16,
                                        color: AppColors.error,
                                      ),
                                      label: const Text(
                                        'Block',
                                        style: TextStyle(
                                          color: AppColors.error,
                                        ),
                                      ),
                                    ),
                                ],
                              ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 16),
                      if (!p.isBlockedByMe) ...[
                        Container(
                          padding: const EdgeInsets.all(16),
                          decoration: BoxDecoration(
                            color: AppColors.surface,
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(color: AppColors.borderDefault),
                          ),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.spaceAround,
                            children: [
                              _MetricColumn(
                                label: 'Total LP Earned',
                                value: '${p.totalEarned} LP',
                              ),
                              if (p.wallet != null) ...[
                                _MetricColumn(
                                  label: 'Available',
                                  value: '${p.wallet!.balance} LP',
                                ),
                                _MetricColumn(
                                  label: 'Spent',
                                  value: '${p.wallet!.totalSpent} LP',
                                ),
                              ] else if (p.canViewStreaks == true) ...[
                                _MetricColumn(
                                  label: 'Current Streak',
                                  value: '${p.currentStreak ?? 0} days',
                                ),
                                _MetricColumn(
                                  label: 'Best Streak',
                                  value: '${p.longestStreak ?? 0} days',
                                ),
                              ],
                            ],
                          ),
                        ),
                        const SizedBox(height: 16),
                      ],
                      if (!p.isBlockedByMe &&
                          p.wallet != null &&
                          p.canViewStreaks == true) ...[
                        Container(
                          padding: const EdgeInsets.all(16),
                          decoration: BoxDecoration(
                            color: AppColors.surface,
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(color: AppColors.borderDefault),
                          ),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.spaceAround,
                            children: [
                              _MetricColumn(
                                label: 'Current Streak',
                                value: '${p.currentStreak ?? 0} days',
                              ),
                              _MetricColumn(
                                label: 'Best Streak',
                                value: '${p.longestStreak ?? 0} days',
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 16),
                      ] else if (!p.isBlockedByMe &&
                          p.canViewStreaks == false) ...[
                        Container(
                          padding: const EdgeInsets.all(16),
                          decoration: BoxDecoration(
                            color: AppColors.surface,
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(color: AppColors.borderDefault),
                          ),
                          child: Text(
                            'This learner has hidden streaks and achievements.',
                            style: AppTypography.bodySmall.copyWith(
                              color: AppColors.textMuted,
                            ),
                          ),
                        ),
                        const SizedBox(height: 16),
                      ],
                      if (!p.isBlockedByMe &&
                          p.canViewStreaks == true &&
                          p.achievements.isNotEmpty) ...[
                        Container(
                          padding: const EdgeInsets.all(16),
                          decoration: BoxDecoration(
                            color: AppColors.surface,
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(color: AppColors.borderDefault),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Achievements (${p.achievements.length})',
                                style: AppTypography.titleMedium.copyWith(
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              const SizedBox(height: 10),
                              ...p.achievements.map(
                                (ach) => Padding(
                                  padding: const EdgeInsets.only(bottom: 8),
                                  child: Row(
                                    children: [
                                      const Icon(
                                        Icons.emoji_events_rounded,
                                        size: 18,
                                        color: AppColors.primary,
                                      ),
                                      const SizedBox(width: 8),
                                      Expanded(
                                        child: Text(
                                          ach.title,
                                          style: AppTypography.bodySmall
                                              .copyWith(
                                                fontWeight: FontWeight.w700,
                                              ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 16),
                      ],
                      if (p.canViewLearningProgress == true &&
                          p.pathways.isNotEmpty) ...[
                        Container(
                          padding: const EdgeInsets.all(16),
                          decoration: BoxDecoration(
                            color: AppColors.surface,
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(color: AppColors.borderDefault),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Learning Progress (${p.overallProgressPercent ?? 0}%)',
                                style: AppTypography.titleMedium.copyWith(
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              const SizedBox(height: 12),
                              ...p.pathways.map(
                                (pw) => Padding(
                                  padding: const EdgeInsets.only(bottom: 10),
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Row(
                                        mainAxisAlignment:
                                            MainAxisAlignment.spaceBetween,
                                        children: [
                                          Text(
                                            pw.pathwayId.toUpperCase(),
                                            style: AppTypography.badgeText
                                                .copyWith(
                                                  fontWeight: FontWeight.w700,
                                                ),
                                          ),
                                          Text(
                                            '${pw.completed}/${pw.total} (${pw.percent}%)',
                                            style: AppTypography.bodySmall,
                                          ),
                                        ],
                                      ),
                                      const SizedBox(height: 4),
                                      ClipRRect(
                                        borderRadius: BorderRadius.circular(6),
                                        child: LinearProgressIndicator(
                                          value: (pw.percent / 100).clamp(
                                            0.0,
                                            1.0,
                                          ),
                                          minHeight: 7,
                                          backgroundColor:
                                              AppColors.primarySubtle,
                                          color: AppColors.primary,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ] else if (p.canViewLearningProgress == false) ...[
                        Container(
                          padding: const EdgeInsets.all(16),
                          decoration: BoxDecoration(
                            color: AppColors.surface,
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(color: AppColors.borderDefault),
                          ),
                          child: Text(
                            'Learning progress is set to private.',
                            style: AppTypography.bodySmall.copyWith(
                              color: AppColors.textMuted,
                            ),
                          ),
                        ),
                      ],
                    ],
                  ],
                ),
              ),
      ),
    );
  }
}

class _MetricColumn extends StatelessWidget {
  final String label;
  final String value;

  const _MetricColumn({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(label, style: AppTypography.bodySmall),
        const SizedBox(height: 4),
        Text(
          value,
          style: AppTypography.titleMedium.copyWith(
            fontWeight: FontWeight.w700,
            color: AppColors.primary,
          ),
        ),
      ],
    );
  }
}
