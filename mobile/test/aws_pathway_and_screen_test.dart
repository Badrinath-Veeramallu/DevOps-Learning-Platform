import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import 'package:devops_learning_app/core/theme/app_theme.dart';
import 'package:devops_learning_app/features/animations/services/animation_loader.dart';
import 'package:devops_learning_app/features/animations/widgets/aws_animation_player.dart';
import 'package:devops_learning_app/features/animations/widgets/step_animation_player.dart';
import 'package:devops_learning_app/features/module/screens/aws_module_screen.dart';
import 'package:devops_learning_app/features/module/widgets/code_block_view.dart';
import 'package:devops_learning_app/features/pathway/data/aws_curriculum_repository.dart';
import 'package:devops_learning_app/features/pathway/data/progress_service.dart';
import 'package:devops_learning_app/features/pathway/screens/aws_pathway_screen.dart';
import 'package:devops_learning_app/features/pathway/widgets/pathway_fasttrack_banner.dart';
import 'package:devops_learning_app/models/animation_model.dart';
import 'package:devops_learning_app/models/curriculum_model.dart';
import 'package:devops_learning_app/models/user_model.dart';
import 'package:devops_learning_app/providers/auth_provider.dart';

import 'auth_provider_test.dart';

class MockAwsApiClient extends FakeApiClient {
  MockAwsApiClient({required super.storageService});

  final Map<String, Set<String>> completedByPathway = {};

  @override
  Future<Map<String, dynamic>> getProgress({String pathwayId = 'aws'}) async {
    final list = completedByPathway[pathwayId] ?? {};
    return {'success': true, 'completedModules': list.toList()};
  }

  @override
  Future<Map<String, dynamic>> toggleProgress({
    required String moduleId,
    String pathwayId = 'aws',
  }) async {
    final set = completedByPathway.putIfAbsent(pathwayId, () => {});
    if (set.contains(moduleId)) {
      set.remove(moduleId);
    } else {
      set.add(moduleId);
    }
    return {'success': true, 'completedModules': set.toList()};
  }

  @override
  Future<Map<String, dynamic>> logActivity({
    required String type,
    required String stopSlug,
    String pathwayId = 'aws',
  }) async {
    return {'success': true};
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
      child: MaterialApp(theme: AppTheme.darkTheme, home: child),
    ),
  );
}

void _unlockAwsPrerequisites(MockAwsApiClient mockApi, String userId) {
  final gitModules = {
    'git-01',
    'git-02',
    'git-03',
    'git-04',
    'git-05',
    'git-06',
    'git-07',
  };
  final linuxModules = {
    'linux-01',
    'linux-02',
    'linux-03',
    'linux-04',
    'linux-05',
    'linux-06',
  };
  final dockerModules = {
    'docker-01',
    'docker-02',
    'docker-03',
    'docker-04',
    'docker-05',
    'docker-06',
    'docker-07',
  };
  final cicdModules = {
    'cicd-01',
    'cicd-02',
    'cicd-03',
    'cicd-04',
    'cicd-05',
    'cicd-06',
    'cicd-07',
  };

  mockApi.completedByPathway['git'] = gitModules;
  mockApi.completedByPathway['linux'] = linuxModules;
  mockApi.completedByPathway['docker'] = dockerModules;
  mockApi.completedByPathway['cicd'] = cicdModules;

  ProgressService().setCompletedModulesCache(
    userId,
    gitModules,
    pathway: 'git',
  );
  ProgressService().setCompletedModulesCache(
    userId,
    linuxModules,
    pathway: 'linux',
  );
  ProgressService().setCompletedModulesCache(
    userId,
    dockerModules,
    pathway: 'docker',
  );
  ProgressService().setCompletedModulesCache(
    userId,
    cicdModules,
    pathway: 'cicd',
  );
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late List<CurriculumModule> awsModules;
  late List<AnimationModule> awsAnimMobileModules;
  late List<AnimationModule> awsAnimDesktopModules;
  late MockSecureStorageService storageService;
  late MockAwsApiClient mockApi;
  late AuthProvider authProvider;

  setUpAll(() {
    final rawCurr = File('assets/data/aws_curriculum.json').readAsStringSync();
    final List<dynamic> decodedCurr = json.decode(rawCurr) as List<dynamic>;
    awsModules = decodedCurr
        .map((m) => CurriculumModule.fromJson(m as Map<String, dynamic>))
        .toList();

    final rawMob = File('assets/data/aws_animations.mobile.json')
        .readAsStringSync();
    awsAnimMobileModules = (json.decode(rawMob)['modules'] as List)
        .map((m) => AnimationModule.fromJson(m as Map<String, dynamic>))
        .toList();

    final rawDesk = File('assets/data/aws_animations.json').readAsStringSync();
    awsAnimDesktopModules = (json.decode(rawDesk)['modules'] as List)
        .map((m) => AnimationModule.fromJson(m as Map<String, dynamic>))
        .toList();
  });

  setUp(() async {
    AwsCurriculumRepository.setCachedModules(awsModules);
    AnimationLoader.clearCache(pathway: 'aws');
    AnimationLoader.setCachedModules(
      awsAnimMobileModules,
      pathway: 'aws',
      isMobile: true,
    );
    AnimationLoader.setCachedModules(
      awsAnimDesktopModules,
      pathway: 'aws',
      isMobile: false,
    );

    storageService = MockSecureStorageService();
    mockApi = MockAwsApiClient(storageService: storageService);
    mockApi.mockUser = const UserModel(
      id: 'test-aws-user-123',
      name: 'AWS Learner',
      email: 'aws@example.com',
    );
    authProvider = AuthProvider(
      apiClient: mockApi,
      storageService: storageService,
    );
    await authProvider.login(email: 'aws@example.com', password: 'password123');

    ProgressService().init(apiClient: mockApi, storageService: storageService);
    ProgressService().clearCache();
  });

  tearDown(() {
    ProgressService().clearCache();
    AnimationLoader.clearCache(pathway: 'aws');
  });

  group('AWS Curriculum Data Parity (Web awsCurriculum.js -> Flutter)', () {
    test(
      'Loads all 9 modules and 67 sections matching Web awsCurriculum.js',
      () {
        expect(awsModules.length, 9);
        expect(awsModules[0].id, 'aws-01');
        expect(awsModules[0].title, '01. AWS Fundamentals');
        expect(awsModules[1].id, 'aws-02');
        expect(
          awsModules[1].title,
          '02. AWS IAM — Identity and Access Management',
        );
        expect(awsModules[2].id, 'aws-03');
        expect(awsModules[2].title, '03. Amazon EC2 — Running Docker on AWS');
        expect(awsModules[3].id, 'aws-04');
        expect(
          awsModules[3].title,
          '04. AWS Networking — VPC, Subnets and Security Groups',
        );
        expect(awsModules[4].id, 'aws-05');
        expect(
          awsModules[4].title,
          '05. Amazon ECR — Elastic Container Registry',
        );
        expect(awsModules[5].id, 'aws-06');
        expect(awsModules[5].title, '06. Amazon ECS and AWS Fargate');
        expect(awsModules[6].id, 'aws-07');
        expect(
          awsModules[6].title,
          '07. Monitoring and Production Docker on AWS',
        );
        expect(awsModules[7].id, 'aws-08');
        expect(awsModules[7].title, '08. Amazon S3 – Simple Storage Service');
        expect(awsModules[8].id, 'aws-09');
        expect(awsModules[8].title, '09. AWS Lambda Functions');

        final totalSections = awsModules.fold<int>(
          0,
          (sum, m) => sum + m.sections.length,
        );
        expect(totalSections, 67);
      },
    );

    test('Every module has objectives, non-empty sections, and animationIds 01.1..09.11', () {
      int animatedCount = 0;
      for (final module in awsModules) {
        expect(module.objectives, isNotEmpty);
        expect(module.sections, isNotEmpty);
        for (final sec in module.sections) {
          expect(sec.title, isNotEmpty);
          if (sec.number == 0) {
            expect(sec.animationId, isNull);
          } else {
            expect(sec.animationId, '${module.number}.${sec.number}');
            animatedCount++;
          }
        }
      }
      expect(animatedCount, 65);
    });

    test('Sequential module unlocking within AWS pathway', () {
      final completed = <String>{};
      expect(
        ProgressService.isModuleUnlocked(
          pathway: 'aws',
          moduleId: 'aws-01',
          completedModules: completed,
        ),
        isTrue,
      );
      expect(
        ProgressService.isModuleUnlocked(
          pathway: 'aws',
          moduleId: 'aws-02',
          completedModules: completed,
        ),
        isFalse,
      );
      completed.add('aws-01');
      expect(
        ProgressService.isModuleUnlocked(
          pathway: 'aws',
          moduleId: 'aws-02',
          completedModules: completed,
        ),
        isTrue,
      );
    });
  });

  group('AWS Pathway Screen Widgets & Interactions', () {
    testWidgets(
      'Renders unlocked AWS pathway when prerequisites (Git..CI/CD) are complete',
      (tester) async {
        _unlockAwsPrerequisites(mockApi, 'test-aws-user-123');

        await tester.pumpWidget(
          _wrapScreen(
            tester: tester,
            child: const AwsPathwayScreen(),
            authProvider: authProvider,
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('AWS Essentials for Docker Pathway'), findsOneWidget);
        expect(find.text('Advanced Pathway'), findsOneWidget);
        expect(find.byType(PathwayFastTrackBanner), findsOneWidget);
        expect(find.text('Attempt Pathway Quiz'), findsOneWidget);

        for (final module in awsModules) {
          expect(find.text(module.shortTitle), findsWidgets);
        }

        expect(find.text('Pathway Milestone Finish'), findsOneWidget);
      },
    );

    testWidgets(
      'Renders mastered milestone monument when all 9 AWS modules are completed',
      (tester) async {
        _unlockAwsPrerequisites(mockApi, 'test-aws-user-123');
        final awsAll = {
          'aws-01',
          'aws-02',
          'aws-03',
          'aws-04',
          'aws-05',
          'aws-06',
          'aws-07',
          'aws-08',
          'aws-09',
        };
        mockApi.completedByPathway['aws'] = awsAll;
        ProgressService().setCompletedModulesCache(
          'test-aws-user-123',
          awsAll,
          pathway: 'aws',
        );

        await tester.pumpWidget(
          _wrapScreen(
            tester: tester,
            child: const AwsPathwayScreen(),
            authProvider: authProvider,
          ),
        );
        await tester.pumpAndSettle();

        expect(
          find.text('AWS Essentials for Docker Mastered!'),
          findsOneWidget,
        );
        expect(find.byType(PathwayFastTrackBanner), findsNothing);
      },
    );
  });

  group('AWS Module Screen Content, Ordering, Animations & Completion', () {
    testWidgets(
      'Renders AWS Module 1 subtopic content, code blocks, AwsAnimationPlayer, and switches subtopics cleanly',
      (tester) async {
        _unlockAwsPrerequisites(mockApi, 'test-aws-user-123');

        await tester.pumpWidget(
          _wrapScreen(
            tester: tester,
            screenSize: const Size(390, 844),
            child: const AwsModuleScreen(moduleId: 'aws-01'),
            authProvider: authProvider,
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('01. AWS Fundamentals'), findsWidgets);
        expect(find.text('Objectives'), findsOneWidget);
        expect(find.text('Back to AWS Pathway'), findsOneWidget);
        expect(find.byType(AwsAnimationPlayer), findsOneWidget);
        expect(find.byType(StepAnimationPlayer), findsOneWidget);
        expect(find.text('What is Cloud Computing?'), findsWidgets);

        // Navigate to subtopic 4 ("AWS Management Console and CLI")
        final sub4Tab = find.text('AWS Management Console and CLI');
        await tester.ensureVisible(sub4Tab);
        await tester.tap(sub4Tab);
        await tester.pumpAndSettle();

        // Check AwsModulePage.jsx paragraph-before-snippet ordering on 01.4:
        // "Configure AWS credentials:" must appear ABOVE "aws configure", and
        // "Verify the current AWS identity:" ABOVE "aws sts get-caller-identity"
        expect(find.byType(CodeBlockView), findsNWidgets(3));
        final credLabelTop = tester
            .getTopLeft(find.text('Configure AWS credentials:'))
            .dy;
        final credCodeTop = tester.getTopLeft(find.text('aws configure')).dy;
        expect(credLabelTop, lessThan(credCodeTop));

        final idLabelTop = tester
            .getTopLeft(find.text('Verify the current AWS identity:'))
            .dy;
        final idCodeTop = tester
            .getTopLeft(find.text('aws sts get-caller-identity'))
            .dy;
        expect(idLabelTop, lessThan(idCodeTop));

        expect(tester.takeException(), isNull);
      },
    );

    testWidgets(
      'Module completion toggle persists progress and AWS Final Quiz navigation works on module 7',
      (tester) async {
        _unlockAwsPrerequisites(mockApi, 'test-aws-user-123');
        final completedEight = {
          'aws-01',
          'aws-02',
          'aws-03',
          'aws-04',
          'aws-05',
          'aws-06',
          'aws-07',
          'aws-08',
        };
        mockApi.completedByPathway['aws'] = completedEight;
        ProgressService().setCompletedModulesCache(
          'test-aws-user-123',
          completedEight,
          pathway: 'aws',
        );

        final router = GoRouter(
          initialLocation: '/pathways/aws/aws-09',
          routes: [
            GoRoute(
              path: '/pathways/aws/aws-09',
              builder: (ctx, state) =>
                  const AwsModuleScreen(moduleId: 'aws-09'),
            ),
            GoRoute(
              path: '/pathways/aws/quiz',
              builder: (ctx, state) =>
                  const Scaffold(body: Text('AWS Quiz Destination Reached')),
            ),
          ],
        );

        await tester.pumpWidget(
          MediaQuery(
            data: const MediaQueryData(size: Size(390, 844)),
            child: ChangeNotifierProvider<AuthProvider>.value(
              value: authProvider,
              child: MaterialApp.router(
                theme: AppTheme.darkTheme,
                routerConfig: router,
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('09. AWS Lambda Functions'), findsWidgets);

        // Toggle completion of final module
        final completeBtn = find.text('Mark Stop as Completed');
        await tester.ensureVisible(completeBtn);
        await tester.tap(completeBtn);
        await tester.pumpAndSettle();

        expect(
          ProgressService().isModuleCompleted(
            'test-aws-user-123',
            'aws-09',
            pathway: 'aws',
          ),
          isTrue,
        );
        expect(
          ProgressService().isPathwayCompleted(
            pathway: 'aws',
            userId: 'test-aws-user-123',
          ),
          isTrue,
        );

        // Take Final Quiz navigation
        final quizBtn = find.text('Final Quiz');
        await tester.ensureVisible(quizBtn);
        await tester.tap(quizBtn);
        await tester.pumpAndSettle();

        expect(find.text('AWS Quiz Destination Reached'), findsOneWidget);
      },
    );

    testWidgets(
      'Renders AwsModuleScreen without RenderFlex overflow on compact 320x640 phones',
      (tester) async {
        _unlockAwsPrerequisites(mockApi, 'test-aws-user-123');

        await tester.pumpWidget(
          _wrapScreen(
            tester: tester,
            screenSize: const Size(320, 640),
            child: const AwsModuleScreen(moduleId: 'aws-01'),
            authProvider: authProvider,
          ),
        );
        await tester.pumpAndSettle();

        expect(find.byType(AwsAnimationPlayer), findsOneWidget);
        expect(tester.takeException(), isNull);
      },
    );
  });
}
