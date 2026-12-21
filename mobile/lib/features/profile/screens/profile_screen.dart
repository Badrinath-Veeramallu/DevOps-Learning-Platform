import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../../core/router/route_names.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/app_bottom_nav_bar.dart';
import '../../../core/widgets/app_button.dart';
import '../../../core/widgets/app_header_bar.dart';
import '../../../models/learning_points_model.dart';
import '../../../models/user_model.dart';
import '../../../providers/auth_provider.dart';
import '../../learning_points/widgets/lp_wallet_card.dart';
import '../widgets/activity_heatmap.dart';

/// Full feature and UI parity Profile Screen matching Web's `Profile.jsx`.
///
/// Features:
/// - Account details (Avatar, Name, Email, Auth method, Member since)
/// - Inline Name Editing via `authProvider.updateProfile(name)`
/// - 52-week Learning Activity Heatmap backed by `/api/activity?tz=...`
/// - Persistent bottom navigation bar and account logout
class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  bool _isEditingName = false;
  late final TextEditingController _nameController;
  late final TextEditingController _bioController;
  bool _isSavingName = false;
  bool _isSavingPrivacy = false;
  String? _nameError;
  String? _successMessage;
  bool _loadingWallet = false;

  @override
  void initState() {
    super.initState();
    final authProvider = context.read<AuthProvider>();
    _nameController = TextEditingController(
      text: authProvider.user?.name ?? '',
    );
    _bioController = TextEditingController(text: authProvider.user?.bio ?? '');
    WidgetsBinding.instance.addPostFrameCallback((_) => _refreshWallet());
  }

  Future<void> _refreshWallet() async {
    if (!mounted) return;
    setState(() => _loadingWallet = true);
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
      // Quiet fallback to cached wallet
    } finally {
      if (mounted) setState(() => _loadingWallet = false);
    }
  }

  @override
  void dispose() {
    _nameController.dispose();
    _bioController.dispose();
    super.dispose();
  }

  void _handleStartEdit() {
    final authProvider = context.read<AuthProvider>();
    _nameController.text = authProvider.user?.name ?? '';
    _bioController.text = authProvider.user?.bio ?? '';
    setState(() {
      _isEditingName = true;
      _nameError = null;
      _successMessage = null;
    });
  }

  void _handleCancelEdit() {
    final authProvider = context.read<AuthProvider>();
    _nameController.text = authProvider.user?.name ?? '';
    _bioController.text = authProvider.user?.bio ?? '';
    setState(() {
      _isEditingName = false;
      _nameError = null;
    });
  }

  Future<void> _handleSaveProfile() async {
    final trimmed = _nameController.text.trim();
    if (trimmed.isEmpty) {
      setState(() => _nameError = 'Full name is required.');
      return;
    }
    if (trimmed.length < 2) {
      setState(() => _nameError = 'Name must be at least 2 characters long.');
      return;
    }

    setState(() {
      _isSavingName = true;
      _nameError = null;
      _successMessage = null;
    });

    try {
      final authProvider = context.read<AuthProvider>();
      final bioTrimmed = _bioController.text.trim();
      if (bioTrimmed != (authProvider.user?.bio ?? '')) {
        await authProvider.updateProfileDetails(name: trimmed, bio: bioTrimmed);
      } else {
        await authProvider.updateProfile(name: trimmed);
      }
      if (mounted) {
        setState(() {
          _isEditingName = false;
          _isSavingName = false;
          _successMessage = 'Profile updated successfully.';
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _isSavingName = false;
          _nameError = 'Failed to update profile: $e';
        });
      }
    }
  }

  Future<void> _handlePrivacyChanged(UserPrivacyModel updated) async {
    setState(() {
      _isSavingPrivacy = true;
      _nameError = null;
    });
    try {
      await context.read<AuthProvider>().updateProfileDetails(privacy: updated);
      if (mounted) {
        setState(() => _successMessage = 'Privacy settings saved.');
      }
    } catch (e) {
      if (mounted) {
        setState(() => _nameError = 'Failed to update privacy settings: $e');
      }
    } finally {
      if (mounted) setState(() => _isSavingPrivacy = false);
    }
  }

  void _handleLogout() async {
    final authProvider = context.read<AuthProvider>();
    await authProvider.logout();
    if (mounted) {
      context.go(RouteNames.welcome);
    }
  }

  void _handleBottomNavTap(int index) {
    switch (index) {
      case 0:
        context.push(RouteNames.dashboard);
        break;
      case 1:
        context.push(RouteNames.learningPaths);
        break;
      case 2:
        // Already on Profile
        break;
    }
  }

  String _formatMemberSince(DateTime? createdAt) {
    if (createdAt == null) return 'N/A';
    const months = [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ];
    final month = months[createdAt.month - 1];
    return '$month ${createdAt.day}, ${createdAt.year}';
  }

  @override
  Widget build(BuildContext context) {
    final authProvider = context.watch<AuthProvider>();
    final user = authProvider.user;

    final initials = user?.name.isNotEmpty == true
        ? user!.name
              .trim()
              .split(RegExp(r'\s+'))
              .map((p) => p.isEmpty ? '' : p[0])
              .take(2)
              .join()
              .toUpperCase()
        : 'U';

    final authMethod = user?.authProvider == 'google'
        ? 'Google Account'
        : 'Email & Password';

    final memberSince = _formatMemberSince(user?.createdAt);

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppHeaderBar(user: user, authProvider: authProvider),
      bottomNavigationBar: AppBottomNavBar(
        currentIndex: 2,
        onTabSelected: _handleBottomNavTap,
      ),
      body: SafeArea(
        top: false,
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 20),
          physics: const BouncingScrollPhysics(),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Top Back Navigation
              Align(
                alignment: Alignment.centerLeft,
                child: TextButton.icon(
                  onPressed: () {
                    if (context.canPop()) {
                      context.pop();
                    } else {
                      context.go(RouteNames.dashboard);
                    }
                  },
                  icon: const Icon(Icons.arrow_back_ios_new_rounded, size: 14),
                  label: const Text('Back to Dashboard'),
                  style: TextButton.styleFrom(
                    foregroundColor: AppColors.primary,
                    padding: EdgeInsets.zero,
                  ),
                ),
              ),
              const SizedBox(height: 12),

              // Page Title & Subtitle
              Text(
                'My Profile',
                style: AppTypography.displayMedium.copyWith(
                  color: AppColors.textMain,
                  fontWeight: FontWeight.w700,
                  fontSize: 26,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                'Your account and learning activity.',
                style: AppTypography.bodyMedium.copyWith(
                  color: AppColors.textMuted,
                ),
              ),
              const SizedBox(height: 20),

              // Feedback alerts
              if (_successMessage != null) ...[
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 10,
                  ),
                  decoration: BoxDecoration(
                    color: AppColors.successBg,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: AppColors.successBorder),
                  ),
                  child: Row(
                    children: [
                      const Icon(
                        Icons.check_circle_outline,
                        color: AppColors.success,
                        size: 18,
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          _successMessage!,
                          style: AppTypography.bodySmall.copyWith(
                            color: AppColors.success,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
              ],

              if (_nameError != null) ...[
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 10,
                  ),
                  decoration: BoxDecoration(
                    color: AppColors.errorBg,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: AppColors.errorBorder),
                  ),
                  child: Row(
                    children: [
                      const Icon(
                        Icons.error_outline,
                        color: AppColors.error,
                        size: 18,
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          _nameError!,
                          style: AppTypography.bodySmall.copyWith(
                            color: AppColors.error,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
              ],

              // User Info Card
              Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: AppColors.primaryBorder, width: 1),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Avatar & Basic Info
                    Row(
                      children: [
                        CircleAvatar(
                          radius: 28,
                          backgroundColor: AppColors.primary,
                          child: Text(
                            initials,
                            style: AppTypography.titleLarge.copyWith(
                              color: Colors.white,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                        const SizedBox(width: 16),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                user?.name ?? 'Learner',
                                style: AppTypography.titleLarge.copyWith(
                                  color: AppColors.textMain,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                user?.email ?? 'Not signed in',
                                style: AppTypography.bodySmall.copyWith(
                                  color: AppColors.textMuted,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 20),
                    const Divider(color: AppColors.borderDefault, height: 1),
                    const SizedBox(height: 16),

                    // Full Name Editing Row
                    if (_isEditingName) ...[
                      Text(
                        'Full Name',
                        style: AppTypography.bodySmall.copyWith(
                          color: AppColors.textMuted,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 8),
                      TextField(
                        controller: _nameController,
                        style: const TextStyle(color: AppColors.textMain),
                        decoration: InputDecoration(
                          hintText: 'Enter your full name',
                          hintStyle: const TextStyle(
                            color: AppColors.textSubtle,
                          ),
                          filled: true,
                          fillColor: AppColors.inputBackground,
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(10),
                            borderSide: const BorderSide(
                              color: AppColors.borderDefault,
                            ),
                          ),
                          focusedBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(10),
                            borderSide: const BorderSide(
                              color: AppColors.accent,
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 12),
                      Text(
                        'Bio',
                        style: AppTypography.bodySmall.copyWith(
                          color: AppColors.textMuted,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 6),
                      TextField(
                        controller: _bioController,
                        maxLength: 240,
                        maxLines: 2,
                        style: const TextStyle(color: AppColors.textMain),
                        decoration: InputDecoration(
                          hintText:
                              'Share what you are learning or building...',
                          hintStyle: const TextStyle(
                            color: AppColors.textSubtle,
                          ),
                          filled: true,
                          fillColor: AppColors.inputBackground,
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(10),
                            borderSide: const BorderSide(
                              color: AppColors.borderDefault,
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 12),
                      Row(
                        children: [
                          ElevatedButton(
                            onPressed: _isSavingName
                                ? null
                                : _handleSaveProfile,
                            style: ElevatedButton.styleFrom(
                              backgroundColor: AppColors.primary,
                              foregroundColor: Colors.white,
                              padding: const EdgeInsets.symmetric(
                                horizontal: 16,
                                vertical: 10,
                              ),
                            ),
                            child: _isSavingName
                                ? const SizedBox(
                                    width: 16,
                                    height: 16,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2,
                                      color: Colors.white,
                                    ),
                                  )
                                : const Text('Save'),
                          ),
                          const SizedBox(width: 10),
                          TextButton(
                            onPressed: _isSavingName ? null : _handleCancelEdit,
                            style: TextButton.styleFrom(
                              foregroundColor: AppColors.textMuted,
                            ),
                            child: const Text('Cancel'),
                          ),
                        ],
                      ),
                    ] else ...[
                      _buildInfoRow(
                        label: 'Full Name',
                        value: user?.name ?? 'Learner',
                        trailing: TextButton(
                          onPressed: _handleStartEdit,
                          style: TextButton.styleFrom(
                            foregroundColor: AppColors.primary,
                            padding: EdgeInsets.zero,
                            minimumSize: Size.zero,
                            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                          ),
                          child: const Text('Edit'),
                        ),
                      ),
                    ],

                    const SizedBox(height: 14),
                    _buildInfoRow(
                      label: 'Username',
                      value: user?.hasUsername == true
                          ? '@${user!.username}'
                          : 'Not claimed',
                      trailing: user?.hasUsername == true
                          ? null
                          : TextButton(
                              onPressed: () =>
                                  GoRouter.maybeOf(context)
                                      ?.push(RouteNames.usernameSetup),
                              child: const Text('Claim'),
                            ),
                    ),
                    const SizedBox(height: 14),
                    _buildInfoRow(
                      label: 'Friend ID',
                      value: user?.friendId ?? 'Assigned after verify',
                      trailing: user?.friendId != null
                          ? IconButton(
                              icon: const Icon(Icons.copy_rounded, size: 18),
                              tooltip: 'Copy Friend ID',
                              onPressed: () {
                                Clipboard.setData(
                                  ClipboardData(text: user!.friendId!),
                                );
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(
                                    content: Text('Friend ID copied!'),
                                  ),
                                );
                              },
                            )
                          : null,
                    ),
                    if ((user?.bio ?? '').isNotEmpty) ...[
                      const SizedBox(height: 14),
                      _buildInfoRow(label: 'Bio', value: user!.bio),
                    ],
                    const SizedBox(height: 14),
                    _buildInfoRow(
                      label: 'Email Address',
                      value: user?.email ?? '—',
                    ),
                    const SizedBox(height: 14),
                    _buildInfoRow(label: 'Sign-in Method', value: authMethod),
                    const SizedBox(height: 14),
                    _buildInfoRow(label: 'Member Since', value: memberSince),
                  ],
                ),
              ),

              const SizedBox(height: 20),

              // Learning Points Wallet & History
              LpWalletCard(
                wallet: user?.learningPoints ?? const LpWalletModel(),
                isLoading: _loadingWallet && (user?.learningPoints.totalEarned ?? 0) == 0,
                onViewHistory: () => context.push(RouteNames.lpHistory),
              ),

              const SizedBox(height: 20),

              // 52-Week Learning Activity Heatmap
              ActivityHeatmap(apiClient: authProvider.apiClient),

              const SizedBox(height: 20),

              // Settings Section
              _buildSettingsSection(context),

              const SizedBox(height: 24),

              // Logout Button
              AppButton(
                text: 'Sign Out',
                icon: const Icon(Icons.logout_rounded, size: 18),
                variant: ButtonVariant.ghost,
                onPressed: _handleLogout,
              ),

              const SizedBox(height: 30),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildInfoRow({
    required String label,
    required String value,
    Widget? trailing,
  }) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              label,
              style: AppTypography.bodySmall.copyWith(
                color: AppColors.textSubtle,
                fontSize: 11,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              value,
              style: AppTypography.bodyMedium.copyWith(
                color: AppColors.textMain,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
        ?trailing,
      ],
    );
  }

  Widget _buildSettingsSection(BuildContext context) {
    final user = context.read<AuthProvider>().user;
    final privacy = user?.privacy ?? const UserPrivacyModel();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'Social & Arena',
          style: AppTypography.titleMedium.copyWith(
            color: AppColors.textMain,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: 10),
        _buildSettingsNavTile(
          tileKey: const Key('profile_arena_tile'),
          icon: Icons.emoji_events_outlined,
          title: 'DevOps Arena',
          subtitle:
              'Level ${user?.arena.level ?? 1} · ${user?.arena.league ?? 'Bronze'} · 1v1 Battles',
          onTap: () => context.push(RouteNames.arena),
        ),
        const SizedBox(height: 10),
        _buildSettingsNavTile(
          tileKey: const Key('profile_friends_tile'),
          icon: Icons.group_outlined,
          title: 'Friends & Requests',
          subtitle: 'Search @username or Friend ID to duel',
          onTap: () => context.push(RouteNames.friends),
        ),
        const SizedBox(height: 18),
        Text(
          'Privacy Controls',
          style: AppTypography.titleMedium.copyWith(
            color: AppColors.textMain,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: 8),
        Container(
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: AppColors.primaryBorder, width: 1),
          ),
          child: Column(
            children: [
              SwitchListTile(
                title: const Text('Show Learning Progress'),
                subtitle: const Text('Visible to friends on your profile'),
                value: privacy.showLearningProgress,
                onChanged: _isSavingPrivacy
                    ? null
                    : (v) => _handlePrivacyChanged(
                        privacy.copyWith(showLearningProgress: v),
                      ),
              ),
              const Divider(height: 1),
              SwitchListTile(
                title: const Text('Show Streaks & Achievements'),
                subtitle: const Text('Display active streak on friend view'),
                value: privacy.showStreaksAndAchievements,
                onChanged: _isSavingPrivacy
                    ? null
                    : (v) => _handlePrivacyChanged(
                        privacy.copyWith(showStreaksAndAchievements: v),
                      ),
              ),
              const Divider(height: 1),
              SwitchListTile(
                title: const Text('Show Arena Activity'),
                subtitle: const Text('Share milestones and match completions'),
                value: privacy.showArenaActivity,
                onChanged: _isSavingPrivacy
                    ? null
                    : (v) => _handlePrivacyChanged(
                        privacy.copyWith(showArenaActivity: v),
                      ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 18),
        Text(
          'Settings',
          style: AppTypography.titleMedium.copyWith(
            color: AppColors.textMain,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: 10),
        Material(
          color: AppColors.surface,
          borderRadius: BorderRadius.circular(16),
          child: InkWell(
            key: const Key('profile_notification_preferences_tile'),
            onTap: () => context.push(RouteNames.notificationSettings),
            borderRadius: BorderRadius.circular(16),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: AppColors.primaryBorder, width: 1),
              ),
              child: Row(
                children: [
                  Container(
                    width: 40,
                    height: 40,
                    decoration: BoxDecoration(
                      color: AppColors.primarySubtle,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: const Icon(
                      Icons.notifications_outlined,
                      color: AppColors.primary,
                      size: 22,
                    ),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Notification Preferences',
                          style: AppTypography.bodyMedium.copyWith(
                            color: AppColors.textMain,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          'Streak warnings, milestones, quiet hours',
                          style: AppTypography.bodySmall.copyWith(
                            color: AppColors.textMuted,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 8),
                  const Icon(
                    Icons.chevron_right_rounded,
                    color: AppColors.textMuted,
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildSettingsNavTile({
    Key? tileKey,
    required IconData icon,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
  }) {
    return Material(
      color: AppColors.surface,
      borderRadius: BorderRadius.circular(16),
      child: InkWell(
        key: tileKey,
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: AppColors.primaryBorder, width: 1),
          ),
          child: Row(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: AppColors.primarySubtle,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(icon, color: AppColors.primary, size: 22),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: AppTypography.bodyMedium.copyWith(
                        color: AppColors.textMain,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      style: AppTypography.bodySmall.copyWith(
                        color: AppColors.textMuted,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              const Icon(
                Icons.chevron_right_rounded,
                color: AppColors.textMuted,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
