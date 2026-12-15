import 'dart:convert';
import 'dart:io';

import 'package:devops_learning_app/core/api/api_exceptions.dart';
import 'package:devops_learning_app/core/theme/app_theme.dart';
import 'package:devops_learning_app/features/assignments/screens/assignment_overview_screen.dart';
import 'package:devops_learning_app/features/assignments/screens/assignment_task_screen.dart';
import 'package:devops_learning_app/features/assignments/widgets/assignment_task_cell_card.dart';
import 'package:devops_learning_app/features/module/screens/docker_module_screen.dart';
import 'package:devops_learning_app/features/module/screens/git_module_screen.dart';
import 'package:devops_learning_app/features/module/screens/linux_module_screen.dart';
import 'package:devops_learning_app/features/module/widgets/module_practice_card.dart';
import 'package:devops_learning_app/features/pathway/data/progress_service.dart';
import 'package:devops_learning_app/models/curriculum_model.dart';
import 'package:devops_learning_app/models/user_model.dart';
import 'package:devops_learning_app/providers/auth_provider.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';

import 'auth_provider_test.dart';

class MockAssignmentApiClient extends FakeApiClient {
  MockAssignmentApiClient({required super.storageService});

  bool simulateLocked = false;

  // Stateful virtual environment shared across all cells of an assignment
  String cwd = '/home/student';
  bool processKilled = false;
  bool nginxStarted = false;
  final List<String> completedTaskIds = [];
  final List<Map<String, dynamic>> terminalHistory = [];
  final Map<String, dynamic> extraRepoState = {};

  Map<String, dynamic> get _linuxAssignment3 => {
    'id': 'linux-assignment-03',
    'number': '03',
    'title': 'ASSIGNMENT 03 — Processes & Service Management',
    'shortTitle': 'Processes & Service Management',
    'level': 'Beginner',
    'subtopicNumber': '03',
    'subtopicId': 'linux-03',
    'subtopicTitle': 'Processes, Services & Logs',
    'scenario':
        'The CloudNova web server is experiencing high CPU usage and Nginx is currently stopped.\n\nYou must inspect running processes, terminate the stuck worker, check Nginx service status, start and restart Nginx, enable it on boot, and inspect service logs.',
    'objective':
        'Diagnose runaway processes and restore the Nginx web service in the shared CloudNova Linux environment.',
    'tasks': [
      {
        'id': 'task-1',
        'order': 1,
        'title': 'Task 1 — Inspect running processes',
        'type': 'terminal',
        'problem': 'Identify which process is consuming excessive CPU.',
        'instruction': 'List running processes with `ps aux`.',
        'hints': ['Use `ps aux` to view all processes.'],
      },
      {
        'id': 'task-2',
        'order': 2,
        'title': 'Task 2 — Terminate the stuck process',
        'type': 'terminal',
        'problem': 'Process PID `2450` is stuck in a loop.',
        'instruction': 'Terminate PID `2450` using `kill 2450`.',
        'hints': ['Run `kill 2450`.'],
      },
      {
        'id': 'task-3',
        'order': 3,
        'title': 'Task 3 — Check Nginx service status',
        'type': 'terminal',
        'problem': 'Check whether `nginx` is currently active.',
        'instruction': 'Run `systemctl status nginx`.',
        'hints': ['Use `systemctl status nginx`.'],
      },
    ],
    'completionCriteria': [
      'Inspected running processes with `ps aux`.',
      'Terminated runaway process PID `2450`.',
      'Checked `nginx` status with `systemctl status nginx`.',
    ],
  };

  Map<String, dynamic> get _gitAssignment7 => {
    'id': 'git-assignment-07',
    'number': '07',
    'title': 'ASSIGNMENT 07 — GitHub Workflow & CI/CD',
    'shortTitle': 'GitHub Workflow & CI/CD',
    'level': 'Intermediate',
    'subtopicNumber': '07',
    'subtopicId': 'git-07',
    'subtopicTitle': 'Pull Requests & CI/CD',
    'scenario':
        'Open a Pull Request for your filtering feature and validate CI/CD pipeline decisions.',
    'objective':
        'Complete a simulated GitHub PR and verify CI/CD delivery decisions.',
    'tasks': [
      {
        'id': 'task-1',
        'order': 1,
        'title': 'Task 1 — Inspect repository status',
        'type': 'terminal',
        'problem': 'Check uncommitted changes in `taskflow`.',
        'instruction': 'Run `git status`.',
        'hints': ['Run `git status`.'],
      },
      {
        'id': 'task-2',
        'order': 2,
        'title': 'Task 2 — Create Pull Request',
        'type': 'pull_request',
        'problem': 'Submit changes for review.',
        'instruction': 'Create PR from `feature/task-filtering` to `main`.',
        'hints': ['Use `feature/task-filtering` as source branch.'],
      },
      {
        'id': 'task-3',
        'order': 3,
        'title': 'Task 3 — Understand CI/CD pipeline',
        'type': 'cicd_decisions',
        'problem': 'Decide the right DevOps action for each stage.',
        'instruction': 'Answer the CI/CD pipeline decision.',
        'hints': ['Investigate failed tests before merging.'],
        'decisions': [
          {
            'id': 'decisionA',
            'label': 'Decision A — Tests fail',
            'prompt': 'Automated CI tests fail. What next?',
            'options': [
              'Merge anyway',
              'Investigate failure before merging',
            ],
          },
        ],
      },
    ],
    'completionCriteria': [
      'Inspected status',
      'Created Pull Request',
      'Validated CI/CD decisions',
    ],
  };

  Map<String, dynamic> get _dockerAssignment1 => {
    'id': 'docker-assignment-01',
    'number': '01',
    'title': 'Docker Assignment 01 — Introduction to Docker & Containerization',
    'shortTitle': 'Introduction to Docker & Containerization',
    'level': 'Beginner',
    'subtopicNumber': '01',
    'subtopicId': 'docker-01',
    'subtopicTitle': 'Introduction to Docker & Containerization',
    'scenario': 'Introduce Docker to CloudNova Portal.',
    'objective': 'Understand containerization and run your first container.',
    'tasks': [
      {
        'id': 'task-1',
        'order': 1,
        'title': 'Task 1 — Identify the containerization problem',
        'type': 'knowledge',
        'problem': 'App works on one machine and fails on another.',
        'instruction': 'Select the right explanation.',
        'hints': ['Containers package dependencies consistently.'],
        'options': [
          'Containerization packages app with dependencies consistently.',
          'Containers replace Git.',
        ],
      },
      {
        'id': 'task-2',
        'order': 2,
        'title': 'Task 2 — Install Docker Desktop',
        'type': 'confirm',
        'problem': 'Install Docker Desktop locally.',
        'instruction': 'Confirm once ready.',
        'externalUrl': 'https://www.docker.com/products/docker-desktop/',
        'confirmLabel': 'I have installed/started Docker Desktop.',
        'hints': ['Check the confirmation box.'],
      },
      {
        'id': 'task-3',
        'order': 3,
        'title': 'Task 3 — Run hello-world',
        'type': 'terminal',
        'problem': 'Verify Docker engine.',
        'instruction': 'Run `docker run hello-world`.',
        'hints': ['Run `docker run hello-world`.'],
      },
    ],
    'completionCriteria': ['Completed knowledge check', 'Confirmed install', 'Ran container'],
  };

  Map<String, dynamic> _buildProgress(String pathwayId) {
    final total = pathwayId == 'linux' ? 3 : 3;
    final status = completedTaskIds.length >= total
        ? 'completed'
        : (completedTaskIds.isNotEmpty || terminalHistory.isNotEmpty)
        ? 'in_progress'
        : 'not_started';
    return {
      'status': status,
      'completedTaskIds': List<String>.from(completedTaskIds),
      'currentTaskId': completedTaskIds.contains('task-1')
          ? (completedTaskIds.contains('task-2') ? 'task-3' : 'task-2')
          : 'task-1',
      'repoState': {
        'cwd': pathwayId == 'git'
            ? 'taskflow'
            : pathwayId == 'docker'
            ? '~'
            : cwd,
        'processKilled': processKilled,
        'nginxStarted': nginxStarted,
        ...extraRepoState,
      },
      'terminalHistory': List<Map<String, dynamic>>.from(terminalHistory),
      'completedAt': status == 'completed'
          ? DateTime.now().toIso8601String()
          : null,
    };
  }

  @override
  Future<Map<String, dynamic>> getAssignment({
    required String pathwayId,
    required String assignmentId,
  }) async {
    if (simulateLocked) {
      throw ApiException(
        message: 'Complete $pathwayId Subtopic 03 to unlock this assignment.',
        statusCode: 403,
        isLocked: true,
        subtopicId: '$pathwayId-03',
      );
    }

    final assignment = switch (pathwayId) {
      'git' => _gitAssignment7,
      'docker' => _dockerAssignment1,
      _ => _linuxAssignment3,
    };

    return {
      'success': true,
      'assignment': assignment,
      'progress': _buildProgress(pathwayId),
    };
  }

  @override
  Future<Map<String, dynamic>> runAssignmentCommand({
    required String pathwayId,
    required String assignmentId,
    required String command,
    String? taskId,
  }) async {
    final trimmed = command.trim();
    bool ok = true;
    String output = '';

    if (pathwayId == 'linux') {
      if (trimmed == 'ps aux') {
        output = 'USER PID %CPU COMMAND\nroot 2450 99.4 stuck-worker';
        if (!completedTaskIds.contains('task-1')) {
          completedTaskIds.add('task-1');
        }
      } else if (trimmed == 'kill 2450') {
        processKilled = true;
        cwd = '/home/student/cloudnova';
        output = 'Terminated process 2450 (stuck-worker).';
        if (!completedTaskIds.contains('task-2')) {
          completedTaskIds.add('task-2');
        }
      } else if (trimmed == 'systemctl status nginx') {
        output = processKilled
            ? 'nginx.service - active (clean after PID 2450 terminated)'
            : 'nginx.service - inactive (PID 2450 still blocking)';
        if (processKilled && !completedTaskIds.contains('task-3')) {
          completedTaskIds.add('task-3');
        }
      } else {
        ok = false;
        output = 'bash: $trimmed: command not found';
      }
    } else if (pathwayId == 'git') {
      if (trimmed == 'git status') {
        output = 'On branch feature/task-filtering\nnothing to commit';
        if (!completedTaskIds.contains('task-1')) {
          completedTaskIds.add('task-1');
        }
      } else {
        ok = false;
        output = "git: '$trimmed' is not a valid command.";
      }
    } else if (pathwayId == 'docker') {
      if (trimmed == 'docker run hello-world') {
        output = 'Hello from Docker!';
        if (!completedTaskIds.contains('task-3')) {
          completedTaskIds.add('task-3');
        }
      } else {
        ok = false;
        output = 'docker: unknown command "$trimmed"';
      }
    }

    terminalHistory.add({
      'command': trimmed,
      'output': output,
      'isError': !ok,
      'taskId': taskId ?? 'task-1',
      'cwd': cwd,
      'timestamp': DateTime.now().toIso8601String(),
    });

    return {
      'success': true,
      'commandOk': ok,
      'output': output,
      'progress': _buildProgress(pathwayId),
    };
  }

  @override
  Future<Map<String, dynamic>> submitGitPullRequest({
    required String assignmentId,
    required String sourceBranch,
    required String targetBranch,
    required String title,
    required String description,
  }) async {
    if (sourceBranch != 'feature/task-filtering') {
      throw const ApiException(
        message: 'Source branch must be feature/task-filtering.',
        statusCode: 400,
      );
    }
    if (!completedTaskIds.contains('task-2')) {
      completedTaskIds.add('task-2');
    }
    return {
      'success': true,
      'message': 'Pull Request created!',
      'progress': _buildProgress('git'),
    };
  }

  @override
  Future<Map<String, dynamic>> submitGitCicdDecisions({
    required String assignmentId,
    required Map<String, int> decisions,
  }) async {
    if (decisions['decisionA'] != 1) {
      throw const ApiException(
        message: 'Investigate test failures before merging.',
        statusCode: 400,
      );
    }
    if (!completedTaskIds.contains('task-3')) {
      completedTaskIds.add('task-3');
    }
    return {
      'success': true,
      'message': 'All CI/CD workflow decisions validated!',
      'progress': _buildProgress('git'),
    };
  }

  @override
  Future<Map<String, dynamic>> submitDockerKnowledge({
    required String assignmentId,
    required String taskId,
    required int selectedOption,
  }) async {
    if (selectedOption != 0) {
      throw const ApiException(
        message: 'Incorrect answer. Review containerization concepts.',
        statusCode: 400,
      );
    }
    if (!completedTaskIds.contains(taskId)) {
      completedTaskIds.add(taskId);
    }
    return {
      'success': true,
      'message': 'Answer validated and task completed!',
      'progress': _buildProgress('docker'),
    };
  }

  @override
  Future<Map<String, dynamic>> submitDockerConfirm({
    required String assignmentId,
    required String taskId,
    required bool confirmed,
  }) async {
    if (!confirmed) {
      throw const ApiException(
        message: 'Please check the confirmation checkbox.',
        statusCode: 400,
      );
    }
    if (!completedTaskIds.contains(taskId)) {
      completedTaskIds.add(taskId);
    }
    return {
      'success': true,
      'message': 'Confirmation recorded!',
      'progress': _buildProgress('docker'),
    };
  }

  @override
  Future<Map<String, dynamic>> resetAssignment({
    required String pathwayId,
    required String assignmentId,
  }) async {
    cwd = '/home/student';
    processKilled = false;
    nginxStarted = false;
    completedTaskIds.clear();
    terminalHistory.clear();
    extraRepoState.clear();
    return {
      'success': true,
      'message': 'Assignment reset.',
      'progress': _buildProgress(pathwayId),
    };
  }
}

Widget _wrapWithApp({
  required Widget child,
  required AuthProvider authProvider,
  Size screenSize = const Size(390, 844),
}) {
  return MediaQuery(
    data: MediaQueryData(size: screenSize),
    child: ChangeNotifierProvider<AuthProvider>.value(
      value: authProvider,
      child: MaterialApp(theme: AppTheme.lightTheme, home: child),
    ),
  );
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late MockSecureStorageService storageService;
  late MockAssignmentApiClient mockApi;
  late AuthProvider authProvider;

  setUp(() async {
    storageService = MockSecureStorageService();
    mockApi = MockAssignmentApiClient(storageService: storageService);
    mockApi.mockUser = const UserModel(
      id: 'learner-1',
      name: 'DevOps Learner',
      email: 'learner@example.com',
    );
    authProvider = AuthProvider(
      apiClient: mockApi,
      storageService: storageService,
    );
    await authProvider.login(
      email: 'learner@example.com',
      password: 'password123',
    );
    ProgressService().clearCache();
  });

  tearDown(() {
    ProgressService().clearCache();
  });

  group('Mobile Assignment Overview & Task Flow Tests', () {
    testWidgets(
      '1. Overview screen displays complete scenario without terminal and Start opens Task 1',
      (tester) async {
        await tester.pumpWidget(
          _wrapWithApp(
            authProvider: authProvider,
            child: AssignmentOverviewScreen(
              pathwayId: 'linux',
              assignmentId: 'linux-assignment-03',
              apiClient: mockApi,
            ),
          ),
        );
        await tester.pumpAndSettle();

        // Overview sections present
        expect(find.text('Assignment 03'), findsOneWidget);
        expect(
          find.text('ASSIGNMENT 03 — Processes & Service Management'),
          findsOneWidget,
        );
        expect(find.text('Beginner'), findsOneWidget);
        expect(find.textContaining('Linux Subtopic 03'), findsOneWidget);
        expect(find.text('Real-World Scenario'), findsOneWidget);
        expect(
          find.textContaining('high CPU usage and Nginx is currently stopped'),
          findsOneWidget,
        );
        expect(find.text('Your Mission'), findsOneWidget);
        expect(find.text('Requirements & Objectives'), findsOneWidget);
        expect(find.text('0 of 3 tasks completed'), findsOneWidget);

        // No Reset button and no terminal execution cell on Overview screen
        expect(find.text('Reset'), findsNothing);
        expect(find.text('Resetting...'), findsNothing);
        expect(find.byIcon(Icons.refresh_rounded), findsNothing);
        expect(find.text('Back to Linux'), findsOneWidget);
        expect(find.byType(AssignmentTaskCellCard), findsNothing);
        expect(find.text('Execute'), findsNothing);

        // Start Assignment navigates to Task 1
        final startBtn = find.text('Start Assignment');
        expect(startBtn, findsOneWidget);
        await tester.tap(startBtn);
        await tester.pumpAndSettle();

        expect(find.byType(AssignmentTaskScreen), findsOneWidget);
        expect(find.text('Task 1 of 3'), findsWidgets);
        expect(
          find.text('Task 1 — Inspect running processes'),
          findsOneWidget,
        );
        expect(find.byType(AssignmentTaskCellCard), findsOneWidget);
      },
    );

    testWidgets(
      '2. Cell-wise execution, error handling, shared state persistence, and Prev/Next navigation',
      (tester) async {
        await tester.pumpWidget(
          _wrapWithApp(
            authProvider: authProvider,
            child: AssignmentOverviewScreen(
              pathwayId: 'linux',
              assignmentId: 'linux-assignment-03',
              apiClient: mockApi,
            ),
          ),
        );
        await tester.pumpAndSettle();

        await tester.tap(find.text('Start Assignment'));
        await tester.pumpAndSettle();

        // Execute invalid command first -> error output shown
        await tester.enterText(
          find.byKey(const Key('terminal_input_task-1')),
          'badcmd',
        );
        await tester.pump();
        await tester.tap(find.byKey(const Key('execute_btn_task-1')));
        await tester.pumpAndSettle();

        expect(find.textContaining('badcmd'), findsOneWidget);
        expect(
          find.textContaining('bash: badcmd: command not found'),
          findsOneWidget,
        );

        // Execute valid command for Task 1 -> Completed
        await tester.enterText(
          find.byKey(const Key('terminal_input_task-1')),
          'ps aux',
        );
        await tester.pump();
        await tester.tap(find.byKey(const Key('execute_btn_task-1')));
        await tester.pumpAndSettle();

        expect(find.text('Completed'), findsWidgets);
        expect(find.textContaining('stuck-worker'), findsOneWidget);
        expect(find.text('1 of 3 tasks completed'), findsOneWidget);

        // Navigate to Task 2
        await tester.tap(find.byKey(const Key('next_task_button')));
        await tester.pumpAndSettle();

        expect(find.text('Task 2 of 3'), findsWidgets);
        expect(
          find.text('Task 2 — Terminate the stuck process'),
          findsOneWidget,
        );

        // Execute kill 2450 -> mutates shared virtual environment (cwd + processKilled)
        await tester.enterText(
          find.byKey(const Key('terminal_input_task-2')),
          'kill 2450',
        );
        await tester.pump();
        await tester.tap(find.byKey(const Key('execute_btn_task-2')));
        await tester.pumpAndSettle();

        expect(
          find.textContaining('Terminated process 2450'),
          findsOneWidget,
        );
        // Shared cwd updated in prompt
        expect(
          find.textContaining('student@cloudnova:/home/student/cloudnova\$'),
          findsOneWidget,
        );

        // Navigate to Task 3 -> state from Task 2 persists
        await tester.tap(find.byKey(const Key('next_task_button')));
        await tester.pumpAndSettle();

        expect(find.text('Task 3 of 3'), findsWidgets);
        await tester.enterText(
          find.byKey(const Key('terminal_input_task-3')),
          'systemctl status nginx',
        );
        await tester.pump();
        await tester.tap(find.byKey(const Key('execute_btn_task-3')));
        await tester.pumpAndSettle();

        expect(
          find.textContaining('clean after PID 2450 terminated'),
          findsOneWidget,
        );
        expect(find.text('3 of 3 tasks completed'), findsOneWidget);

        // Navigate back to Task 1 -> previous output is still preserved!
        await tester.tap(find.byKey(const Key('prev_task_button')));
        await tester.pumpAndSettle();
        await tester.tap(find.byKey(const Key('prev_task_button')));
        await tester.pumpAndSettle();

        expect(find.text('Task 1 of 3'), findsWidgets);
        expect(find.textContaining('stuck-worker'), findsOneWidget);
      },
    );

    testWidgets(
      '3. Git pathway PR & CI/CD decisions and Docker pathway Knowledge & Confirm work cleanly',
      (tester) async {
        // Test Git Assignment 07 (Terminal + PR + CI/CD Decisions)
        await tester.pumpWidget(
          _wrapWithApp(
            authProvider: authProvider,
            child: AssignmentOverviewScreen(
              pathwayId: 'git',
              assignmentId: 'git-assignment-07',
              apiClient: mockApi,
            ),
          ),
        );
        await tester.pumpAndSettle();

        await tester.tap(find.text('Start Assignment'));
        await tester.pumpAndSettle();

        // Jump to Task 2 (Pull Request)
        await tester.tap(find.byKey(const Key('next_task_button')));
        await tester.pumpAndSettle();
        expect(find.text('Create Pull Request'), findsOneWidget);

        // Jump to Task 3 (CI/CD Decisions)
        await tester.tap(find.byKey(const Key('next_task_button')));
        await tester.pumpAndSettle();
        expect(find.text('Simulated Pipeline Flow'), findsOneWidget);
        final decisionOpt = find.text('Investigate failure before merging');
        await tester.scrollUntilVisible(
          decisionOpt,
          200,
          scrollable: find.byType(Scrollable).first,
        );
        await tester.tap(decisionOpt);
        await tester.pump();
        final validateBtn = find.text('Validate CI/CD Decisions');
        await tester.scrollUntilVisible(
          validateBtn,
          200,
          scrollable: find.byType(Scrollable).first,
        );
        await tester.tap(validateBtn);
        await tester.pumpAndSettle();
        expect(
          find.textContaining('All CI/CD workflow decisions validated'),
          findsOneWidget,
        );

        // Reset before testing Docker
        await mockApi.resetAssignment(
          pathwayId: 'docker',
          assignmentId: 'docker-assignment-01',
        );

        // Test Docker Assignment 01 (Knowledge + Confirm + Terminal)
        await tester.pumpWidget(
          MediaQuery(
            data: const MediaQueryData(size: Size(390, 844)),
            child: ChangeNotifierProvider<AuthProvider>.value(
              value: authProvider,
              child: MaterialApp(
                key: const Key('docker_test_app'),
                theme: AppTheme.lightTheme,
                home: AssignmentOverviewScreen(
                  pathwayId: 'docker',
                  assignmentId: 'docker-assignment-01',
                  apiClient: mockApi,
                ),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        await tester.tap(find.text('Start Assignment'));
        await tester.pumpAndSettle();

        await tester.tap(
          find.text(
            'Containerization packages app with dependencies consistently.',
          ),
        );
        await tester.pump();
        final executeCheckBtn = find.text('Execute Check');
        await tester.scrollUntilVisible(
          executeCheckBtn,
          200,
          scrollable: find.byType(Scrollable).first,
        );
        await tester.tap(executeCheckBtn);
        await tester.pumpAndSettle();
        expect(
          find.textContaining('Answer validated and task completed'),
          findsOneWidget,
        );

        // Next to Confirm task
        await tester.tap(find.byKey(const Key('next_task_button')));
        await tester.pumpAndSettle();
        await tester.tap(
          find.text('I have installed/started Docker Desktop.'),
        );
        await tester.pump();
        final confirmBtn = find.text('Confirm');
        await tester.scrollUntilVisible(
          confirmBtn,
          200,
          scrollable: find.byType(Scrollable).first,
        );
        await tester.tap(confirmBtn);
        await tester.pumpAndSettle();
        expect(find.textContaining('Confirmation recorded'), findsOneWidget);
      },
    );

    testWidgets(
      '4. Small screen (320 x 640) renders Overview and Task Screen with zero horizontal overflow',
      (tester) async {
        tester.view.physicalSize = const Size(320, 640);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(() {
          tester.view.resetPhysicalSize();
          tester.view.resetDevicePixelRatio();
        });

        await tester.pumpWidget(
          _wrapWithApp(
            authProvider: authProvider,
            screenSize: const Size(320, 640),
            child: AssignmentOverviewScreen(
              pathwayId: 'linux',
              assignmentId: 'linux-assignment-03',
              apiClient: mockApi,
            ),
          ),
        );
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);

        await tester.tap(find.text('Start Assignment'));
        await tester.pumpAndSettle();
        expect(find.byType(AssignmentTaskScreen), findsOneWidget);
      },
    );

    testWidgets('5. Locked assignment displays locked state cleanly', (
      tester,
    ) async {
      mockApi.simulateLocked = true;

      await tester.pumpWidget(
        _wrapWithApp(
          authProvider: authProvider,
          child: AssignmentOverviewScreen(
            pathwayId: 'linux',
            assignmentId: 'linux-assignment-03',
            apiClient: mockApi,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Assignment Locked'), findsOneWidget);
      expect(find.text('Complete Prerequisite Subtopic First'), findsOneWidget);
    });

    testWidgets(
      '6. Module screens render Practice Assignment card for Linux, Git, and Docker',
      (tester) async {
        final linuxRaw = File('assets/data/linux_curriculum.json')
            .readAsStringSync();
        final linuxMods = (json.decode(linuxRaw) as List)
            .map((m) => CurriculumModule.fromJson(m as Map<String, dynamic>))
            .toList();

        await tester.pumpWidget(
          _wrapWithApp(
            authProvider: authProvider,
            child: LinuxModuleScreen(
              moduleId: 'linux-01',
              initialModules: linuxMods,
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.byType(ModulePracticeCard), findsOneWidget);
        expect(find.text('Practical Assignment 01'), findsOneWidget);
        expect(find.text('Practice Locked'), findsOneWidget);

        // Check Git and Docker module screens also include ModulePracticeCard
        final gitRaw = File('assets/data/git_curriculum.json')
            .readAsStringSync();
        final gitMods = (json.decode(gitRaw) as List)
            .map((m) => CurriculumModule.fromJson(m as Map<String, dynamic>))
            .toList();

        await tester.pumpWidget(
          _wrapWithApp(
            authProvider: authProvider,
            child: GitModuleScreen(
              moduleId: 'git-01',
              initialModules: gitMods,
            ),
          ),
        );
        await tester.pumpAndSettle();
        expect(find.byType(ModulePracticeCard), findsOneWidget);

        final dockerRaw = File('assets/data/docker_curriculum.json')
            .readAsStringSync();
        final dockerMods = (json.decode(dockerRaw) as List)
            .map((m) => CurriculumModule.fromJson(m as Map<String, dynamic>))
            .toList();

        await tester.pumpWidget(
          _wrapWithApp(
            authProvider: authProvider,
            child: DockerModuleScreen(
              moduleId: 'docker-01',
              initialModules: dockerMods,
            ),
          ),
        );
        await tester.pumpAndSettle();
        expect(find.byType(ModulePracticeCard), findsOneWidget);
      },
    );
  });
}
