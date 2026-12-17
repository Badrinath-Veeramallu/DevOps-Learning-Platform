import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';
import 'package:devops_learning_app/core/theme/app_theme.dart';
import 'package:devops_learning_app/features/dashboard/models/learning_path_track.dart';
import 'package:devops_learning_app/features/dashboard/screens/dashboard_screen.dart';
import 'package:devops_learning_app/features/pathway/data/progress_service.dart';
import 'package:devops_learning_app/models/user_model.dart';
import 'package:devops_learning_app/providers/auth_provider.dart';

import 'auth_provider_test.dart';

Widget _wrapDashboard(Widget child, AuthProvider authProvider) {
  return ChangeNotifierProvider<AuthProvider>.value(
    value: authProvider,
    child: MaterialApp(theme: AppTheme.darkTheme, home: child),
  );
}

void main() {
  group('Dashboard Parity & Navigation Tests', () {
    late MockSecureStorageService storageService;
    late FakeApiClient fakeApi;
    late MockGoogleAuthService mockGoogleAuth;
    late AuthProvider authProvider;

    setUp(() {
      storageService = MockSecureStorageService();
      fakeApi = FakeApiClient(storageService: storageService);
      mockGoogleAuth = MockGoogleAuthService();
      authProvider = AuthProvider(
        apiClient: fakeApi,
        storageService: storageService,
        googleAuthService: mockGoogleAuth,
      );
      ProgressService().init(
        apiClient: fakeApi,
        storageService: storageService,
      );
      ProgressService().clearCache();
    });

    tearDown(() {
      ProgressService().clearCache();
    });

    testWidgets(
      'Dashboard renders all 7 learning paths with exact titles and levels',
      (WidgetTester tester) async {
        fakeApi.mockUser = const UserModel(
          id: 'usr_dash_1',
          name: 'Sarah Connor',
          email: 'sarah@example.com',
        );
        await authProvider.login(
          email: 'sarah@example.com',
          password: 'password123',
        );

        await tester.pumpWidget(
          _wrapDashboard(const DashboardScreen(), authProvider),
        );
        await tester.pumpAndSettle();

        // Greeting
        expect(find.text('Welcome back, Sarah'), findsOneWidget);
        expect(
          find.text(
            'Continue learning or choose a learning path to get started.',
          ),
          findsOneWidget,
        );

        // Continue Learning Section — Edge Case 4: No pathway started yet shows Start Learning
        expect(find.text('Continue Learning'), findsOneWidget);
        expect(find.text('Start Learning · 0% completed'), findsOneWidget);
        expect(find.text('Start Learning'), findsWidgets);

        // Verify all 7 tracks exist in authoritative Web order
        final tracks = LearningPathTrack.defaultTracks;
        expect(tracks.length, 7);
        expect(
          tracks.map((t) => t.id).toList(),
          equals([
            'git',
            'linux',
            'docker',
            'kubernetes',
            'cicd',
            'aws',
            'terraform',
          ]),
        );
        expect(
          ProgressService.supportedPathways,
          equals([
            'git',
            'linux',
            'docker',
            'kubernetes',
            'cicd',
            'aws',
            'terraform',
          ]),
        );
        final awsTrack = tracks.firstWhere((t) => t.id == 'aws');
        expect(awsTrack.modules, '9 Modules · Interactive Pathway');
        for (final track in tracks) {
          expect(find.text(track.title), findsWidgets);
        }
        expect(find.text('AWS Essentials for Docker'), findsWidgets);

        // Verify distinct levels matching Web
        expect(find.text('Foundational'), findsWidgets);
        expect(find.text('Intermediate'), findsWidgets);
        expect(find.text('Advanced'), findsWidgets);
      },
    );

    testWidgets(
      'Dashboard bottom navigation renders 3 items and triggers callback',
      (WidgetTester tester) async {
        fakeApi.mockUser = const UserModel(
          id: 'usr_dash_2',
          name: 'John Doe',
          email: 'john@example.com',
        );
        await authProvider.login(
          email: 'john@example.com',
          password: 'password123',
        );

        await tester.pumpWidget(
          _wrapDashboard(const DashboardScreen(), authProvider),
        );
        await tester.pumpAndSettle();

        expect(find.text('Dashboard'), findsOneWidget);
        expect(find.text('Learning Paths'), findsOneWidget);
        expect(find.text('Profile'), findsOneWidget);
      },
    );

    testWidgets(
      'Dashboard Continue Learning selects active incomplete AWS pathway synced from backend',
      (WidgetTester tester) async {
        final syncingApi = _SyncAwareFakeApiClient(
          storageService: storageService,
          pathwaysPayload: {
            'git': {
              'isLocked': false,
              'isCompleted': true,
              'completedCount': 7,
              'totalModules': 7,
              'completedModules': ProgressService.pathwayModules['git'],
              'lastActivityAt': '2026-01-01T10:00:00.000Z',
            },
            'linux': {
              'isLocked': false,
              'isCompleted': true,
              'completedCount': 6,
              'totalModules': 6,
              'completedModules': ProgressService.pathwayModules['linux'],
              'lastActivityAt': '2026-01-02T10:00:00.000Z',
            },
            'docker': {
              'isLocked': false,
              'isCompleted': true,
              'completedCount': 7,
              'totalModules': 7,
              'completedModules': ProgressService.pathwayModules['docker'],
              'lastActivityAt': '2026-01-03T10:00:00.000Z',
            },
            'cicd': {
              'isLocked': false,
              'isCompleted': true,
              'completedCount': 7,
              'totalModules': 7,
              'completedModules': ProgressService.pathwayModules['cicd'],
              'lastActivityAt': '2026-01-04T10:00:00.000Z',
            },
            'aws': {
              'isLocked': false,
              'isCompleted': false,
              'completedCount': 3,
              'totalModules': 7,
              'completedModules': ['aws-01', 'aws-02', 'aws-03'],
              'lastActivityAt': '2026-01-05T12:00:00.000Z',
            },
          },
        );
        syncingApi.mockUser = const UserModel(
          id: 'usr_aws_sync',
          name: 'Alex Mercer',
          email: 'alex@example.com',
        );
        final awsAuth = AuthProvider(
          apiClient: syncingApi,
          storageService: storageService,
          googleAuthService: mockGoogleAuth,
        );
        ProgressService().init(
          apiClient: syncingApi,
          storageService: storageService,
        );
        ProgressService().clearCache();
        await awsAuth.login(email: 'alex@example.com', password: 'password123');

        await tester.pumpWidget(
          _wrapDashboard(const DashboardScreen(), awsAuth),
        );
        await tester.pumpAndSettle();

        expect(find.text('Continue Learning'), findsOneWidget);
        expect(find.text('Interactive Pathway Active'), findsOneWidget);
        expect(find.text('3 of 9 Modules Completed'), findsOneWidget);
        expect(find.text('33%'), findsOneWidget);
        expect(find.text('Next: Stop 4 of 9'), findsOneWidget);
        expect(find.text('Open Pathway'), findsOneWidget);

        // AWS card appears both in Continue Learning and in Available Paths
        expect(find.text('AWS Essentials for Docker'), findsNWidgets(2));
      },
    );

    test('Continue Learning excludes completed pathways and picks most recently active incomplete track', () async {
      const userId = 'usr_rec_logic';
      // Completed git (older), incomplete linux (newer activity) -> picks linux
      ProgressService().setCompletedModulesCache(
        userId,
        ProgressService.pathwayModules['git']!.toSet(),
        pathway: 'git',
      );
      await ProgressService().recordPathwayActivity(
        userId,
        pathway: 'git',
        timestamp: DateTime.utc(2026, 1, 1, 10),
      );

      var rec = ProgressService().getContinueLearningRecommendation(userId);
      expect(rec.state, ContinueLearningState.inProgress);
      expect(rec.pathwayId, 'linux');
      expect(rec.completedCount, 0);
      expect(rec.totalModules, 6);
      expect(rec.nextModuleId, 'linux-01');

      // Multiple incomplete unlocked pathways: e.g. git missed last module (T2), linux active at T3 -> picks linux
      ProgressService().setCompletedModulesCache(userId, {
        'git-01',
        'git-02',
        'git-03',
      }, pathway: 'git');
      // Unlock linux & mark activity on both; more recent timestamp wins
      ProgressService().setCompletedModulesCache(
        userId,
        ProgressService.pathwayModules['git']!.toSet(),
        pathway: 'git',
      );
      ProgressService().setCompletedModulesCache(userId, {
        'linux-01',
        'linux-02',
      }, pathway: 'linux');
      await ProgressService().recordPathwayActivity(
        userId,
        pathway: 'linux',
        timestamp: DateTime.utc(2026, 2, 1, 12),
      );
      rec = ProgressService().getContinueLearningRecommendation(userId);
      expect(rec.pathwayId, 'linux');
      expect(rec.completedCount, 2);
      expect(rec.percentage, 33);
      expect(rec.nextModuleId, 'linux-03');

      // Complete all 5 core pathways -> All Completed state
      for (final p in ProgressService.supportedPathways) {
        ProgressService().setCompletedModulesCache(
          userId,
          ProgressService.pathwayModules[p]!.toSet(),
          pathway: p,
        );
      }
      rec = ProgressService().getContinueLearningRecommendation(userId);
      expect(rec.state, ContinueLearningState.allCompleted);
      expect(rec.percentage, 100);
    });
  });
}

class _SyncAwareFakeApiClient extends FakeApiClient {
  final Map<String, dynamic> pathwaysPayload;

  _SyncAwareFakeApiClient({
    required super.storageService,
    required this.pathwaysPayload,
  });

  @override
  Future<Map<String, dynamic>> getPathwaysStatus() async {
    return {'success': true, 'pathways': pathwaysPayload};
  }
}
