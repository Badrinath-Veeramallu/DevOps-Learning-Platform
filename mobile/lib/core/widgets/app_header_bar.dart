import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../router/route_names.dart';
import '../theme/app_colors.dart';
import '../theme/app_typography.dart';
import 'learnops_logo.dart';
import '../../models/user_model.dart';
import '../../providers/auth_provider.dart';
import '../../features/profile/widgets/user_profile_sheet.dart';

/// Top Application Header Bar matching Web's `Navbar.jsx`.
class AppHeaderBar extends StatelessWidget implements PreferredSizeWidget {
  final UserModel? user;
  final AuthProvider authProvider;
  final bool showProfileAvatar;

  const AppHeaderBar({
    super.key,
    required this.user,
    required this.authProvider,
    this.showProfileAvatar = true,
  });

  @override
  Size get preferredSize => const Size.fromHeight(60);

  @override
  Widget build(BuildContext context) {
    final initials = user?.name.isNotEmpty == true
        ? user!.name
              .trim()
              .split(' ')
              .map((p) => p.isEmpty ? '' : p[0])
              .take(2)
              .join()
              .toUpperCase()
        : 'U';

    return AppBar(
      backgroundColor: AppColors.background,
      elevation: 0,
      scrolledUnderElevation: 0,
      titleSpacing: 16,
      toolbarHeight: 60,
      title: Align(
        alignment: Alignment.centerLeft,
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxHeight: 34, maxWidth: 168),
          child: const LearnOpsLogo.horizontal(height: 32),
        ),
      ),
      actions: [
        if (user != null) ...[
          IconButton(
            key: const Key('header_arena_button'),
            tooltip: 'DevOps Arena',
            visualDensity: VisualDensity.compact,
            onPressed: () {
              GoRouter.maybeOf(context)?.push(RouteNames.arena);
            },
            icon: const Icon(
              Icons.emoji_events_outlined,
              color: AppColors.primary,
              size: 22,
            ),
          ),
          IconButton(
            key: const Key('header_friends_button'),
            tooltip: 'Friends',
            visualDensity: VisualDensity.compact,
            onPressed: () {
              GoRouter.maybeOf(context)?.push(RouteNames.friends);
            },
            icon: const Icon(
              Icons.group_outlined,
              color: AppColors.primary,
              size: 22,
            ),
          ),
        ],
        if (showProfileAvatar && user != null)
          Padding(
            padding: const EdgeInsets.only(right: 16),
            child: Container(
              padding: const EdgeInsets.all(2),
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(color: AppColors.primaryBorder, width: 1.5),
              ),
              child: GestureDetector(
                key: const Key('profile_avatar_button'),
                behavior: HitTestBehavior.opaque,
                onTap: () {
                  UserProfileSheet.show(
                    context,
                    user: user!,
                    authProvider: authProvider,
                  );
                },
                child: CircleAvatar(
                  radius: 16,
                  backgroundColor: AppColors.primary,
                  child: Text(
                    initials,
                    style: AppTypography.bodySmall.copyWith(
                      color: Colors.white,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ),
            ),
          ),
      ],
      bottom: PreferredSize(
        preferredSize: const Size.fromHeight(1),
        child: Container(color: AppColors.borderDefault, height: 1),
      ),
    );
  }
}
