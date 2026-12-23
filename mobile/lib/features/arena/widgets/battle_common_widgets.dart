import 'package:flutter/material.dart';

import '../../../core/router/route_names.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';

/// Resolves the canonical route path for any supported 1v1 Battle mode.
String battleRouteForMode(String battleMode, [String? battleId]) {
  final suffix = (battleId != null && battleId.isNotEmpty) ? '/$battleId' : '';
  if (battleMode == 'incident_response') {
    return '${RouteNames.incidentResponseLobby}$suffix';
  }
  if (battleMode == 'terminal_battle') {
    return '${RouteNames.terminalBattleLobby}$suffix';
  }
  return '${RouteNames.quickBattleLobby}$suffix';
}

/// Human-friendly battle mode title shared across Arena, Friends & Notifications.
String battleModeDisplayName(String battleMode) {
  switch (battleMode) {
    case 'incident_response':
      return 'Incident Response';
    case 'terminal_battle':
      return 'Terminal Battle';
    case 'quick_battle':
    default:
      return 'Quick Battle';
  }
}

String formatClockMs(int ms) {
  final safeSec = (ms / 1000).ceil().clamp(0, 86400);
  final mins = (safeSec ~/ 60).toString().padLeft(2, '0');
  final secs = (safeSec % 60).toString().padLeft(2, '0');
  return '$mins:$secs';
}

String formatTimeTakenMs(int? ms) {
  if (ms == null || ms <= 0) return '—';
  final totalSec = (ms / 1000).round();
  final mins = totalSec ~/ 60;
  final secs = totalSec % 60;
  if (mins > 0) return '${mins}m ${secs}s';
  return '${secs}s';
}

String formatRelativeTime(DateTime? dt) {
  if (dt == null) return '';
  final diff = DateTime.now().difference(dt.toLocal());
  if (diff.inSeconds < 45) return 'Just now';
  if (diff.inMinutes < 60) return '${diff.inMinutes}m ago';
  if (diff.inHours < 24) return '${diff.inHours}h ago';
  if (diff.inDays < 7) return '${diff.inDays}d ago';
  return '${dt.day}/${dt.month}/${dt.year}';
}

String computeInitials(String name) {
  final trimmed = name.trim();
  if (trimmed.isEmpty) return 'P';
  final parts = trimmed.split(RegExp(r'\s+'));
  return parts
      .where((p) => p.isNotEmpty)
      .take(2)
      .map((p) => p[0].toUpperCase())
      .join();
}

Color leagueAccentColor(String league) {
  switch (league) {
    case 'Legend':
      return const Color(0xFF9333EA);
    case 'Diamond':
      return const Color(0xFF0284C7);
    case 'Gold':
      return const Color(0xFFD97706);
    case 'Silver':
      return const Color(0xFF64748B);
    case 'Bronze':
    default:
      return const Color(0xFFB45309);
  }
}

class PlayerAvatarBadge extends StatelessWidget {
  final String name;
  final String avatarUrl;
  final double radius;
  final Color? backgroundColor;

  const PlayerAvatarBadge({
    super.key,
    required this.name,
    this.avatarUrl = '',
    this.radius = 20,
    this.backgroundColor,
  });

  @override
  Widget build(BuildContext context) {
    final bg = backgroundColor ?? AppColors.primary;
    final trimmedUrl = avatarUrl.trim();
    if (trimmedUrl.isNotEmpty &&
        (trimmedUrl.startsWith('http://') ||
            trimmedUrl.startsWith('https://'))) {
      return CircleAvatar(
        radius: radius,
        backgroundColor: bg,
        child: ClipOval(
          child: Image.network(
            trimmedUrl,
            width: radius * 2,
            height: radius * 2,
            fit: BoxFit.cover,
            errorBuilder: (_, _, _) =>
                _InitialsText(name: name, radius: radius),
          ),
        ),
      );
    }
    return CircleAvatar(
      radius: radius,
      backgroundColor: bg,
      child: _InitialsText(name: name, radius: radius),
    );
  }
}

class _InitialsText extends StatelessWidget {
  final String name;
  final double radius;

  const _InitialsText({required this.name, required this.radius});

  @override
  Widget build(BuildContext context) {
    return Text(
      computeInitials(name),
      style: TextStyle(
        color: Colors.white,
        fontWeight: FontWeight.w700,
        fontSize: (radius * 0.72).clamp(11.0, 22.0),
      ),
    );
  }
}

class LeagueBadgeChip extends StatelessWidget {
  final String league;
  final bool darkSurface;

  const LeagueBadgeChip({
    super.key,
    required this.league,
    this.darkSurface = false,
  });

  @override
  Widget build(BuildContext context) {
    final color = leagueAccentColor(league);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: darkSurface ? 0.2 : 0.12),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: color.withValues(alpha: 0.45)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(Icons.shield_rounded, size: 13, color: color),
          const SizedBox(width: 4),
          Text(
            league,
            style: AppTypography.badgeText.copyWith(
              color: darkSurface ? Colors.white : color,
              fontWeight: FontWeight.w700,
              fontSize: 11,
            ),
          ),
        ],
      ),
    );
  }
}
