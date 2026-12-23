import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import 'package:devops_learning_app/core/api/api_client.dart';
import 'package:devops_learning_app/core/router/route_names.dart';
import 'package:devops_learning_app/core/storage/secure_storage_service.dart';
import 'package:devops_learning_app/features/dashboard/screens/dashboard_screen.dart';
import 'package:devops_learning_app/models/learning_points_model.dart';
import 'package:devops_learning_app/models/user_model.dart';
import 'package:devops_learning_app/providers/auth_provider.dart';

class _FakeStorage implements ISecureStorageService {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _FakeDashboardApiClient extends ApiClient {
  _FakeDashboardApiClient() : super(storageService: _FakeStorage());

  @override
  Future<Map<String, dynamic>> getLpWallet() async => {
    'wallet': {'balance': 15, 'totalEarned': 15, 'totalSpent': 0},
  };

  @override
  Future<Map<String, dynamic>> getStreak({String? tz}) async => {
    'streak': {'currentStreak': 0, 'longestStreak': 0, 'todayCompleted': false},
  };
}

class _FakeAuthProvider extends AuthProvider {
  final UserModel? _currentUser;

  _FakeAuthProvider({required UserModel user})
    : _currentUser = user,
      super(
        apiClient: _FakeDashboardApiClient(),
        storageService: _FakeStorage(),
      );

  @override
  UserModel? get user => _currentUser;

  @override
  bool get isAuthenticated => _currentUser != null;

  @override
  void updateWallet(LpWalletModel wallet) {}
}

Widget _buildTestApp(_FakeAuthProvider auth) {
  final router = GoRouter(
    initialLocation: RouteNames.dashboard,
    routes: [
      GoRoute(
        path: RouteNames.dashboard,
        builder: (context, state) => const DashboardScreen(),
      ),
      GoRoute(
        path: RouteNames.arena,
        builder: (context, state) => const Scaffold(body: Text('ARENA_SCREEN')),
      ),
      GoRoute(
        path: RouteNames.friends,
        builder: (context, state) =>
            const Scaffold(body: Text('FRIENDS_SCREEN')),
      ),
      GoRoute(
        path: RouteNames.quickBattleLobby,
        builder: (context, state) =>
            const Scaffold(body: Text('QUICK_BATTLE_SCREEN')),
      ),
      GoRoute(
        path: RouteNames.terminalBattleLobby,
        builder: (context, state) =>
            const Scaffold(body: Text('TERMINAL_BATTLE_SCREEN')),
      ),
      GoRoute(
        path: RouteNames.incidentResponseLobby,
        builder: (context, state) =>
            const Scaffold(body: Text('INCIDENT_RESPONSE_SCREEN')),
      ),
      GoRoute(
        path: RouteNames.usernameSetup,
        builder: (context, state) =>
            const Scaffold(body: Text('USERNAME_SETUP_SCREEN')),
      ),
    ],
  );

  return ChangeNotifierProvider<AuthProvider>.value(
    value: auth,
    child: MaterialApp.router(routerConfig: router),
  );
}

void main() {
  testWidgets(
    'Dashboard renders Arena card and navigates to Arena and Friends when username is claimed',
    (tester) async {
      final auth = _FakeAuthProvider(
        user: const UserModel(
          id: 'u1',
          name: 'Alex Mercer',
          email: 'alex@example.com',
          username: 'alex_devops',
        ),
      );

      await tester.pumpWidget(_buildTestApp(auth));
      await tester.pumpAndSettle();

      expect(find.text('DevOps Arena & 1v1 Battles'), findsOneWidget);
      expect(find.text('Open Arena'), findsOneWidget);
      expect(find.text('Friends'), findsOneWidget);

      await tester.ensureVisible(find.text('Open Arena'));
      await tester.tap(find.text('Open Arena'));
      await tester.pumpAndSettle();
      expect(find.text('ARENA_SCREEN'), findsOneWidget);
    },
  );

  testWidgets(
    'Dashboard renders Arena card and routes to username-claim flow when username is missing',
    (tester) async {
      final auth = _FakeAuthProvider(
        user: const UserModel(
          id: 'u2',
          name: 'New Learner',
          email: 'new@example.com',
          username: null,
        ),
      );

      await tester.pumpWidget(_buildTestApp(auth));
      await tester.pumpAndSettle();

      expect(find.text('DevOps Arena & 1v1 Battles'), findsOneWidget);
      expect(find.text('Claim @username'), findsOneWidget);
      expect(find.text('Friends'), findsOneWidget);

      await tester.ensureVisible(find.text('Claim @username'));
      await tester.tap(find.text('Claim @username'));
      await tester.pumpAndSettle();
      expect(find.text('USERNAME_SETUP_SCREEN'), findsOneWidget);
    },
  );

  testWidgets(
    'Dashboard Friends shortcut navigates to Friends when username is claimed',
    (tester) async {
      final auth = _FakeAuthProvider(
        user: const UserModel(
          id: 'u3',
          name: 'Alex Mercer',
          email: 'alex@example.com',
          username: 'alex_devops',
        ),
      );

      await tester.pumpWidget(_buildTestApp(auth));
      await tester.pumpAndSettle();

      await tester.ensureVisible(find.text('Friends'));
      await tester.tap(find.text('Friends'));
      await tester.pumpAndSettle();
      expect(find.text('FRIENDS_SCREEN'), findsOneWidget);
    },
  );

  testWidgets(
    'Dashboard Quick Battle, Terminal Battle and Incident Response buttons navigate to their lobbies when username is claimed',
    (tester) async {
      final auth = _FakeAuthProvider(
        user: const UserModel(
          id: 'u4',
          name: 'Alex Mercer',
          email: 'alex@example.com',
          username: 'alex_devops',
        ),
      );

      await tester.pumpWidget(_buildTestApp(auth));
      await tester.pumpAndSettle();

      await tester.ensureVisible(find.text('Quick Battle'));
      await tester.tap(find.text('Quick Battle'));
      await tester.pumpAndSettle();
      expect(find.text('QUICK_BATTLE_SCREEN'), findsOneWidget);

      await tester.pumpWidget(_buildTestApp(auth));
      await tester.pumpAndSettle();

      await tester.ensureVisible(find.text('Terminal Battle'));
      await tester.tap(find.text('Terminal Battle'));
      await tester.pumpAndSettle();
      expect(find.text('TERMINAL_BATTLE_SCREEN'), findsOneWidget);

      await tester.pumpWidget(_buildTestApp(auth));
      await tester.pumpAndSettle();

      await tester.ensureVisible(find.text('Incident Response'));
      await tester.tap(find.text('Incident Response'));
      await tester.pumpAndSettle();
      expect(find.text('INCIDENT_RESPONSE_SCREEN'), findsOneWidget);
    },
  );
}
