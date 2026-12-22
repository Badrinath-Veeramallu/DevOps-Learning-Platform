import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import 'package:devops_learning_app/features/assignments/screens/pathway_assignments_screen.dart';
import 'package:devops_learning_app/features/dashboard/models/learning_path_track.dart';
import 'package:devops_learning_app/features/dashboard/screens/dashboard_screen.dart';
import 'package:devops_learning_app/features/dashboard/screens/learning_paths_screen.dart';
import 'package:devops_learning_app/features/dashboard/widgets/learning_track_card.dart';
import 'package:devops_learning_app/features/pathway/data/curriculum_repository.dart';
import 'package:devops_learning_app/models/curriculum_model.dart';
import 'package:devops_learning_app/models/user_model.dart';
import 'package:devops_learning_app/providers/auth_provider.dart';

import 'auth_provider_test.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  Future<AuthProvider> buildAuthenticatedProvider() async {
    final storage = MockSecureStorageService();
    final api = FakeApiClient(storageService: storage);
    api.mockUser = const UserModel(
      id: 'user-1',
      name: 'Test Learner',
      email: 'learner@example.com',
    );
    await storage.saveToken('mock_jwt_token_123');
    final auth = AuthProvider(storageService: storage, apiClient: api);
    await auth.checkAuthStatus();
    return auth;
  }

  group('Practical Assignments Navigation - Mobile', () {
    testWidgets(
      '1. LearningTrackCard renders View Pathway and Assignments without overflow on narrow screens',
      (tester) async {
        tester.view.physicalSize = const Size(320, 800);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(() => tester.view.resetPhysicalSize());

        bool pathwayTapped = false;
        bool assignmentsTapped = false;

        const track = LearningPathTrack(
          id: 'git',
          title: 'Git & Collaborative Workflows',
          level: 'Foundational',
          modules: '7 Modules · Interactive Pathway',
          description: 'Version control strategies and workflows.',
          hasPathway: true,
        );

        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: Padding(
                padding: const EdgeInsets.all(20),
                child: LearningTrackCard(
                  track: track,
                  isActive: true,
                  onSelect: () => pathwayTapped = true,
                  onAssignments: () => assignmentsTapped = true,
                ),
              ),
            ),
          ),
        );

        expect(find.text('View Pathway'), findsOneWidget);
        expect(find.text('Assignments'), findsOneWidget);
        expect(tester.takeException(), isNull);

        await tester.tap(find.text('Assignments'));
        await tester.pump();
        expect(assignmentsTapped, isTrue);
        expect(pathwayTapped, isFalse);

        await tester.tap(find.text('View Pathway'));
        await tester.pump();
        expect(pathwayTapped, isTrue);

        // Also verify locked cards still show Assignments beside Locked
        tester.view.physicalSize = const Size(360, 800);
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: SingleChildScrollView(
                padding: const EdgeInsets.all(20),
                child: LearningTrackCard(
                  track: track,
                  isActive: false,
                  isLocked: true,
                  lockReason: 'Complete previous module.',
                  onSelect: () => pathwayTapped = true,
                  onAssignments: () => assignmentsTapped = true,
                ),
              ),
            ),
          ),
        );
        expect(find.text('Assignments'), findsOneWidget);
        expect(find.text('Locked'), findsWidgets);
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets(
      '2. LearningPathsScreen displays Assignments on all 7 pathway cards and navigates to PathwayAssignmentsScreen',
      (tester) async {
        final auth = await buildAuthenticatedProvider();
        final router = GoRouter(
          initialLocation: '/learning-paths',
          routes: [
            GoRoute(
              path: '/learning-paths',
              builder: (_, _) => const LearningPathsScreen(),
            ),
            GoRoute(
              path: '/pathways/:pathwayId/assignments',
              builder: (_, state) {
                final id = state.pathParameters['pathwayId'] ?? 'git';
                return PathwayAssignmentsScreen(pathwayId: id);
              },
            ),
          ],
        );

        await tester.pumpWidget(
          ChangeNotifierProvider<AuthProvider>.value(
            value: auth,
            child: MaterialApp.router(routerConfig: router),
          ),
        );
        await tester.pumpAndSettle();

        // Scroll through all 7 cards and verify Assignments button is present
        for (final track in LearningPathTrack.defaultTracks) {
          final cardFinder = find.widgetWithText(LearningTrackCard, track.title);
          await tester.ensureVisible(cardFinder);
          await tester.pumpAndSettle();
          expect(cardFinder, findsOneWidget);
          expect(
            find.descendant(of: cardFinder, matching: find.text('Assignments')),
            findsOneWidget,
          );
        }

        // Scroll back to Git card and tap its Assignments button
        final gitCard = find.widgetWithText(
          LearningTrackCard,
          'Git & Collaborative Workflows',
        );
        await tester.ensureVisible(gitCard);
        await tester.pumpAndSettle();

        await tester.tap(
          find.descendant(of: gitCard, matching: find.text('Assignments')),
        );
        await tester.pumpAndSettle();

        expect(find.byType(PathwayAssignmentsScreen), findsOneWidget);
        expect(find.text('Git & Collaborative Workflows'), findsOneWidget);
        expect(find.text('Introduction to Git & Setup'), findsOneWidget);
      },
    );

    testWidgets(
      '2b. DashboardScreen displays Assignments on all 7 pathway cards and navigates to PathwayAssignmentsScreen',
      (tester) async {
        final auth = await buildAuthenticatedProvider();
        final router = GoRouter(
          initialLocation: '/dashboard',
          routes: [
            GoRoute(
              path: '/dashboard',
              builder: (_, _) => const DashboardScreen(),
            ),
            GoRoute(
              path: '/pathways/:pathwayId/assignments',
              builder: (_, state) {
                final id = state.pathParameters['pathwayId'] ?? 'git';
                return PathwayAssignmentsScreen(pathwayId: id);
              },
            ),
          ],
        );

        await tester.pumpWidget(
          ChangeNotifierProvider<AuthProvider>.value(
            value: auth,
            child: MaterialApp.router(routerConfig: router),
          ),
        );
        await tester.pumpAndSettle();

        for (final track in LearningPathTrack.defaultTracks) {
          final cardFinder = find.widgetWithText(LearningTrackCard, track.title);
          await tester.ensureVisible(cardFinder);
          await tester.pumpAndSettle();
          expect(cardFinder, findsOneWidget);
          expect(
            find.descendant(of: cardFinder, matching: find.text('Assignments')),
            findsOneWidget,
          );
          final hasViewOrLocked =
              find
                  .descendant(of: cardFinder, matching: find.text('View Pathway'))
                  .evaluate()
                  .isNotEmpty ||
              find
                  .descendant(of: cardFinder, matching: find.text('Locked'))
                  .evaluate()
                  .isNotEmpty;
          expect(
            hasViewOrLocked,
            isTrue,
            reason: '${track.title} should display View Pathway or Locked beside Assignments',
          );
        }

        final gitCard = find.widgetWithText(
          LearningTrackCard,
          'Git & Collaborative Workflows',
        );
        await tester.ensureVisible(gitCard);
        await tester.pumpAndSettle();

        await tester.tap(
          find.descendant(of: gitCard, matching: find.text('Assignments')),
        );
        await tester.pumpAndSettle();

        expect(find.byType(PathwayAssignmentsScreen), findsOneWidget);
        expect(find.text('Git & Collaborative Workflows'), findsOneWidget);
      },
    );

    test('3. All 7 pathway curriculum assets parse cleanly for assignments', () {
      CurriculumRepository.clearCache();
      for (final pathway in const [
        'git',
        'linux',
        'aws',
        'cicd',
        'docker',
        'kubernetes',
        'terraform',
      ]) {
        final file = File('assets/data/${pathway}_curriculum.json');
        expect(file.existsSync(), isTrue, reason: '${file.path} should exist');
        final decoded = json.decode(file.readAsStringSync()) as List<dynamic>;
        final modules = decoded
            .map((e) => CurriculumModule.fromJson(e as Map<String, dynamic>))
            .toList();
        expect(modules, isNotEmpty, reason: '$pathway should have modules');
        CurriculumRepository.setCachedModules(modules, pathway: pathway);
        expect(
          CurriculumRepository.cachedModules(pathway: pathway),
          hasLength(modules.length),
        );
      }
    });

    testWidgets(
      '4. PathwayAssignmentsScreen opens AssignmentOverviewScreen directly',
      (tester) async {
        final auth = await buildAuthenticatedProvider();
        String? pushedAssignmentRoute;

        final router = GoRouter(
          initialLocation: '/pathways/docker/assignments',
          routes: [
            GoRoute(
              path: '/pathways/:pathwayId/assignments',
              builder: (_, state) => PathwayAssignmentsScreen(
                pathwayId: state.pathParameters['pathwayId'] ?? 'docker',
              ),
            ),
            GoRoute(
              path: '/pathways/docker/assignments/:assignmentId',
              builder: (_, state) {
                pushedAssignmentRoute = state.uri.toString();
                return Scaffold(
                  body: Text('Assignment: ${state.pathParameters['assignmentId']}'),
                );
              },
            ),
          ],
        );

        await tester.pumpWidget(
          ChangeNotifierProvider<AuthProvider>.value(
            value: auth,
            child: MaterialApp.router(routerConfig: router),
          ),
        );
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 100));

        expect(find.text('Docker & Container Engineering'), findsOneWidget);
        expect(
          find.text('Introduction to Docker & Containerization'),
          findsOneWidget,
        );

        await tester.tap(find.text('Introduction to Docker & Containerization'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 100));

        expect(
          pushedAssignmentRoute,
          equals('/pathways/docker/assignments/docker-assignment-01'),
        );
        expect(find.text('Assignment: docker-assignment-01'), findsOneWidget);
      },
    );
  });
}
