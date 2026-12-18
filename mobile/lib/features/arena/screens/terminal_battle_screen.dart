import 'dart:async';

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../../core/api/api_exceptions.dart';
import '../../../core/router/route_names.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../models/arena_models.dart';
import '../../../providers/auth_provider.dart';
import '../services/battle_socket_service.dart';
import '../widgets/battle_common_widgets.dart';
import '../widgets/battle_intro_overlay.dart';

/// Terminal Battle 1v1 Screen matching Web's `TerminalBattlePage.jsx`.
///
/// Supports:
/// - Lobby (`/arena/terminal-battle`): Elo stats, active rejoin, invites, friends search
/// - Waiting / Cancelled (`/arena/terminal-battle/:id`)
/// - Live 5-minute 1v1 interactive DevOps CLI battle with real-time Socket progress,
///   mission checklist, hints, command execution, reset environment, and sample solution.
/// - Results view with Victory/Defeat/Draw, rules breakdown, XP/Elo delta, and Rematch.
class TerminalBattleScreen extends StatefulWidget {
  final String? battleId;

  const TerminalBattleScreen({super.key, this.battleId});

  @override
  State<TerminalBattleScreen> createState() => _TerminalBattleScreenState();
}

class _TerminalBattleScreenState extends State<TerminalBattleScreen>
    with WidgetsBindingObserver {
  final _searchCtrl = TextEditingController();
  final _cmdCtrl = TextEditingController();
  final _terminalScrollCtrl = ScrollController();

  Timer? _searchDebounce;
  Timer? _countdownTimer;
  Timer? _fallbackPollTimer;

  // Lobby state
  bool _lobbyLoading = false;
  List<BattleOpponentSummary> _opponents = [];
  BattleRatingStats _myRating = const BattleRatingStats();
  List<BattleInvitationModel> _receivedInvites = [];
  List<BattleInvitationModel> _sentInvites = [];
  ActiveBattleSummary? _activeBattle;

  // Match state
  bool _battleLoading = false;
  BattleStateModel? _battle;
  bool _showIntro = false;
  final Set<String> _introShownIds = {};
  bool _executing = false;
  bool _showHints = false;
  bool _showChallengeDetails = false;
  int _remainingMs = 300000;
  int? _clientDeadlineMs;

  String? _error;
  String? _statusMsg;
  String? _busyKey;

  StreamSubscription<Map<String, dynamic>>? _invSub;
  StreamSubscription<Map<String, dynamic>>? _declinedSub;
  StreamSubscription<Map<String, dynamic>>? _acceptedSub;
  StreamSubscription<Map<String, dynamic>>? _liveSub;
  StreamSubscription<Map<String, dynamic>>? _finalizedSub;
  StreamSubscription<Map<String, dynamic>>? _resultSub;
  StreamSubscription<Map<String, dynamic>>? _reconnectedSub;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _attachSocketListeners();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      BattleSocketService().ensureConnected();
      if (widget.battleId == null) {
        _loadLobby();
      } else {
        BattleSocketService().joinBattleRoom(widget.battleId!);
        _loadBattle(widget.battleId!);
      }
    });
  }

  @override
  void didUpdateWidget(covariant TerminalBattleScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.battleId != widget.battleId) {
      if (oldWidget.battleId != null) {
        BattleSocketService().leaveBattleRoom(oldWidget.battleId!);
      }
      _countdownTimer?.cancel();
      _fallbackPollTimer?.cancel();
      _showChallengeDetails = false;
      _showHints = false;
      if (widget.battleId == null) {
        setState(() {
          _battle = null;
          _showIntro = false;
        });
        _loadLobby();
      } else {
        BattleSocketService().joinBattleRoom(widget.battleId!);
        _loadBattle(widget.battleId!);
      }
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed && mounted) {
      BattleSocketService().ensureConnected();
      if (widget.battleId != null) {
        BattleSocketService().joinBattleRoom(widget.battleId!);
        _loadBattle(widget.battleId!);
      } else {
        _loadLobby();
      }
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    if (widget.battleId != null) {
      BattleSocketService().leaveBattleRoom(widget.battleId!);
    }
    _searchDebounce?.cancel();
    _countdownTimer?.cancel();
    _fallbackPollTimer?.cancel();
    _invSub?.cancel();
    _declinedSub?.cancel();
    _acceptedSub?.cancel();
    _liveSub?.cancel();
    _finalizedSub?.cancel();
    _resultSub?.cancel();
    _reconnectedSub?.cancel();
    _searchCtrl.dispose();
    _cmdCtrl.dispose();
    _terminalScrollCtrl.dispose();
    super.dispose();
  }

  void _attachSocketListeners() {
    final socket = BattleSocketService();
    _invSub = socket.onInvitation.listen((_) {
      if (widget.battleId == null && mounted) _loadLobby();
    });
    _declinedSub = socket.onInvitationDeclined.listen((_) {
      if (mounted) {
        if (widget.battleId == null) {
          _loadLobby();
        } else {
          _loadBattle(widget.battleId!);
        }
      }
    });
    _acceptedSub = socket.onInvitationAccepted.listen((payload) {
      final id = (payload['battleId'] ?? '').toString();
      final mode = (payload['battleMode'] ?? 'terminal_battle').toString();
      if (id.isNotEmpty && id != widget.battleId && mounted) {
        final target = mode == 'terminal_battle'
            ? '/arena/terminal-battle/$id'
            : '/arena/quick-battle/$id';
        context.go(target);
      }
    });
    _liveSub = socket.onLiveProgress.listen((payload) {
      if (!mounted ||
          widget.battleId == null ||
          payload['battleId']?.toString() != widget.battleId) {
        return;
      }
      final cs = payload['challengerState'] is Map
          ? BattleParticipantState.fromJson(
              Map<String, dynamic>.from(payload['challengerState'] as Map),
            )
          : null;
      final os = payload['opponentState'] is Map
          ? BattleParticipantState.fromJson(
              Map<String, dynamic>.from(payload['opponentState'] as Map),
            )
          : null;
      if (_battle != null && (cs != null || os != null)) {
        setState(() {
          _battle = _battle!.copyWith(challengerState: cs, opponentState: os);
        });
      }
    });
    _finalizedSub = socket.onBattleFinalized.listen((payload) {
      if (mounted &&
          widget.battleId != null &&
          payload['battleId']?.toString() == widget.battleId) {
        _loadBattle(widget.battleId!);
      }
    });
    _resultSub = socket.onBattleResult.listen((payload) {
      if (mounted &&
          widget.battleId != null &&
          payload['id']?.toString() == widget.battleId) {
        _applyLoadedBattle(BattleStateModel.fromJson(payload));
      }
    });
    _reconnectedSub = socket.onBattleReconnected.listen((payload) {
      if (mounted &&
          widget.battleId != null &&
          payload['id']?.toString() == widget.battleId) {
        _applyLoadedBattle(BattleStateModel.fromJson(payload));
      }
    });
  }

  Future<void> _loadLobby() async {
    setState(() {
      _lobbyLoading = true;
      _error = null;
    });
    final api = context.read<AuthProvider>().apiClient;
    try {
      final results = await Future.wait([
        api.getBattleOpponents(query: _searchCtrl.text.trim()),
        api.getBattleInvitations(),
        api.getActiveBattle(),
      ]);
      if (!mounted) return;
      final oppRes =
          results[0]
              as ({
                List<BattleOpponentSummary> opponents,
                BattleRatingStats myRating,
              });
      final invRes =
          results[1]
              as ({
                List<BattleInvitationModel> received,
                List<BattleInvitationModel> sent,
              });
      final active = results[2] as ActiveBattleSummary?;
      setState(() {
        _opponents = oppRes.opponents;
        _myRating = oppRes.myRating;
        _receivedInvites = invRes.received
            .where((i) => i.battleMode == 'terminal_battle')
            .toList();
        _sentInvites = invRes.sent
            .where((i) => i.battleMode == 'terminal_battle')
            .toList();
        _activeBattle = active;
      });
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (_) {
      if (mounted) {
        setState(() => _error = 'Failed to load Terminal Battle lobby.');
      }
    } finally {
      if (mounted) setState(() => _lobbyLoading = false);
    }
  }

  Future<void> _loadBattle(String id) async {
    setState(() {
      _battleLoading = true;
      _error = null;
    });
    final api = context.read<AuthProvider>().apiClient;
    try {
      final b = await api.getBattleState(id);
      if (!mounted) return;
      _applyLoadedBattle(b);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (_) {
      if (mounted) setState(() => _error = 'Unable to load terminal battle.');
    } finally {
      if (mounted) setState(() => _battleLoading = false);
    }
  }

  void _applyLoadedBattle(BattleStateModel b) {
    if (b.battleMode == 'quick_battle' && mounted) {
      GoRouter.maybeOf(context)?.go('/arena/quick-battle/${b.id}');
      return;
    }
    final maxMs = (b.durationSeconds > 0 ? b.durationSeconds : 300) * 1000;
    final serverLeft = b.remainingMs > 0 || b.battleStatus == 'completed'
        ? b.remainingMs.clamp(0, maxMs)
        : (b.deadline != null
              ? (b.deadline!.millisecondsSinceEpoch -
                        DateTime.now().millisecondsSinceEpoch)
                    .clamp(0, maxMs)
              : maxMs);

    final elapsedMs = maxMs - serverLeft;
    final shouldShowIntro =
        b.battleStatus == 'active' &&
        !_introShownIds.contains(b.id) &&
        b.myState.commandsExecuted == 0 &&
        elapsedMs < 6000;
    if (shouldShowIntro) {
      _introShownIds.add(b.id);
    }

    setState(() {
      _battle = b;
      _remainingMs = serverLeft;
      _clientDeadlineMs = b.battleStatus == 'active'
          ? DateTime.now().millisecondsSinceEpoch + serverLeft
          : null;
      if (shouldShowIntro) _showIntro = true;
    });

    _setupTimersForBattle(b);
  }

  void _setupTimersForBattle(BattleStateModel b) {
    _countdownTimer?.cancel();
    _fallbackPollTimer?.cancel();

    if (b.battleStatus != 'active') return;

    final maxMs = (b.durationSeconds > 0 ? b.durationSeconds : 300) * 1000;
    _countdownTimer = Timer.periodic(const Duration(milliseconds: 250), (t) {
      if (!mounted || _clientDeadlineMs == null) {
        t.cancel();
        return;
      }
      final left = (_clientDeadlineMs! - DateTime.now().millisecondsSinceEpoch)
          .clamp(0, maxMs);
      setState(() => _remainingMs = left);
      if (left <= 0) {
        t.cancel();
        _loadBattle(b.id);
      }
    });

    _fallbackPollTimer = Timer.periodic(const Duration(seconds: 4), (_) {
      if (!mounted || _battle?.battleStatus != 'active') return;
      if (!BattleSocketService().isConnected ||
          (_battle?.myState.completedAt != null &&
              _battle?.oppState.completedAt == null)) {
        _loadBattle(b.id);
      }
    });
  }

  Future<void> _challengeFriend(String opponentId) async {
    setState(() {
      _busyKey = 'challenge:$opponentId';
      _error = null;
      _statusMsg = null;
    });
    final api = context.read<AuthProvider>().apiClient;
    try {
      await api.sendBattleInvitation(
        opponentId: opponentId,
        battleMode: 'terminal_battle',
      );
      if (!mounted) return;
      setState(() {
        _statusMsg = 'Terminal Battle invitation sent! Waiting for opponent.';
      });
      if (widget.battleId == null) await _loadLobby();
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busyKey = null);
    }
  }

  Future<void> _acceptInvite(String id) async {
    setState(() => _busyKey = 'accept:$id');
    final api = context.read<AuthProvider>().apiClient;
    try {
      await api.acceptBattleInvitation(id);
      if (!mounted) return;
      if (widget.battleId == id) {
        await _loadBattle(id);
      } else {
        context.go('/arena/terminal-battle/$id');
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busyKey = null);
    }
  }

  Future<void> _declineInvite(String id) async {
    setState(() => _busyKey = 'decline:$id');
    final api = context.read<AuthProvider>().apiClient;
    try {
      await api.declineBattleInvitation(id);
      if (!mounted) return;
      if (widget.battleId != null) {
        context.go(RouteNames.terminalBattleLobby);
      } else {
        await _loadLobby();
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busyKey = null);
    }
  }

  Future<void> _cancelInvite(String id) async {
    setState(() => _busyKey = 'cancel:$id');
    final api = context.read<AuthProvider>().apiClient;
    try {
      await api.cancelBattleInvitation(id);
      if (!mounted) return;
      if (widget.battleId != null) {
        context.go(RouteNames.terminalBattleLobby);
      } else {
        await _loadLobby();
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busyKey = null);
    }
  }

  Future<void> _executeCommand() async {
    final b = _battle;
    final cmd = _cmdCtrl.text.trim();
    if (b == null || cmd.isEmpty || _executing) return;

    setState(() {
      _executing = true;
      _error = null;
    });
    final api = context.read<AuthProvider>().apiClient;
    try {
      final res = await api.executeBattleTerminalCommand(
        battleId: b.id,
        command: cmd,
      );
      if (!mounted) return;
      _cmdCtrl.clear();

      final t = res['terminal'] is Map
          ? Map<String, dynamic>.from(res['terminal'] as Map)
          : const <String, dynamic>{};

      if (t['battleCompleted'] == true || t['playerCompleted'] == true) {
        await _loadBattle(b.id);
      } else {
        final prevSession = b.terminalSession ?? const TerminalSessionState();
        final nextHistory = t['clearTerminal'] == true
            ? <TerminalCommandEntry>[]
            : [
                ...prevSession.commandHistory,
                TerminalCommandEntry(
                  command: cmd,
                  output: (t['output'] ?? '').toString(),
                  cwd: (t['cwd'] ?? prevSession.cwd).toString(),
                  exitCode: (t['exitCode'] as num?)?.toInt() ?? 0,
                ),
              ];
        final rulesRaw = (t['ruleProgress'] as List?) ?? const [];
        final rules = rulesRaw
            .whereType<Map>()
            .map(
              (e) =>
                  TerminalRuleProgress.fromJson(Map<String, dynamic>.from(e)),
            )
            .toList();
        final cs = t['challengerState'] is Map
            ? BattleParticipantState.fromJson(
                Map<String, dynamic>.from(t['challengerState'] as Map),
              )
            : b.challengerState;
        final os = t['opponentState'] is Map
            ? BattleParticipantState.fromJson(
                Map<String, dynamic>.from(t['opponentState'] as Map),
              )
            : b.opponentState;

        setState(() {
          _battle = b.copyWith(
            challengerState: cs,
            opponentState: os,
            terminalSession: prevSession.copyWith(
              cwd: (t['cwd'] ?? prevSession.cwd).toString(),
              commandHistory: nextHistory,
              ruleProgress: rules.isNotEmpty ? rules : prevSession.ruleProgress,
              completionPct:
                  (t['completionPct'] as num?)?.toInt() ??
                  prevSession.completionPct,
              score: (t['score'] as num?)?.toInt() ?? prevSession.score,
            ),
          );
        });
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (_terminalScrollCtrl.hasClients) {
            _terminalScrollCtrl.animateTo(
              _terminalScrollCtrl.position.maxScrollExtent,
              duration: const Duration(milliseconds: 180),
              curve: Curves.easeOut,
            );
          }
        });
      }
    } on ApiException catch (e) {
      if (!mounted) return;
      if (e.statusCode == 409 || e.battleExpired) {
        await _loadBattle(b.id);
      } else {
        setState(() => _error = e.message);
      }
    } finally {
      if (mounted) setState(() => _executing = false);
    }
  }

  Future<void> _resetEnv() async {
    final b = _battle;
    if (b == null || _executing) return;
    setState(() {
      _executing = true;
      _error = null;
    });
    final api = context.read<AuthProvider>().apiClient;
    try {
      await api.resetBattleTerminal(b.id);
      if (mounted) await _loadBattle(b.id);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _executing = false);
    }
  }

  Future<bool> _confirmLeaveActiveBattle() async {
    final leave = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Leave Active Terminal Battle?'),
        content: const Text(
          'Your 5-minute timer continues running on the server. You can rejoin before time expires.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Stay in Battle'),
          ),
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Leave'),
          ),
        ],
      ),
    );
    return leave == true;
  }

  @override
  Widget build(BuildContext context) {
    final id = widget.battleId;
    if (id == null) {
      return _buildLobbyView();
    }

    if (_battleLoading && _battle == null) {
      return const Scaffold(
        backgroundColor: Color(0xFF140B0D),
        body: Center(
          child: CircularProgressIndicator(color: Color(0xFFF43F5E)),
        ),
      );
    }

    final b = _battle;
    if (b == null) {
      return Scaffold(
        backgroundColor: const Color(0xFF140B0D),
        appBar: AppBar(
          backgroundColor: const Color(0xFF1F1116),
          foregroundColor: Colors.white,
          title: const Text('Terminal Battle'),
        ),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  _error ?? 'Terminal battle not found.',
                  style: const TextStyle(color: Colors.white),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 16),
                ElevatedButton(
                  onPressed: () => context.go(RouteNames.terminalBattleLobby),
                  child: const Text('Back to Lobby'),
                ),
              ],
            ),
          ),
        ),
      );
    }

    if (b.battleStatus == 'completed') {
      return _buildResultsView(b);
    }

    if (b.battleStatus == 'waiting' || b.battleStatus == 'cancelled') {
      return _buildWaitingOrCancelledView(b);
    }

    return _buildActiveTerminalView(b);
  }

  Widget _buildLobbyView() {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: const Text('Terminal Battle 1v1'),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_rounded),
          onPressed: () =>
              context.canPop() ? context.pop() : context.go(RouteNames.arena),
        ),
      ),
      body: RefreshIndicator(
        onRefresh: _loadLobby,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [Color(0xFF3B1F24), Color(0xFF241116)],
                ),
                borderRadius: BorderRadius.circular(16),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceAround,
                children: [
                  _MiniLobbyStat(label: 'Rating', value: '${_myRating.rating}'),
                  _MiniLobbyStat(label: 'Wins', value: '${_myRating.wins}'),
                  _MiniLobbyStat(label: 'Losses', value: '${_myRating.losses}'),
                  _MiniLobbyStat(label: 'Draws', value: '${_myRating.draws}'),
                ],
              ),
            ),
            const SizedBox(height: 12),

            if (_activeBattle != null)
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
                      Icons.terminal_rounded,
                      color: Color(0xFFFBBF24),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'Ongoing match vs ${_activeBattle!.opponent?.name ?? 'Opponent'}',
                        style: AppTypography.bodyMedium.copyWith(
                          color: Colors.white,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    ElevatedButton(
                      onPressed: () {
                        final path =
                            _activeBattle!.battleMode == 'terminal_battle'
                            ? '/arena/terminal-battle/${_activeBattle!.id}'
                            : '/arena/quick-battle/${_activeBattle!.id}';
                        context.push(path);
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

            if (_error != null)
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

            if (_statusMsg != null)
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

            if (_receivedInvites.isNotEmpty) ...[
              Text(
                'Incoming Terminal Challenges',
                style: AppTypography.titleMedium.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 8),
              ..._receivedInvites.map(
                (inv) => Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  color: AppColors.primarySubtle,
                  child: ListTile(
                    leading: PlayerAvatarBadge(
                      name: inv.challenger.name,
                      avatarUrl: inv.challenger.avatar,
                    ),
                    title: Text(inv.challenger.name),
                    subtitle: Text('Rating ${inv.challenger.rating}'),
                    trailing: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        TextButton(
                          onPressed: _busyKey == 'decline:${inv.id}'
                              ? null
                              : () => _declineInvite(inv.id),
                          child: const Text('Decline'),
                        ),
                        ElevatedButton(
                          onPressed: _busyKey == 'accept:${inv.id}'
                              ? null
                              : () => _acceptInvite(inv.id),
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
              const SizedBox(height: 12),
            ],

            if (_sentInvites.isNotEmpty) ...[
              Text(
                'Sent Invitations',
                style: AppTypography.titleMedium.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 8),
              ..._sentInvites.map(
                (inv) => Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  child: ListTile(
                    leading: PlayerAvatarBadge(
                      name: inv.opponent.name,
                      avatarUrl: inv.opponent.avatar,
                    ),
                    title: Text('Waiting for ${inv.opponent.name}...'),
                    trailing: TextButton(
                      onPressed: _busyKey == 'cancel:${inv.id}'
                          ? null
                          : () => _cancelInvite(inv.id),
                      child: const Text('Cancel'),
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 12),
            ],

            Text(
              'Challenge a Friend',
              style: AppTypography.titleMedium.copyWith(
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: _searchCtrl,
              onChanged: (_) {
                _searchDebounce?.cancel();
                _searchDebounce = Timer(
                  const Duration(milliseconds: 280),
                  _loadLobby,
                );
              },
              decoration: InputDecoration(
                hintText: 'Filter friends...',
                prefixIcon: const Icon(Icons.search_rounded),
                filled: true,
                fillColor: AppColors.surface,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: const BorderSide(color: AppColors.borderDefault),
                ),
              ),
            ),
            const SizedBox(height: 12),

            if (_lobbyLoading && _opponents.isEmpty)
              const Padding(
                padding: EdgeInsets.all(24),
                child: Center(child: CircularProgressIndicator()),
              )
            else if (_opponents.isEmpty)
              Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppColors.borderDefault),
                ),
                child: Column(
                  children: [
                    const Text(
                      'No friend opponents available. Add friends to duel in Terminal Battle!',
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 10),
                    OutlinedButton(
                      onPressed: () => context.push(RouteNames.friends),
                      child: const Text('Go to Friends'),
                    ),
                  ],
                ),
              )
            else
              ..._opponents.map((opp) {
                final busy = _busyKey == 'challenge:${opp.userId}';
                return Card(
                  margin: const EdgeInsets.only(bottom: 10),
                  color: AppColors.surface,
                  child: ListTile(
                    leading: PlayerAvatarBadge(
                      name: opp.name,
                      avatarUrl: opp.avatar,
                    ),
                    title: Text(
                      opp.name,
                      style: AppTypography.bodyMedium.copyWith(
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    subtitle: Text(
                      'Rating ${opp.rating} · Lvl ${opp.level} · ${opp.isOnline ? 'Online' : 'Offline'}',
                      style: AppTypography.bodySmall,
                    ),
                    trailing: opp.inActiveBattle
                        ? const Chip(label: Text('In Battle'))
                        : opp.hasPendingInviteFromMe
                        ? const Chip(label: Text('Invite Sent'))
                        : ElevatedButton(
                            onPressed: (_activeBattle != null || busy)
                                ? null
                                : () => _challengeFriend(opp.userId),
                            style: ElevatedButton.styleFrom(
                              backgroundColor: AppColors.primary,
                              foregroundColor: Colors.white,
                            ),
                            child: Text(busy ? 'Sending...' : 'Challenge'),
                          ),
                  ),
                );
              }),
          ],
        ),
      ),
    );
  }

  Widget _buildWaitingOrCancelledView(BattleStateModel b) {
    final isWaiting = b.battleStatus == 'waiting';
    final isChallenger = b.role == 'challenger';
    return Scaffold(
      backgroundColor: const Color(0xFF140B0D),
      appBar: AppBar(
        backgroundColor: const Color(0xFF1F1116),
        foregroundColor: Colors.white,
        title: const Text('Terminal Battle Lobby'),
      ),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Container(
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              color: const Color(0xFF1F1116),
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: Colors.white12),
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  isWaiting ? 'WAITING IN LOBBY' : 'BATTLE CANCELLED',
                  style: AppTypography.badgeText.copyWith(
                    color: const Color(0xFFFBBF24),
                    letterSpacing: 1.4,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 12),
                Text(
                  isWaiting
                      ? (isChallenger
                            ? 'Waiting for ${b.oppPlayer.name} to accept...'
                            : '${b.oppPlayer.name} challenged you to a Terminal Battle')
                      : 'This invitation was declined, cancelled, or expired.',
                  style: AppTypography.titleLarge.copyWith(
                    color: Colors.white,
                    fontWeight: FontWeight.w700,
                  ),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 8),
                Text(
                  isWaiting
                      ? 'Real DevOps command challenge · 5 minutes · Live 1v1'
                      : 'Return to lobby to start another match.',
                  style: const TextStyle(color: Colors.white70),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 20),
                Wrap(
                  spacing: 10,
                  runSpacing: 10,
                  alignment: WrapAlignment.center,
                  children: [
                    if (isWaiting && !isChallenger) ...[
                      ElevatedButton(
                        onPressed: _busyKey == 'accept:${b.id}'
                            ? null
                            : () => _acceptInvite(b.id),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primary,
                          foregroundColor: Colors.white,
                        ),
                        child: const Text('Accept Battle'),
                      ),
                      OutlinedButton(
                        onPressed: _busyKey == 'decline:${b.id}'
                            ? null
                            : () => _declineInvite(b.id),
                        child: const Text(
                          'Decline',
                          style: TextStyle(color: Colors.white70),
                        ),
                      ),
                    ],
                    if (isWaiting && isChallenger)
                      OutlinedButton(
                        onPressed: _busyKey == 'cancel:${b.id}'
                            ? null
                            : () => _cancelInvite(b.id),
                        child: const Text(
                          'Cancel Invite',
                          style: TextStyle(color: Colors.white70),
                        ),
                      ),
                    TextButton(
                      onPressed: () =>
                          context.go(RouteNames.terminalBattleLobby),
                      child: const Text('Back to Lobby'),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildActiveTerminalView(BattleStateModel b) {
    final challenge = b.challenge ?? const TerminalChallengeInfo();
    final session = b.terminalSession ?? const TerminalSessionState();
    final isLowTime = _remainingMs > 0 && _remainingMs <= 15000;
    final iFinished = b.myState.completedAt != null;

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop) return;
        final router = GoRouter.of(context);
        if (await _confirmLeaveActiveBattle() && mounted) {
          router.go(RouteNames.terminalBattleLobby);
        }
      },
      child: Stack(
        children: [
          Scaffold(
            backgroundColor: const Color(0xFF140B0D),
            appBar: AppBar(
              backgroundColor: const Color(0xFF1F1116),
              foregroundColor: Colors.white,
              title: const Text('Terminal Battle'),
              leading: IconButton(
                icon: const Icon(Icons.arrow_back_rounded),
                onPressed: () async {
                  final router = GoRouter.of(context);
                  if (await _confirmLeaveActiveBattle() && mounted) {
                    router.go(RouteNames.terminalBattleLobby);
                  }
                },
              ),
              actions: [
                TextButton(
                  onPressed: _executing ? null : _resetEnv,
                  child: const Text(
                    'Reset Env',
                    style: TextStyle(color: Color(0xFFFDA4AF)),
                  ),
                ),
              ],
            ),
            body: SafeArea(
              child: ListView(
                padding: const EdgeInsets.all(14),
                children: [
                  // Scoreboard
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: const Color(0xFF1F1116),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(
                        color: isLowTime
                            ? const Color(0xFFF43F5E)
                            : Colors.white12,
                      ),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                'YOU',
                                style: TextStyle(
                                  color: Color(0xFF38BDF8),
                                  fontSize: 10,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                              Text(
                                b.mePlayer.name,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              Text(
                                '${b.myState.score}/100 (${session.completionPct}%)',
                                style: const TextStyle(
                                  color: Color(0xFF4ADE80),
                                  fontWeight: FontWeight.w800,
                                  fontSize: 13,
                                ),
                              ),
                            ],
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 6,
                          ),
                          decoration: BoxDecoration(
                            color: Colors.white10,
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Text(
                            formatClockMs(_remainingMs),
                            style: TextStyle(
                              color: isLowTime
                                  ? const Color(0xFFFDA4AF)
                                  : Colors.white,
                              fontSize: 18,
                              fontWeight: FontWeight.w900,
                            ),
                          ),
                        ),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              const Text(
                                'OPPONENT',
                                style: TextStyle(
                                  color: Color(0xFFF43F5E),
                                  fontSize: 10,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                              Text(
                                b.oppPlayer.name,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              Text(
                                '${b.oppState.score}/100 (${b.oppState.completionPct}%)',
                                style: const TextStyle(
                                  color: Color(0xFFFDA4AF),
                                  fontWeight: FontWeight.w800,
                                  fontSize: 13,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 10),

                  if (_error != null) ...[
                    Container(
                      padding: const EdgeInsets.all(10),
                      margin: const EdgeInsets.only(bottom: 10),
                      decoration: BoxDecoration(
                        color: const Color(0x33EF4444),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Text(
                        _error!,
                        style: const TextStyle(color: Color(0xFFFCA5A5)),
                      ),
                    ),
                  ],

                  // Challenge Briefing & Evaluation Rules
                  Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: const Color(0xFF1F1116),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: Colors.white12),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              '${challenge.category} · ${challenge.difficulty.toUpperCase()}',
                              style: const TextStyle(
                                color: Color(0xFFFBBF24),
                                fontSize: 11,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                            Text(
                              '${session.completionPct}% Checked',
                              style: const TextStyle(
                                color: Color(0xFF4ADE80),
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text(
                          challenge.title,
                          style: AppTypography.titleMedium.copyWith(
                            color: Colors.white,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          challenge.description,
                          style: const TextStyle(
                            color: Colors.white70,
                            fontSize: 12,
                          ),
                        ),
                        if (challenge.instructions.isNotEmpty) ...[
                          const SizedBox(height: 8),
                          ...challenge.instructions.map(
                            (inst) => Padding(
                              padding: const EdgeInsets.only(bottom: 4),
                              child: Text(
                                '• $inst',
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 12,
                                ),
                              ),
                            ),
                          ),
                        ],
                        const SizedBox(height: 8),
                        ClipRRect(
                          borderRadius: BorderRadius.circular(6),
                          child: LinearProgressIndicator(
                            value: (session.completionPct / 100).clamp(
                              0.0,
                              1.0,
                            ),
                            minHeight: 6,
                            backgroundColor: Colors.white12,
                            color: const Color(0xFF22C55E),
                          ),
                        ),
                        const SizedBox(height: 8),
                        ...session.ruleProgress.map(
                          (rule) => Padding(
                            padding: const EdgeInsets.only(bottom: 4),
                            child: Row(
                              children: [
                                Icon(
                                  rule.passed
                                      ? Icons.check_circle_rounded
                                      : Icons.radio_button_unchecked_rounded,
                                  size: 16,
                                  color: rule.passed
                                      ? const Color(0xFF4ADE80)
                                      : Colors.white38,
                                ),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Text(
                                    rule.label,
                                    style: TextStyle(
                                      color: rule.passed
                                          ? const Color(0xFF86EFAC)
                                          : Colors.white70,
                                      fontSize: 12,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                        if (challenge.hints.isNotEmpty) ...[
                          TextButton(
                            onPressed: () =>
                                setState(() => _showHints = !_showHints),
                            child: Text(
                              _showHints ? 'Hide Hints' : 'Show Hints',
                              style: const TextStyle(color: Color(0xFFFBBF24)),
                            ),
                          ),
                          if (_showHints)
                            ...challenge.hints.map(
                              (h) => Padding(
                                padding: const EdgeInsets.only(bottom: 4),
                                child: Text(
                                  'Hint: $h',
                                  style: const TextStyle(
                                    color: Color(0xFFFDE68A),
                                    fontSize: 12,
                                  ),
                                ),
                              ),
                            ),
                        ],
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),

                  // Interactive Terminal Output + Input
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: const Color(0xFF0A0608),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: Colors.white12),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              'cwd: ${session.cwd}',
                              style: const TextStyle(
                                color: Color(0xFF38BDF8),
                                fontFamily: 'monospace',
                                fontSize: 11,
                              ),
                            ),
                            Text(
                              iFinished
                                  ? 'Mission Complete!'
                                  : '${b.myState.commandsExecuted} cmds',
                              style: const TextStyle(
                                color: Colors.white54,
                                fontSize: 11,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 8),
                        ConstrainedBox(
                          constraints: const BoxConstraints(
                            minHeight: 160,
                            maxHeight: 260,
                          ),
                          child: ListView.builder(
                            controller: _terminalScrollCtrl,
                            shrinkWrap: true,
                            itemCount: session.commandHistory.isEmpty
                                ? 1
                                : session.commandHistory.length,
                            itemBuilder: (_, idx) {
                              if (session.commandHistory.isEmpty) {
                                return const Text(
                                  'Type DevOps/Linux commands below (try: help, ls, pwd, git status, docker ps)...',
                                  style: TextStyle(
                                    color: Colors.white54,
                                    fontFamily: 'monospace',
                                    fontSize: 12,
                                  ),
                                );
                              }
                              final entry = session.commandHistory[idx];
                              return Padding(
                                padding: const EdgeInsets.only(bottom: 8),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      '${entry.cwd}\$ ${entry.command}',
                                      style: const TextStyle(
                                        color: Color(0xFF4ADE80),
                                        fontFamily: 'monospace',
                                        fontSize: 12,
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                    if (entry.output.isNotEmpty)
                                      Text(
                                        entry.output,
                                        style: TextStyle(
                                          color: entry.exitCode == 0
                                              ? Colors.white
                                              : const Color(0xFFFCA5A5),
                                          fontFamily: 'monospace',
                                          fontSize: 12,
                                        ),
                                      ),
                                  ],
                                ),
                              );
                            },
                          ),
                        ),
                        const SizedBox(height: 8),
                        Row(
                          children: [
                            Expanded(
                              child: TextField(
                                controller: _cmdCtrl,
                                enabled: !_executing && !iFinished,
                                onSubmitted: (_) => _executeCommand(),
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontFamily: 'monospace',
                                  fontSize: 13,
                                ),
                                decoration: InputDecoration(
                                  hintText: iFinished
                                      ? 'All objectives passed! Waiting for finish...'
                                      : 'Enter command...',
                                  hintStyle: const TextStyle(
                                    color: Colors.white38,
                                  ),
                                  filled: true,
                                  fillColor: const Color(0xFF1A0F13),
                                  contentPadding: const EdgeInsets.symmetric(
                                    horizontal: 12,
                                    vertical: 10,
                                  ),
                                  border: OutlineInputBorder(
                                    borderRadius: BorderRadius.circular(10),
                                    borderSide: const BorderSide(
                                      color: Colors.white24,
                                    ),
                                  ),
                                ),
                              ),
                            ),
                            const SizedBox(width: 8),
                            ElevatedButton(
                              onPressed: (_executing || iFinished)
                                  ? null
                                  : _executeCommand,
                              style: ElevatedButton.styleFrom(
                                backgroundColor: AppColors.primary,
                                foregroundColor: Colors.white,
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 14,
                                  vertical: 12,
                                ),
                              ),
                              child: Text(_executing ? '...' : 'Run'),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
          if (_showIntro)
            Positioned.fill(
              child: BattleIntroOverlay(
                challenger: b.challenger,
                opponent: b.opponent,
                modeLabel: 'TERMINAL BATTLE 1v1',
                onComplete: () {
                  if (mounted) setState(() => _showIntro = false);
                },
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildResultsView(BattleStateModel b) {
    final banner = b.isDraw ? 'DRAW' : (b.didWin ? 'VICTORY' : 'DEFEAT');
    final bannerColor = b.isDraw
        ? const Color(0xFFF59E0B)
        : (b.didWin ? const Color(0xFF22C55E) : const Color(0xFFEF4444));
    final winnerName = b.isDraw
        ? null
        : (b.result == 'challenger_win' ? b.challenger.name : b.opponent.name);
    final challenge = b.challenge ?? const TerminalChallengeInfo();

    return Scaffold(
      backgroundColor: const Color(0xFF140B0D),
      appBar: AppBar(
        backgroundColor: const Color(0xFF1F1116),
        foregroundColor: Colors.white,
        title: const Text('Terminal Battle Results'),
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: const Color(0xFF1F1116),
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: bannerColor.withValues(alpha: 0.6)),
              ),
              child: Column(
                children: [
                  Text(
                    banner,
                    style: TextStyle(
                      color: bannerColor,
                      fontSize: 32,
                      fontWeight: FontWeight.w900,
                      letterSpacing: 2,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    b.isDraw
                        ? 'Both engineers matched completion & speed!'
                        : '$winnerName wins the Terminal Battle!',
                    style: const TextStyle(color: Colors.white70),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 18),
                  Row(
                    children: [
                      Expanded(
                        child: _TermResultCard(
                          label: 'YOU',
                          name: b.mePlayer.name,
                          score: '${b.myState.score}/100',
                          meta:
                              '${b.myState.completionPct}% · ${b.myState.commandsExecuted} cmds · ${formatTimeTakenMs(b.myState.timeTakenMs)}',
                          xp: '+${b.myState.xpAwarded} XP · Elo ${b.myState.ratingDelta >= 0 ? '+${b.myState.ratingDelta}' : b.myState.ratingDelta}',
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: _TermResultCard(
                          label: 'OPPONENT',
                          name: b.oppPlayer.name,
                          score: '${b.oppState.score}/100',
                          meta:
                              '${b.oppState.completionPct}% · ${b.oppState.commandsExecuted} cmds · ${formatTimeTakenMs(b.oppState.timeTakenMs)}',
                          xp: '+${b.oppState.xpAwarded} XP · Elo ${b.oppState.ratingDelta >= 0 ? '+${b.oppState.ratingDelta}' : b.oppState.ratingDelta}',
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 18),
                  Wrap(
                    spacing: 10,
                    runSpacing: 10,
                    alignment: WrapAlignment.center,
                    children: [
                      ElevatedButton(
                        onPressed: () => setState(
                          () => _showChallengeDetails = !_showChallengeDetails,
                        ),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primary,
                          foregroundColor: Colors.white,
                        ),
                        child: Text(
                          _showChallengeDetails
                              ? 'Hide Challenge Details'
                              : 'Challenge Details',
                        ),
                      ),
                      ElevatedButton(
                        onPressed: _busyKey == 'challenge:${b.oppPlayer.id}'
                            ? null
                            : () => _challengeFriend(b.oppPlayer.id),
                        child: Text(
                          _busyKey == 'challenge:${b.oppPlayer.id}'
                              ? 'Sending...'
                              : 'Rematch',
                        ),
                      ),
                      TextButton(
                        onPressed: () => context.go(RouteNames.arena),
                        child: const Text(
                          'Return to Arena',
                          style: TextStyle(color: Colors.white70),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            if (_statusMsg != null) ...[
              const SizedBox(height: 10),
              Text(
                _statusMsg!,
                style: const TextStyle(color: Color(0xFF86EFAC)),
              ),
            ],
            if (_showChallengeDetails) ...[
              const SizedBox(height: 14),
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: const Color(0xFF1F1116),
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: Colors.white12),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '${challenge.title} (${challenge.category})',
                      style: AppTypography.titleMedium.copyWith(
                        color: Colors.white,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      challenge.description,
                      style: const TextStyle(color: Colors.white70),
                    ),
                    if (challenge.sampleSolution.isNotEmpty) ...[
                      const SizedBox(height: 12),
                      const Text(
                        'Sample Solution Commands:',
                        style: TextStyle(
                          color: Color(0xFF4ADE80),
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: 6),
                      ...challenge.sampleSolution.map(
                        (cmd) => Text(
                          '\$ $cmd',
                          style: const TextStyle(
                            color: Colors.white,
                            fontFamily: 'monospace',
                            fontSize: 12,
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _MiniLobbyStat extends StatelessWidget {
  final String label;
  final String value;

  const _MiniLobbyStat({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(
          value,
          style: AppTypography.titleLarge.copyWith(
            color: Colors.white,
            fontWeight: FontWeight.w800,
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

class _TermResultCard extends StatelessWidget {
  final String label;
  final String name;
  final String score;
  final String meta;
  final String xp;

  const _TermResultCard({
    required this.label,
    required this.name,
    required this.score,
    required this.meta,
    required this.xp,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: const Color(0xFF2B171D),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: Colors.white12),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: const TextStyle(
              color: Colors.white54,
              fontSize: 10,
              fontWeight: FontWeight.w700,
            ),
          ),
          Text(
            name,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: Colors.white,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            score,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 20,
              fontWeight: FontWeight.w900,
            ),
          ),
          Text(
            meta,
            style: const TextStyle(color: Colors.white70, fontSize: 11),
          ),
          const SizedBox(height: 4),
          Text(
            xp,
            style: const TextStyle(
              color: Color(0xFF4ADE80),
              fontSize: 11,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }
}
