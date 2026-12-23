import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';

import 'package:devops_learning_app/core/api/api_client.dart';
import 'package:devops_learning_app/core/storage/secure_storage_service.dart';
import 'package:devops_learning_app/core/theme/app_theme.dart';
import 'package:devops_learning_app/features/arena/screens/arena_hub_screen.dart';
import 'package:devops_learning_app/features/arena/screens/incident_response_screen.dart';
import 'package:devops_learning_app/features/arena/screens/quick_battle_screen.dart';
import 'package:devops_learning_app/features/arena/services/battle_socket_service.dart';
import 'package:devops_learning_app/features/arena/widgets/battle_common_widgets.dart';
import 'package:devops_learning_app/features/arena/widgets/battle_intro_overlay.dart';
import 'package:devops_learning_app/features/auth/screens/username_onboarding_screen.dart';
import 'package:devops_learning_app/features/friends/screens/friends_screen.dart';
import 'package:devops_learning_app/models/arena_models.dart';
import 'package:devops_learning_app/models/learning_points_model.dart';
import 'package:devops_learning_app/models/user_model.dart';
import 'package:devops_learning_app/providers/auth_provider.dart';

class _InMemoryStorage extends ISecureStorageService {
  String? _token = 'test_jwt';

  @override
  Future<void> deleteToken() async => _token = null;

  @override
  Future<String?> getToken() async => _token;

  @override
  Future<bool> hasToken() async => _token != null;

  @override
  Future<void> saveToken(String token) async => _token = token;
}

class _MockArenaApiClient extends ApiClient {
  bool setUsernameCalled = false;
  String? lastSubmittedAnswerOption;

  _MockArenaApiClient({required super.storageService});

  @override
  Future<({bool available, String username, String message})>
  checkUsernameAvailability(String username) async {
    return (
      available: username != 'taken',
      username: username,
      message: username == 'taken' ? 'Username taken' : 'Available!',
    );
  }

  @override
  Future<UserModel> setUsername(String username) async {
    setUsernameCalled = true;
    return UserModel(
      id: 'u1',
      name: 'Alex',
      email: 'alex@example.com',
      username: username,
      friendId: 'DEV-123456',
    );
  }

  @override
  Future<
    ({
      ArenaPlayerCard playerCard,
      List<ArenaAchievementItem> recentAchievements,
    })
  >
  getArenaDashboard({String? tz}) async {
    return (
      playerCard: const ArenaPlayerCard(
        userId: 'u1',
        name: 'Alex Mercer',
        username: 'alex_ops',
        friendId: 'DEV-ALEX01',
        wallet: LpWalletModel(balance: 350, totalEarned: 400, totalSpent: 50),
        balance: 350,
        totalEarned: 400,
        totalSpent: 50,
        currentStreak: 6,
        achievementCount: 3,
        friendsCount: 2,
        friendsRank: 1,
      ),
      recentAchievements: const <ArenaAchievementItem>[],
    );
  }

  @override
  Future<
    ({
      List<ArenaLeaderboardEntry> entries,
      ArenaLeaderboardEntry? currentUserEntry,
      PaginationInfo pagination,
    })
  >
  getArenaLeaderboard({
    String period = 'all',
    int page = 1,
    int limit = 20,
  }) async {
    return (
      entries: const [
        ArenaLeaderboardEntry(
          rank: 1,
          userId: 'u1',
          name: 'Alex Mercer',
          username: 'alex_ops',
          learningPoints: 400,
          totalEarned: 400,
          isCurrentUser: true,
        ),
      ],
      currentUserEntry: null,
      pagination: const PaginationInfo(page: 1, total: 1, totalPages: 1),
    );
  }

  @override
  Future<
    ({
      List<LpTransactionModel> transactions,
      LpWalletModel? wallet,
      PaginationInfo pagination,
    })
  >
  getArenaLpHistory({int page = 1, int limit = 20, String type = 'all'}) async {
    return (
      transactions: [
        LpTransactionModel(
          id: 'lp_1',
          type: 'earned',
          amount: 10,
          signedAmount: 10,
          source: 'quick_battle_win',
          description: 'Won 1v1 Quick Battle',
          referenceType: 'battle',
          referenceId: 'b_1',
          balanceAfter: 350,
          createdAt: DateTime.now(),
        ),
      ],
      wallet: const LpWalletModel(
        balance: 350,
        totalEarned: 400,
        totalSpent: 50,
      ),
      pagination: const PaginationInfo(page: 1, total: 1, totalPages: 1),
    );
  }

  @override
  Future<Map<String, dynamic>> getLpWallet() async => {
    'wallet': {'balance': 350, 'totalEarned': 400, 'totalSpent': 50},
  };

  @override
  Future<({List<BattleOpponentSummary> opponents, BattleRatingStats myRating})>
  getBattleOpponents({String query = ''}) async {
    return (
      opponents: const [
        BattleOpponentSummary(
          userId: 'u2',
          name: 'Sam Rivera',
          username: 'sam_devops',
          friendId: 'DEV-SAM002',
          isOnline: true,
        ),
      ],
      myRating: const BattleRatingStats(rating: 1020),
    );
  }

  @override
  Future<
    ({List<BattleInvitationModel> received, List<BattleInvitationModel> sent})
  >
  getBattleInvitations() async {
    return (
      received: const <BattleInvitationModel>[],
      sent: const <BattleInvitationModel>[],
    );
  }

  @override
  Future<ActiveBattleSummary?> getActiveBattle() async => null;

  @override
  Future<({List<FriendUserSummary> friends, PaginationInfo pagination})>
  getMyFriends({String query = '', int page = 1, int limit = 20}) async {
    return (
      friends: const [
        FriendUserSummary(
          id: 'u2',
          name: 'Sam Rivera',
          username: 'sam_devops',
          friendId: 'DEV-SAM002',
          relationshipStatus: 'friends',
        ),
      ],
      pagination: const PaginationInfo(page: 1, total: 1, totalPages: 1),
    );
  }

  @override
  Future<({List<FriendRequestItem> requests, PaginationInfo pagination})>
  getReceivedFriendRequests({int page = 1, int limit = 20}) async {
    return (
      requests: const <FriendRequestItem>[],
      pagination: const PaginationInfo(),
    );
  }

  @override
  Future<({List<FriendRequestItem> requests, PaginationInfo pagination})>
  getSentFriendRequests({int page = 1, int limit = 20}) async {
    return (
      requests: const <FriendRequestItem>[],
      pagination: const PaginationInfo(),
    );
  }

  @override
  Future<List<BlockedUserItem>> getBlockedUsers() async => const [];

  @override
  Future<BattleStateModel> getBattleState(String battleId) async {
    if (battleId == 'ir_completed') {
      return BattleStateModel(
        id: battleId,
        battleMode: 'incident_response',
        invitationStatus: 'accepted',
        battleStatus: 'completed',
        durationSeconds: 300,
        remainingMs: 0,
        role: 'challenger',
        challenger: const BattlePlayerInfo(
          id: 'u1',
          name: 'Alex',
          username: 'alex_ops',
        ),
        opponent: const BattlePlayerInfo(
          id: 'u2',
          name: 'Sam',
          username: 'sam_devops',
        ),
        challengerState: const BattleParticipantState(
          score: 95,
          timeTakenMs: 92000,
          recovered: true,
          statusText: 'Verified & Healthy',
          completionPct: 100,
          lpAwarded: 10,
          ratingAfter: 1032,
          ratingDelta: 16,
        ),
        opponentState: const BattleParticipantState(
          score: 60,
          timeTakenMs: 145000,
          recovered: false,
          statusText: 'Degraded',
          completionPct: 60,
          lpAwarded: 0,
          ratingAfter: 984,
          ratingDelta: -16,
        ),
        result: 'challenger_win',
        myLpBalance: 360,
        incidentChallenge: const IncidentScenarioInfo(
          challengeId: 'inc_nginx_502',
          incidentCode: 'INC-101',
          title: '502 Bad Gateway on Payments Proxy',
          category: 'Networking',
          severity: 'SEV-1',
          affectedService: 'payments-gateway',
          description: 'Upstream port mismatch caused 502 responses.',
          rootCauseSummary: 'Nginx proxy_pass pointed to 8081 instead of 8080.',
          whatYouLearned: IncidentLearnedSummary(
            cause: 'Upstream target port misconfiguration.',
            evidenceUsed: 'Nginx error logs & backend socket listener probe.',
            whyFixWorked:
                'Restoring proxy_pass :8080 reconnected upstream pool.',
            prevention: 'Add config validation in CI before reload.',
          ),
        ),
        incidentSession: const IncidentSessionState(
          scenarioId: 'inc_nginx_502',
          currentStage: 'verify',
          serviceHealth: 'healthy',
          statusText: 'Verified & Healthy',
          completionPct: 100,
          score: 95,
          recovered: true,
        ),
      );
    }

    return BattleStateModel(
      id: battleId,
      battleMode: 'quick_battle',
      invitationStatus: 'accepted',
      battleStatus: battleId == 'completed_match' ? 'completed' : 'active',
      durationSeconds: 90,
      remainingMs: 80000,
      role: 'challenger',
      challenger: const BattlePlayerInfo(id: 'u1', name: 'Alex'),
      opponent: const BattlePlayerInfo(id: 'u2', name: 'Sam'),
      challengerState: const BattleParticipantState(
        score: 7,
        correctCount: 7,
        incorrectCount: 3,
        answeredCount: 10,
        lpAwarded: 10,
        ratingAfter: 1016,
        ratingDelta: 16,
      ),
      opponentState: const BattleParticipantState(
        score: 5,
        correctCount: 5,
        incorrectCount: 5,
        answeredCount: 10,
        lpAwarded: 0,
        ratingAfter: 984,
        ratingDelta: -16,
      ),
      result: battleId == 'completed_match' ? 'challenger_win' : null,
      myLpBalance: 360,
      questions: [
        BattleQuestionModel(
          questionId: 'q1',
          questionNumber: 1,
          moduleId: 'git',
          difficulty: 'easy',
          question: 'Which git command creates a branch?',
          options: const [
            'git checkout -b',
            'git clean',
            'git status',
            'git prune',
          ],
          correctOption: battleId == 'completed_match' ? 0 : null,
          mySelectedOption: battleId == 'completed_match' ? 0 : null,
          myIsCorrect: battleId == 'completed_match' ? true : null,
        ),
      ],
    );
  }
}

void main() {
  group('Battle Arena Models & Utilities', () {
    test(
      'UserModel parses username, friendId, bio, privacy and arena stats',
      () {
        final user = UserModel.fromJson({
          '_id': 'usr_1',
          'name': 'Alex',
          'email': 'alex@example.com',
          'username': 'alex_ops',
          'friendId': 'DEV-ABC123',
          'bio': 'Cloud builder',
          'privacy': {
            'showLearningProgress': false,
            'showStreaksAndAchievements': true,
            'showArenaActivity': false,
          },
          'arena': {'totalXp': 420, 'level': 4, 'league': 'Silver'},
        });

        expect(user.hasUsername, isTrue);
        expect(user.username, 'alex_ops');
        expect(user.friendId, 'DEV-ABC123');
        expect(user.bio, 'Cloud builder');
        expect(user.privacy.showLearningProgress, isFalse);
        expect(user.privacy.showStreaksAndAchievements, isTrue);
        expect(user.arena.totalXp, 420);
        expect(user.arena.level, 4);
        expect(user.arena.league, 'Silver');
      },
    );

    test('LP Transaction, Activity, Route & Incident Response models handle all 3 battle modes', () {
      final lpTx = LpTransactionModel.fromJson({
        '_id': 'lp1',
        'type': 'earned',
        'amount': 10,
        'source': 'incident_response_win',
        'description': 'Won Incident Response Battle',
      });
      expect(lpTx.isSpent, isFalse);
      expect(lpTx.formattedAmount, '+10 LP');

      final quickAct = ArenaActivityFeedItem.fromJson({
        '_id': 'a1',
        'activityType': 'battle_completed',
        'metadata': {'battleMode': 'quick_battle', 'result': 'win'},
        'actor': {'id': 'u2', 'name': 'Sam Rivera', 'username': 'sam_devops'},
      });
      expect(quickAct.describeAction(), 'won a 1v1 Quick Battle');
      expect(quickAct.user?.username, 'sam_devops');

      final irAct = ArenaActivityFeedItem.fromJson({
        '_id': 'a2',
        'activityType': 'battle_completed',
        'metadata': {
          'battleMode': 'incident_response',
          'result': 'win',
          'lpEarned': 10,
        },
        'actor': {'id': 'u2', 'name': 'Sam Rivera', 'username': 'sam_devops'},
      });
      expect(irAct.describeAction(), 'won an Incident Response Battle');
      expect(irAct.lpEarned, 10);

      final req = FriendRequestItem.fromJson({
        'id': 'fr_1',
        'status': 'pending',
        'from': {'id': 'u2', 'name': 'Sam Rivera', 'username': 'sam_devops'},
      }, isReceived: true);
      expect(req.friendshipId, 'fr_1');
      expect(req.user.username, 'sam_devops');

      final ach = ArenaAchievementItem.fromJson({
        'code': 'first_step',
        'title': 'First Step',
        'unlocked': true,
      });
      expect(ach.key, 'first_step');
      expect(ach.earned, isTrue);

      final hist = BattleHistoryItem.fromJson({
        'id': 'b_1',
        'battleMode': 'incident_response',
        'outcome': 'win',
        'myScore': 95,
        'opponentScore': 60,
        'maxScore': 100,
        'lpAwarded': 10,
        'ratingDelta': 16,
      });
      expect(hist.myOutcome, 'win');
      expect(hist.maxScore, 100);
      expect(hist.oppScore, 60);
      expect(hist.myRatingDelta, 16);
      expect(hist.myLpAwarded, 10);

      final opp = BattleOpponentSummary.fromJson({
        'userId': 'u2',
        'name': 'Sam',
        'isOnline': true,
      });
      expect(opp.isOnline, isTrue);

      final inc = IncidentScenarioInfo.fromJson({
        'challengeId': 'inc_1',
        'incidentCode': 'INC-101',
        'title': '502 Bad Gateway',
        'severity': 'SEV-1',
        'affectedService': 'payments-gateway',
        'maxScore': 100,
      });
      expect(inc.challengeId, 'inc_1');
      expect(inc.incidentCode, 'INC-101');
      expect(inc.maxScore, 100);

      const baseSession = IncidentSessionState(
        scenarioId: 'inc_1',
        currentStage: 'investigate',
        serviceHealth: 'critical',
        completionPct: 20,
        score: 20,
      );
      final patched = baseSession.applyPatch({
        'currentStage': 'verify',
        'serviceHealth': 'healthy',
        'completionPct': 100,
        'score': 95,
        'recovered': true,
      });
      expect(patched.currentStage, 'verify');
      expect(patched.serviceHealth, 'healthy');
      expect(patched.completionPct, 100);
      expect(patched.score, 95);
      expect(patched.recovered, isTrue);

      expect(
        battleRouteForMode('incident_response', 'b123'),
        '/arena/incident-response/b123',
      );
      expect(battleModeDisplayName('incident_response'), 'Incident Response');
    });

    test('BattleSocketService strips /api suffix for Socket.IO origin', () {
      expect(
        BattleSocketService.resolveSocketOrigin('https://api.example.com/api'),
        'https://api.example.com',
      );
      expect(
        BattleSocketService.resolveSocketOrigin('http://10.0.2.2:5000/api/'),
        'http://10.0.2.2:5000',
      );
    });
  });

  group('Battle Arena Screens Widget Tests', () {
    testWidgets(
      'ArenaHubScreen renders LP wallet card and all 3 battle launchers',
      (tester) async {
        final storage = _InMemoryStorage();
        final api = _MockArenaApiClient(storageService: storage);
        final auth = AuthProvider(apiClient: api, storageService: storage);

        await tester.pumpWidget(
          ChangeNotifierProvider<AuthProvider>.value(
            value: auth,
            child: MaterialApp(
              theme: AppTheme.lightTheme,
              home: const ArenaHubScreen(),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('DevOps Arena'), findsOneWidget);
        expect(find.text('Alex Mercer'), findsOneWidget);
        expect(find.text('Quick Battle'), findsOneWidget);
        expect(find.text('Terminal Battle'), findsOneWidget);
        expect(find.text('Incident Response'), findsOneWidget);
        expect(find.text('LP History'), findsOneWidget);
        expect(find.text('Available LP'), findsOneWidget);
        expect(find.textContaining('350 LP'), findsWidgets);
      },
    );

    testWidgets('FriendsScreen renders friends list tab', (tester) async {
      final storage = _InMemoryStorage();
      final api = _MockArenaApiClient(storageService: storage);
      final auth = AuthProvider(apiClient: api, storageService: storage);

      await tester.pumpWidget(
        ChangeNotifierProvider<AuthProvider>.value(
          value: auth,
          child: MaterialApp(
            theme: AppTheme.lightTheme,
            home: const FriendsScreen(),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Sam Rivera'), findsOneWidget);
      expect(find.text('Find Friends'), findsOneWidget);
    });

    testWidgets(
      'QuickBattleScreen displays Results with +1 pt scoring parity',
      (tester) async {
        final storage = _InMemoryStorage();
        final api = _MockArenaApiClient(storageService: storage);
        final auth = AuthProvider(apiClient: api, storageService: storage);

        await tester.pumpWidget(
          ChangeNotifierProvider<AuthProvider>.value(
            value: auth,
            child: MaterialApp(
              theme: AppTheme.lightTheme,
              home: const QuickBattleScreen(battleId: 'completed_match'),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('VICTORY'), findsOneWidget);
        expect(find.text('7/10'), findsOneWidget);
        await tester.tap(find.text('Answer Review'));
        await tester.pumpAndSettle();
        expect(find.text('+1 pt'), findsOneWidget);
      },
    );

    testWidgets(
      'IncidentResponseScreen renders lobby and completed postmortem',
      (tester) async {
        final storage = _InMemoryStorage();
        final api = _MockArenaApiClient(storageService: storage);
        final auth = AuthProvider(apiClient: api, storageService: storage);

        await tester.pumpWidget(
          ChangeNotifierProvider<AuthProvider>.value(
            value: auth,
            child: MaterialApp(
              theme: AppTheme.lightTheme,
              home: const IncidentResponseScreen(),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('Incident Response Battle'), findsOneWidget);
        expect(find.text('How Incident Response Battle Works'), findsOneWidget);

        await tester.pumpWidget(
          ChangeNotifierProvider<AuthProvider>.value(
            value: auth,
            child: MaterialApp(
              theme: AppTheme.lightTheme,
              home: const IncidentResponseScreen(battleId: 'ir_completed'),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('VICTORY'), findsOneWidget);
        expect(find.text('What You Learned'), findsOneWidget);
      },
    );

    testWidgets(
      'BattleIntroOverlay choreographs GET READY -> CLASH! -> FIGHT!',
      (tester) async {
        var completed = false;
        await tester.pumpWidget(
          MaterialApp(
            theme: AppTheme.lightTheme,
            home: BattleIntroOverlay(
              challenger: const BattlePlayerInfo(id: 'u1', name: 'Alex'),
              opponent: const BattlePlayerInfo(id: 'u2', name: 'Sam'),
              modeLabel: 'INCIDENT RESPONSE',
              onComplete: () => completed = true,
            ),
          ),
        );

        expect(find.text('GET READY'), findsOneWidget);
        expect(find.text('Alex'), findsOneWidget);
        expect(find.text('Sam'), findsOneWidget);

        await tester.pump(const Duration(milliseconds: 1200));
        expect(find.text('CLASH!'), findsOneWidget);

        await tester.pump(const Duration(milliseconds: 450));
        expect(find.text('FIGHT!'), findsOneWidget);

        await tester.pump(const Duration(milliseconds: 900));
        expect(completed, isTrue);
      },
    );

    testWidgets('UsernameOnboardingScreen validates invalid handle format', (
      tester,
    ) async {
      final storage = _InMemoryStorage();
      final api = _MockArenaApiClient(storageService: storage);
      final auth = AuthProvider(apiClient: api, storageService: storage);

      await tester.pumpWidget(
        ChangeNotifierProvider<AuthProvider>.value(
          value: auth,
          child: MaterialApp(
            theme: AppTheme.lightTheme,
            home: const UsernameOnboardingScreen(),
          ),
        ),
      );
      await tester.pumpAndSettle();

      await tester.enterText(find.byType(TextFormField), 'A');
      await tester.tap(find.text('Continue to App'));
      await tester.pumpAndSettle();

      expect(
        find.text('Use 3–24 lowercase letters, numbers, or underscores'),
        findsOneWidget,
      );
    });
  });
}
