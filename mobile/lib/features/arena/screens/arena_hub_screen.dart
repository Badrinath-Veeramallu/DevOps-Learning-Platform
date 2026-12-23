import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../../core/api/api_exceptions.dart';
import '../../../core/router/route_names.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/app_bottom_nav_bar.dart';
import '../../../core/widgets/app_header_bar.dart';
import '../../../models/arena_models.dart';
import '../../../models/learning_points_model.dart';
import '../../../providers/auth_provider.dart';
import '../services/battle_socket_service.dart';
import '../widgets/battle_common_widgets.dart';

/// DevOps Arena Hub Screen matching Web's `ArenaPage.jsx`.
///
/// Features:
/// - Player Hero Card & Learning Points Wallet (Available / Earned / Spent, Streak, Rank, Friend ID)
/// - Live 1v1 Quick Battle, Terminal Battle & Incident Response Battle launchers
/// - Inline pending Battle Invitations (accept / decline)
/// - Friends Leaderboard (All-Time / Weekly ranked by total LP earned)
/// - Battle History (`all` / `wins` / `losses` / `draws`)
/// - Activity Feed, Achievements, and Learning Points History (`all` / `earned` / `spent`)
class ArenaHubScreen extends StatefulWidget {
  const ArenaHubScreen({super.key});

  @override
  State<ArenaHubScreen> createState() => _ArenaHubScreenState();
}

class _ArenaHubScreenState extends State<ArenaHubScreen> {
  String _activeTab =
      'leaderboard'; // leaderboard, battles, activity, achievements, lp
  String _period = 'all';
  String _battleFilter = 'all';
  String _lpFilter = 'all';

  ArenaPlayerCard? _playerCard;
  List<BattleInvitationModel> _receivedInvites = [];
  ActiveBattleSummary? _activeBattle;

  List<ArenaLeaderboardEntry> _leaderboard = [];
  ArenaLeaderboardEntry? _currentUserEntry;
  List<BattleHistoryItem> _battles = [];
  List<ArenaActivityFeedItem> _activities = [];
  List<ArenaAchievementItem> _achievements = [];
  List<LpTransactionModel> _lpHistory = [];

  int _lbPage = 1;
  PaginationInfo _lbPagination = const PaginationInfo();
  int _battlePage = 1;
  PaginationInfo _battlePagination = const PaginationInfo();
  int _actPage = 1;
  PaginationInfo _actPagination = const PaginationInfo();
  int _lpPage = 1;
  PaginationInfo _lpPagination = const PaginationInfo();

  bool _loadingDash = true;
  bool _loadingTab = false;
  String? _error;
  String? _busyInviteId;
  StreamSubscription<Map<String, dynamic>>? _invSub;
  StreamSubscription<Map<String, dynamic>>? _declinedSub;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      BattleSocketService().ensureConnected();
      _loadDashboard();
      _loadTabData();
    });
    _invSub = BattleSocketService().onInvitation.listen((_) {
      if (mounted) _loadDashboard();
    });
    _declinedSub = BattleSocketService().onInvitationDeclined.listen((_) {
      if (mounted) _loadDashboard();
    });
  }

  @override
  void dispose() {
    _invSub?.cancel();
    _declinedSub?.cancel();
    super.dispose();
  }

  Future<void> _loadDashboard() async {
    setState(() {
      _loadingDash = true;
      _error = null;
    });
    final api = context.read<AuthProvider>().apiClient;
    try {
      final results = await Future.wait([
        api.getArenaDashboard(tz: DateTime.now().timeZoneName),
        api.getBattleInvitations(),
        api.getActiveBattle(),
      ]);
      if (!mounted) return;
      final dash =
          results[0]
              as ({
                ArenaPlayerCard playerCard,
                List<ArenaAchievementItem> recentAchievements,
              });
      final invites =
          results[1]
              as ({
                List<BattleInvitationModel> received,
                List<BattleInvitationModel> sent,
              });
      final active = results[2] as ActiveBattleSummary?;
      setState(() {
        _playerCard = dash.playerCard;
        _receivedInvites = invites.received;
        _activeBattle = active;
      });
      if (mounted) {
        context.read<AuthProvider>().updateWallet(dash.playerCard.wallet);
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (_) {
      if (mounted) setState(() => _error = 'Failed to load Arena dashboard.');
    } finally {
      if (mounted) setState(() => _loadingDash = false);
    }
  }

  Future<void> _loadTabData() async {
    setState(() {
      _loadingTab = true;
      _error = null;
    });
    final api = context.read<AuthProvider>().apiClient;
    try {
      switch (_activeTab) {
        case 'leaderboard':
          final res = await api.getArenaLeaderboard(
            period: _period,
            page: _lbPage,
            limit: 15,
          );
          if (!mounted) return;
          setState(() {
            _leaderboard = res.entries;
            _currentUserEntry = res.currentUserEntry;
            _lbPagination = res.pagination;
          });
          break;
        case 'battles':
          final res = await api.getBattleHistory(
            filter: _battleFilter,
            page: _battlePage,
            limit: 10,
          );
          if (!mounted) return;
          setState(() {
            _battles = res.battles;
            _battlePagination = res.pagination;
          });
          break;
        case 'activity':
          final res = await api.getArenaActivityFeed(page: _actPage, limit: 15);
          if (!mounted) return;
          setState(() {
            _activities = res.activities;
            _actPagination = res.pagination;
          });
          break;
        case 'achievements':
          final list = await api.getArenaAchievements();
          if (!mounted) return;
          setState(() => _achievements = list);
          break;
        case 'lp':
          final res = await api.getArenaLpHistory(
            page: _lpPage,
            limit: 20,
            type: _lpFilter,
          );
          if (!mounted) return;
          setState(() {
            _lpHistory = res.transactions;
            _lpPagination = res.pagination;
          });
          if (res.wallet != null) {
            context.read<AuthProvider>().updateWallet(res.wallet!);
          }
          break;
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (_) {
      if (mounted) setState(() => _error = 'Failed to load $_activeTab data.');
    } finally {
      if (mounted) setState(() => _loadingTab = false);
    }
  }

  Future<void> _acceptInvite(BattleInvitationModel inv) async {
    setState(() => _busyInviteId = inv.id);
    final api = context.read<AuthProvider>().apiClient;
    try {
      await api.acceptBattleInvitation(inv.id);
      if (!mounted) return;
      context.push(battleRouteForMode(inv.battleMode, inv.id));
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busyInviteId = null);
    }
  }

  Future<void> _declineInvite(BattleInvitationModel inv) async {
    setState(() => _busyInviteId = inv.id);
    final api = context.read<AuthProvider>().apiClient;
    try {
      await api.declineBattleInvitation(inv.id);
      if (mounted) await _loadDashboard();
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busyInviteId = null);
    }
  }

  void _handleBottomNavTap(int index) {
    switch (index) {
      case 0:
        context.go(RouteNames.dashboard);
        break;
      case 1:
        context.go(RouteNames.learningPaths);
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

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppHeaderBar(user: user, authProvider: authProvider),
      bottomNavigationBar: AppBottomNavBar(
        currentIndex: 0,
        onTabSelected: _handleBottomNavTap,
      ),
      body: SafeArea(
        top: false,
        child: RefreshIndicator(
          onRefresh: () async {
            await Future.wait([_loadDashboard(), _loadTabData()]);
          },
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              // Top bar header + Friends button
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'DevOps Arena',
                          style: AppTypography.displayMedium.copyWith(
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        Text(
                          'Compete 1v1, earn Learning Points, and sharpen DevOps skills',
                          style: AppTypography.bodySmall.copyWith(
                            color: AppColors.textMuted,
                          ),
                        ),
                      ],
                    ),
                  ),
                  OutlinedButton.icon(
                    onPressed: () => context.push(RouteNames.friends),
                    icon: const Icon(Icons.group_outlined, size: 18),
                    label: Text(
                      'Friends${_playerCard != null ? ' (${_playerCard!.friendsCount})' : ''}',
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),

              if (_error != null) ...[
                Container(
                  padding: const EdgeInsets.all(12),
                  margin: const EdgeInsets.only(bottom: 12),
                  decoration: BoxDecoration(
                    color: AppColors.errorBg,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: AppColors.errorBorder),
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(
                          _error!,
                          style: AppTypography.bodySmall.copyWith(
                            color: AppColors.errorText,
                          ),
                        ),
                      ),
                      TextButton(
                        onPressed: () {
                          _loadDashboard();
                          _loadTabData();
                        },
                        child: const Text('Retry'),
                      ),
                    ],
                  ),
                ),
              ],

              // Active battle resume banner
              if (_activeBattle != null) ...[
                Container(
                  padding: const EdgeInsets.all(14),
                  margin: const EdgeInsets.only(bottom: 12),
                  decoration: BoxDecoration(
                    color: const Color(0xFF2A1419),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: const Color(0xFFF59E0B)),
                  ),
                  child: Row(
                    children: [
                      const Icon(
                        Icons.flash_on_rounded,
                        color: Color(0xFFFBBF24),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Live Battle In Progress!',
                              style: AppTypography.bodyMedium.copyWith(
                                color: Colors.white,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            Text(
                              'vs ${_activeBattle!.opponent?.name ?? 'Opponent'} · ${formatClockMs(_activeBattle!.remainingMs)} left',
                              style: AppTypography.bodySmall.copyWith(
                                color: Colors.white70,
                              ),
                            ),
                          ],
                        ),
                      ),
                      ElevatedButton(
                        onPressed: () {
                          context.push(
                            battleRouteForMode(
                              _activeBattle!.battleMode,
                              _activeBattle!.id,
                            ),
                          );
                        },
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFFF59E0B),
                          foregroundColor: Colors.black,
                        ),
                        child: const Text('Rejoin'),
                      ),
                    ],
                  ),
                ),
              ],

              // Pending incoming invitations banner
              if (_receivedInvites.isNotEmpty) ...[
                ..._receivedInvites.map((inv) {
                  final modeLabel = battleModeDisplayName(inv.battleMode);
                  final isBusy = _busyInviteId == inv.id;
                  return Container(
                    margin: const EdgeInsets.only(bottom: 10),
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: AppColors.primarySubtle,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: AppColors.primaryBorder),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            PlayerAvatarBadge(
                              name: inv.challenger.name,
                              avatarUrl: inv.challenger.avatar,
                              radius: 18,
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Text(
                                '${inv.challenger.name} invited you to $modeLabel',
                                style: AppTypography.bodyMedium.copyWith(
                                  fontWeight: FontWeight.w700,
                                ),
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
                                  : () => _declineInvite(inv),
                              child: const Text('Decline'),
                            ),
                            const SizedBox(width: 8),
                            ElevatedButton(
                              onPressed: isBusy
                                  ? null
                                  : () => _acceptInvite(inv),
                              style: ElevatedButton.styleFrom(
                                backgroundColor: AppColors.primary,
                                foregroundColor: Colors.white,
                              ),
                              child: Text(isBusy ? 'Starting...' : 'Accept'),
                            ),
                          ],
                        ),
                      ],
                    ),
                  );
                }),
              ],

              // Hero Player Card
              _buildHeroCard(),
              const SizedBox(height: 14),

              // 1v1 Battle Modes
              Row(
                children: [
                  Expanded(
                    child: _ModeLauncherCard(
                      icon: Icons.bolt_rounded,
                      title: 'Quick Battle',
                      subtitle: '10 Qs · 90s · +10 LP Win',
                      accent: const Color(0xFF0284C7),
                      onTap: () => context.push(RouteNames.quickBattleLobby),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _ModeLauncherCard(
                      icon: Icons.terminal_rounded,
                      title: 'Terminal Battle',
                      subtitle: 'Live CLI · 5m · Elo',
                      accent: AppColors.primary,
                      onTap: () => context.push(RouteNames.terminalBattleLobby),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              _ModeLauncherCard(
                icon: Icons.health_and_safety_rounded,
                title: 'Incident Response',
                subtitle: '5-Stage Production Outage Investigation & Recovery · 5m · +10 LP Win',
                accent: const Color(0xFF0D9488),
                onTap: () => context.push(RouteNames.incidentResponseLobby),
              ),
              const SizedBox(height: 18),

              // Section Tabs
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    _TabPill(
                      label: 'Leaderboard',
                      selected: _activeTab == 'leaderboard',
                      onTap: () {
                        setState(() => _activeTab = 'leaderboard');
                        _loadTabData();
                      },
                    ),
                    _TabPill(
                      label: 'Battles',
                      selected: _activeTab == 'battles',
                      onTap: () {
                        setState(() => _activeTab = 'battles');
                        _loadTabData();
                      },
                    ),
                    _TabPill(
                      label: 'Activity',
                      selected: _activeTab == 'activity',
                      onTap: () {
                        setState(() => _activeTab = 'activity');
                        _loadTabData();
                      },
                    ),
                    _TabPill(
                      label: 'Achievements',
                      selected: _activeTab == 'achievements',
                      onTap: () {
                        setState(() => _activeTab = 'achievements');
                        _loadTabData();
                      },
                    ),
                    _TabPill(
                      label: 'LP History',
                      selected: _activeTab == 'lp',
                      onTap: () {
                        setState(() => _activeTab = 'lp');
                        _loadTabData();
                      },
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),

              if (_loadingTab)
                const Padding(
                  padding: EdgeInsets.all(28),
                  child: Center(child: CircularProgressIndicator()),
                )
              else
                _buildActiveTabContent(),
              const SizedBox(height: 24),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildHeroCard() {
    final p = _playerCard;
    if (_loadingDash && p == null) {
      return Container(
        padding: const EdgeInsets.all(24),
        decoration: BoxDecoration(
          color: const Color(0xFF2A1419),
          borderRadius: BorderRadius.circular(18),
        ),
        child: const Center(
          child: CircularProgressIndicator(color: Colors.white),
        ),
      );
    }
    if (p == null) {
      return const SizedBox.shrink();
    }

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
              PlayerAvatarBadge(
                name: p.name,
                avatarUrl: p.avatar,
                radius: 26,
                backgroundColor: AppColors.accent,
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      p.name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: AppTypography.titleLarge.copyWith(
                        color: Colors.white,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Row(
                      children: [
                        if (p.username != null)
                          Text(
                            '@${p.username} · ',
                            style: AppTypography.bodySmall.copyWith(
                              color: Colors.white70,
                            ),
                          ),
                        if (p.friendId != null)
                          GestureDetector(
                            onTap: () {
                              Clipboard.setData(
                                ClipboardData(text: p.friendId!),
                              );
                              ScaffoldMessenger.of(context).showSnackBar(
                                const SnackBar(
                                  content: Text('Friend ID copied!'),
                                ),
                              );
                            },
                            child: Text(
                              p.friendId!,
                              style: AppTypography.bodySmall.copyWith(
                                color: const Color(0xFFFDA4AF),
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                      ],
                    ),
                  ],
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 5,
                ),
                decoration: BoxDecoration(
                  color: const Color(0xFFF43F5E).withValues(alpha: 0.2),
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(
                    color: const Color(0xFFF43F5E).withValues(alpha: 0.5),
                  ),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(
                      Icons.stars_rounded,
                      size: 14,
                      color: Color(0xFFFBBF24),
                    ),
                    const SizedBox(width: 4),
                    Text(
                      '${p.balance} LP',
                      style: AppTypography.badgeText.copyWith(
                        color: Colors.white,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: 0.08),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: Colors.white12),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                _HeroMiniStat(label: 'Available LP', value: '${p.balance}'),
                _HeroMiniStat(label: 'Total Earned', value: '${p.totalEarned}'),
                _HeroMiniStat(label: 'Total Spent', value: '${p.totalSpent}'),
              ],
            ),
          ),
          const SizedBox(height: 12),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            children: [
              _HeroMiniStat(label: 'Streak', value: '${p.currentStreak}d'),
              _HeroMiniStat(
                label: 'Friends Rank',
                value: p.friendsRank != null ? '#${p.friendsRank}' : '—',
              ),
              _HeroMiniStat(label: 'Badges', value: '${p.achievementCount}'),
              _HeroMiniStat(label: 'Friends', value: '${p.friendsCount}'),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildActiveTabContent() {
    switch (_activeTab) {
      case 'leaderboard':
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              'Ranked by total lifetime Learning Points earned. Spending LP on hints never lowers your rank.',
              style: AppTypography.bodySmall.copyWith(
                color: AppColors.textMuted,
              ),
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                ChoiceChip(
                  label: const Text('All-Time'),
                  selected: _period == 'all',
                  onSelected: (_) {
                    setState(() {
                      _period = 'all';
                      _lbPage = 1;
                    });
                    _loadTabData();
                  },
                ),
                const SizedBox(width: 8),
                ChoiceChip(
                  label: const Text('Weekly'),
                  selected: _period == 'weekly',
                  onSelected: (_) {
                    setState(() {
                      _period = 'weekly';
                      _lbPage = 1;
                    });
                    _loadTabData();
                  },
                ),
              ],
            ),
            const SizedBox(height: 10),
            if (_currentUserEntry != null) ...[
              Container(
                padding: const EdgeInsets.all(12),
                margin: const EdgeInsets.only(bottom: 10),
                decoration: BoxDecoration(
                  color: AppColors.primarySubtle,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AppColors.primaryBorder),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      'Your Friends Rank: #${_currentUserEntry!.rank}',
                      style: AppTypography.bodyMedium.copyWith(
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    Text(
                      '${_currentUserEntry!.learningPoints} LP earned',
                      style: AppTypography.bodySmall.copyWith(
                        color: AppColors.primary,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
              ),
            ],
            if (_playerCard != null && _playerCard!.friendsCount == 0) ...[
              Container(
                padding: const EdgeInsets.all(12),
                margin: const EdgeInsets.only(bottom: 10),
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AppColors.primaryBorder),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        "You haven't added any friends yet. Invite friends to compete!",
                        style: AppTypography.bodySmall,
                      ),
                    ),
                    TextButton(
                      onPressed: () => context.push(RouteNames.friends),
                      child: const Text('Find Friends'),
                    ),
                  ],
                ),
              ),
            ],
            if (_leaderboard.isEmpty)
              const _EmptyArenaBox(
                text: 'Add friends to see your Arena leaderboard standings!',
              )
            else
              ..._leaderboard.map(
                (entry) => Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  color: entry.isCurrentUser
                      ? AppColors.primarySubtle
                      : AppColors.surface,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                    side: BorderSide(
                      color: entry.isCurrentUser
                          ? AppColors.primary
                          : AppColors.borderDefault,
                    ),
                  ),
                  child: ListTile(
                    onTap: entry.isCurrentUser
                        ? null
                        : () => context.push(
                            '/arena/player/${Uri.encodeComponent(entry.username ?? entry.userId)}',
                          ),
                    leading: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        SizedBox(
                          width: 28,
                          child: Text(
                            '#${entry.rank}',
                            style: AppTypography.bodyLarge.copyWith(
                              fontWeight: FontWeight.w800,
                              color: entry.rank <= 3
                                  ? const Color(0xFFD97706)
                                  : AppColors.textMuted,
                            ),
                          ),
                        ),
                        PlayerAvatarBadge(
                          name: entry.name,
                          avatarUrl: entry.avatar,
                          radius: 18,
                        ),
                      ],
                    ),
                    title: Text(
                      entry.isCurrentUser ? '${entry.name} (You)' : entry.name,
                      style: AppTypography.bodyMedium.copyWith(
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    subtitle: Text(
                      entry.username != null
                          ? '@${entry.username}'
                          : (entry.friendId ?? ''),
                      style: AppTypography.bodySmall,
                    ),
                    trailing: Text(
                      '${entry.learningPoints} LP earned',
                      style: AppTypography.bodyMedium.copyWith(
                        color: AppColors.primary,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ),
              ),
            _PaginationRow(
              pagination: _lbPagination,
              onPageChanged: (p) {
                setState(() => _lbPage = p);
                _loadTabData();
              },
            ),
          ],
        );

      case 'battles':
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: ['all', 'wins', 'losses', 'draws'].map((f) {
                  final label = f[0].toUpperCase() + f.substring(1);
                  return Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(label),
                      selected: _battleFilter == f,
                      onSelected: (_) {
                        setState(() {
                          _battleFilter = f;
                          _battlePage = 1;
                        });
                        _loadTabData();
                      },
                    ),
                  );
                }).toList(),
              ),
            ),
            const SizedBox(height: 10),
            if (_battles.isEmpty)
              const _EmptyArenaBox(
                text:
                    'No battles played yet. Challenge a friend to get started!',
              )
            else
              ..._battles.map((b) {
                final isWin = b.myOutcome == 'win';
                final isDraw = b.myOutcome == 'draw';
                final outcomeColor = isWin
                    ? AppColors.success
                    : isDraw
                    ? const Color(0xFFD97706)
                    : AppColors.error;
                final routePath = battleRouteForMode(b.battleMode, b.id);
                final modeShort = b.battleMode == 'incident_response'
                    ? 'Incident${b.challengeTitle != null ? ' (${b.challengeTitle})' : ''}'
                    : b.battleMode == 'terminal_battle'
                    ? 'Terminal${b.challengeTitle != null ? ' (${b.challengeTitle})' : ''}'
                    : 'Quick';
                final modeIcon = b.battleMode == 'incident_response'
                    ? Icons.health_and_safety_rounded
                    : b.battleMode == 'terminal_battle'
                    ? Icons.terminal_rounded
                    : Icons.bolt_rounded;
                return Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  color: AppColors.surface,
                  child: ListTile(
                    onTap: () => context.push(routePath),
                    leading: CircleAvatar(
                      backgroundColor: outcomeColor.withValues(alpha: 0.14),
                      child: Icon(modeIcon, color: outcomeColor),
                    ),
                    title: Text(
                      'vs ${b.opponent?.name ?? 'Opponent'}',
                      style: AppTypography.bodyMedium.copyWith(
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    subtitle: Text(
                      '$modeShort · ${b.myScore}/${b.maxScore} – ${b.oppScore}/${b.maxScore} · ${b.myRatingDelta >= 0 ? '+${b.myRatingDelta}' : b.myRatingDelta} Elo · +${b.myLpAwarded} LP',
                      style: AppTypography.bodySmall,
                    ),
                    trailing: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: outcomeColor.withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Text(
                        b.myOutcome.toUpperCase(),
                        style: AppTypography.badgeText.copyWith(
                          color: outcomeColor,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                  ),
                );
              }),
            _PaginationRow(
              pagination: _battlePagination,
              onPageChanged: (p) {
                setState(() => _battlePage = p);
                _loadTabData();
              },
            ),
          ],
        );

      case 'activity':
        return Column(
          children: [
            if (_activities.isEmpty)
              const _EmptyArenaBox(text: 'No recent Arena activity yet.')
            else
              ..._activities.map(
                (act) => Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  color: AppColors.surface,
                  child: ListTile(
                    onTap: act.user?.id.isNotEmpty == true
                        ? () => context.push(
                            '/arena/player/${Uri.encodeComponent(act.user!.username ?? act.user!.id)}',
                          )
                        : null,
                    leading: PlayerAvatarBadge(
                      name: act.user?.name ?? 'Player',
                      avatarUrl: act.user?.avatar ?? '',
                      radius: 18,
                    ),
                    title: Text(
                      '${act.user?.name ?? 'Learner'} ${act.describeAction()}',
                      style: AppTypography.bodySmall.copyWith(
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    subtitle: Text(
                      formatRelativeTime(act.createdAt),
                      style: AppTypography.bodySmall,
                    ),
                    trailing: act.lpEarned > 0
                        ? Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 8,
                              vertical: 4,
                            ),
                            decoration: BoxDecoration(
                              color: AppColors.success.withValues(alpha: 0.14),
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: Text(
                              '+${act.lpEarned} LP',
                              style: AppTypography.badgeText.copyWith(
                                color: AppColors.success,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          )
                        : null,
                  ),
                ),
              ),
            _PaginationRow(
              pagination: _actPagination,
              onPageChanged: (p) {
                setState(() => _actPage = p);
                _loadTabData();
              },
            ),
          ],
        );

      case 'achievements':
        if (_achievements.isEmpty) {
          return const _EmptyArenaBox(text: 'No achievements loaded.');
        }
        return Column(
          children: _achievements.map((ach) {
            return Card(
              margin: const EdgeInsets.only(bottom: 8),
              color: ach.earned ? AppColors.surface : AppColors.background,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
                side: BorderSide(
                  color: ach.earned
                      ? AppColors.primaryBorder
                      : AppColors.borderDefault,
                ),
              ),
              child: ListTile(
                leading: CircleAvatar(
                  backgroundColor: ach.earned
                      ? AppColors.primarySubtle
                      : Colors.black12,
                  child: Icon(
                    ach.earned
                        ? Icons.emoji_events_rounded
                        : Icons.lock_outline_rounded,
                    color: ach.earned ? AppColors.primary : AppColors.textMuted,
                  ),
                ),
                title: Text(
                  ach.title,
                  style: AppTypography.bodyMedium.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
                subtitle: Text(ach.description, style: AppTypography.bodySmall),
                trailing: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 4,
                  ),
                  decoration: BoxDecoration(
                    color:
                        (ach.earned ? AppColors.success : AppColors.textMuted)
                            .withValues(alpha: 0.14),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    ach.earned ? 'Unlocked' : 'Locked',
                    style: AppTypography.badgeText.copyWith(
                      color: ach.earned
                          ? AppColors.success
                          : AppColors.textMuted,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ),
            );
          }).toList(),
        );

      case 'lp':
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: ['all', 'earned', 'spent'].map((f) {
                  final label = f[0].toUpperCase() + f.substring(1);
                  return Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(label),
                      selected: _lpFilter == f,
                      onSelected: (_) {
                        setState(() {
                          _lpFilter = f;
                          _lpPage = 1;
                        });
                        _loadTabData();
                      },
                    ),
                  );
                }).toList(),
              ),
            ),
            const SizedBox(height: 10),
            if (_lpHistory.isEmpty)
              const _EmptyArenaBox(
                text: 'No Learning Points transactions found for this filter yet.',
              )
            else
              ..._lpHistory.map((tx) {
                final color = tx.isSpent ? AppColors.error : AppColors.success;
                return Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  color: AppColors.surface,
                  child: ListTile(
                    title: Text(
                      tx.description.isNotEmpty ? tx.description : tx.source,
                      style: AppTypography.bodyMedium.copyWith(
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    subtitle: Text(
                      [
                        tx.isSpent ? 'Spent' : 'Earned',
                        if (tx.referenceId.isNotEmpty) tx.referenceId,
                        if (tx.pathwayId != null && tx.pathwayId!.isNotEmpty)
                          tx.pathwayId!.toUpperCase(),
                        formatRelativeTime(tx.createdAt),
                      ].join(' · '),
                      style: AppTypography.bodySmall,
                    ),
                    trailing: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: color.withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Text(
                        tx.formattedAmount,
                        style: AppTypography.bodyMedium.copyWith(
                          color: color,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ),
                );
              }),
            _PaginationRow(
              pagination: _lpPagination,
              onPageChanged: (p) {
                setState(() => _lpPage = p);
                _loadTabData();
              },
            ),
          ],
        );
      default:
        return const SizedBox.shrink();
    }
  }
}

class _HeroMiniStat extends StatelessWidget {
  final String label;
  final String value;

  const _HeroMiniStat({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(
          value,
          style: AppTypography.titleMedium.copyWith(
            color: Colors.white,
            fontWeight: FontWeight.w700,
          ),
        ),
        Text(
          label,
          style: AppTypography.bodySmall.copyWith(color: Colors.white70),
        ),
      ],
    );
  }
}

class _ModeLauncherCard extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;
  final Color accent;
  final VoidCallback onTap;

  const _ModeLauncherCard({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.accent,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: AppColors.surface,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: accent.withValues(alpha: 0.35)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: accent.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Icon(icon, color: accent, size: 22),
            ),
            const SizedBox(height: 10),
            Text(
              title,
              style: AppTypography.bodyLarge.copyWith(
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
    );
  }
}

class _TabPill extends StatelessWidget {
  final String label;
  final bool selected;
  final VoidCallback onTap;

  const _TabPill({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: GestureDetector(
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
          decoration: BoxDecoration(
            color: selected ? AppColors.primary : AppColors.surface,
            borderRadius: BorderRadius.circular(20),
            border: Border.all(
              color: selected ? AppColors.primary : AppColors.borderDefault,
            ),
          ),
          child: Text(
            label,
            style: AppTypography.bodySmall.copyWith(
              color: selected ? Colors.white : AppColors.textMain,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      ),
    );
  }
}

class _EmptyArenaBox extends StatelessWidget {
  final String text;

  const _EmptyArenaBox({required this.text});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.borderDefault),
      ),
      child: Text(
        text,
        style: AppTypography.bodySmall.copyWith(color: AppColors.textMuted),
        textAlign: TextAlign.center,
      ),
    );
  }
}

class _PaginationRow extends StatelessWidget {
  final PaginationInfo pagination;
  final ValueChanged<int> onPageChanged;

  const _PaginationRow({required this.pagination, required this.onPageChanged});

  @override
  Widget build(BuildContext context) {
    if (pagination.totalPages <= 1) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: 8),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          TextButton(
            onPressed: pagination.page > 1
                ? () => onPageChanged(pagination.page - 1)
                : null,
            child: const Text('Prev'),
          ),
          Text(
            'Page ${pagination.page} of ${pagination.totalPages}',
            style: AppTypography.bodySmall,
          ),
          TextButton(
            onPressed: pagination.page < pagination.totalPages
                ? () => onPageChanged(pagination.page + 1)
                : null,
            child: const Text('Next'),
          ),
        ],
      ),
    );
  }
}
