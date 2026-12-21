import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import 'package:devops_learning_app/core/theme/app_theme.dart';
import 'package:devops_learning_app/features/dashboard/models/learning_path_track.dart';
import 'package:devops_learning_app/features/module/screens/kubernetes_module_screen.dart';
import 'package:devops_learning_app/features/module/widgets/code_block_view.dart';
import 'package:devops_learning_app/features/pathway/data/kubernetes_curriculum_repository.dart';
import 'package:devops_learning_app/features/pathway/data/progress_service.dart';
import 'package:devops_learning_app/features/pathway/screens/kubernetes_pathway_screen.dart';
import 'package:devops_learning_app/features/pathway/widgets/pathway_fasttrack_banner.dart';
import 'package:devops_learning_app/features/quiz/data/quiz_service.dart';
import 'package:devops_learning_app/features/quiz/screens/pathway_quiz_screen.dart';
import 'package:devops_learning_app/models/curriculum_model.dart';
import 'package:devops_learning_app/models/user_model.dart';
import 'package:devops_learning_app/providers/auth_provider.dart';

import 'auth_provider_test.dart';

class MockKubernetesApiClient extends FakeApiClient {
  MockKubernetesApiClient({required super.storageService});

  final Map<String, Set<String>> completedByPathway = {};

  @override
  Future<Map<String, dynamic>> getProgress({
    String pathwayId = 'kubernetes',
  }) async {
    final list = completedByPathway[pathwayId] ?? {};
    return {
      'success': true,
      'pathwayId': pathwayId,
      'completedModules': list.toList(),
      'lastUpdated': '2026-12-08T10:00:00.000Z',
    };
  }

  @override
  Future<Map<String, dynamic>> toggleProgress({
    required String moduleId,
    String pathwayId = 'kubernetes',
  }) async {
    final set = completedByPathway.putIfAbsent(pathwayId, () => {});
    if (set.contains(moduleId)) {
      set.remove(moduleId);
    } else {
      set.add(moduleId);
    }
    return {
      'success': true,
      'pathwayId': pathwayId,
      'moduleId': moduleId,
      'completedModules': set.toList(),
      'lastUpdated': '2026-12-08T10:05:00.000Z',
    };
  }

  @override
  Future<Map<String, dynamic>> logActivity({
    required String type,
    required String stopSlug,
    String pathwayId = 'kubernetes',
  }) async {
    return {'success': true};
  }

  @override
  Future<Map<String, dynamic>> getPathwaysStatus() async {
    return {
      'success': true,
      'pathways': {
        for (final entry in completedByPathway.entries)
          entry.key: {
            'isLocked': false,
            'isCompleted':
                ProgressService.pathwayModules[entry.key]?.every(
                  (id) => entry.value.contains(id),
                ) ??
                false,
            'completedModules': entry.value.toList(),
            'lastUpdated': '2026-12-08T10:05:00.000Z',
            'lastActivityAt': '2026-12-08T10:05:00.000Z',
          },
      },
    };
  }

  @override
  Future<Map<String, dynamic>> getQuiz({required String pathwayId}) async {
    return {
      'success': true,
      'pathwayId': pathwayId,
      'totalQuestions': 20,
      'passingScore': 10,
      'questions': List.generate(
        20,
        (i) => {
          'id': 'k8s-q${(i + 1).toString().padLeft(2, '0')}',
          'question': 'Sample Kubernetes Question ${i + 1}?',
          'options': ['Option A', 'Option B', 'Option C', 'Option D'],
        },
      ),
      'status': {'hasPassed': false, 'bestScore': 0, 'attemptsCount': 0},
    };
  }

  @override
  Future<Map<String, dynamic>> getFastTrackQuiz({
    required String pathwayId,
  }) async {
    return getQuiz(pathwayId: pathwayId);
  }

  @override
  Future<Map<String, dynamic>> submitFastTrackQuiz({
    required String pathwayId,
    required Map<String, int> answers,
  }) async {
    return {
      'success': true,
      'pathwayId': pathwayId,
      'isFastTrack': true,
      'score': 16,
      'totalQuestions': 20,
      'percentage': 80,
      'passed': true,
      'hasPassedEver': true,
      'bestScore': 16,
      'attemptsCount': 1,
      'review': [],
      'completedModules': ProgressService.pathwayModules[pathwayId] ?? [],
    };
  }
}

Widget _wrapScreen({
  required Widget child,
  required AuthProvider authProvider,
  Size screenSize = const Size(390, 844),
  WidgetTester? tester,
}) {
  if (tester != null) {
    tester.view.devicePixelRatio = 1.0;
    tester.view.physicalSize = screenSize;
    addTearDown(() {
      tester.view.resetDevicePixelRatio();
      tester.view.resetPhysicalSize();
    });
  }
  return MediaQuery(
    data: MediaQueryData(size: screenSize),
    child: ChangeNotifierProvider<AuthProvider>.value(
      value: authProvider,
      child: MaterialApp(theme: AppTheme.lightTheme, home: child),
    ),
  );
}

void _unlockKubernetesPrerequisites(
  MockKubernetesApiClient mockApi,
  String userId,
) {
  for (final pathway in ['git', 'linux', 'docker']) {
    final mods = ProgressService.pathwayModules[pathway]!.toSet();
    mockApi.completedByPathway[pathway] = mods;
    ProgressService().setCompletedModulesCache(userId, mods, pathway: pathway);
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late List<CurriculumModule> k8sModules;
  late MockSecureStorageService storageService;
  late MockKubernetesApiClient mockApi;
  late AuthProvider authProvider;

  setUpAll(() {
    final rawCurr = File('assets/data/kubernetes_curriculum.json')
        .readAsStringSync();
    final List<dynamic> decodedCurr = json.decode(rawCurr) as List<dynamic>;
    k8sModules = decodedCurr
        .map((m) => CurriculumModule.fromJson(m as Map<String, dynamic>))
        .toList();
  });

  setUp(() async {
    KubernetesCurriculumRepository.setCachedModules(k8sModules);
    storageService = MockSecureStorageService();
    mockApi = MockKubernetesApiClient(storageService: storageService);
    mockApi.mockUser = const UserModel(
      id: 'test-k8s-user-1',
      name: 'K8s Learner',
      email: 'k8s@example.com',
    );
    authProvider = AuthProvider(
      apiClient: mockApi,
      storageService: storageService,
    );
    await authProvider.login(email: 'k8s@example.com', password: 'password123');

    ProgressService().init(apiClient: mockApi, storageService: storageService);
    ProgressService().clearCache();
    QuizService().init(apiClient: mockApi);
    QuizService().clearCache();
  });

  tearDown(() {
    ProgressService().clearCache();
    QuizService().clearCache();
  });

  group('Kubernetes Curriculum Data Parity (Web kubernetesCurriculum.js -> Flutter)', () {
    test('Loads all 7 modules and 37 sections matching Web kubernetesCurriculum.js', () {
      expect(k8sModules.length, 7);
      expect(k8sModules[0].id, 'kubernetes-01');
      expect(
        k8sModules[0].title,
        '01. Introduction to Kubernetes and Container Orchestration',
      );
      expect(k8sModules[1].id, 'kubernetes-02');
      expect(
        k8sModules[1].title,
        '02. Kubernetes Architecture and Core Components',
      );
      expect(k8sModules[2].id, 'kubernetes-03');
      expect(k8sModules[2].title, '03. Pods, ReplicaSets and Deployments');
      expect(k8sModules[3].id, 'kubernetes-04');
      expect(k8sModules[3].title, '04. Kubernetes Services and Networking');
      expect(k8sModules[4].id, 'kubernetes-05');
      expect(
        k8sModules[4].title,
        '05. ConfigMaps, Secrets and Persistent Storage',
      );
      expect(k8sModules[5].id, 'kubernetes-06');
      expect(
        k8sModules[5].title,
        '06. Health Checks, Resource Management and Kubernetes Security',
      );
      expect(k8sModules[6].id, 'kubernetes-07');
      expect(
        k8sModules[6].title,
        '07. Helm, Monitoring, Autoscaling and Real-World Kubernetes Deployment',
      );

      final totalSections = k8sModules.fold<int>(
        0,
        (sum, m) => sum + m.sections.length,
      );
      expect(totalSections, 37);
    });

    test(
      'Every module has objectives, non-empty sections, and structured blocks',
      () {
        for (final module in k8sModules) {
          expect(module.objectives, isNotEmpty);
          expect(module.sections, isNotEmpty);
          for (final sec in module.sections) {
            expect(sec.title, isNotEmpty);
            expect(sec.blocks, isNotNull);
            expect(sec.blocks, isNotEmpty);
          }
        }

        // Module 07 practical project contains all 8 steps and YAML/kubectl blocks
        final projectSection = k8sModules[6].sections.last;
        expect(
          projectSection.title,
          '5. Practical Project: Deploying an Application on Kubernetes',
        );
        final subheadings = projectSection.blocks!
            .where((b) => b.type == 'subheading')
            .map((b) => b.text)
            .toList();
        expect(subheadings.length, 8);
        expect(subheadings.first, 'Step 1: Create a Namespace');
        expect(subheadings.last, 'Step 8: Clean Up Resources');
      },
    );

    test('Dashboard track definition matches Web Dashboard.jsx', () {
      final k8sTrack = LearningPathTrack.defaultTracks.firstWhere(
        (t) => t.id == 'kubernetes',
      );
      expect(k8sTrack.title, 'Kubernetes');
      expect(k8sTrack.level, 'Advanced');
      expect(k8sTrack.modules, '7 Lessons · Interactive Pathway');
      expect(k8sTrack.hasPathway, isTrue);
    });

    test('Continue Learning selects Kubernetes once Docker is complete (without AWS) and advances to CI/CD, then Terraform after AWS', () async {
      const userId = 'test-k8s-user-1';
      _unlockKubernetesPrerequisites(mockApi, userId);

      var rec = ProgressService().getContinueLearningRecommendation(userId);
      expect(rec.state, ContinueLearningState.inProgress);
      expect(rec.pathwayId, 'kubernetes');
      expect(rec.completedCount, 0);
      expect(rec.totalModules, 7);
      expect(rec.nextModuleId, 'kubernetes-01');

      ProgressService().setCompletedModulesCache(userId, {
        'kubernetes-01',
        'kubernetes-02',
      }, pathway: 'kubernetes');
      await ProgressService().recordPathwayActivity(
        userId,
        pathway: 'kubernetes',
        timestamp: DateTime.utc(2026, 12, 8, 12),
      );
      rec = ProgressService().getContinueLearningRecommendation(userId);
      expect(rec.pathwayId, 'kubernetes');
      expect(rec.completedCount, 2);
      expect(rec.percentage, 29);
      expect(rec.nextModuleId, 'kubernetes-03');

      ProgressService().setCompletedModulesCache(
        userId,
        ProgressService.pathwayModules['kubernetes']!.toSet(),
        pathway: 'kubernetes',
      );
      rec = ProgressService().getContinueLearningRecommendation(userId);
      expect(rec.state, ContinueLearningState.inProgress);
      expect(rec.pathwayId, 'cicd');
      expect(rec.nextModuleId, 'cicd-01');

      ProgressService().setCompletedModulesCache(
        userId,
        ProgressService.pathwayModules['cicd']!.toSet(),
        pathway: 'cicd',
      );
      ProgressService().setCompletedModulesCache(
        userId,
        ProgressService.pathwayModules['aws']!.toSet(),
        pathway: 'aws',
      );
      rec = ProgressService().getContinueLearningRecommendation(userId);
      expect(rec.state, ContinueLearningState.inProgress);
      expect(rec.pathwayId, 'terraform');
      expect(rec.nextModuleId, 'terraform-01');
    });
  });

  group('Kubernetes Pathway Screen Widgets & Interactions', () {
    testWidgets(
      'Renders locked state when Docker prerequisites are incomplete',
      (tester) async {
        await tester.pumpWidget(
          _wrapScreen(
            tester: tester,
            child: const KubernetesPathwayScreen(),
            authProvider: authProvider,
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('Pathway Locked'), findsOneWidget);
        expect(find.text('Kubernetes Pathway'), findsOneWidget);
        expect(find.text('Go to Git Pathway'), findsOneWidget);
        expect(find.text('Back to Dashboard'), findsOneWidget);
      },
    );

    testWidgets(
      'Renders unlocked Kubernetes pathway when prerequisites (Git..Docker) are complete without AWS',
      (tester) async {
        _unlockKubernetesPrerequisites(mockApi, 'test-k8s-user-1');

        await tester.pumpWidget(
          _wrapScreen(
            tester: tester,
            child: const KubernetesPathwayScreen(),
            authProvider: authProvider,
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('Kubernetes Pathway'), findsOneWidget);
        expect(find.text('Advanced Pathway'), findsOneWidget);
        expect(find.byType(PathwayFastTrackBanner), findsOneWidget);
        expect(find.text('Attempt Pathway Quiz'), findsOneWidget);

        for (final module in k8sModules) {
          expect(find.text(module.shortTitle), findsWidgets);
        }

        expect(find.text('Pathway Milestone Finish'), findsOneWidget);
      },
    );

    testWidgets(
      'Renders mastered milestone monument when all 7 Kubernetes modules are completed',
      (tester) async {
        _unlockKubernetesPrerequisites(mockApi, 'test-k8s-user-1');
        final allK8s = ProgressService.pathwayModules['kubernetes']!.toSet();
        mockApi.completedByPathway['kubernetes'] = allK8s;
        ProgressService().setCompletedModulesCache(
          'test-k8s-user-1',
          allK8s,
          pathway: 'kubernetes',
        );

        await tester.pumpWidget(
          _wrapScreen(
            tester: tester,
            child: const KubernetesPathwayScreen(),
            authProvider: authProvider,
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('Kubernetes Pathway Mastered!'), findsOneWidget);
        expect(find.byType(PathwayFastTrackBanner), findsNothing);
      },
    );
  });

  group('Kubernetes Module Screen Content, Tables, Code Blocks & Completion', () {
    testWidgets('Renders Module 01 blocks, tables, and code snippets cleanly', (
      tester,
    ) async {
      _unlockKubernetesPrerequisites(mockApi, 'test-k8s-user-1');

      await tester.pumpWidget(
        _wrapScreen(
          tester: tester,
          screenSize: const Size(390, 844),
          child: const KubernetesModuleScreen(moduleId: 'kubernetes-01'),
          authProvider: authProvider,
        ),
      );
      await tester.pumpAndSettle();

      expect(
        find.text('01. Introduction to Kubernetes and Container Orchestration'),
        findsWidgets,
      );
      expect(find.text('Objectives'), findsOneWidget);
      expect(find.text('Back to Kubernetes Pathway'), findsOneWidget);
      expect(find.text('1. What Is Container Orchestration?'), findsOneWidget);

      // Navigate to subtopic 3 ("Docker vs Kubernetes" table)
      final sub3Tab = find.text('Docker vs Kubernetes');
      await tester.ensureVisible(sub3Tab);
      await tester.tap(sub3Tab);
      await tester.pumpAndSettle();
      expect(find.text('Builds and runs containers'), findsOneWidget);
      expect(find.text('Manages containerized applications'), findsOneWidget);

      // Navigate to subtopic 5 ("Setting Up Kubernetes Locally" bash blocks)
      final sub5Tab = find.text('Setting Up Kubernetes Locally');
      await tester.ensureVisible(sub5Tab);
      await tester.tap(sub5Tab);
      await tester.pumpAndSettle();
      expect(find.byType(CodeBlockView), findsNWidgets(4));
      expect(find.text('minikube start'), findsOneWidget);
      expect(find.text('kubectl get nodes'), findsOneWidget);

      expect(tester.takeException(), isNull);
    });

    testWidgets(
      'Renders Module 07 Practical Project & toggles completion + navigates to Final Quiz',
      (tester) async {
        _unlockKubernetesPrerequisites(mockApi, 'test-k8s-user-1');
        final completedSix = {
          'kubernetes-01',
          'kubernetes-02',
          'kubernetes-03',
          'kubernetes-04',
          'kubernetes-05',
          'kubernetes-06',
        };
        mockApi.completedByPathway['kubernetes'] = completedSix;
        ProgressService().setCompletedModulesCache(
          'test-k8s-user-1',
          completedSix,
          pathway: 'kubernetes',
        );

        final router = GoRouter(
          initialLocation: '/pathways/kubernetes/kubernetes-07',
          routes: [
            GoRoute(
              path: '/pathways/kubernetes/kubernetes-07',
              builder: (ctx, state) => const KubernetesModuleScreen(
                moduleId: 'kubernetes-07',
                initialSubtopicIndex: 4,
              ),
            ),
            GoRoute(
              path: '/pathways/kubernetes/quiz',
              builder: (ctx, state) => const Scaffold(
                body: Text('Kubernetes Quiz Destination Reached'),
              ),
            ),
          ],
        );

        await tester.pumpWidget(
          MediaQuery(
            data: const MediaQueryData(size: Size(390, 844)),
            child: ChangeNotifierProvider<AuthProvider>.value(
              value: authProvider,
              child: MaterialApp.router(
                theme: AppTheme.lightTheme,
                routerConfig: router,
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(
          find.text(
            '5. Practical Project: Deploying an Application on Kubernetes',
          ),
          findsOneWidget,
        );
        expect(find.text('Step 1: Create a Namespace'), findsOneWidget);
        expect(find.text('Step 8: Clean Up Resources'), findsOneWidget);
        expect(
          find.text('kubectl create namespace kubernetes-demo'),
          findsOneWidget,
        );

        final completeBtn = find.text('Mark Stop as Completed');
        await tester.ensureVisible(completeBtn);
        await tester.tap(completeBtn);
        await tester.pumpAndSettle();

        expect(
          ProgressService().isModuleCompleted(
            'test-k8s-user-1',
            'kubernetes-07',
            pathway: 'kubernetes',
          ),
          isTrue,
        );
        expect(
          ProgressService().isPathwayCompleted(
            pathway: 'kubernetes',
            userId: 'test-k8s-user-1',
          ),
          isTrue,
        );

        final quizBtn = find.text('Final Quiz');
        await tester.ensureVisible(quizBtn);
        await tester.tap(quizBtn);
        await tester.pumpAndSettle();

        expect(
          find.text('Kubernetes Quiz Destination Reached'),
          findsOneWidget,
        );
      },
    );

    testWidgets(
      'Renders KubernetesModuleScreen without overflow on compact 320x640 screens',
      (tester) async {
        _unlockKubernetesPrerequisites(mockApi, 'test-k8s-user-1');

        await tester.pumpWidget(
          _wrapScreen(
            tester: tester,
            screenSize: const Size(320, 640),
            child: const KubernetesModuleScreen(moduleId: 'kubernetes-02'),
            authProvider: authProvider,
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('1. Kubernetes Architecture'), findsOneWidget);
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets(
      'Kubernetes PathwayQuizScreen loads and submits fast-track assessment cleanly',
      (tester) async {
        _unlockKubernetesPrerequisites(mockApi, 'test-k8s-user-1');

        await tester.pumpWidget(
          _wrapScreen(
            tester: tester,
            screenSize: const Size(390, 844),
            child: const PathwayQuizScreen(
              pathwayId: 'kubernetes',
              isFastTrack: true,
              autoStart: true,
            ),
            authProvider: authProvider,
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('KUBERNETES'), findsOneWidget);
        expect(find.text('Pathway Assessment'), findsOneWidget);
        expect(find.text('Sample Kubernetes Question 1?'), findsOneWidget);

        await tester.ensureVisible(find.text('Submit'));
        await tester.tap(find.text('Submit'));
        await tester.pumpAndSettle();

        await tester.tap(find.widgetWithText(ElevatedButton, 'Submit Quiz'));
        await tester.pumpAndSettle();

        expect(find.text('Congratulations! You Passed!'), findsOneWidget);
        expect(
          ProgressService().isPathwayCompleted(
            pathway: 'kubernetes',
            userId: 'test-k8s-user-1',
          ),
          isTrue,
        );
      },
    );
  });
}
