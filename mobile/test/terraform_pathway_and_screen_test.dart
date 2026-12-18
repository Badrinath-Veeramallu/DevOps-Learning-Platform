import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import 'package:devops_learning_app/core/router/app_router.dart';
import 'package:devops_learning_app/core/router/route_names.dart';
import 'package:devops_learning_app/core/theme/app_theme.dart';
import 'package:devops_learning_app/features/assignments/controllers/assignment_session_controller.dart';
import 'package:devops_learning_app/features/assignments/screens/assignment_overview_screen.dart';
import 'package:devops_learning_app/features/assignments/screens/assignment_task_screen.dart';
import 'package:devops_learning_app/features/dashboard/models/learning_path_track.dart';
import 'package:devops_learning_app/features/module/screens/terraform_module_screen.dart';
import 'package:devops_learning_app/features/module/widgets/code_block_view.dart';
import 'package:devops_learning_app/features/module/widgets/module_practice_card.dart';
import 'package:devops_learning_app/features/pathway/data/progress_service.dart';
import 'package:devops_learning_app/features/pathway/data/terraform_curriculum_repository.dart';
import 'package:devops_learning_app/features/pathway/screens/terraform_pathway_screen.dart';
import 'package:devops_learning_app/features/pathway/widgets/pathway_fasttrack_banner.dart';
import 'package:devops_learning_app/features/quiz/data/quiz_service.dart';
import 'package:devops_learning_app/features/quiz/screens/pathway_quiz_screen.dart';
import 'package:devops_learning_app/models/curriculum_model.dart';
import 'package:devops_learning_app/models/user_model.dart';
import 'package:devops_learning_app/providers/auth_provider.dart';

import 'auth_provider_test.dart';

class MockTerraformApiClient extends FakeApiClient {
  MockTerraformApiClient({required super.storageService});

  final Map<String, Set<String>> completedByPathway = {};

  @override
  Future<Map<String, dynamic>> getProgress({
    String pathwayId = 'terraform',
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
    String pathwayId = 'terraform',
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
    String pathwayId = 'terraform',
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
          'id': 'tf-q${(i + 1).toString().padLeft(2, '0')}',
          'question': 'Sample Terraform Question ${i + 1}?',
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
      'score': 18,
      'totalQuestions': 20,
      'percentage': 90,
      'passed': true,
      'hasPassedEver': true,
      'bestScore': 18,
      'attemptsCount': 1,
      'review': [],
      'completedModules': ProgressService.pathwayModules[pathwayId] ?? [],
    };
  }

  final Map<String, String> tfRepoFiles = {
    'variables.tf': 'variable "environment" {}\n',
    'terraform.tfvars': 'environment = "prod"\n',
  };
  final Set<String> tfCompletedTasks = {};
  final List<Map<String, dynamic>> tfTerminalHistory = [];
  String? lastSubmittedPathway;
  String? lastSubmittedAssignmentId;
  String? lastSecondaryFile;
  String? lastSecondaryContent;
  String? lastTerminalCommand;

  Map<String, dynamic> _tfProgressPayload(String assignmentId) => {
    'assignmentId': assignmentId,
    'status': tfCompletedTasks.length >= 3 ? 'completed' : 'in_progress',
    'currentTaskId': 'task-1',
    'completedTasks': tfCompletedTasks.toList(),
    'repoState': {
      'cwd': 'nexora',
      'files': Map<String, String>.from(tfRepoFiles),
      'terminalHistory': List<Map<String, dynamic>>.from(tfTerminalHistory),
    },
    'completedCount': tfCompletedTasks.length,
    'totalTasks': 3,
  };

  @override
  Future<Map<String, dynamic>> getAssignment({
    required String pathwayId,
    required String assignmentId,
  }) async {
    return {
      'success': true,
      'assignment': {
        'id': assignmentId,
        'pathwayId': pathwayId,
        'moduleId': assignmentId.replaceFirst('assignment-', ''),
        'title': 'Assignment — Terraform ($assignmentId)',
        'scenario': 'Provision Nexora infrastructure cleanly with Terraform.',
        'prerequisiteModule': assignmentId.replaceFirst('assignment-', ''),
        'tasks': [
          {
            'id': 'task-1',
            'order': 1,
            'title': 'Explain Terraform Idempotency',
            'type': 'knowledge',
            'problem': 'Choose the accurate statement.',
            'instruction': 'Pick option A.',
            'options': ['Declarative convergence', 'Imperative scripts'],
          },
          {
            'id': 'task-2',
            'order': 2,
            'title': 'Define Variables and Values',
            'type': 'editor',
            'editorMode': 'terraform',
            'targetFile': 'variables.tf',
            'secondaryFile': 'terraform.tfvars',
            'problem': 'Configure environment variables.',
            'instruction': 'Define variables.tf and terraform.tfvars.',
          },
          {
            'id': 'task-3',
            'order': 3,
            'title': 'Initialize Terraform',
            'type': 'terminal',
            'problem': 'Run terraform init in nexora.',
            'instruction': 'Execute terraform init.',
          },
        ],
      },
      'progress': _tfProgressPayload(assignmentId),
    };
  }

  @override
  Future<Map<String, dynamic>> submitAssignmentKnowledge({
    required String pathwayId,
    required String assignmentId,
    required String taskId,
    required int selectedOption,
  }) async {
    lastSubmittedPathway = pathwayId;
    lastSubmittedAssignmentId = assignmentId;
    tfCompletedTasks.add(taskId);
    return {
      'success': true,
      'message': 'Answer validated and task completed!',
      'progress': _tfProgressPayload(assignmentId),
    };
  }

  @override
  Future<Map<String, dynamic>> submitAssignmentEditor({
    required String pathwayId,
    required String assignmentId,
    required String filePath,
    required String content,
    String? editorMode,
    String? secondaryFile,
    String? secondaryContent,
  }) async {
    lastSubmittedPathway = pathwayId;
    lastSubmittedAssignmentId = assignmentId;
    lastSecondaryFile = secondaryFile;
    lastSecondaryContent = secondaryContent;
    tfRepoFiles[filePath] = content;
    if (secondaryFile != null && secondaryContent != null) {
      tfRepoFiles[secondaryFile] = secondaryContent;
    }
    tfCompletedTasks.add('task-2');
    return {
      'success': true,
      'message': 'Terraform files saved and validated!',
      'progress': _tfProgressPayload(assignmentId),
    };
  }

  @override
  Future<Map<String, dynamic>> runAssignmentCommand({
    required String pathwayId,
    required String assignmentId,
    required String command,
    String? taskId,
  }) async {
    lastSubmittedPathway = pathwayId;
    lastSubmittedAssignmentId = assignmentId;
    lastTerminalCommand = command;
    tfCompletedTasks.add(taskId ?? 'task-3');
    tfTerminalHistory.add({
      'command': command,
      'output': 'Terraform has been successfully initialized!',
      'isError': false,
      'taskId': taskId ?? 'task-3',
      'cwd': 'nexora',
      'timestamp': '2026-12-18T00:00:00.000Z',
    });
    return {
      'success': true,
      'commandOk': true,
      'output': 'Terraform has been successfully initialized!',
      'progress': _tfProgressPayload(assignmentId),
    };
  }

  @override
  Future<Map<String, dynamic>> resetAssignment({
    required String pathwayId,
    required String assignmentId,
  }) async {
    tfCompletedTasks.clear();
    tfTerminalHistory.clear();
    tfRepoFiles
      ..clear()
      ..['variables.tf'] = 'variable "environment" {}\n'
      ..['terraform.tfvars'] = 'environment = "prod"\n';
    return {'success': true, 'progress': _tfProgressPayload(assignmentId)};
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

void _unlockTerraformPrerequisites(
  MockTerraformApiClient mockApi,
  String userId,
) {
  for (final pathway in [
    'git',
    'linux',
    'docker',
    'cicd',
    'aws',
    'kubernetes',
  ]) {
    final mods = ProgressService.pathwayModules[pathway]!.toSet();
    mockApi.completedByPathway[pathway] = mods;
    ProgressService().setCompletedModulesCache(userId, mods, pathway: pathway);
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late List<CurriculumModule> tfModules;
  late MockSecureStorageService storageService;
  late MockTerraformApiClient mockApi;
  late AuthProvider authProvider;

  setUpAll(() {
    final rawCurr = File('assets/data/terraform_curriculum.json')
        .readAsStringSync();
    final List<dynamic> decodedCurr = json.decode(rawCurr) as List<dynamic>;
    tfModules = decodedCurr
        .map((m) => CurriculumModule.fromJson(m as Map<String, dynamic>))
        .toList();
  });

  setUp(() async {
    TerraformCurriculumRepository.setCachedModules(tfModules);
    storageService = MockSecureStorageService();
    mockApi = MockTerraformApiClient(storageService: storageService);
    mockApi.mockUser = const UserModel(
      id: 'test-tf-user-1',
      name: 'Terraform Learner',
      email: 'tf@example.com',
    );
    authProvider = AuthProvider(
      apiClient: mockApi,
      storageService: storageService,
    );
    await authProvider.login(email: 'tf@example.com', password: 'password123');

    ProgressService().init(apiClient: mockApi, storageService: storageService);
    ProgressService().clearCache();
    QuizService().init(apiClient: mockApi);
    QuizService().clearCache();
  });

  tearDown(() {
    ProgressService().clearCache();
    QuizService().clearCache();
  });

  group('Terraform Curriculum Data Parity (Web terraformCurriculum.js -> Flutter)', () {
    test(
      'Loads all 7 modules and 48 sections matching Web terraformCurriculum.js',
      () {
        expect(tfModules.length, 7);
        expect(tfModules[0].id, 'terraform-01');
        expect(
          tfModules[0].title,
          '01. Introduction to Infrastructure as Code and Terraform',
        );
        expect(tfModules[1].id, 'terraform-02');
        expect(
          tfModules[1].title,
          '02. Terraform Installation, Providers and Workflow',
        );
        expect(tfModules[2].id, 'terraform-03');
        expect(
          tfModules[2].title,
          '03. Terraform Configuration and Core Resources',
        );
        expect(tfModules[3].id, 'terraform-04');
        expect(tfModules[3].title, '04. Variables, Outputs and Expressions');
        expect(tfModules[4].id, 'terraform-05');
        expect(
          tfModules[4].title,
          '05. Terraform State Management and Remote Backends',
        );
        expect(tfModules[5].id, 'terraform-06');
        expect(
          tfModules[5].title,
          '06. Terraform Modules, Workspaces and Best Practices',
        );
        expect(tfModules[6].id, 'terraform-07');
        expect(
          tfModules[6].title,
          '07. Real-World Terraform Project and Deployment',
        );

        final totalSections = tfModules.fold<int>(
          0,
          (sum, m) => sum + m.sections.length,
        );
        expect(totalSections, 48);
      },
    );

    test('Every module has objectives, non-empty sections, and Module 07 covers all 14 S3 project steps', () {
      for (final module in tfModules) {
        expect(module.objectives, isNotEmpty);
        expect(module.sections, isNotEmpty);
        for (final sec in module.sections) {
          expect(sec.title, isNotEmpty);
          expect(sec.blocks, isNotNull);
          expect(sec.blocks, isNotEmpty);
        }
      }

      final mod7Sections = tfModules[6].sections.map((s) => s.title).toList();
      expect(mod7Sections.length, 14);
      expect(mod7Sections.first, '1. Project Overview');
      expect(mod7Sections[3], '4. Configure the AWS Provider');
      expect(mod7Sections[5], '6. Create the S3 Bucket');
      expect(mod7Sections[11], '12. Verify the Deployment');
      expect(mod7Sections.last, '14. Destroy Infrastructure');
    });

    test('Dashboard track definition matches Web Dashboard.jsx', () {
      final tfTrack = LearningPathTrack.defaultTracks.firstWhere(
        (t) => t.id == 'terraform',
      );
      expect(tfTrack.title, 'Terraform — Infrastructure as Code');
      expect(tfTrack.level, 'Advanced');
      expect(tfTrack.modules, '7 Lessons · Interactive Pathway');
      expect(tfTrack.hasPathway, isTrue);
    });

    test('Sequential pathway unlocking and Continue Learning progression for Terraform', () async {
      const userId = 'test-tf-user-1';
      expect(
        ProgressService().isPathwayUnlocked(
          pathway: 'terraform',
          userId: userId,
        ),
        isFalse,
      );

      _unlockTerraformPrerequisites(mockApi, userId);
      expect(
        ProgressService().isPathwayUnlocked(
          pathway: 'terraform',
          userId: userId,
        ),
        isTrue,
      );

      var rec = ProgressService().getContinueLearningRecommendation(userId);
      expect(rec.state, ContinueLearningState.inProgress);
      expect(rec.pathwayId, 'terraform');
      expect(rec.completedCount, 0);
      expect(rec.totalModules, 7);
      expect(rec.nextModuleId, 'terraform-01');

      ProgressService().setCompletedModulesCache(userId, {
        'terraform-01',
        'terraform-02',
      }, pathway: 'terraform');
      await ProgressService().recordPathwayActivity(
        userId,
        pathway: 'terraform',
        timestamp: DateTime.utc(2026, 12, 8, 12),
      );
      rec = ProgressService().getContinueLearningRecommendation(userId);
      expect(rec.pathwayId, 'terraform');
      expect(rec.completedCount, 2);
      expect(rec.percentage, 29);
      expect(rec.nextModuleId, 'terraform-03');

      ProgressService().setCompletedModulesCache(
        userId,
        ProgressService.pathwayModules['terraform']!.toSet(),
        pathway: 'terraform',
      );
      rec = ProgressService().getContinueLearningRecommendation(userId);
      expect(rec.state, ContinueLearningState.allCompleted);
      expect(rec.pathwayId, 'terraform');
      expect(rec.percentage, 100);
    });
  });

  group('Terraform Pathway Screen Widgets & Interactions', () {
    testWidgets(
      'Renders locked state when Kubernetes prerequisites are incomplete',
      (tester) async {
        await tester.pumpWidget(
          _wrapScreen(
            tester: tester,
            child: const TerraformPathwayScreen(),
            authProvider: authProvider,
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('Pathway Locked'), findsOneWidget);
        expect(
          find.text('Terraform — Infrastructure as Code Pathway'),
          findsOneWidget,
        );
        expect(find.text('Go to Git Pathway'), findsOneWidget);
        expect(find.text('Back to Dashboard'), findsOneWidget);
      },
    );

    testWidgets(
      'Renders unlocked Terraform pathway when prerequisites (Git..Kubernetes) are complete',
      (tester) async {
        _unlockTerraformPrerequisites(mockApi, 'test-tf-user-1');

        await tester.pumpWidget(
          _wrapScreen(
            tester: tester,
            child: const TerraformPathwayScreen(),
            authProvider: authProvider,
          ),
        );
        await tester.pumpAndSettle();

        expect(
          find.text('Terraform — Infrastructure as Code Pathway'),
          findsOneWidget,
        );
        expect(find.text('Advanced Pathway'), findsOneWidget);
        expect(find.byType(PathwayFastTrackBanner), findsOneWidget);
        expect(find.text('Attempt Pathway Quiz'), findsOneWidget);

        for (final module in tfModules) {
          expect(find.text(module.shortTitle), findsWidgets);
        }

        expect(find.text('Pathway Milestone Finish'), findsOneWidget);
      },
    );

    testWidgets(
      'Renders mastered milestone monument when all 7 Terraform modules are completed',
      (tester) async {
        _unlockTerraformPrerequisites(mockApi, 'test-tf-user-1');
        final allTf = ProgressService.pathwayModules['terraform']!.toSet();
        mockApi.completedByPathway['terraform'] = allTf;
        ProgressService().setCompletedModulesCache(
          'test-tf-user-1',
          allTf,
          pathway: 'terraform',
        );

        await tester.pumpWidget(
          _wrapScreen(
            tester: tester,
            child: const TerraformPathwayScreen(),
            authProvider: authProvider,
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('Terraform Pathway Mastered!'), findsOneWidget);
        expect(find.byType(PathwayFastTrackBanner), findsNothing);
      },
    );
  });

  group(
    'Terraform Module Screen Content, Ordered Lists, Tables, HCL & Completion',
    () {
      testWidgets(
        'Renders Module 01 orderedList, table, and HCL code snippet cleanly',
        (tester) async {
          _unlockTerraformPrerequisites(mockApi, 'test-tf-user-1');

          await tester.pumpWidget(
            _wrapScreen(
              tester: tester,
              screenSize: const Size(390, 844),
              child: const TerraformModuleScreen(moduleId: 'terraform-01'),
              authProvider: authProvider,
            ),
          );
          await tester.pumpAndSettle();

          expect(
            find.text(
              '01. Introduction to Infrastructure as Code and Terraform',
            ),
            findsWidgets,
          );
          expect(find.text('Objectives'), findsOneWidget);
          expect(find.text('Back to Terraform Pathway'), findsOneWidget);
          expect(
            find.text('1. What Is Infrastructure as Code?'),
            findsOneWidget,
          );

          // Navigate to subtopic 3 ("How Terraform Works" orderedList + HCL block)
          final sub3Tab = find.text('How Terraform Works');
          await tester.ensureVisible(sub3Tab);
          await tester.tap(sub3Tab);
          await tester.pumpAndSettle();
          expect(find.text('1.'), findsOneWidget);
          expect(find.text('Write configuration files.'), findsOneWidget);
          expect(find.byType(CodeBlockView), findsOneWidget);
          expect(
            find.textContaining('resource "aws_s3_bucket" "example"'),
            findsOneWidget,
          );

          // Navigate to subtopic 4 ("Declarative vs Imperative Approach" table)
          final sub4Tab = find.text('Declarative vs Imperative Approach');
          await tester.ensureVisible(sub4Tab);
          await tester.tap(sub4Tab);
          await tester.pumpAndSettle();
          expect(find.text('Describes the desired state'), findsOneWidget);
          expect(find.text('Describes the steps to execute'), findsOneWidget);

          expect(tester.takeException(), isNull);
        },
      );

      testWidgets(
        'Renders Module 07 Practical Project & toggles completion + navigates to Final Quiz',
        (tester) async {
          _unlockTerraformPrerequisites(mockApi, 'test-tf-user-1');
          final completedSix = {
            'terraform-01',
            'terraform-02',
            'terraform-03',
            'terraform-04',
            'terraform-05',
            'terraform-06',
          };
          mockApi.completedByPathway['terraform'] = completedSix;
          ProgressService().setCompletedModulesCache(
            'test-tf-user-1',
            completedSix,
            pathway: 'terraform',
          );

          final router = GoRouter(
            initialLocation: '/pathways/terraform/terraform-07',
            routes: [
              GoRoute(
                path: '/pathways/terraform/terraform-07',
                builder: (ctx, state) => const TerraformModuleScreen(
                  moduleId: 'terraform-07',
                  initialSubtopicIndex: 5,
                ),
              ),
              GoRoute(
                path: '/pathways/terraform/quiz',
                builder: (ctx, state) => const Scaffold(
                  body: Text('Terraform Quiz Destination Reached'),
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

          expect(find.text('6. Create the S3 Bucket'), findsOneWidget);
          expect(
            find.textContaining('resource "aws_s3_bucket" "demo"'),
            findsOneWidget,
          );

          final completeBtn = find.text('Mark Stop as Completed');
          await tester.ensureVisible(completeBtn);
          await tester.tap(completeBtn);
          await tester.pumpAndSettle();

          expect(
            ProgressService().isModuleCompleted(
              'test-tf-user-1',
              'terraform-07',
              pathway: 'terraform',
            ),
            isTrue,
          );
          expect(
            ProgressService().isPathwayCompleted(
              pathway: 'terraform',
              userId: 'test-tf-user-1',
            ),
            isTrue,
          );

          final quizBtn = find.text('Final Quiz');
          await tester.ensureVisible(quizBtn);
          await tester.tap(quizBtn);
          await tester.pumpAndSettle();

          expect(
            find.text('Terraform Quiz Destination Reached'),
            findsOneWidget,
          );
        },
      );

      testWidgets(
        'Renders TerraformModuleScreen without overflow on compact 320x640 screens',
        (tester) async {
          _unlockTerraformPrerequisites(mockApi, 'test-tf-user-1');

          await tester.pumpWidget(
            _wrapScreen(
              tester: tester,
              screenSize: const Size(320, 640),
              child: const TerraformModuleScreen(moduleId: 'terraform-04'),
              authProvider: authProvider,
            ),
          );
          await tester.pumpAndSettle();

          expect(find.text('1. What Are Terraform Variables?'), findsOneWidget);
          expect(tester.takeException(), isNull);
        },
      );

      testWidgets(
        'Terraform PathwayQuizScreen loads and submits fast-track assessment cleanly',
        (tester) async {
          _unlockTerraformPrerequisites(mockApi, 'test-tf-user-1');

          await tester.pumpWidget(
            _wrapScreen(
              tester: tester,
              screenSize: const Size(390, 844),
              child: const PathwayQuizScreen(
                pathwayId: 'terraform',
                isFastTrack: true,
                autoStart: true,
              ),
              authProvider: authProvider,
            ),
          );
          await tester.pumpAndSettle();

          expect(
            find.text('TERRAFORM — INFRASTRUCTURE AS CODE'),
            findsOneWidget,
          );
          expect(find.text('Pathway Assessment'), findsOneWidget);
          expect(find.text('Sample Terraform Question 1?'), findsOneWidget);

          await tester.ensureVisible(find.text('Submit'));
          await tester.tap(find.text('Submit'));
          await tester.pumpAndSettle();

          await tester.tap(find.widgetWithText(ElevatedButton, 'Submit Quiz'));
          await tester.pumpAndSettle();

          expect(find.text('Congratulations! You Passed!'), findsOneWidget);
          expect(
            ProgressService().isPathwayCompleted(
              pathway: 'terraform',
              userId: 'test-tf-user-1',
            ),
            isTrue,
          );
        },
      );
    },
  );

  group('Terraform Practical Assignments (01-07) Parity', () {
    test('RouteNames and AppRouter register /pathways/terraform/assignments/:assignmentId before :moduleId', () {
      expect(
        RouteNames.terraformAssignment,
        '/pathways/terraform/assignments/:assignmentId',
      );
      final router = AppRouter.createRouter(authProvider);
      final matches = router.routerDelegate.currentConfiguration;
      expect(matches, isNotNull);

      for (var i = 1; i <= 7; i++) {
        final id = 'terraform-assignment-0$i';
        final matchList = router.routeInformationParser.configuration.findMatch(
          Uri(path: '/pathways/terraform/assignments/$id'),
        );
        expect(matchList.matches, isNotEmpty);
        expect(matchList.pathParameters['assignmentId'], id);
        final lastRoute = matchList.last.route;
        expect(lastRoute.name, 'terraformAssignment');
      }
    });

    test('AssignmentSessionController configures Terraform nexora environment, editor secondaryFile, terminal, knowledge, and reset', () async {
      final controller = AssignmentSessionController(
        apiClient: mockApi,
        pathwayId: 'terraform',
        assignmentId: 'terraform-assignment-07',
      );

      expect(controller.pathwayLabel, 'Terraform');
      expect(controller.cwdDisplay, 'nexora');
      expect(controller.promptPrefix, r'nexora $');
      expect(controller.environmentNote, contains('nexora'));
      expect(controller.environmentNote, contains('Nexora Terraform'));

      await controller.loadAssignment();
      expect(controller.errorMessage, isNull);
      expect(controller.assignment, isNotNull);
      expect(
        controller.editorBufferFor('variables.tf'),
        'variable "environment" {}\n',
      );
      expect(
        controller.editorBufferFor('terraform.tfvars'),
        'environment = "prod"\n',
      );

      controller.setKnowledgeSelection('task-1', 0);
      await controller.submitKnowledge('task-1');
      expect(mockApi.lastSubmittedPathway, 'terraform');
      expect(mockApi.lastSubmittedAssignmentId, 'terraform-assignment-07');
      expect(controller.completedTaskIds.contains('task-1'), isTrue);

      controller.setEditorBuffer(
        'variables.tf',
        'variable "environment" { type = string }\n',
      );
      controller.setEditorBuffer('terraform.tfvars', 'environment = "dev"\n');
      await controller.submitEditor(controller.assignment!.tasks[1]);
      expect(mockApi.lastSecondaryFile, 'terraform.tfvars');
      expect(mockApi.lastSecondaryContent, 'environment = "dev"\n');
      expect(controller.completedTaskIds.contains('task-2'), isTrue);

      controller.setCellInput('task-3', 'terraform init');
      await controller.runTerminalCommand('task-3');
      expect(mockApi.lastTerminalCommand, 'terraform init');
      expect(controller.completedTaskIds.contains('task-3'), isTrue);

      final resetOk = await controller.resetAssignment();
      expect(resetOk, isTrue);
      expect(controller.completedCount, 0);
      expect(
        controller.editorBufferFor('terraform.tfvars'),
        'environment = "prod"\n',
      );

      controller.dispose();
    });

    testWidgets(
      'TerraformModuleScreen renders ModulePracticeCard and maps each module terraform-01..07 to terraform-assignment-01..07',
      (tester) async {
        _unlockTerraformPrerequisites(mockApi, 'test-tf-user-1');

        for (var i = 1; i <= 7; i++) {
          final moduleId = 'terraform-0$i';
          final expectedRoute =
              '/pathways/terraform/assignments/terraform-assignment-0$i';
          String? pushedRoute;

          final router = GoRouter(
            initialLocation: '/module',
            routes: [
              GoRoute(
                path: '/module',
                builder: (_, _) => TerraformModuleScreen(moduleId: moduleId),
              ),
              GoRoute(
                path: RouteNames.terraformAssignment,
                builder: (_, state) {
                  pushedRoute =
                      '/pathways/terraform/assignments/${state.pathParameters['assignmentId']}';
                  return const Scaffold(
                    body: Text('Opened Terraform Assignment'),
                  );
                },
              ),
            ],
          );

          tester.view.devicePixelRatio = 1.0;
          tester.view.physicalSize = const Size(390, 844);
          await tester.pumpWidget(
            ChangeNotifierProvider<AuthProvider>.value(
              value: authProvider,
              child: MaterialApp.router(
                theme: AppTheme.lightTheme,
                routerConfig: router,
              ),
            ),
          );
          await tester.pumpAndSettle();

          expect(find.byType(ModulePracticeCard), findsOneWidget);
          final practiceBtn = find.byKey(
            Key('practice_assignment_btn_$moduleId'),
          );
          expect(practiceBtn, findsOneWidget);
          await tester.ensureVisible(practiceBtn);
          await tester.tap(practiceBtn);
          await tester.pumpAndSettle();

          expect(pushedRoute, expectedRoute);
          expect(find.text('Opened Terraform Assignment'), findsOneWidget);
        }

        tester.view.resetDevicePixelRatio();
        tester.view.resetPhysicalSize();
      },
    );

    testWidgets(
      'AssignmentOverviewScreen and AssignmentTaskScreen render Terraform knowledge, dual-file editor, and nexora terminal hint',
      (tester) async {
        await tester.pumpWidget(
          _wrapScreen(
            tester: tester,
            screenSize: const Size(390, 844),
            authProvider: authProvider,
            child: AssignmentOverviewScreen(
              pathwayId: 'terraform',
              assignmentId: 'terraform-assignment-07',
              apiClient: mockApi,
            ),
          ),
        );
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
        expect(find.text('Start Assignment'), findsOneWidget);

        await tester.tap(find.text('Start Assignment'));
        await tester.pumpAndSettle();
        expect(find.byType(AssignmentTaskScreen), findsOneWidget);
        expect(find.text('Explain Terraform Idempotency'), findsOneWidget);

        // Navigate to Editor task (dual file: variables.tf + terraform.tfvars)
        await tester.tap(find.text('Define Variables and Values'));
        await tester.pumpAndSettle();
        expect(find.textContaining('terraform.tfvars'), findsWidgets);

        // Navigate to Terminal task and verify nexora prompt + Terraform CLI hint
        await tester.tap(find.text('Initialize Terraform'));
        await tester.pumpAndSettle();
        expect(
          find.text('Enter Terraform or AWS CLI command...'),
          findsOneWidget,
        );
        expect(find.textContaining('nexora'), findsWidgets);
        expect(tester.takeException(), isNull);
      },
    );
  });
}
