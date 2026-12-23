import 'dart:async';

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../../core/api/api_exceptions.dart';
import '../../../core/router/route_names.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../models/arena_models.dart';
import '../../../models/learning_points_model.dart';
import '../../../providers/auth_provider.dart';
import '../services/battle_socket_service.dart';
import '../widgets/battle_common_widgets.dart';
import '../widgets/battle_intro_overlay.dart';

/// Quick Battle 1v1 Screen matching Web's `QuickBattlePage.jsx`.
///
/// Supports:
/// - Lobby (`/arena/quick-battle`): Elo stats, active rejoin, invites, friends search
/// - Waiting / Cancelled (`/arena/quick-battle/:id` before start or cancelled)
/// - Live 90-second 10-question match with real-time Socket.IO + clock-offset timer
/// - Results & Full Answer Review (Victory/Defeat/Draw, XP/Elo delta, Rematch)
class QuickBattleScreen extends StatefulWidget {
  final String? battleId;

  const QuickBattleScreen({super.key, this.battleId});

  @override
  State<QuickBattleScreen> createState() => _QuickBattleScreenState();
}

class _QuickBattleScreenState extends State<QuickBattleScreen>
    with WidgetsBindingObserver {
  final _searchCtrl = TextEditingController();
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
  int _currentIdx = 0;
  int? _lockedOption;
  bool _submitting = false;
  int _remainingMs = 90000;
  int? _clientDeadlineMs;
  bool _showReview = false;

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
  void didUpdateWidget(covariant QuickBattleScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.battleId != widget.battleId) {
      if (oldWidget.battleId != null) {
        BattleSocketService().leaveBattleRoom(oldWidget.battleId!);
      }
      _countdownTimer?.cancel();
      _fallbackPollTimer?.cancel();
      _lockedOption = null;
      _showReview = false;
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
      final mode = (payload['battleMode'] ?? 'quick_battle').toString();
      if (id.isEmpty || !mounted) return;
      if (id != widget.battleId) {
        context.go(battleRouteForMode(mode, id));
      } else {
        _loadBattle(id);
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
        final parsed = BattleStateModel.fromJson(payload);
        _applyLoadedBattle(parsed);
      }
    });
    _reconnectedSub = socket.onBattleReconnected.listen((payload) {
      if (mounted &&
          widget.battleId != null &&
          payload['id']?.toString() == widget.battleId) {
        final parsed = BattleStateModel.fromJson(payload);
        _applyLoadedBattle(parsed);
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
            .where((i) => i.battleMode == 'quick_battle')
            .toList();
        _sentInvites = invRes.sent
            .where((i) => i.battleMode == 'quick_battle')
            .toList();
        _activeBattle = active;
      });
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (_) {
      if (mounted) {
        setState(() => _error = 'Failed to load Quick Battle lobby.');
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
      if (mounted) setState(() => _error = 'Unable to load battle.');
    } finally {
      if (mounted) setState(() => _battleLoading = false);
    }
  }

  void _applyLoadedBattle(BattleStateModel b) {
    if (b.battleMode != 'quick_battle' && mounted) {
      GoRouter.maybeOf(context)?.go(battleRouteForMode(b.battleMode, b.id));
      return;
    }
    if (b.battleStatus == 'completed' && b.myLpBalance != null && mounted) {
      final authProvider = context.read<AuthProvider>();
      final cur = authProvider.user?.learningPoints;
      if (cur != null) {
        authProvider.updateWallet(
          LpWalletModel(
            balance: b.myLpBalance!,
            totalEarned: cur.totalEarned + b.myState.lpAwarded,
            totalSpent: cur.totalSpent,
          ),
        );
      }
      authProvider.apiClient
          .getLpWallet()
          .then((res) {
            if (mounted && res['wallet'] is Map) {
              authProvider.updateWallet(
                LpWalletModel.fromJson(
                  Map<String, dynamic>.from(res['wallet'] as Map),
                ),
              );
            }
          })
          .catchError((_) {});
    }
    final maxMs = (b.durationSeconds > 0 ? b.durationSeconds : 90) * 1000;
    final serverLeft = b.remainingMs > 0 || b.battleStatus == 'completed'
        ? b.remainingMs.clamp(0, maxMs)
        : (b.deadline != null
              ? (b.deadline!.millisecondsSinceEpoch -
                        DateTime.now().millisecondsSinceEpoch)
                    .clamp(0, maxMs)
              : maxMs);

    final firstUnanswered = b.questions.indexWhere((q) => !q.mySubmitted);
    final elapsedMs = maxMs - serverLeft;
    final shouldShowIntro =
        b.battleStatus == 'active' &&
        !_introShownIds.contains(b.id) &&
        b.myState.answeredCount == 0 &&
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
      if (b.questions.isNotEmpty) {
        _currentIdx = firstUnanswered >= 0
            ? firstUnanswered
            : b.questions.length - 1;
      }
      if (shouldShowIntro) {
        _showIntro = true;
      }
    });

    _setupTimersForBattle(b);
  }

  void _setupTimersForBattle(BattleStateModel b) {
    _countdownTimer?.cancel();
    _fallbackPollTimer?.cancel();

    if (b.battleStatus != 'active') return;

    final maxMs = (b.durationSeconds > 0 ? b.durationSeconds : 90) * 1000;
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

    // Polling fallback if Socket.IO is disconnected or waiting for opponent completion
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
        battleMode: 'quick_battle',
      );
      if (!mounted) return;
      setState(() {
        _statusMsg = 'Quick Battle invitation sent! Waiting for your friend.';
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
        context.go('/arena/quick-battle/$id');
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
        context.go(RouteNames.quickBattleLobby);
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
        context.go(RouteNames.quickBattleLobby);
      } else {
        await _loadLobby();
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busyKey = null);
    }
  }

  int _resolveQuestionIndex(List<BattleQuestionModel> questions) {
    if (questions.isEmpty) return 0;
    if (_currentIdx >= 0 &&
        _currentIdx < questions.length &&
        !questions[_currentIdx].mySubmitted) {
      return _currentIdx;
    }
    final firstUnanswered = questions.indexWhere((q) => !q.mySubmitted);
    if (firstUnanswered >= 0) return firstUnanswered;
    return _currentIdx.clamp(0, questions.length - 1);
  }

  Future<void> _submitAnswer(int? optionToSend) async {
    final b = _battle;
    if (b == null || _submitting || b.questions.isEmpty) return;
    final activeIdx = _resolveQuestionIndex(b.questions);
    final q = b.questions[activeIdx];
    if (q.mySubmitted) return;
    final currentQuestionId = q.questionId;

    setState(() {
      _submitting = true;
      _lockedOption = optionToSend;
      _error = null;
    });

    final api = context.read<AuthProvider>().apiClient;
    try {
      Map<String, dynamic> res;
      try {
        res = await api.submitBattleAnswer(
          battleId: b.id,
          questionId: currentQuestionId,
          selectedOption: optionToSend,
        );
      } on ApiException catch (firstErr) {
        if (firstErr.statusCode == null || firstErr.statusCode! >= 500) {
          res = await api.submitBattleAnswer(
            battleId: b.id,
            questionId: currentQuestionId,
            selectedOption: optionToSend,
          );
        } else {
          rethrow;
        }
      }
      if (!mounted) return;
      final sub = res['submission'] is Map
          ? Map<String, dynamic>.from(res['submission'] as Map)
          : const <String, dynamic>{};

      final updatedQuestions = b.questions
          .map(
            (item) => item.questionId == currentQuestionId
                ? item.copyWith(
                    mySubmitted: true,
                    mySelectedOption: optionToSend,
                  )
                : item,
          )
          .toList();

      final nextQuestionIdx = updatedQuestions.indexWhere(
        (item) => !item.mySubmitted,
      );

      final cs = sub['challengerState'] is Map
          ? BattleParticipantState.fromJson(
              Map<String, dynamic>.from(sub['challengerState'] as Map),
            )
          : b.challengerState;
      final os = sub['opponentState'] is Map
          ? BattleParticipantState.fromJson(
              Map<String, dynamic>.from(sub['opponentState'] as Map),
            )
          : b.opponentState;

      setState(() {
        _battle = b.copyWith(
          questions: updatedQuestions,
          challengerState: cs,
          opponentState: os,
        );
        _lockedOption = null;
        if (nextQuestionIdx >= 0) {
          _currentIdx = nextQuestionIdx;
        }
      });

      if (sub['battleCompleted'] == true || sub['playerCompleted'] == true) {
        await _loadBattle(b.id);
      }
    } on ApiException catch (e) {
      if (!mounted) return;
      _lockedOption = null;
      if (e.statusCode == 409 || e.battleExpired) {
        await _loadBattle(b.id);
      } else {
        setState(() {
          _error = e.message;
        });
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<bool> _confirmLeaveActiveBattle() async {
    final leave = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Leave Active Battle?'),
        content: const Text(
          'Your timer will keep running and you can rejoin from the Quick Battle lobby before time expires.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Stay in Match'),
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
      return Scaffold(
        backgroundColor: const Color(0xFF140B0D),
        body: const Center(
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
          title: const Text('Quick Battle'),
        ),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  _error ?? 'Battle not found.',
                  style: const TextStyle(color: Colors.white),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 16),
                ElevatedButton(
                  onPressed: () => context.go(RouteNames.quickBattleLobby),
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

    return _buildActiveBattleView(b);
  }

  Widget _buildLobbyView() {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: const Text('Quick Battle 1v1'),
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
            // Rating summary banner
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
                  _LobbyStat(label: 'Rating', value: '${_myRating.rating}'),
                  _LobbyStat(label: 'Wins', value: '${_myRating.wins}'),
                  _LobbyStat(label: 'Losses', value: '${_myRating.losses}'),
                  _LobbyStat(label: 'Draws', value: '${_myRating.draws}'),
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
                    const Icon(Icons.bolt_rounded, color: Color(0xFFFBBF24)),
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

            // Received invitations
            if (_receivedInvites.isNotEmpty) ...[
              Text(
                'Incoming Challenges',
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

            // Sent invitations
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

            // Friend Opponents
            Text(
              'Challenge a Friend',
              style: AppTypography.titleMedium.copyWith(
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: _searchCtrl,
              onChanged: (val) {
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
                      'No friend opponents available. Add friends first to duel!',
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
                      'Rating ${opp.rating} · ${opp.isOnline ? 'Online' : 'Offline'}',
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
        title: const Text('Quick Battle Lobby'),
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
                            : '${b.oppPlayer.name} challenged you to a Quick Battle')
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
                      ? '10 DevOps questions · 90 seconds · Live 1v1'
                      : 'Return to lobby to challenge a friend.',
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
                        child: Text(
                          _busyKey == 'accept:${b.id}'
                              ? 'Starting...'
                              : 'Accept Battle',
                        ),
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
                      onPressed: () => context.go(RouteNames.quickBattleLobby),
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

  Widget _buildActiveBattleView(BattleStateModel b) {
    final totalQuestions = b.questions.isNotEmpty ? b.questions.length : 10;
    final iFinished =
        b.myState.completedAt != null ||
        b.myState.answeredCount >= totalQuestions;
    final resolvedIdx = _resolveQuestionIndex(b.questions);
    final activeQ = b.questions.isNotEmpty ? b.questions[resolvedIdx] : null;
    final isLowTime = _remainingMs > 0 && _remainingMs <= 15000;
    final progressPct = (b.myState.answeredCount / totalQuestions).clamp(
      0.0,
      1.0,
    );

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop) return;
        final router = GoRouter.of(context);
        final leave = await _confirmLeaveActiveBattle();
        if (leave && mounted) {
          router.go(RouteNames.quickBattleLobby);
        }
      },
      child: Stack(
        children: [
          Scaffold(
            backgroundColor: const Color(0xFF140B0D),
            appBar: AppBar(
              backgroundColor: const Color(0xFF1F1116),
              foregroundColor: Colors.white,
              title: const Text('Quick Battle'),
              leading: IconButton(
                icon: const Icon(Icons.arrow_back_rounded),
                onPressed: () async {
                  final router = GoRouter.of(context);
                  if (await _confirmLeaveActiveBattle() && mounted) {
                    router.go(RouteNames.quickBattleLobby);
                  }
                },
              ),
            ),
            body: SafeArea(
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  // Scoreboard + Clock
                  Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: const Color(0xFF1F1116),
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(
                        color: isLowTime
                            ? const Color(0xFFF43F5E)
                            : Colors.white12,
                      ),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: _ScorePlayerSlot(
                            tag: 'YOU',
                            tagColor: const Color(0xFF38BDF8),
                            name: b.mePlayer.name,
                            sub:
                                '${b.myState.answeredCount}/$totalQuestions done',
                            score: '${b.myState.score}/10',
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 8,
                          ),
                          decoration: BoxDecoration(
                            color: isLowTime
                                ? const Color(0x33F43F5E)
                                : Colors.white10,
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Column(
                            children: [
                              Text(
                                formatClockMs(_remainingMs),
                                style: TextStyle(
                                  color: isLowTime
                                      ? const Color(0xFFFDA4AF)
                                      : Colors.white,
                                  fontSize: 22,
                                  fontWeight: FontWeight.w900,
                                ),
                              ),
                              Text(
                                isLowTime ? 'HURRY!' : 'LEFT',
                                style: const TextStyle(
                                  color: Colors.white60,
                                  fontSize: 10,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ],
                          ),
                        ),
                        Expanded(
                          child: _ScorePlayerSlot(
                            tag: 'OPPONENT',
                            tagColor: const Color(0xFFF43F5E),
                            name: b.oppPlayer.name,
                            sub: b.oppState.completedAt != null
                                ? 'Finished'
                                : '${b.oppState.answeredCount}/$totalQuestions done',
                            score: '${b.oppState.score}/10',
                            alignEnd: true,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),

                  if (_error != null) ...[
                    Container(
                      padding: const EdgeInsets.all(10),
                      margin: const EdgeInsets.only(bottom: 10),
                      decoration: BoxDecoration(
                        color: const Color(0x33EF4444),
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: const Color(0xFFEF4444)),
                      ),
                      child: Text(
                        _error!,
                        style: const TextStyle(color: Color(0xFFFCA5A5)),
                      ),
                    ),
                  ],

                  if (iFinished)
                    Container(
                      padding: const EdgeInsets.all(24),
                      decoration: BoxDecoration(
                        color: const Color(0xFF1F1116),
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: Colors.white12),
                      ),
                      child: Column(
                        children: [
                          const CircularProgressIndicator(
                            color: Color(0xFFF43F5E),
                          ),
                          const SizedBox(height: 16),
                          Text(
                            'All 10 Questions Completed!',
                            style: AppTypography.titleLarge.copyWith(
                              color: Colors.white,
                              fontWeight: FontWeight.w700,
                            ),
                            textAlign: TextAlign.center,
                          ),
                          const SizedBox(height: 6),
                          Text(
                            'Waiting for ${b.oppPlayer.name} (${b.oppState.answeredCount}/$totalQuestions) or timer expiry...',
                            style: const TextStyle(color: Colors.white70),
                            textAlign: TextAlign.center,
                          ),
                          const SizedBox(height: 14),
                          TextButton(
                            onPressed: () => _loadBattle(b.id),
                            child: const Text('Refresh Status'),
                          ),
                        ],
                      ),
                    )
                  else if (activeQ != null) ...[
                    ClipRRect(
                      borderRadius: BorderRadius.circular(6),
                      child: LinearProgressIndicator(
                        value: progressPct,
                        minHeight: 6,
                        backgroundColor: Colors.white12,
                        color: const Color(0xFFF43F5E),
                      ),
                    ),
                    const SizedBox(height: 14),
                    Container(
                      padding: const EdgeInsets.all(18),
                      decoration: BoxDecoration(
                        color: const Color(0xFF1F1116),
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: Colors.white12),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                'Q${activeQ.questionNumber} / $totalQuestions',
                                style: const TextStyle(
                                  color: Color(0xFFFDA4AF),
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              Wrap(
                                spacing: 6,
                                children: [
                                  _PillTag(
                                    text: b.isGeneralDevOpsFallback
                                        ? 'DEVOPS MIX'
                                        : activeQ.moduleId.toUpperCase(),
                                  ),
                                  _PillTag(
                                    text: activeQ.difficulty.toUpperCase(),
                                  ),
                                ],
                              ),
                            ],
                          ),
                          const SizedBox(height: 12),
                          Text(
                            activeQ.question,
                            style: AppTypography.titleMedium.copyWith(
                              color: Colors.white,
                              fontWeight: FontWeight.w700,
                              height: 1.4,
                            ),
                          ),
                          const SizedBox(height: 16),
                          ...List.generate(activeQ.options.length, (idx) {
                            final isSelected = _lockedOption == idx;
                            final letter = String.fromCharCode(65 + idx);
                            return Padding(
                              key: ValueKey('${activeQ.questionId}-$idx'),
                              padding: const EdgeInsets.only(bottom: 10),
                              child: InkWell(
                                onTap: (_submitting || activeQ.mySubmitted)
                                    ? null
                                    : () => _submitAnswer(idx),
                                borderRadius: BorderRadius.circular(12),
                                child: Container(
                                  padding: const EdgeInsets.all(14),
                                  decoration: BoxDecoration(
                                    color: isSelected
                                        ? AppColors.primary
                                        : const Color(0xFF2B171D),
                                    borderRadius: BorderRadius.circular(12),
                                    border: Border.all(
                                      color: isSelected
                                          ? const Color(0xFFFDA4AF)
                                          : Colors.white12,
                                    ),
                                  ),
                                  child: Row(
                                    children: [
                                      CircleAvatar(
                                        radius: 14,
                                        backgroundColor: isSelected
                                            ? Colors.white
                                            : Colors.white12,
                                        child: Text(
                                          letter,
                                          style: TextStyle(
                                            color: isSelected
                                                ? AppColors.primary
                                                : Colors.white,
                                            fontWeight: FontWeight.w700,
                                            fontSize: 12,
                                          ),
                                        ),
                                      ),
                                      const SizedBox(width: 12),
                                      Expanded(
                                        child: Text(
                                          activeQ.options[idx],
                                          style: AppTypography.bodyMedium
                                              .copyWith(color: Colors.white),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            );
                          }),
                          const SizedBox(height: 6),
                          Align(
                            alignment: Alignment.centerRight,
                            child: TextButton(
                              onPressed: (_submitting || activeQ.mySubmitted)
                                  ? null
                                  : () => _submitAnswer(null),
                              child: const Text(
                                'Skip Question',
                                style: TextStyle(color: Colors.white70),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
          if (_showIntro)
            Positioned.fill(
              child: BattleIntroOverlay(
                challenger: b.challenger,
                opponent: b.opponent,
                modeLabel: 'QUICK BATTLE 1v1',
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

    return Scaffold(
      backgroundColor: const Color(0xFF140B0D),
      appBar: AppBar(
        backgroundColor: const Color(0xFF1F1116),
        foregroundColor: Colors.white,
        title: const Text('Battle Results'),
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
                        ? 'Both players matched score and speed!'
                        : '$winnerName wins the Quick Battle!',
                    style: const TextStyle(color: Colors.white70),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 18),
                  Row(
                    children: [
                      Expanded(
                        child: _ResultPlayerBox(
                          label: 'YOU',
                          name: b.mePlayer.name,
                          score: '${b.myState.score}/10',
                          stats:
                              '${b.myState.correctCount}✓ · ${b.myState.incorrectCount}✗ · ${formatTimeTakenMs(b.myState.timeTakenMs)}',
                          xp: b.myLpBalance != null
                              ? '+${b.myState.lpAwarded} LP · Bal ${b.myLpBalance}'
                              : '+${b.myState.lpAwarded} LP',
                          delta:
                              '${b.myState.ratingDelta >= 0 ? '+${b.myState.ratingDelta}' : b.myState.ratingDelta} (${b.myState.ratingAfter})',
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: _ResultPlayerBox(
                          label: 'OPPONENT',
                          name: b.oppPlayer.name,
                          score: '${b.oppState.score}/10',
                          stats:
                              '${b.oppState.correctCount}✓ · ${b.oppState.incorrectCount}✗ · ${formatTimeTakenMs(b.oppState.timeTakenMs)}',
                          xp: '+${b.oppState.lpAwarded} LP',
                          delta:
                              '${b.oppState.ratingDelta >= 0 ? '+${b.oppState.ratingDelta}' : b.oppState.ratingDelta} (${b.oppState.ratingAfter})',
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
                        onPressed: () =>
                            setState(() => _showReview = !_showReview),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primary,
                          foregroundColor: Colors.white,
                        ),
                        child: Text(
                          _showReview ? 'Hide Answer Review' : 'Answer Review',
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
            if (_error != null) ...[
              const SizedBox(height: 12),
              Text(_error!, style: const TextStyle(color: Color(0xFFFCA5A5))),
            ],
            if (_statusMsg != null) ...[
              const SizedBox(height: 12),
              Text(
                _statusMsg!,
                style: const TextStyle(color: Color(0xFF86EFAC)),
              ),
            ],
            if (_showReview) ...[
              const SizedBox(height: 16),
              Text(
                'Answer Review (All ${b.questions.length} Questions)',
                style: AppTypography.titleMedium.copyWith(
                  color: Colors.white,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 10),
              ...b.questions.map((q) {
                final isCorrect = q.myIsCorrect == true;
                return Container(
                  margin: const EdgeInsets.only(bottom: 10),
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: const Color(0xFF1F1116),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(
                      color: isCorrect
                          ? const Color(0xFF22C55E).withValues(alpha: 0.45)
                          : Colors.white12,
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              'Q${q.questionNumber}. ${q.question}',
                              style: const TextStyle(
                                color: Colors.white,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            isCorrect ? '+1 pt' : '0 pts',
                            style: TextStyle(
                              color: isCorrect
                                  ? const Color(0xFF4ADE80)
                                  : Colors.white60,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      ...List.generate(q.options.length, (idx) {
                        final correctOpt = idx == q.correctOption;
                        final myPick = idx == q.mySelectedOption;
                        final oppPick = idx == q.opponentSelectedOption;
                        return Container(
                          margin: const EdgeInsets.only(bottom: 6),
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 8,
                          ),
                          decoration: BoxDecoration(
                            color: correctOpt
                                ? const Color(0x2622C55E)
                                : myPick
                                ? const Color(0x26EF4444)
                                : Colors.white.withValues(alpha: 0.04),
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Row(
                            children: [
                              Expanded(
                                child: Text(
                                  q.options[idx],
                                  style: const TextStyle(color: Colors.white),
                                ),
                              ),
                              if (correctOpt)
                                const Padding(
                                  padding: EdgeInsets.only(left: 6),
                                  child: Text(
                                    'Correct',
                                    style: TextStyle(
                                      color: Color(0xFF4ADE80),
                                      fontSize: 11,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ),
                              if (myPick)
                                const Padding(
                                  padding: EdgeInsets.only(left: 6),
                                  child: Text(
                                    'You',
                                    style: TextStyle(
                                      color: Color(0xFF38BDF8),
                                      fontSize: 11,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ),
                              if (oppPick)
                                const Padding(
                                  padding: EdgeInsets.only(left: 6),
                                  child: Text(
                                    'Opp',
                                    style: TextStyle(
                                      color: Color(0xFFFDA4AF),
                                      fontSize: 11,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ),
                            ],
                          ),
                        );
                      }),
                      if (q.explanation.isNotEmpty) ...[
                        const SizedBox(height: 6),
                        Text(
                          q.explanation,
                          style: const TextStyle(
                            color: Colors.white70,
                            fontSize: 12,
                          ),
                        ),
                      ],
                    ],
                  ),
                );
              }),
            ],
          ],
        ),
      ),
    );
  }
}

class _LobbyStat extends StatelessWidget {
  final String label;
  final String value;

  const _LobbyStat({required this.label, required this.value});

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

class _ScorePlayerSlot extends StatelessWidget {
  final String tag;
  final Color tagColor;
  final String name;
  final String sub;
  final String score;
  final bool alignEnd;

  const _ScorePlayerSlot({
    required this.tag,
    required this.tagColor,
    required this.name,
    required this.sub,
    required this.score,
    this.alignEnd = false,
  });

  @override
  Widget build(BuildContext context) {
    final cross = alignEnd ? CrossAxisAlignment.end : CrossAxisAlignment.start;
    return Column(
      crossAxisAlignment: cross,
      children: [
        Text(
          tag,
          style: TextStyle(
            color: tagColor,
            fontSize: 10,
            fontWeight: FontWeight.w800,
            letterSpacing: 0.8,
          ),
        ),
        Text(
          name,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: const TextStyle(
            color: Colors.white,
            fontWeight: FontWeight.w700,
            fontSize: 13,
          ),
        ),
        Text(
          score,
          style: const TextStyle(
            color: Colors.white,
            fontWeight: FontWeight.w900,
            fontSize: 18,
          ),
        ),
        Text(sub, style: const TextStyle(color: Colors.white60, fontSize: 11)),
      ],
    );
  }
}

class _PillTag extends StatelessWidget {
  final String text;

  const _PillTag({required this.text});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: Colors.white10,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Text(
        text,
        style: const TextStyle(
          color: Colors.white70,
          fontSize: 10,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

class _ResultPlayerBox extends StatelessWidget {
  final String label;
  final String name;
  final String score;
  final String stats;
  final String xp;
  final String delta;

  const _ResultPlayerBox({
    required this.label,
    required this.name,
    required this.score,
    required this.stats,
    required this.xp,
    required this.delta,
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
              fontSize: 22,
              fontWeight: FontWeight.w900,
            ),
          ),
          Text(
            stats,
            style: const TextStyle(color: Colors.white70, fontSize: 11),
          ),
          const SizedBox(height: 4),
          Text(
            '$xp · Elo $delta',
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
