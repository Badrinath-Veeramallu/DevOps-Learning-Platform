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
import '../../../providers/auth_provider.dart';
import '../../arena/widgets/battle_common_widgets.dart';

/// Friends Management Screen matching Web's `FriendsPage.jsx`.
///
/// Tabs:
/// - My Friends (filter + view profile + remove)
/// - Find Friends (`@username`, Friend ID, or display name search)
/// - Requests (Received accept/reject + Sent cancel)
/// - Blocked Users (unblock)
class FriendsScreen extends StatefulWidget {
  const FriendsScreen({super.key});

  @override
  State<FriendsScreen> createState() => _FriendsScreenState();
}

class _FriendsScreenState extends State<FriendsScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabController;
  final _friendFilterCtrl = TextEditingController();
  final _searchCtrl = TextEditingController();
  Timer? _searchDebounce;

  bool _loading = true;
  bool _searching = false;
  String? _error;
  String? _statusMsg;
  String? _busyKey;

  List<FriendUserSummary> _friends = [];
  List<FriendRequestItem> _received = [];
  List<FriendRequestItem> _sent = [];
  List<BlockedUserItem> _blocked = [];
  List<FriendUserSummary> _searchResults = [];

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 4, vsync: this);
    WidgetsBinding.instance.addPostFrameCallback((_) => _loadAll());
  }

  @override
  void dispose() {
    _searchDebounce?.cancel();
    _tabController.dispose();
    _friendFilterCtrl.dispose();
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadAll() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    final api = context.read<AuthProvider>().apiClient;
    try {
      final results = await Future.wait([
        api.getMyFriends(query: _friendFilterCtrl.text.trim(), limit: 30),
        api.getReceivedFriendRequests(limit: 30),
        api.getSentFriendRequests(limit: 30),
        api.getBlockedUsers(),
      ]);
      if (!mounted) return;
      final friendsRes =
          results[0]
              as ({List<FriendUserSummary> friends, PaginationInfo pagination});
      final receivedRes =
          results[1]
              as ({
                List<FriendRequestItem> requests,
                PaginationInfo pagination,
              });
      final sentRes =
          results[2]
              as ({
                List<FriendRequestItem> requests,
                PaginationInfo pagination,
              });
      final blockedList = results[3] as List<BlockedUserItem>;
      setState(() {
        _friends = friendsRes.friends;
        _received = receivedRes.requests;
        _sent = sentRes.requests;
        _blocked = blockedList;
      });
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (_) {
      if (mounted) setState(() => _error = 'Failed to load friends list.');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _onSearchChanged(String raw) {
    _searchDebounce?.cancel();
    final trimmed = raw.trim();
    if (trimmed.replaceFirst(RegExp(r'^@+'), '').length < 2) {
      setState(() {
        _searchResults = [];
        _searching = false;
      });
      return;
    }
    setState(() => _searching = true);
    _searchDebounce = Timer(const Duration(milliseconds: 300), () async {
      final api = context.read<AuthProvider>().apiClient;
      try {
        final res = await api.searchUsers(query: trimmed, limit: 20);
        if (!mounted || _searchCtrl.text.trim() != trimmed) return;
        setState(() {
          _searchResults = res.results;
          _searching = false;
        });
      } on ApiException catch (e) {
        if (!mounted) return;
        setState(() {
          _searching = false;
          _error = e.message;
        });
      } catch (_) {
        if (mounted) setState(() => _searching = false);
      }
    });
  }

  Future<void> _sendRequest(FriendUserSummary user) async {
    setState(() {
      _busyKey = 'add:${user.id}';
      _error = null;
      _statusMsg = null;
    });
    final api = context.read<AuthProvider>().apiClient;
    try {
      final res = await api.sendFriendRequest(targetUserId: user.id);
      if (!mounted) return;
      setState(() {
        _statusMsg = (res['message'] ?? 'Friend request sent.').toString();
      });
      await _loadAll();
      if (_searchCtrl.text.trim().length >= 2) {
        _onSearchChanged(_searchCtrl.text);
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busyKey = null);
    }
  }

  Future<void> _acceptRequest(String friendshipId) async {
    setState(() => _busyKey = 'accept:$friendshipId');
    final api = context.read<AuthProvider>().apiClient;
    try {
      await api.acceptFriendRequest(friendshipId);
      if (!mounted) return;
      setState(() => _statusMsg = 'Friend request accepted!');
      await _loadAll();
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busyKey = null);
    }
  }

  Future<void> _rejectRequest(String friendshipId) async {
    setState(() => _busyKey = 'reject:$friendshipId');
    final api = context.read<AuthProvider>().apiClient;
    try {
      await api.rejectFriendRequest(friendshipId);
      if (!mounted) return;
      setState(() => _statusMsg = 'Friend request declined.');
      await _loadAll();
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busyKey = null);
    }
  }

  Future<void> _cancelRequest(String friendshipId) async {
    setState(() => _busyKey = 'cancel:$friendshipId');
    final api = context.read<AuthProvider>().apiClient;
    try {
      await api.cancelFriendRequest(friendshipId);
      if (!mounted) return;
      setState(() => _statusMsg = 'Friend request cancelled.');
      await _loadAll();
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busyKey = null);
    }
  }

  Future<void> _removeFriend(FriendUserSummary friend) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Remove Friend'),
        content: Text('Remove ${friend.name} from your friends list?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Cancel'),
          ),
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text(
              'Remove',
              style: TextStyle(color: AppColors.error),
            ),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;

    setState(() => _busyKey = 'remove:${friend.id}');
    final api = context.read<AuthProvider>().apiClient;
    try {
      await api.removeFriend(friend.id);
      if (!mounted) return;
      setState(() => _statusMsg = '${friend.name} removed from friends.');
      await _loadAll();
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busyKey = null);
    }
  }

  Future<void> _unblockUser(BlockedUserItem item) async {
    setState(() => _busyKey = 'unblock:${item.user.id}');
    final api = context.read<AuthProvider>().apiClient;
    try {
      await api.unblockUser(item.user.id);
      if (!mounted) return;
      setState(() => _statusMsg = 'Unblocked ${item.user.name}.');
      await _loadAll();
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busyKey = null);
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

  void _openProfile(FriendUserSummary user) {
    final identifier = (user.username != null && user.username!.isNotEmpty)
        ? user.username!
        : user.id;
    context.push('/friends/${Uri.encodeComponent(identifier)}');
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
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Friends',
                            style: AppTypography.displayMedium.copyWith(
                              color: AppColors.textMain,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          if (user?.friendId != null)
                            GestureDetector(
                              onTap: () {
                                Clipboard.setData(
                                  ClipboardData(text: (user.friendId ?? '')),
                                );
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(
                                    content: Text('Friend ID copied!'),
                                  ),
                                );
                              },
                              child: Text(
                                'Your Friend ID: ${user!.friendId} (tap to copy)',
                                style: AppTypography.bodySmall.copyWith(
                                  color: AppColors.primary,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ),
                        ],
                      ),
                      TextButton.icon(
                        onPressed: () => context.push(RouteNames.arena),
                        icon: const Icon(Icons.emoji_events_outlined, size: 18),
                        label: const Text('Arena'),
                      ),
                    ],
                  ),
                  if (_error != null) ...[
                    const SizedBox(height: 8),
                    Container(
                      padding: const EdgeInsets.all(10),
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
                    const SizedBox(height: 8),
                    Container(
                      padding: const EdgeInsets.all(10),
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
                  const SizedBox(height: 8),
                  TabBar(
                    controller: _tabController,
                    isScrollable: true,
                    tabAlignment: TabAlignment.start,
                    labelColor: AppColors.primary,
                    unselectedLabelColor: AppColors.textMuted,
                    indicatorColor: AppColors.primary,
                    tabs: [
                      Tab(text: 'Friends (${_friends.length})'),
                      const Tab(text: 'Find Friends'),
                      Tab(text: 'Requests (${_received.length})'),
                      Tab(text: 'Blocked (${_blocked.length})'),
                    ],
                  ),
                ],
              ),
            ),
            Expanded(
              child: TabBarView(
                controller: _tabController,
                children: [
                  _buildMyFriendsTab(),
                  _buildFindFriendsTab(),
                  _buildRequestsTab(),
                  _buildBlockedTab(),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildMyFriendsTab() {
    final query = _friendFilterCtrl.text.trim().toLowerCase();
    final filtered = query.isEmpty
        ? _friends
        : _friends.where((f) {
            final clean = query.replaceFirst(RegExp(r'^@+'), '');
            return f.name.toLowerCase().contains(query) ||
                (f.username ?? '').toLowerCase().contains(clean) ||
                (f.friendId ?? '').toLowerCase().contains(clean);
          }).toList();

    return RefreshIndicator(
      onRefresh: _loadAll,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          TextField(
            controller: _friendFilterCtrl,
            onChanged: (_) => setState(() {}),
            decoration: InputDecoration(
              hintText: 'Filter friends by name or @username...',
              prefixIcon: const Icon(Icons.search_rounded),
              filled: true,
              fillColor: AppColors.surface,
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(12),
                borderSide: const BorderSide(color: AppColors.borderDefault),
              ),
            ),
          ),
          const SizedBox(height: 14),
          if (_loading && _friends.isEmpty)
            const Center(
              child: Padding(
                padding: EdgeInsets.all(24),
                child: CircularProgressIndicator(),
              ),
            )
          else if (filtered.isEmpty)
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                color: AppColors.surface,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppColors.borderDefault),
              ),
              child: Column(
                children: [
                  const Icon(
                    Icons.group_outlined,
                    size: 36,
                    color: AppColors.textMuted,
                  ),
                  const SizedBox(height: 8),
                  Text(
                    query.isEmpty
                        ? 'No friends yet. Switch to Find Friends to connect!'
                        : 'No friends matched "$query".',
                    style: AppTypography.bodyMedium.copyWith(
                      color: AppColors.textMuted,
                    ),
                    textAlign: TextAlign.center,
                  ),
                ],
              ),
            )
          else
            ...filtered.map(
              (f) => Card(
                margin: const EdgeInsets.only(bottom: 10),
                color: AppColors.surface,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                  side: const BorderSide(color: AppColors.borderDefault),
                ),
                child: ListTile(
                  onTap: () => _openProfile(f),
                  leading: PlayerAvatarBadge(name: f.name, avatarUrl: f.avatar),
                  title: Text(
                    f.name,
                    style: AppTypography.bodyMedium.copyWith(
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  subtitle: Text(
                    [
                      if (f.username != null) '@${f.username}',
                      if (f.friendId != null) f.friendId!,
                    ].join(' · '),
                    style: AppTypography.bodySmall,
                  ),
                  trailing: PopupMenuButton<String>(
                    onSelected: (val) {
                      if (val == 'profile') _openProfile(f);
                      if (val == 'quick') {
                        context.push(RouteNames.quickBattleLobby);
                      }
                      if (val == 'terminal') {
                        context.push(RouteNames.terminalBattleLobby);
                      }
                      if (val == 'incident') {
                        context.push(RouteNames.incidentResponseLobby);
                      }
                      if (val == 'remove') _removeFriend(f);
                    },
                    itemBuilder: (_) => const [
                      PopupMenuItem(
                        value: 'profile',
                        child: Text('View Profile'),
                      ),
                      PopupMenuItem(
                        value: 'quick',
                        child: Text('Quick Battle'),
                      ),
                      PopupMenuItem(
                        value: 'terminal',
                        child: Text('Terminal Battle'),
                      ),
                      PopupMenuItem(
                        value: 'incident',
                        child: Text('Incident Response'),
                      ),
                      PopupMenuItem(
                        value: 'remove',
                        child: Text('Remove Friend'),
                      ),
                    ],
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildFindFriendsTab() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        TextField(
          controller: _searchCtrl,
          onChanged: _onSearchChanged,
          decoration: InputDecoration(
            hintText: 'Search by username or Friend ID',
            prefixIcon: const Icon(Icons.person_search_rounded),
            suffixIcon: _searching
                ? const Padding(
                    padding: EdgeInsets.all(12),
                    child: SizedBox(
                      width: 16,
                      height: 16,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    ),
                  )
                : null,
            filled: true,
            fillColor: AppColors.surface,
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: const BorderSide(color: AppColors.borderDefault),
            ),
          ),
        ),
        const SizedBox(height: 14),
        if (_searchCtrl.text.trim().replaceFirst(RegExp(r'^@+'), '').length < 2)
          Text(
            'Enter at least 2 characters of a username or permanent Friend ID (e.g. DEV-8K29XQ) to find learners.',
            style: AppTypography.bodySmall.copyWith(color: AppColors.textMuted),
          )
        else if (!_searching && _searchResults.isEmpty)
          Text(
            'No users found matching "${_searchCtrl.text.trim()}".',
            style: AppTypography.bodySmall.copyWith(color: AppColors.textMuted),
          )
        else
          ..._searchResults.map((u) {
            final isBusy = _busyKey == 'add:${u.id}';
            Widget trailing;
            switch (u.relationshipStatus) {
              case 'friends':
                trailing = const Chip(label: Text('Friends'));
                break;
              case 'request_sent':
                trailing = const Chip(label: Text('Sent'));
                break;
              case 'request_received':
                trailing = ElevatedButton(
                  onPressed: () {
                    if (u.friendshipId != null) {
                      _acceptRequest(u.friendshipId!);
                    }
                  },
                  child: const Text('Accept'),
                );
                break;
              default:
                trailing = ElevatedButton(
                  onPressed: isBusy ? null : () => _sendRequest(u),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    foregroundColor: Colors.white,
                  ),
                  child: Text(isBusy ? '...' : 'Add Friend'),
                );
            }
            return Card(
              margin: const EdgeInsets.only(bottom: 10),
              color: AppColors.surface,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(14),
                side: const BorderSide(color: AppColors.borderDefault),
              ),
              child: ListTile(
                onTap: () => _openProfile(u),
                leading: PlayerAvatarBadge(name: u.name, avatarUrl: u.avatar),
                title: Text(
                  u.name,
                  style: AppTypography.bodyMedium.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
                subtitle: Text(
                  [
                    if (u.username != null) '@${u.username}',
                    if (u.friendId != null) u.friendId!,
                  ].join(' · '),
                  style: AppTypography.bodySmall,
                ),
                trailing: trailing,
              ),
            );
          }),
      ],
    );
  }

  Widget _buildRequestsTab() {
    return RefreshIndicator(
      onRefresh: _loadAll,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(
            'Incoming Requests (${_received.length})',
            style: AppTypography.titleMedium.copyWith(
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 8),
          if (_received.isEmpty)
            Padding(
              padding: const EdgeInsets.only(bottom: 20),
              child: Text(
                'No pending incoming requests.',
                style: AppTypography.bodySmall.copyWith(
                  color: AppColors.textMuted,
                ),
              ),
            )
          else
            ..._received.map(
              (req) => Card(
                margin: const EdgeInsets.only(bottom: 10),
                color: AppColors.surface,
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Row(
                    children: [
                      PlayerAvatarBadge(
                        name: req.user.name,
                        avatarUrl: req.user.avatar,
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              req.user.name,
                              style: AppTypography.bodyMedium.copyWith(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            if (req.user.username != null)
                              Text(
                                '@${req.user.username}',
                                style: AppTypography.bodySmall,
                              ),
                          ],
                        ),
                      ),
                      TextButton(
                        onPressed: _busyKey == 'reject:${req.friendshipId}'
                            ? null
                            : () => _rejectRequest(req.friendshipId),
                        child: const Text('Decline'),
                      ),
                      const SizedBox(width: 4),
                      ElevatedButton(
                        onPressed: _busyKey == 'accept:${req.friendshipId}'
                            ? null
                            : () => _acceptRequest(req.friendshipId),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primary,
                          foregroundColor: Colors.white,
                        ),
                        child: const Text('Accept'),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          const SizedBox(height: 16),
          Text(
            'Sent Requests (${_sent.length})',
            style: AppTypography.titleMedium.copyWith(
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 8),
          if (_sent.isEmpty)
            Text(
              'No outgoing requests.',
              style: AppTypography.bodySmall.copyWith(
                color: AppColors.textMuted,
              ),
            )
          else
            ..._sent.map(
              (req) => Card(
                margin: const EdgeInsets.only(bottom: 10),
                color: AppColors.surface,
                child: ListTile(
                  leading: PlayerAvatarBadge(
                    name: req.user.name,
                    avatarUrl: req.user.avatar,
                  ),
                  title: Text(req.user.name),
                  subtitle: Text(
                    req.user.username != null ? '@${req.user.username}' : '',
                  ),
                  trailing: TextButton(
                    onPressed: _busyKey == 'cancel:${req.friendshipId}'
                        ? null
                        : () => _cancelRequest(req.friendshipId),
                    child: const Text('Cancel'),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildBlockedTab() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        if (_blocked.isEmpty)
          Text(
            'You have not blocked any users.',
            style: AppTypography.bodySmall.copyWith(color: AppColors.textMuted),
          )
        else
          ..._blocked.map(
            (b) => Card(
              margin: const EdgeInsets.only(bottom: 10),
              color: AppColors.surface,
              child: ListTile(
                leading: PlayerAvatarBadge(
                  name: b.user.name,
                  avatarUrl: b.user.avatar,
                ),
                title: Text(b.user.name),
                subtitle: Text(
                  b.user.username != null ? '@${b.user.username}' : '',
                ),
                trailing: TextButton(
                  onPressed: _busyKey == 'unblock:${b.user.id}'
                      ? null
                      : () => _unblockUser(b),
                  child: const Text('Unblock'),
                ),
              ),
            ),
          ),
      ],
    );
  }
}
