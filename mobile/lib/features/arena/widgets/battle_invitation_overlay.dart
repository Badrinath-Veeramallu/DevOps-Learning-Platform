import 'dart:async';

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../core/api/api_client.dart';
import '../../../core/api/api_exceptions.dart';
import '../../../core/router/route_names.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../models/arena_models.dart';
import '../../../providers/auth_provider.dart';
import '../services/battle_socket_service.dart';
import 'battle_common_widgets.dart';

/// Global real-time overlay banner for incoming 1v1 battle invitations
/// and instant challenger navigation when an invitation is accepted.
///
/// Mirrors Web's `BattleInvitationToast.jsx`.
class BattleInvitationOverlay extends StatefulWidget {
  final AuthProvider authProvider;
  final ApiClient apiClient;
  final GoRouter router;
  final Widget child;

  const BattleInvitationOverlay({
    super.key,
    required this.authProvider,
    required this.apiClient,
    required this.router,
    required this.child,
  });

  @override
  State<BattleInvitationOverlay> createState() =>
      _BattleInvitationOverlayState();
}

class _BattleInvitationOverlayState extends State<BattleInvitationOverlay> {
  final List<BattleInvitationModel> _invitations = [];
  StreamSubscription<Map<String, dynamic>>? _invSub;
  StreamSubscription<Map<String, dynamic>>? _declinedSub;
  StreamSubscription<Map<String, dynamic>>? _acceptedSub;
  StreamSubscription<bool>? _connSub;
  String? _busyId;
  String? _lastUserId;

  @override
  void initState() {
    super.initState();
    widget.authProvider.addListener(_onAuthChanged);
    _invSub = BattleSocketService().onInvitation.listen(_handleIncomingInvite);
    _declinedSub = BattleSocketService().onInvitationDeclined.listen(
      _handleRemovedInvite,
    );
    _acceptedSub = BattleSocketService().onInvitationAccepted.listen(
      _handleAcceptedInvite,
    );
    _connSub = BattleSocketService().onConnectionChanged.listen((connected) {
      if (connected) _loadPendingInvitations();
    });
    _onAuthChanged();
  }

  @override
  void dispose() {
    widget.authProvider.removeListener(_onAuthChanged);
    _invSub?.cancel();
    _declinedSub?.cancel();
    _acceptedSub?.cancel();
    _connSub?.cancel();
    super.dispose();
  }

  Future<void> _loadPendingInvitations() async {
    final user = widget.authProvider.user;
    if (user == null || !user.hasUsername) return;
    try {
      final res = await widget.apiClient.getBattleInvitations();
      if (!mounted) return;
      setState(() {
        _invitations
          ..clear()
          ..addAll(res.received.take(3));
      });
    } catch (_) {
      // Non-fatal background refresh
    }
  }

  void _onAuthChanged() {
    final user = widget.authProvider.user;
    if (user == null || !user.hasUsername) {
      _lastUserId = null;
      BattleSocketService().disconnect();
      if (_invitations.isNotEmpty && mounted) {
        setState(() => _invitations.clear());
      }
      return;
    }

    if (_lastUserId != user.id) {
      _lastUserId = user.id;
      BattleSocketService().ensureConnected();
      _loadPendingInvitations();
    }
  }

  void _handleIncomingInvite(Map<String, dynamic> payload) {
    final id = (payload['battleId'] ?? payload['id'] ?? '').toString();
    if (id.isEmpty || !mounted) return;
    final invite = BattleInvitationModel.fromJson(payload);
    setState(() {
      _invitations.removeWhere((item) => item.id == invite.id);
      _invitations.insert(0, invite);
      if (_invitations.length > 3) {
        _invitations.removeRange(3, _invitations.length);
      }
    });
  }

  void _handleRemovedInvite(Map<String, dynamic> payload) {
    final id = (payload['battleId'] ?? payload['id'] ?? '').toString();
    if (id.isEmpty || !mounted) return;
    setState(() {
      _invitations.removeWhere((item) => item.id == id);
    });
  }

  void _handleAcceptedInvite(Map<String, dynamic> payload) {
    final id = (payload['battleId'] ?? payload['id'] ?? '').toString();
    final mode = (payload['battleMode'] ?? 'quick_battle').toString();
    if (id.isEmpty || !mounted) return;
    setState(() {
      _invitations.removeWhere((item) => item.id == id);
    });
    final targetPath = battleRouteForMode(mode, id);
    final currentPath =
        widget.router.routerDelegate.currentConfiguration.uri.path;
    if (currentPath != targetPath) {
      widget.router.go(targetPath);
    }
  }

  Future<void> _acceptInvite(BattleInvitationModel invite) async {
    setState(() => _busyId = invite.id);
    try {
      await widget.apiClient.acceptBattleInvitation(invite.id);
      if (!mounted) return;
      setState(() {
        _invitations.removeWhere((item) => item.id == invite.id);
        _busyId = null;
      });
      widget.router.go(battleRouteForMode(invite.battleMode, invite.id));
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _invitations.removeWhere((item) => item.id == invite.id);
        _busyId = null;
      });
      await _loadPendingInvitations();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.message), backgroundColor: AppColors.error),
      );
    } catch (_) {
      if (mounted) setState(() => _busyId = null);
    }
  }

  Future<void> _declineInvite(BattleInvitationModel invite) async {
    setState(() => _busyId = invite.id);
    try {
      await widget.apiClient.declineBattleInvitation(invite.id);
    } catch (_) {
      // Remove card even if already cancelled/expired
    } finally {
      if (mounted) {
        setState(() {
          _invitations.removeWhere((item) => item.id == invite.id);
          _busyId = null;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        widget.child,
        if (_invitations.isNotEmpty)
          Positioned(
            top: MediaQuery.of(context).padding.top + 8,
            left: 12,
            right: 12,
            child: Material(
              color: Colors.transparent,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: _invitations.map((invite) {
                  final isBusy = _busyId == invite.id;
                  final modeLabel = battleModeDisplayName(invite.battleMode);
                  final icon = invite.battleMode == 'incident_response'
                      ? Icons.health_and_safety_rounded
                      : invite.battleMode == 'terminal_battle'
                      ? Icons.terminal_rounded
                      : Icons.bolt_rounded;
                  return Container(
                    margin: const EdgeInsets.only(bottom: 8),
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: const Color(0xFF1F1116),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(
                        color: const Color(0xFFEC4899).withValues(alpha: 0.45),
                      ),
                      boxShadow: const [
                        BoxShadow(
                          color: Color(0x55000000),
                          blurRadius: 16,
                          offset: Offset(0, 6),
                        ),
                      ],
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Row(
                          children: [
                            PlayerAvatarBadge(
                              name: invite.challenger.name,
                              avatarUrl: invite.challenger.avatar,
                              radius: 18,
                              backgroundColor: AppColors.accent,
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Icon(
                                        icon,
                                        size: 14,
                                        color: const Color(0xFFFBBF24),
                                      ),
                                      const SizedBox(width: 4),
                                      Text(
                                        '1v1 $modeLabel Challenge',
                                        style: AppTypography.badgeText.copyWith(
                                          color: const Color(0xFFFBBF24),
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    '${invite.challenger.name} (@${invite.challenger.username ?? 'friend'})',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: AppTypography.bodyMedium.copyWith(
                                      color: Colors.white,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            IconButton(
                              visualDensity: VisualDensity.compact,
                              onPressed: () {
                                setState(() {
                                  _invitations.removeWhere(
                                    (i) => i.id == invite.id,
                                  );
                                });
                              },
                              icon: const Icon(
                                Icons.close_rounded,
                                color: Colors.white70,
                                size: 18,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.end,
                          children: [
                            TextButton(
                              onPressed: isBusy
                                  ? null
                                  : () => _declineInvite(invite),
                              child: const Text(
                                'Decline',
                                style: TextStyle(color: Colors.white70),
                              ),
                            ),
                            const SizedBox(width: 8),
                            ElevatedButton.icon(
                              onPressed: isBusy
                                  ? null
                                  : () => _acceptInvite(invite),
                              style: ElevatedButton.styleFrom(
                                backgroundColor: AppColors.primary,
                                foregroundColor: Colors.white,
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 14,
                                  vertical: 8,
                                ),
                              ),
                              icon: Icon(
                                invite.battleMode == 'incident_response'
                                    ? Icons.health_and_safety_rounded
                                    : invite.battleMode == 'terminal_battle'
                                    ? Icons.terminal_rounded
                                    : Icons.play_arrow_rounded,
                                size: 16,
                              ),
                              label: Text(
                                isBusy ? 'Starting...' : 'Accept Battle',
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  );
                }).toList(),
              ),
            ),
          ),
      ],
    );
  }
}

/// Safe helper for navigating to Arena/Friends routes even without RouteNames import outside.
void pushOrGoArenaRoute(BuildContext context, String location) {
  final router = GoRouter.maybeOf(context);
  if (router != null) {
    router.push(location);
  } else {
    Navigator.of(context).maybePop();
  }
}

const String arenaRoutePath = RouteNames.arena;
