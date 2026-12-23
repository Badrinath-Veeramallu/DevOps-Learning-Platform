import 'dart:async';
import 'dart:math' as math;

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

const String _irGuideStorageKey = 'devops_ir_guide_dismissed';

const List<({String id, String label})> _irStages = [
  (id: 'investigate', label: '1. Investigate'),
  (id: 'diagnose', label: '2. Diagnose'),
  (id: 'troubleshoot', label: '3. Troubleshoot'),
  (id: 'recover', label: '4. Recover'),
  (id: 'verify', label: '5. Verify'),
];

String _healthLabel(String health) {
  switch (health) {
    case 'healthy':
      return 'Healthy';
    case 'recovering':
      return 'Recovering';
    case 'degraded':
      return 'Degraded';
    case 'critical':
    default:
      return 'Critical';
  }
}

Color _healthColor(String health) {
  switch (health) {
    case 'healthy':
      return const Color(0xFF4ADE80);
    case 'recovering':
      return const Color(0xFF38BDF8);
    case 'degraded':
      return const Color(0xFFFBBF24);
    case 'critical':
    default:
      return const Color(0xFFF87171);
  }
}

/// 1v1 5-Stage SRE Incident Response Battle Screen matching Web's
/// `IncidentResponsePage.jsx`.
class IncidentResponseScreen extends StatefulWidget {
  final String? battleId;

  const IncidentResponseScreen({super.key, this.battleId});

  @override
  State<IncidentResponseScreen> createState() => _IncidentResponseScreenState();
}

class _IncidentResponseScreenState extends State<IncidentResponseScreen>
    with WidgetsBindingObserver {
  final _searchCtrl = TextEditingController();
  final _configCtrl = TextEditingController();
  final _logSearchCtrl = TextEditingController();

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
  bool _showGuide = true;

  // Active/completed battle state
  bool _battleLoading = false;
  BattleStateModel? _battle;
  bool _showIntro = false;
  final Set<String> _introShownIds = {};
  int _remainingMs = 300000;
  int? _clientDeadlineMs;
  String _viewStage = 'investigate';
  int _workspaceTab = 0; // 0 = Stages Workspace, 1 = Checklist & Telemetry
  String _telemetryTab = 'logs'; // logs | metrics
  String _logSeverityFilter = 'ALL';
  bool _briefingExpanded = false;
  String? _loadedConfigBattleId;

  // Diagnosis form state
  String? _diagComponent;
  String? _diagCategory;
  String? _diagRootCause;
  final Set<String> _diagSupportIds = {};

  bool _busyStageAction = false;
  bool? _stageFeedbackValid;
  String? _stageFeedbackMsg;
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
      _loadGuidePreference();
      BattleSocketService().ensureConnected();
      if (widget.battleId == null) {
        _loadLobby();
      } else {
        BattleSocketService().joinBattleRoom(widget.battleId!);
        _loadBattle(widget.battleId!);
      }
    });
  }

  Future<void> _loadGuidePreference() async {
    final dismissed = await context.read<AuthProvider>().storageService.read(
      _irGuideStorageKey,
    );
    if (mounted && dismissed == '1') {
      setState(() => _showGuide = false);
    }
  }

  Future<void> _dismissGuide() async {
    setState(() => _showGuide = false);
    await context.read<AuthProvider>().storageService.write(
      _irGuideStorageKey,
      '1',
    );
  }

  @override
  void didUpdateWidget(covariant IncidentResponseScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.battleId != widget.battleId) {
      if (oldWidget.battleId != null) {
        BattleSocketService().leaveBattleRoom(oldWidget.battleId!);
      }
      _countdownTimer?.cancel();
      _fallbackPollTimer?.cancel();
      _stageFeedbackMsg = null;
      _stageFeedbackValid = null;
      _error = null;
      _statusMsg = null;
      _diagComponent = null;
      _diagCategory = null;
      _diagRootCause = null;
      _diagSupportIds.clear();
      _loadedConfigBattleId = null;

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
    _configCtrl.dispose();
    _logSearchCtrl.dispose();
    super.dispose();
  }

  void _attachSocketListeners() {
    final socket = BattleSocketService();
    _invSub = socket.onInvitation.listen((_) {
      if (widget.battleId == null && mounted) _loadLobby();
    });
    _declinedSub = socket.onInvitationDeclined.listen((_) {
      if (!mounted) return;
      if (widget.battleId == null) {
        _loadLobby();
      } else {
        _loadBattle(widget.battleId!);
      }
    });
    _acceptedSub = socket.onInvitationAccepted.listen((payload) {
      final id = (payload['battleId'] ?? '').toString();
      final mode = (payload['battleMode'] ?? 'incident_response').toString();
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
            .where((i) => i.battleMode == 'incident_response')
            .toList();
        _sentInvites = invRes.sent
            .where((i) => i.battleMode == 'incident_response')
            .toList();
        _activeBattle = active;
      });
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (_) {
      if (mounted) {
        setState(() => _error = 'Failed to load Incident Response lobby.');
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
      if (mounted) {
        setState(() => _error = 'Unable to load Incident Response battle.');
      }
    } finally {
      if (mounted) setState(() => _battleLoading = false);
    }
  }

  void _applyLoadedBattle(BattleStateModel b) {
    if (b.battleMode != 'incident_response' && mounted) {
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

    final maxMs = (b.durationSeconds > 0 ? b.durationSeconds : 300) * 1000;
    final serverLeft = b.remainingMs > 0 || b.battleStatus == 'completed'
        ? b.remainingMs.clamp(0, maxMs)
        : (b.deadline != null
              ? (b.deadline!.millisecondsSinceEpoch -
                        DateTime.now().millisecondsSinceEpoch)
                    .clamp(0, maxMs)
              : maxMs);

    final session = b.incidentSession;
    if (session != null && _loadedConfigBattleId != b.id) {
      _loadedConfigBattleId = b.id;
      final draft = session.configText.isNotEmpty
          ? session.configText
          : (b.incidentChallenge?.configEditor.initialContent ?? '');
      _configCtrl.text = draft;
    }

    final elapsedMs = maxMs - serverLeft;
    final hasProgress =
        b.myState.completionPct > 0 || (session?.completionPct ?? 0) > 0;
    final shouldShowIntro =
        b.battleStatus == 'active' &&
        !_introShownIds.contains(b.id) &&
        !hasProgress &&
        elapsedMs < 8000;
    if (shouldShowIntro) {
      _introShownIds.add(b.id);
    }

    setState(() {
      _battle = b;
      _remainingMs = serverLeft;
      _clientDeadlineMs = b.battleStatus == 'active'
          ? DateTime.now().millisecondsSinceEpoch + serverLeft
          : null;
      if (session != null && session.currentStage.isNotEmpty) {
        _viewStage = session.currentStage;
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
          (_battle?.myState.recovered == true &&
              _battle?.oppState.recovered == false)) {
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
        battleMode: 'incident_response',
      );
      if (!mounted) return;
      setState(() {
        _statusMsg = 'Incident Response Battle invitation sent! Waiting for your friend to accept.';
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
        context.go('/arena/incident-response/$id');
      }
    } on ApiException catch (e) {
      if (mounted) {
        setState(() => _error = e.message);
        await _loadLobby();
      }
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
        context.go(RouteNames.incidentResponseLobby);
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
        context.go(RouteNames.incidentResponseLobby);
      } else {
        await _loadLobby();
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busyKey = null);
    }
  }

  void _mergeIncidentPatch(Map<String, dynamic> inc) {
    final cur = _battle;
    if (cur == null) return;
    final cs = inc['challengerState'] is Map
        ? BattleParticipantState.fromJson(
            Map<String, dynamic>.from(inc['challengerState'] as Map),
          )
        : null;
    final os = inc['opponentState'] is Map
        ? BattleParticipantState.fromJson(
            Map<String, dynamic>.from(inc['opponentState'] as Map),
          )
        : null;
    final nextSession = (cur.incidentSession ?? const IncidentSessionState())
        .applyPatch(inc);

    setState(() {
      _battle = cur.copyWith(
        challengerState: cs,
        opponentState: os,
        incidentSession: nextSession,
      );
    });
  }

  Future<void> _runProbe(String probeId) async {
    final b = _battle;
    if (b == null || _busyStageAction) return;
    setState(() {
      _busyStageAction = true;
      _stageFeedbackMsg = null;
      _stageFeedbackValid = null;
    });
    final api = context.read<AuthProvider>().apiClient;
    try {
      final res = await api.investigateIncidentProbe(
        battleId: b.id,
        probeId: probeId,
      );
      if (!mounted) return;
      final inc = res['incident'] is Map
          ? Map<String, dynamic>.from(res['incident'] as Map)
          : const <String, dynamic>{};
      _mergeIncidentPatch(inc);
      final probeLabel =
          (inc['probe'] is Map ? inc['probe']['label'] : null)?.toString() ??
          probeId;
      final timeCost =
          (inc['probe'] is Map
              ? (inc['probe']['timeCostSec'] as num?)?.toInt()
              : null) ??
          4;
      setState(() {
        _stageFeedbackValid = true;
        _stageFeedbackMsg = inc['alreadyCollected'] == true
            ? 'Reviewed $probeLabel.'
            : 'Collected evidence from $probeLabel (+${timeCost}s investigation cost).';
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _stageFeedbackValid = false;
        _stageFeedbackMsg = e.message;
      });
      if (e.battleExpired) await _loadBattle(b.id);
    } finally {
      if (mounted) setState(() => _busyStageAction = false);
    }
  }

  Future<void> _submitDiagnosis() async {
    final b = _battle;
    if (b == null || _busyStageAction) return;
    if ((_diagComponent ?? '').isEmpty ||
        (_diagCategory ?? '').isEmpty ||
        (_diagRootCause ?? '').isEmpty) {
      setState(() {
        _stageFeedbackValid = false;
        _stageFeedbackMsg = 'Select Affected Component, Failure Category, and Root Cause first.';
      });
      return;
    }

    setState(() {
      _busyStageAction = true;
      _stageFeedbackMsg = null;
      _stageFeedbackValid = null;
    });
    final api = context.read<AuthProvider>().apiClient;
    try {
      final res = await api.submitIncidentDiagnosis(
        battleId: b.id,
        affectedComponent: _diagComponent!,
        failureCategory: _diagCategory!,
        rootCauseId: _diagRootCause!,
        supportingProbeIds: _diagSupportIds.toList(),
      );
      if (!mounted) return;
      final inc = res['incident'] is Map
          ? Map<String, dynamic>.from(res['incident'] as Map)
          : const <String, dynamic>{};
      _mergeIncidentPatch(inc);
      final valid = inc['valid'] == true;
      setState(() {
        _stageFeedbackValid = valid;
        _stageFeedbackMsg = (inc['message'] ?? '').toString();
        if (valid) _viewStage = 'troubleshoot';
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _stageFeedbackValid = false;
        _stageFeedbackMsg = e.message;
      });
      if (e.battleExpired) await _loadBattle(b.id);
    } finally {
      if (mounted) setState(() => _busyStageAction = false);
    }
  }

  Future<void> _applyConfig() async {
    final b = _battle;
    if (b == null || _busyStageAction) return;
    setState(() {
      _busyStageAction = true;
      _stageFeedbackMsg = null;
      _stageFeedbackValid = null;
    });
    final api = context.read<AuthProvider>().apiClient;
    try {
      final res = await api.applyIncidentConfig(
        battleId: b.id,
        configText: _configCtrl.text,
      );
      if (!mounted) return;
      final inc = res['incident'] is Map
          ? Map<String, dynamic>.from(res['incident'] as Map)
          : const <String, dynamic>{};
      _mergeIncidentPatch(inc);
      final valid = inc['valid'] == true;
      setState(() {
        _stageFeedbackValid = valid;
        _stageFeedbackMsg = (inc['message'] ?? '').toString();
        if (valid) _viewStage = 'recover';
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _stageFeedbackValid = false;
        _stageFeedbackMsg = e.message;
      });
      if (e.battleExpired) await _loadBattle(b.id);
    } finally {
      if (mounted) setState(() => _busyStageAction = false);
    }
  }

  Future<void> _executeRecovery(String actionId) async {
    final b = _battle;
    if (b == null || _busyStageAction) return;
    setState(() {
      _busyStageAction = true;
      _stageFeedbackMsg = null;
      _stageFeedbackValid = null;
    });
    final api = context.read<AuthProvider>().apiClient;
    try {
      final res = await api.applyIncidentAction(
        battleId: b.id,
        actionId: actionId,
      );
      if (!mounted) return;
      final inc = res['incident'] is Map
          ? Map<String, dynamic>.from(res['incident'] as Map)
          : const <String, dynamic>{};
      _mergeIncidentPatch(inc);
      final valid = inc['valid'] == true;
      setState(() {
        _stageFeedbackValid = valid;
        _stageFeedbackMsg = (inc['message'] ?? '').toString();
        if (valid) _viewStage = 'verify';
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _stageFeedbackValid = false;
        _stageFeedbackMsg = e.message;
      });
      if (e.battleExpired) await _loadBattle(b.id);
    } finally {
      if (mounted) setState(() => _busyStageAction = false);
    }
  }

  Future<void> _verifyRecovery() async {
    final b = _battle;
    if (b == null || _busyStageAction) return;
    setState(() {
      _busyStageAction = true;
      _stageFeedbackMsg = null;
      _stageFeedbackValid = null;
    });
    final api = context.read<AuthProvider>().apiClient;
    try {
      final res = await api.verifyIncidentRecovery(b.id);
      if (!mounted) return;
      final inc = res['incident'] is Map
          ? Map<String, dynamic>.from(res['incident'] as Map)
          : const <String, dynamic>{};
      _mergeIncidentPatch(inc);
      setState(() {
        _stageFeedbackValid = inc['valid'] == true;
        _stageFeedbackMsg = (inc['message'] ?? '').toString();
      });
      if (inc['battleCompleted'] == true) {
        await _loadBattle(b.id);
      }
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _stageFeedbackValid = false;
        _stageFeedbackMsg = e.message;
      });
      if (e.battleExpired) await _loadBattle(b.id);
    } finally {
      if (mounted) setState(() => _busyStageAction = false);
    }
  }

  Future<bool> _confirmLeaveActiveBattle() async {
    final res = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: const Color(0xFF1F1116),
        title: const Text(
          'Leave Incident Control Room?',
          style: TextStyle(color: Colors.white),
        ),
        content: const Text(
          'The 5-minute incident clock keeps running on the server. You can rejoin before it expires.',
          style: TextStyle(color: Colors.white70),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Stay'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            style: ElevatedButton.styleFrom(backgroundColor: AppColors.primary),
            child: const Text('Leave', style: TextStyle(color: Colors.white)),
          ),
        ],
      ),
    );
    return res == true;
  }

  @override
  Widget build(BuildContext context) {
    if (widget.battleId == null) {
      return _buildLobbyScaffold();
    }

    if (_battleLoading && _battle == null) {
      return const Scaffold(
        backgroundColor: Color(0xFF140B0D),
        body: Center(
          child: CircularProgressIndicator(color: AppColors.primary),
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
          title: const Text('Incident Response Battle'),
        ),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  _error ?? 'Incident Response battle not found.',
                  style: const TextStyle(color: Colors.white),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 16),
                ElevatedButton(
                  onPressed: () => context.go(RouteNames.incidentResponseLobby),
                  child: const Text('Back to Lobby'),
                ),
              ],
            ),
          ),
        ),
      );
    }

    if (b.battleStatus == 'completed') {
      return _buildPostmortemResultsView(b);
    }

    if (b.battleStatus != 'active') {
      return _buildWaitingOrCancelledView(b);
    }

    return _buildActiveControlRoomView(b);
  }

  // =========================================================================
  // VIEW 1: INCIDENT RESPONSE LOBBY
  // =========================================================================
  Widget _buildLobbyScaffold() {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.surface,
        foregroundColor: AppColors.textMain,
        elevation: 0,
        title: const Text('Incident Response Battle'),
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
                  colors: [Color(0xFF0F2B2E), Color(0xFF142024)],
                ),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: const Color(0xFF0D9488).withValues(alpha: 0.5),
                ),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceAround,
                children: [
                  _LobbyMiniStat(label: 'Rating', value: '${_myRating.rating}'),
                  _LobbyMiniStat(label: 'Wins', value: '${_myRating.wins}'),
                  _LobbyMiniStat(label: 'Losses', value: '${_myRating.losses}'),
                  _LobbyMiniStat(label: 'Draws', value: '${_myRating.draws}'),
                ],
              ),
            ),
            const SizedBox(height: 12),

            if (_showGuide)
              Container(
                padding: const EdgeInsets.all(14),
                margin: const EdgeInsets.only(bottom: 12),
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: const Color(0xFF0D9488)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          'ON-CALL BRIEFING',
                          style: AppTypography.badgeText.copyWith(
                            color: const Color(0xFF0D9488),
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        TextButton(
                          onPressed: _dismissGuide,
                          child: const Text('Hide Guide'),
                        ),
                      ],
                    ),
                    Text(
                      'How Incident Response Battle Works',
                      style: AppTypography.titleMedium.copyWith(
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'Troubleshoot a live production outage across 5 backend-validated stages faster than your friend:',
                      style: AppTypography.bodySmall,
                    ),
                    const SizedBox(height: 8),
                    const Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: [
                        Chip(label: Text('1. Investigate')),
                        Chip(label: Text('2. Diagnose')),
                        Chip(label: Text('3. Troubleshoot')),
                        Chip(label: Text('4. Recover')),
                        Chip(label: Text('5. Verify')),
                      ],
                    ),
                  ],
                ),
              ),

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
                      Icons.health_and_safety_rounded,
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
                      onPressed: () => context.push(
                        battleRouteForMode(
                          _activeBattle!.battleMode,
                          _activeBattle!.id,
                        ),
                      ),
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

            if (_receivedInvites.isNotEmpty || _sentInvites.isNotEmpty) ...[
              Text(
                'Incident Response Invitations',
                style: AppTypography.titleMedium.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 8),
              ..._receivedInvites.map((inv) {
                final busy = _busyKey == 'accept:${inv.id}';
                return Card(
                  color: AppColors.primarySubtle,
                  margin: const EdgeInsets.only(bottom: 8),
                  child: ListTile(
                    leading: PlayerAvatarBadge(
                      name: inv.challenger.name,
                      avatarUrl: inv.challenger.avatar,
                    ),
                    title: Text('${inv.challenger.name} challenged you!'),
                    subtitle: Text(
                      'Rating ${inv.challenger.rating} · Incident Response (5m)',
                    ),
                    trailing: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        TextButton(
                          onPressed: () => _declineInvite(inv.id),
                          child: const Text('Decline'),
                        ),
                        ElevatedButton(
                          onPressed: busy ? null : () => _acceptInvite(inv.id),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: AppColors.primary,
                            foregroundColor: Colors.white,
                          ),
                          child: Text(busy ? '...' : 'Accept'),
                        ),
                      ],
                    ),
                  ),
                );
              }),
              ..._sentInvites.map(
                (inv) => Card(
                  color: AppColors.surface,
                  margin: const EdgeInsets.only(bottom: 8),
                  child: ListTile(
                    leading: PlayerAvatarBadge(
                      name: inv.opponent.name,
                      avatarUrl: inv.opponent.avatar,
                    ),
                    title: Text('Waiting on ${inv.opponent.name}'),
                    subtitle: const Text(
                      'Incident Response invitation pending',
                    ),
                    trailing: TextButton(
                      onPressed: () => _cancelInvite(inv.id),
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
                _searchDebounce = Timer(const Duration(milliseconds: 220), () {
                  if (mounted) _loadLobby();
                });
              },
              decoration: InputDecoration(
                hintText: 'Search accepted friends...',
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

            if (_lobbyLoading)
              const Padding(
                padding: EdgeInsets.all(24),
                child: Center(child: CircularProgressIndicator()),
              )
            else if (_opponents.isEmpty)
              Container(
                padding: const EdgeInsets.all(24),
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppColors.borderDefault),
                ),
                child: Column(
                  children: [
                    const Text(
                      'No accepted friends found. Add friends first to start an Incident Response battle!',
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
                      '${opp.username != null ? '@${opp.username} · ' : ''}Rating ${opp.rating} · ${opp.isOnline ? 'Online' : 'Offline'}',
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

  // =========================================================================
  // VIEW 2: WAITING / CANCELLED
  // =========================================================================
  Widget _buildWaitingOrCancelledView(BattleStateModel b) {
    final isWaiting = b.battleStatus == 'waiting';
    final isChallenger = b.role == 'challenger';
    return Scaffold(
      backgroundColor: const Color(0xFF140B0D),
      appBar: AppBar(
        backgroundColor: const Color(0xFF1F1116),
        foregroundColor: Colors.white,
        title: const Text('Incident Response Lobby'),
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
                  isWaiting
                      ? (isChallenger
                            ? 'Waiting for ${b.oppPlayer.name} to accept...'
                            : '${b.oppPlayer.name} challenged you to Incident Response!')
                      : 'Battle ${b.invitationStatus}',
                  style: AppTypography.titleLarge.copyWith(
                    color: Colors.white,
                    fontWeight: FontWeight.w700,
                  ),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 10),
                Text(
                  isWaiting
                      ? 'The 5-minute SRE troubleshooting simulation starts as soon as the invitation is accepted.'
                      : 'This battle invitation is no longer active.',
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
                        onPressed: () => _acceptInvite(b.id),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primary,
                          foregroundColor: Colors.white,
                        ),
                        child: const Text('Accept Incident'),
                      ),
                      OutlinedButton(
                        onPressed: () => _declineInvite(b.id),
                        child: const Text(
                          'Decline',
                          style: TextStyle(color: Colors.white70),
                        ),
                      ),
                    ],
                    if (isWaiting && isChallenger)
                      OutlinedButton(
                        onPressed: () => _cancelInvite(b.id),
                        child: const Text(
                          'Cancel Invite',
                          style: TextStyle(color: Colors.white70),
                        ),
                      ),
                    TextButton(
                      onPressed: () =>
                          context.go(RouteNames.incidentResponseLobby),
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

  // =========================================================================
  // VIEW 3: ACTIVE 5-STAGE SRE TROUBLESHOOTING WORKSPACE
  // =========================================================================
  Widget _buildActiveControlRoomView(BattleStateModel b) {
    final challenge = b.incidentChallenge ?? const IncidentScenarioInfo();
    final session = b.incidentSession ?? const IncidentSessionState();
    final isLowTime = _remainingMs > 0 && _remainingMs <= 30000;
    final currentStageIdx = math.max(
      0,
      _irStages.indexWhere((s) => s.id == session.currentStage),
    );

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop) return;
        final router = GoRouter.of(context);
        if (await _confirmLeaveActiveBattle() && mounted) {
          router.go(RouteNames.incidentResponseLobby);
        }
      },
      child: Stack(
        children: [
          Scaffold(
            backgroundColor: const Color(0xFF140B0D),
            appBar: AppBar(
              backgroundColor: const Color(0xFF1F1116),
              foregroundColor: Colors.white,
              title: Text('${challenge.incidentCode} · ${challenge.severity}'),
              leading: IconButton(
                icon: const Icon(Icons.arrow_back_rounded),
                onPressed: () async {
                  final router = GoRouter.of(context);
                  if (await _confirmLeaveActiveBattle() && mounted) {
                    router.go(RouteNames.incidentResponseLobby);
                  }
                },
              ),
              actions: [
                IconButton(
                  tooltip: 'Refresh battle state',
                  onPressed: () => _loadBattle(b.id),
                  icon: const Icon(Icons.refresh_rounded),
                ),
              ],
            ),
            body: SafeArea(
              child: ListView(
                padding: const EdgeInsets.all(14),
                children: [
                  _buildScoreboardHud(b, challenge, session, isLowTime),
                  const SizedBox(height: 12),

                  // View switcher: Workspace vs Checklist & Telemetry
                  Container(
                    padding: const EdgeInsets.all(4),
                    decoration: BoxDecoration(
                      color: const Color(0xFF1F1116),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: Colors.white12),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: _SegmentButton(
                            label: 'SRE Stages',
                            selected: _workspaceTab == 0,
                            onTap: () => setState(() => _workspaceTab = 0),
                          ),
                        ),
                        Expanded(
                          child: _SegmentButton(
                            label:
                                'Telemetry & Checklist (${session.checklist.where((c) => c.completed).length}/${session.checklist.length})',
                            selected: _workspaceTab == 1,
                            onTap: () => setState(() => _workspaceTab = 1),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),

                  if (_workspaceTab == 0) ...[
                    // 5-Stage Stepper
                    SingleChildScrollView(
                      scrollDirection: Axis.horizontal,
                      child: Row(
                        children: List.generate(_irStages.length, (idx) {
                          final st = _irStages[idx];
                          final unlocked =
                              idx <= currentStageIdx ||
                              (idx == 1 &&
                                  session.collectedEvidence.length >= 2);
                          final isDone =
                              idx < currentStageIdx || session.recovered;
                          final isViewing = _viewStage == st.id;
                          return Padding(
                            padding: const EdgeInsets.only(right: 8),
                            child: ChoiceChip(
                              label: Text(
                                '${isDone ? '✓ ' : ''}${st.label}',
                                style: TextStyle(
                                  color: !unlocked
                                      ? Colors.white38
                                      : isViewing
                                      ? Colors.white
                                      : Colors.white70,
                                  fontWeight: FontWeight.w700,
                                  fontSize: 12,
                                ),
                              ),
                              selected: isViewing,
                              selectedColor: AppColors.primary,
                              backgroundColor: isDone
                                  ? const Color(0xFF132E25)
                                  : const Color(0xFF1F1116),
                              side: BorderSide(
                                color: isViewing
                                    ? const Color(0xFFFDA4AF)
                                    : isDone
                                    ? const Color(0xFF4ADE80)
                                    : Colors.white12,
                              ),
                              onSelected: unlocked
                                  ? (_) => setState(() => _viewStage = st.id)
                                  : null,
                            ),
                          );
                        }),
                      ),
                    ),
                    const SizedBox(height: 12),

                    // Collapsible Incident Briefing
                    _buildIncidentBriefingCard(challenge),
                    const SizedBox(height: 12),

                    // First-Time Guide
                    if (_showGuide) ...[
                      _buildInBattleGuideCard(),
                      const SizedBox(height: 12),
                    ],

                    // Dynamic Guidance Panel
                    if (session.guidance != null) ...[
                      _buildGuidanceCard(session.guidance!),
                      const SizedBox(height: 12),
                    ],

                    if (_stageFeedbackMsg != null &&
                        _stageFeedbackMsg!.isNotEmpty) ...[
                      Container(
                        padding: const EdgeInsets.all(12),
                        margin: const EdgeInsets.only(bottom: 12),
                        decoration: BoxDecoration(
                          color: _stageFeedbackValid == true
                              ? const Color(0x224ADE80)
                              : const Color(0x22F59E0B),
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(
                            color: _stageFeedbackValid == true
                                ? const Color(0xFF4ADE80)
                                : const Color(0xFFF59E0B),
                          ),
                        ),
                        child: Text(
                          _stageFeedbackMsg!,
                          style: TextStyle(
                            color: _stageFeedbackValid == true
                                ? const Color(0xFF86EFAC)
                                : const Color(0xFFFDE68A),
                            fontSize: 13,
                          ),
                        ),
                      ),
                    ],

                    // Active Stage Body
                    _buildStageWorkspaceCard(challenge, session),
                  ] else ...[
                    _buildChecklistAndTelemetryView(session),
                  ],
                  const SizedBox(height: 24),
                ],
              ),
            ),
          ),
          if (_showIntro)
            BattleIntroOverlay(
              challenger: b.challenger,
              opponent: b.opponent,
              modeLabel: '1v1 INCIDENT RESPONSE',
              onComplete: () {
                if (mounted) setState(() => _showIntro = false);
              },
            ),
        ],
      ),
    );
  }

  Widget _buildScoreboardHud(
    BattleStateModel b,
    IncidentScenarioInfo challenge,
    IncidentSessionState session,
    bool isLowTime,
  ) {
    final healthClr = _healthColor(session.serviceHealth);
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: const Color(0xFF1F1116),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: isLowTime ? const Color(0xFFF43F5E) : Colors.white12,
        ),
      ),
      child: Column(
        children: [
          Row(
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
                        fontSize: 13,
                      ),
                    ),
                    Text(
                      '${b.myState.score}/100',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 18,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    Text(
                      '${b.myState.statusText} · ${b.myState.completionPct}%',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: Colors.white60,
                        fontSize: 11,
                      ),
                    ),
                  ],
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 12,
                  vertical: 8,
                ),
                decoration: BoxDecoration(
                  color: isLowTime ? const Color(0x33F43F5E) : Colors.white10,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Column(
                  children: [
                    Text(
                      '${challenge.incidentCode} · ${challenge.severity}',
                      style: const TextStyle(
                        color: Color(0xFFFDA4AF),
                        fontSize: 10,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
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
                    Container(
                      margin: const EdgeInsets.only(top: 3),
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 2,
                      ),
                      decoration: BoxDecoration(
                        color: healthClr.withValues(alpha: 0.16),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Text(
                        'Service: ${_healthLabel(session.serviceHealth)}',
                        style: TextStyle(
                          color: healthClr,
                          fontSize: 10,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ],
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
                        fontSize: 13,
                      ),
                    ),
                    Text(
                      '${b.oppState.score}/100',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 18,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    Text(
                      b.oppState.recovered
                          ? 'Service recovered'
                          : '${b.oppState.statusText} · ${b.oppState.completionPct}%',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      textAlign: TextAlign.right,
                      style: const TextStyle(
                        color: Colors.white60,
                        fontSize: 11,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildIncidentBriefingCard(IncidentScenarioInfo challenge) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: const Color(0xFF1F1116),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: Colors.white12),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              _DarkBadge(
                text: challenge.incidentCode,
                color: const Color(0xFFFDA4AF),
              ),
              _DarkBadge(
                text: challenge.severity,
                color: const Color(0xFFF87171),
              ),
              _DarkBadge(
                text:
                    '${challenge.category.toUpperCase()} · ${challenge.affectedService}',
                color: const Color(0xFF38BDF8),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            challenge.title,
            style: AppTypography.titleMedium.copyWith(
              color: Colors.white,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            challenge.description,
            style: const TextStyle(color: Colors.white70, fontSize: 13),
          ),
          const SizedBox(height: 6),
          InkWell(
            onTap: () => setState(() => _briefingExpanded = !_briefingExpanded),
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 4),
              child: Row(
                children: [
                  Text(
                    _briefingExpanded
                        ? 'Hide Impact & Symptoms'
                        : 'View Business Impact, Symptoms & Objective',
                    style: const TextStyle(
                      color: Color(0xFFFDA4AF),
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  Icon(
                    _briefingExpanded
                        ? Icons.expand_less_rounded
                        : Icons.expand_more_rounded,
                    color: const Color(0xFFFDA4AF),
                    size: 18,
                  ),
                ],
              ),
            ),
          ),
          if (_briefingExpanded) ...[
            if (challenge.impact.isNotEmpty) ...[
              const SizedBox(height: 6),
              const Text(
                'Business Impact',
                style: TextStyle(
                  color: Colors.white,
                  fontWeight: FontWeight.w700,
                  fontSize: 12,
                ),
              ),
              ...challenge.impact.map(
                (i) => Text(
                  '• $i',
                  style: const TextStyle(color: Colors.white70, fontSize: 12),
                ),
              ),
            ],
            if (challenge.symptoms.isNotEmpty) ...[
              const SizedBox(height: 8),
              const Text(
                'Initial Symptoms',
                style: TextStyle(
                  color: Colors.white,
                  fontWeight: FontWeight.w700,
                  fontSize: 12,
                ),
              ),
              ...challenge.symptoms.map(
                (s) => Text(
                  '• $s',
                  style: const TextStyle(color: Colors.white70, fontSize: 12),
                ),
              ),
            ],
            if (challenge.objective.isNotEmpty) ...[
              const SizedBox(height: 8),
              const Text(
                'Mission Objective',
                style: TextStyle(
                  color: Colors.white,
                  fontWeight: FontWeight.w700,
                  fontSize: 12,
                ),
              ),
              Text(
                challenge.objective,
                style: const TextStyle(color: Colors.white70, fontSize: 12),
              ),
            ],
          ],
        ],
      ),
    );
  }

  Widget _buildInBattleGuideCard() {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: const Color(0xFF1A2226),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: const Color(0xFF0D9488)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text(
                'FIRST-TIME SRE GUIDE',
                style: TextStyle(
                  color: Color(0xFF5EEAD4),
                  fontSize: 11,
                  fontWeight: FontWeight.w800,
                ),
              ),
              TextButton(
                onPressed: _dismissGuide,
                child: const Text(
                  'Dismiss',
                  style: TextStyle(color: Colors.white70, fontSize: 12),
                ),
              ),
            ],
          ),
          const Text(
            'Start in Investigate by running the recommended probe below, review the clue it reveals, then proceed through Diagnose → Troubleshoot → Recover → Verify.',
            style: TextStyle(color: Colors.white70, fontSize: 12),
          ),
        ],
      ),
    );
  }

  Widget _buildGuidanceCard(IncidentGuidance g) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: const Color(0xFF18222F),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: const Color(0xFF38BDF8).withValues(alpha: 0.45),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'WHAT SHOULD I DO NEXT?',
            style: TextStyle(
              color: Color(0xFF38BDF8),
              fontSize: 11,
              fontWeight: FontWeight.w800,
              letterSpacing: 0.8,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            g.objective,
            style: const TextStyle(
              color: Colors.white,
              fontWeight: FontWeight.w700,
              fontSize: 13,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            'Recommended: ${g.recommendedStep}',
            style: const TextStyle(color: Color(0xFFBAE6FD), fontSize: 12),
          ),
          if (g.tool.isNotEmpty) ...[
            const SizedBox(height: 6),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: BoxDecoration(
                color: Colors.black38,
                borderRadius: BorderRadius.circular(6),
              ),
              child: Text(
                g.tool,
                style: const TextStyle(
                  color: Color(0xFFE2E8F0),
                  fontFamily: 'monospace',
                  fontSize: 11,
                ),
              ),
            ),
          ],
          if (g.whatToLookFor.isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(
              'Look for: ${g.whatToLookFor}',
              style: const TextStyle(color: Colors.white70, fontSize: 12),
            ),
          ],
          if (g.contextualTip.isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(
              'Clue: ${g.contextualTip}',
              style: const TextStyle(
                color: Color(0xFF4ADE80),
                fontSize: 12,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
          if (g.termExplanation.isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(
              'Note: ${g.termExplanation}',
              style: const TextStyle(color: Colors.white60, fontSize: 11),
            ),
          ],
          if (g.actionType != 'done' && g.buttonLabel.isNotEmpty) ...[
            const SizedBox(height: 10),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: _busyStageAction
                    ? null
                    : () {
                        if (g.actionType == 'probe' && g.targetId.isNotEmpty) {
                          setState(() => _viewStage = 'investigate');
                          _runProbe(g.targetId);
                        } else if (g.actionType == 'stage' &&
                            g.targetId.isNotEmpty) {
                          setState(() => _viewStage = g.targetId);
                        }
                      },
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF0284C7),
                  foregroundColor: Colors.white,
                ),
                child: Text(_busyStageAction ? 'Running...' : g.buttonLabel),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildStageWorkspaceCard(
    IncidentScenarioInfo challenge,
    IncidentSessionState session,
  ) {
    switch (_viewStage) {
      case 'investigate':
        return _buildInvestigateStage(challenge, session);
      case 'diagnose':
        return _buildDiagnoseStage(challenge, session);
      case 'troubleshoot':
        return _buildTroubleshootStage(challenge, session);
      case 'recover':
        return _buildRecoverStage(challenge, session);
      case 'verify':
        return _buildVerifyStage(session);
      default:
        return _buildInvestigateStage(challenge, session);
    }
  }

  Widget _buildInvestigateStage(
    IncidentScenarioInfo challenge,
    IncidentSessionState session,
  ) {
    final collectedMap = {
      for (final e in session.collectedEvidence) e.probeId: e,
    };
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: const Color(0xFF1F1116),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: Colors.white12),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Expanded(
                child: Text(
                  'Stage 1: Investigate Evidence',
                  style: TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.w800,
                    fontSize: 16,
                  ),
                ),
              ),
              Text(
                'Time Cost: ${session.investigationTimePenaltySec}s',
                style: const TextStyle(color: Color(0xFFFDA4AF), fontSize: 12),
              ),
            ],
          ),
          const SizedBox(height: 6),
          const Text(
            'Run telemetry & log probes to uncover the root cause. Collect at least 2 relevant findings to unlock Diagnosis.',
            style: TextStyle(color: Colors.white70, fontSize: 12),
          ),
          const SizedBox(height: 12),
          ...challenge.investigationProbes.map((p) {
            final ev = collectedMap[p.id];
            final isRec =
                session.guidance?.actionType == 'probe' &&
                session.guidance?.targetId == p.id &&
                ev == null;
            return Container(
              margin: const EdgeInsets.only(bottom: 10),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: ev != null
                    ? const Color(0xFF152922)
                    : const Color(0xFF28161C),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: isRec
                      ? const Color(0xFF38BDF8)
                      : ev != null
                      ? const Color(0xFF4ADE80).withValues(alpha: 0.45)
                      : Colors.white12,
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Expanded(
                        child: Text(
                          p.label,
                          style: const TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.w700,
                            fontSize: 14,
                          ),
                        ),
                      ),
                      Text(
                        '${p.category} · ${p.timeCostSec}s',
                        style: const TextStyle(
                          color: Colors.white60,
                          fontSize: 11,
                        ),
                      ),
                    ],
                  ),
                  if (isRec) ...[
                    const SizedBox(height: 4),
                    const Text(
                      'RECOMMENDED NEXT',
                      style: TextStyle(
                        color: Color(0xFF38BDF8),
                        fontSize: 10,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ],
                  if (p.description.isNotEmpty) ...[
                    const SizedBox(height: 4),
                    Text(
                      p.description,
                      style: const TextStyle(
                        color: Colors.white70,
                        fontSize: 12,
                      ),
                    ),
                  ],
                  if (p.command.isNotEmpty) ...[
                    const SizedBox(height: 6),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: Colors.black38,
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        p.command,
                        style: const TextStyle(
                          color: Color(0xFF93C5FD),
                          fontFamily: 'monospace',
                          fontSize: 11,
                        ),
                      ),
                    ),
                  ],
                  const SizedBox(height: 8),
                  if (ev != null) ...[
                    Text(
                      ev.summary,
                      style: TextStyle(
                        color: ev.isRelevant
                            ? const Color(0xFF86EFAC)
                            : Colors.white70,
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    if (ev.details.isNotEmpty) ...[
                      const SizedBox(height: 6),
                      Wrap(
                        spacing: 6,
                        runSpacing: 4,
                        children: ev.details.entries
                            .map(
                              (e) => Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 8,
                                  vertical: 3,
                                ),
                                decoration: BoxDecoration(
                                  color: Colors.black26,
                                  borderRadius: BorderRadius.circular(6),
                                ),
                                child: Text(
                                  '${e.key}: ${e.value}',
                                  style: const TextStyle(
                                    color: Colors.white70,
                                    fontFamily: 'monospace',
                                    fontSize: 11,
                                  ),
                                ),
                              ),
                            )
                            .toList(),
                      ),
                    ],
                  ] else
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton(
                        onPressed: _busyStageAction
                            ? null
                            : () => _runProbe(p.id),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primary,
                          foregroundColor: Colors.white,
                        ),
                        child: Text(p.actionLabel),
                      ),
                    ),
                ],
              ),
            );
          }),
          if (session.collectedEvidence.length >= 2)
            ElevatedButton(
              onPressed: () => setState(() => _viewStage = 'diagnose'),
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF0284C7),
                foregroundColor: Colors.white,
              ),
              child: const Text('Proceed to Stage 2: Diagnose →'),
            ),
        ],
      ),
    );
  }

  Widget _buildDiagnoseStage(
    IncidentScenarioInfo challenge,
    IncidentSessionState session,
  ) {
    final opts = challenge.diagnosisOptions;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: const Color(0xFF1F1116),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: Colors.white12),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Text(
            'Stage 2: Diagnose Root Cause',
            style: TextStyle(
              color: Colors.white,
              fontWeight: FontWeight.w800,
              fontSize: 16,
            ),
          ),
          const SizedBox(height: 6),
          const Text(
            'Synthesize your collected evidence to submit a validated diagnosis and unlock the Configuration Editor.',
            style: TextStyle(color: Colors.white70, fontSize: 12),
          ),
          const SizedBox(height: 14),
          _DarkDropdownField<String>(
            label: 'Affected Component',
            value: _diagComponent,
            items: opts.components
                .map((c) => DropdownMenuItem(value: c, child: Text(c)))
                .toList(),
            onChanged: (v) => setState(() => _diagComponent = v),
          ),
          const SizedBox(height: 12),
          _DarkDropdownField<String>(
            label: 'Failure Category',
            value: _diagCategory,
            items: opts.categories
                .map((c) => DropdownMenuItem(value: c, child: Text(c)))
                .toList(),
            onChanged: (v) => setState(() => _diagCategory = v),
          ),
          const SizedBox(height: 12),
          _DarkDropdownField<String>(
            label: 'Root Cause Hypothesis',
            value: _diagRootCause,
            items: opts.rootCauses
                .map(
                  (rc) => DropdownMenuItem(
                    value: rc.id,
                    child: Text(
                      rc.label,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                )
                .toList(),
            onChanged: (v) => setState(() => _diagRootCause = v),
          ),
          const SizedBox(height: 14),
          Text(
            'Supporting Evidence (${_diagSupportIds.length} selected)',
            style: const TextStyle(
              color: Colors.white,
              fontWeight: FontWeight.w700,
              fontSize: 12,
            ),
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: session.collectedEvidence.map((ev) {
              final selected = _diagSupportIds.contains(ev.probeId);
              return FilterChip(
                label: Text(
                  ev.label,
                  style: TextStyle(
                    color: selected ? Colors.white : Colors.white70,
                    fontSize: 12,
                  ),
                ),
                selected: selected,
                selectedColor: AppColors.primary,
                backgroundColor: const Color(0xFF28161C),
                checkmarkColor: Colors.white,
                onSelected: (on) {
                  setState(() {
                    if (on) {
                      _diagSupportIds.add(ev.probeId);
                    } else {
                      _diagSupportIds.remove(ev.probeId);
                    }
                  });
                },
              );
            }).toList(),
          ),
          const SizedBox(height: 16),
          ElevatedButton(
            onPressed: (_busyStageAction || session.diagnosisSubmitted)
                ? null
                : _submitDiagnosis,
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.primary,
              foregroundColor: Colors.white,
            ),
            child: Text(
              session.diagnosisSubmitted
                  ? 'Diagnosis Confirmed ✓'
                  : _busyStageAction
                  ? 'Validating...'
                  : 'Submit Diagnosis',
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildTroubleshootStage(
    IncidentScenarioInfo challenge,
    IncidentSessionState session,
  ) {
    final cfg = challenge.configEditor;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: const Color(0xFF1F1116),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: Colors.white12),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Text(
                  'Stage 3: ${cfg.filename}',
                  style: const TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.w800,
                    fontSize: 15,
                  ),
                ),
              ),
              TextButton(
                onPressed: () => setState(() {
                  _configCtrl.text = cfg.initialContent;
                }),
                child: const Text('Reset File'),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            cfg.instructions,
            style: const TextStyle(color: Colors.white70, fontSize: 12),
          ),
          const SizedBox(height: 10),
          Container(
            decoration: BoxDecoration(
              color: const Color(0xFF0D080A),
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: Colors.white24),
            ),
            child: TextField(
              controller: _configCtrl,
              maxLines: 13,
              minLines: 9,
              autocorrect: false,
              enableSuggestions: false,
              style: const TextStyle(
                color: Color(0xFFE2E8F0),
                fontFamily: 'monospace',
                fontSize: 12,
                height: 1.45,
              ),
              decoration: const InputDecoration(
                contentPadding: EdgeInsets.all(12),
                border: InputBorder.none,
              ),
            ),
          ),
          const SizedBox(height: 10),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Text(
                  session.configFixed
                      ? 'Configuration validated ✓'
                      : 'Edit configuration & validate',
                  style: TextStyle(
                    color: session.configFixed
                        ? const Color(0xFF4ADE80)
                        : Colors.white60,
                    fontSize: 12,
                  ),
                ),
              ),
              ElevatedButton(
                onPressed: _busyStageAction ? null : _applyConfig,
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.primary,
                  foregroundColor: Colors.white,
                ),
                child: Text(
                  _busyStageAction ? 'Validating...' : 'Validate & Apply',
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildRecoverStage(
    IncidentScenarioInfo challenge,
    IncidentSessionState session,
  ) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: const Color(0xFF1F1116),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: Colors.white12),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Text(
            'Stage 4: Execute Operational Recovery',
            style: TextStyle(
              color: Colors.white,
              fontWeight: FontWeight.w800,
              fontSize: 16,
            ),
          ),
          const SizedBox(height: 6),
          const Text(
            'Select the operational action that applies your fixed configuration cleanly.',
            style: TextStyle(color: Colors.white70, fontSize: 12),
          ),
          const SizedBox(height: 12),
          ...challenge.recoveryActions.map((act) {
            final applied = session.actionsApplied.contains(act.id);
            return Container(
              margin: const EdgeInsets.only(bottom: 10),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: applied
                    ? const Color(0xFF152922)
                    : const Color(0xFF28161C),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: applied ? const Color(0xFF4ADE80) : Colors.white12,
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    act.label,
                    style: const TextStyle(
                      color: Colors.white,
                      fontWeight: FontWeight.w700,
                      fontSize: 14,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    act.description,
                    style: const TextStyle(color: Colors.white70, fontSize: 12),
                  ),
                  const SizedBox(height: 8),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        applied ? 'Executed' : 'Ready',
                        style: TextStyle(
                          color: applied
                              ? const Color(0xFF4ADE80)
                              : Colors.white60,
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      ElevatedButton(
                        onPressed: (_busyStageAction || session.recovered)
                            ? null
                            : () => _executeRecovery(act.id),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primary,
                          foregroundColor: Colors.white,
                        ),
                        child: Text(
                          _busyStageAction
                              ? 'Executing...'
                              : 'Execute Operation',
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            );
          }),
        ],
      ),
    );
  }

  Widget _buildVerifyStage(IncidentSessionState session) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: const Color(0xFF1F1116),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: Colors.white12),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Text(
            'Stage 5: Verify Service Recovery',
            style: TextStyle(
              color: Colors.white,
              fontWeight: FontWeight.w800,
              fontSize: 16,
            ),
          ),
          const SizedBox(height: 6),
          const Text(
            'Confirm all production health checks pass before closing the incident.',
            style: TextStyle(color: Colors.white70, fontSize: 12),
          ),
          const SizedBox(height: 12),
          ...session.verificationResults.map(
            (chk) => Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Row(
                children: [
                  Icon(
                    chk.passed
                        ? Icons.check_circle_rounded
                        : Icons.radio_button_unchecked_rounded,
                    size: 18,
                    color: chk.passed
                        ? const Color(0xFF4ADE80)
                        : Colors.white38,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      chk.label,
                      style: TextStyle(
                        color: chk.passed
                            ? const Color(0xFF86EFAC)
                            : Colors.white70,
                        fontSize: 13,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          ElevatedButton(
            onPressed: (_busyStageAction || session.recovered)
                ? null
                : _verifyRecovery,
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFF0D9488),
              foregroundColor: Colors.white,
            ),
            child: Text(
              session.recovered
                  ? 'Service Verified ✓'
                  : _busyStageAction
                  ? 'Verifying...'
                  : 'Run Service Health Verification',
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildChecklistAndTelemetryView(IncidentSessionState session) {
    final m = session.metrics;
    final logSearch = _logSearchCtrl.text.trim().toLowerCase();
    final filteredLogs = session.runtimeLogs
        .where(
          (l) =>
              _logSeverityFilter == 'ALL' ||
              l.level.toUpperCase() == _logSeverityFilter,
        )
        .where((l) {
          if (logSearch.isEmpty) return true;
          return l.msg.toLowerCase().contains(logSearch) ||
              l.component.toLowerCase().contains(logSearch);
        })
        .toList();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (session.checklist.isNotEmpty) ...[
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
                const Text(
                  'Investigation & Recovery Checklist',
                  style: TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.w800,
                    fontSize: 14,
                  ),
                ),
                const SizedBox(height: 10),
                ...session.checklist.map(
                  (item) => Padding(
                    padding: const EdgeInsets.only(bottom: 6),
                    child: Row(
                      children: [
                        Icon(
                          item.completed
                              ? Icons.check_circle_rounded
                              : Icons.radio_button_unchecked_rounded,
                          size: 17,
                          color: item.completed
                              ? const Color(0xFF4ADE80)
                              : Colors.white38,
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            item.label,
                            style: TextStyle(
                              color: item.completed
                                  ? const Color(0xFF86EFAC)
                                  : Colors.white70,
                              fontSize: 13,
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
          const SizedBox(height: 12),
        ],

        // Live Telemetry Metrics
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: const Color(0xFF1F1116),
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: Colors.white12),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text(
                    'Live Telemetry',
                    style: TextStyle(
                      color: Colors.white,
                      fontWeight: FontWeight.w800,
                      fontSize: 14,
                    ),
                  ),
                  Row(
                    children: [
                      ChoiceChip(
                        label: const Text('Logs'),
                        selected: _telemetryTab == 'logs',
                        onSelected: (_) =>
                            setState(() => _telemetryTab = 'logs'),
                      ),
                      const SizedBox(width: 6),
                      ChoiceChip(
                        label: const Text('Charts'),
                        selected: _telemetryTab == 'metrics',
                        onSelected: (_) =>
                            setState(() => _telemetryTab = 'metrics'),
                      ),
                    ],
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: _MetricMiniTile(
                      label: 'CPU',
                      value: '${m.cpuPct.toStringAsFixed(0)}%',
                    ),
                  ),
                  const SizedBox(width: 6),
                  Expanded(
                    child: _MetricMiniTile(
                      label: 'Memory',
                      value: '${m.memoryPct.toStringAsFixed(0)}%',
                    ),
                  ),
                  const SizedBox(width: 6),
                  Expanded(
                    child: _MetricMiniTile(
                      label: 'Errors',
                      value: '${m.errorRatePct.toStringAsFixed(1)}%',
                      valueColor: m.errorRatePct > 5
                          ? const Color(0xFFF87171)
                          : const Color(0xFF4ADE80),
                    ),
                  ),
                  const SizedBox(width: 6),
                  Expanded(
                    child: _MetricMiniTile(
                      label: 'Avail',
                      value: '${m.availabilityPct.toStringAsFixed(1)}%',
                      valueColor: m.availabilityPct < 99
                          ? const Color(0xFFF87171)
                          : const Color(0xFF4ADE80),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              if (_telemetryTab == 'metrics') ...[
                _SparklineCard(
                  label: 'Error Rate',
                  unit: '%',
                  values: session.metricsHistory
                      .map((p) => p.errorRatePct)
                      .toList(),
                  currentVal: m.errorRatePct,
                  maxVal: 100,
                ),
                const SizedBox(height: 8),
                _SparklineCard(
                  label: 'Availability',
                  unit: '%',
                  values: session.metricsHistory
                      .map((p) => p.availabilityPct)
                      .toList(),
                  currentVal: m.availabilityPct,
                  maxVal: 100,
                  invertGood: true,
                ),
                const SizedBox(height: 8),
                _SparklineCard(
                  label: 'Memory Usage',
                  unit: '%',
                  values: session.metricsHistory
                      .map((p) => p.memoryPct)
                      .toList(),
                  currentVal: m.memoryPct,
                  maxVal: 100,
                ),
                const SizedBox(height: 8),
                _SparklineCard(
                  label: 'Latency',
                  unit: 'ms',
                  values: session.metricsHistory
                      .map((p) => p.latencyMs)
                      .toList(),
                  currentVal: m.latencyMs,
                  maxVal: 3500,
                ),
              ] else ...[
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: ['ALL', 'ERROR', 'WARN', 'INFO']
                        .map(
                          (lvl) => Padding(
                            padding: const EdgeInsets.only(right: 6),
                            child: ChoiceChip(
                              label: Text(lvl),
                              selected: _logSeverityFilter == lvl,
                              onSelected: (_) =>
                                  setState(() => _logSeverityFilter = lvl),
                            ),
                          ),
                        )
                        .toList(),
                  ),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: _logSearchCtrl,
                  onChanged: (_) => setState(() {}),
                  style: const TextStyle(color: Colors.white, fontSize: 13),
                  decoration: InputDecoration(
                    hintText: 'Filter logs...',
                    hintStyle: const TextStyle(color: Colors.white38),
                    filled: true,
                    fillColor: const Color(0xFF0D080A),
                    contentPadding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 8,
                    ),
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(10),
                      borderSide: const BorderSide(color: Colors.white12),
                    ),
                  ),
                ),
                const SizedBox(height: 8),
                Container(
                  constraints: const BoxConstraints(maxHeight: 280),
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: const Color(0xFF0D080A),
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: Colors.white12),
                  ),
                  child: filteredLogs.isEmpty
                      ? const Text(
                          'No matching log entries.',
                          style: TextStyle(color: Colors.white54, fontSize: 12),
                        )
                      : ListView.builder(
                          shrinkWrap: true,
                          itemCount: filteredLogs.length,
                          itemBuilder: (_, i) {
                            final log = filteredLogs[i];
                            final lvlColor = log.level == 'ERROR'
                                ? const Color(0xFFF87171)
                                : log.level == 'WARN'
                                ? const Color(0xFFFBBF24)
                                : const Color(0xFF38BDF8);
                            return Padding(
                              padding: const EdgeInsets.only(bottom: 6),
                              child: RichText(
                                text: TextSpan(
                                  style: const TextStyle(
                                    fontFamily: 'monospace',
                                    fontSize: 11,
                                    color: Colors.white70,
                                  ),
                                  children: [
                                    TextSpan(
                                      text: '${log.ts} ',
                                      style: const TextStyle(
                                        color: Colors.white38,
                                      ),
                                    ),
                                    TextSpan(
                                      text: '${log.level} ',
                                      style: TextStyle(
                                        color: lvlColor,
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                    TextSpan(
                                      text: '[${log.component}] ',
                                      style: const TextStyle(
                                        color: Color(0xFFCBD5E1),
                                      ),
                                    ),
                                    TextSpan(text: log.msg),
                                  ],
                                ),
                              ),
                            );
                          },
                        ),
                ),
              ],
            ],
          ),
        ),
      ],
    );
  }

  // =========================================================================
  // VIEW 4: POSTMORTEM RESULTS SCREEN
  // =========================================================================
  Widget _buildPostmortemResultsView(BattleStateModel b) {
    final challenge = b.incidentChallenge ?? const IncidentScenarioInfo();
    final banner = b.isDraw ? 'DRAW' : (b.didWin ? 'VICTORY' : 'DEFEAT');
    final bannerColor = b.isDraw
        ? const Color(0xFFFBBF24)
        : b.didWin
        ? const Color(0xFF4ADE80)
        : const Color(0xFFF87171);
    final winnerName = b.result == 'challenger_win'
        ? b.challenger.name
        : b.opponent.name;
    final learned = challenge.whatYouLearned;

    return Scaffold(
      backgroundColor: const Color(0xFF140B0D),
      appBar: AppBar(
        backgroundColor: const Color(0xFF1F1116),
        foregroundColor: Colors.white,
        title: const Text('Incident Postmortem'),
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
                    'POSTMORTEM · ${challenge.incidentCode} · ${challenge.severity}',
                    style: const TextStyle(
                      color: Color(0xFFFDA4AF),
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 6),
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
                        ? 'Both SREs finished with identical troubleshooting progress!'
                        : '$winnerName restored the service first!',
                    style: const TextStyle(color: Colors.white70),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 18),
                  Row(
                    children: [
                      Expanded(
                        child: _IrResultCard(
                          label: 'YOU',
                          name: b.mePlayer.name,
                          score: '${b.myState.score}/100',
                          meta:
                              '${b.myState.completionPct}% · ${b.myState.actionsCount} ops · ${formatTimeTakenMs(b.myState.timeTakenMs)}',
                          rewards: b.myLpBalance != null
                              ? '+${b.myState.lpAwarded} LP · Bal ${b.myLpBalance} LP\nElo ${b.myState.ratingDelta >= 0 ? '+${b.myState.ratingDelta}' : b.myState.ratingDelta} (${b.myState.ratingAfter})'
                              : '+${b.myState.lpAwarded} LP · Elo ${b.myState.ratingDelta >= 0 ? '+${b.myState.ratingDelta}' : b.myState.ratingDelta}',
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: _IrResultCard(
                          label: 'OPPONENT',
                          name: b.oppPlayer.name,
                          score: '${b.oppState.score}/100',
                          meta:
                              '${b.oppState.completionPct}% · ${b.oppState.actionsCount} ops · ${formatTimeTakenMs(b.oppState.timeTakenMs)}',
                          rewards:
                              '+${b.oppState.lpAwarded} LP · Elo ${b.oppState.ratingDelta >= 0 ? '+${b.oppState.ratingDelta}' : b.oppState.ratingDelta} (${b.oppState.ratingAfter})',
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
                            context.go(RouteNames.incidentResponseLobby),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primary,
                          foregroundColor: Colors.white,
                        ),
                        child: const Text('Play Again'),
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
            const SizedBox(height: 16),

            // Postmortem educational breakdown
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: const Color(0xFF1F1116),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: Colors.white12),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Incident Postmortem: ${challenge.title}',
                    style: AppTypography.titleMedium.copyWith(
                      color: Colors.white,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Service: ${challenge.affectedService} · Category: ${challenge.category} · Severity: ${challenge.severity}',
                    style: const TextStyle(color: Colors.white60, fontSize: 12),
                  ),
                  if (challenge.rootCauseSummary != null &&
                      challenge.rootCauseSummary!.isNotEmpty) ...[
                    const SizedBox(height: 12),
                    const Text(
                      'Root Cause',
                      style: TextStyle(
                        color: Color(0xFFFDA4AF),
                        fontWeight: FontWeight.w700,
                        fontSize: 13,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      challenge.rootCauseSummary!,
                      style: const TextStyle(
                        color: Colors.white70,
                        fontSize: 13,
                      ),
                    ),
                  ],
                  if (challenge.correctProcedure.isNotEmpty) ...[
                    const SizedBox(height: 12),
                    const Text(
                      'Correct Troubleshooting & Recovery Sequence',
                      style: TextStyle(
                        color: Color(0xFF38BDF8),
                        fontWeight: FontWeight.w700,
                        fontSize: 13,
                      ),
                    ),
                    const SizedBox(height: 4),
                    ...List.generate(
                      challenge.correctProcedure.length,
                      (i) => Padding(
                        padding: const EdgeInsets.only(bottom: 4),
                        child: Text(
                          '${i + 1}. ${challenge.correctProcedure[i]}',
                          style: const TextStyle(
                            color: Colors.white70,
                            fontSize: 13,
                          ),
                        ),
                      ),
                    ),
                  ],
                  if (learned != null) ...[
                    const SizedBox(height: 14),
                    const Text(
                      'What You Learned',
                      style: TextStyle(
                        color: Color(0xFF4ADE80),
                        fontWeight: FontWeight.w800,
                        fontSize: 14,
                      ),
                    ),
                    const SizedBox(height: 8),
                    _LearnedRow(
                      title: 'Why the Outage Happened',
                      body: learned.cause,
                    ),
                    _LearnedRow(
                      title: 'Evidence That Revealed It',
                      body: learned.evidenceUsed,
                    ),
                    _LearnedRow(
                      title: 'Why the Fix Worked',
                      body: learned.whyFixWorked,
                    ),
                    _LearnedRow(
                      title: 'Production Prevention',
                      body: learned.prevention,
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _LobbyMiniStat extends StatelessWidget {
  final String label;
  final String value;

  const _LobbyMiniStat({required this.label, required this.value});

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

class _SegmentButton extends StatelessWidget {
  final String label;
  final bool selected;
  final VoidCallback onTap;

  const _SegmentButton({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(10),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 9, horizontal: 8),
        decoration: BoxDecoration(
          color: selected ? AppColors.primary : Colors.transparent,
          borderRadius: BorderRadius.circular(10),
        ),
        child: Text(
          label,
          textAlign: TextAlign.center,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(
            color: selected ? Colors.white : Colors.white70,
            fontWeight: FontWeight.w700,
            fontSize: 12,
          ),
        ),
      ),
    );
  }
}

class _DarkBadge extends StatelessWidget {
  final String text;
  final Color color;

  const _DarkBadge({required this.text, required this.color});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: color.withValues(alpha: 0.45)),
      ),
      child: Text(
        text,
        style: TextStyle(
          color: color,
          fontSize: 11,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

class _DarkDropdownField<T> extends StatelessWidget {
  final String label;
  final T? value;
  final List<DropdownMenuItem<T>> items;
  final ValueChanged<T?> onChanged;

  const _DarkDropdownField({
    required this.label,
    required this.value,
    required this.items,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: const TextStyle(
            color: Colors.white,
            fontWeight: FontWeight.w700,
            fontSize: 12,
          ),
        ),
        const SizedBox(height: 6),
        DropdownButtonFormField<T>(
          initialValue: value,
          isExpanded: true,
          dropdownColor: const Color(0xFF28161C),
          style: const TextStyle(color: Colors.white, fontSize: 13),
          decoration: InputDecoration(
            filled: true,
            fillColor: const Color(0xFF28161C),
            contentPadding: const EdgeInsets.symmetric(
              horizontal: 12,
              vertical: 10,
            ),
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(10),
              borderSide: const BorderSide(color: Colors.white24),
            ),
          ),
          hint: const Text(
            'Select...',
            style: TextStyle(color: Colors.white38),
          ),
          items: items,
          onChanged: onChanged,
        ),
      ],
    );
  }
}

class _MetricMiniTile extends StatelessWidget {
  final String label;
  final String value;
  final Color valueColor;

  const _MetricMiniTile({
    required this.label,
    required this.value,
    this.valueColor = Colors.white,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 6),
      decoration: BoxDecoration(
        color: const Color(0xFF28161C),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Column(
        children: [
          Text(
            label,
            style: const TextStyle(color: Colors.white60, fontSize: 11),
          ),
          const SizedBox(height: 2),
          Text(
            value,
            style: TextStyle(
              color: valueColor,
              fontWeight: FontWeight.w800,
              fontSize: 13,
            ),
          ),
        ],
      ),
    );
  }
}

class _SparklineCard extends StatelessWidget {
  final String label;
  final String unit;
  final List<double> values;
  final double currentVal;
  final double maxVal;
  final bool invertGood;

  const _SparklineCard({
    required this.label,
    required this.unit,
    required this.values,
    required this.currentVal,
    required this.maxVal,
    this.invertGood = false,
  });

  @override
  Widget build(BuildContext context) {
    final pts = values.isNotEmpty ? values : [currentVal];
    final isHealthy = invertGood ? currentVal >= 95 : currentVal <= 55;
    final stroke = isHealthy
        ? const Color(0xFF4ADE80)
        : (currentVal > 75 && !invertGood)
        ? const Color(0xFFF87171)
        : const Color(0xFF38BDF8);

    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: const Color(0xFF28161C),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Row(
        children: [
          SizedBox(
            width: 96,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label,
                  style: const TextStyle(color: Colors.white70, fontSize: 12),
                ),
                Text(
                  '${currentVal.toStringAsFixed(currentVal % 1 == 0 ? 0 : 1)}$unit',
                  style: TextStyle(
                    color: stroke,
                    fontWeight: FontWeight.w800,
                    fontSize: 14,
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            child: SizedBox(
              height: 36,
              child: CustomPaint(
                painter: _SparklinePainter(
                  values: pts,
                  maxVal: maxVal,
                  color: stroke,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _SparklinePainter extends CustomPainter {
  final List<double> values;
  final double maxVal;
  final Color color;

  _SparklinePainter({
    required this.values,
    required this.maxVal,
    required this.color,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final top = math.max(maxVal, values.fold<double>(1, math.max));
    final paint = Paint()
      ..color = color
      ..strokeWidth = 2.4
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    final path = Path();
    if (values.length == 1) {
      final y =
          size.height - 4 - (values[0].clamp(0, top) / top) * (size.height - 8);
      path.moveTo(0, y);
      path.lineTo(size.width, y);
    } else {
      for (int i = 0; i < values.length; i++) {
        final x = (i / (values.length - 1)) * size.width;
        final y =
            size.height -
            4 -
            (values[i].clamp(0, top) / top) * (size.height - 8);
        if (i == 0) {
          path.moveTo(x, y);
        } else {
          path.lineTo(x, y);
        }
      }
    }
    canvas.drawPath(path, paint);
  }

  @override
  bool shouldRepaint(covariant _SparklinePainter oldDelegate) {
    return oldDelegate.values != values || oldDelegate.color != color;
  }
}

class _IrResultCard extends StatelessWidget {
  final String label;
  final String name;
  final String score;
  final String meta;
  final String rewards;

  const _IrResultCard({
    required this.label,
    required this.name,
    required this.score,
    required this.meta,
    required this.rewards,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: const Color(0xFF2B171D),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: Colors.white12),
      ),
      child: Column(
        children: [
          Text(
            label,
            style: const TextStyle(
              color: Color(0xFFFDA4AF),
              fontSize: 10,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 2),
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
            meta,
            textAlign: TextAlign.center,
            style: const TextStyle(color: Colors.white70, fontSize: 11),
          ),
          const SizedBox(height: 6),
          Text(
            rewards,
            textAlign: TextAlign.center,
            style: const TextStyle(
              color: Color(0xFF86EFAC),
              fontSize: 11,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }
}

class _LearnedRow extends StatelessWidget {
  final String title;
  final String body;

  const _LearnedRow({required this.title, required this.body});

  @override
  Widget build(BuildContext context) {
    if (body.isEmpty) return const SizedBox.shrink();
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: const Color(0xFF28161C),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: const TextStyle(
              color: Colors.white,
              fontWeight: FontWeight.w700,
              fontSize: 12,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            body,
            style: const TextStyle(color: Colors.white70, fontSize: 12),
          ),
        ],
      ),
    );
  }
}
