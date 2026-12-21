import 'package:devops_learning_app/core/api/api_exceptions.dart';
import 'package:devops_learning_app/features/dashboard/models/learning_path_track.dart';
import 'package:devops_learning_app/features/dashboard/widgets/continue_learning_card.dart';
import 'package:devops_learning_app/features/dashboard/widgets/learning_track_card.dart';
import 'package:devops_learning_app/features/pathway/data/progress_service.dart';
import 'package:devops_learning_app/features/pathway/screens/aws_pathway_screen.dart';
import 'package:devops_learning_app/features/pathway/screens/cicd_pathway_screen.dart';
import 'package:devops_learning_app/features/pathway/screens/docker_pathway_screen.dart';
import 'package:devops_learning_app/features/pathway/screens/kubernetes_pathway_screen.dart';
import 'package:devops_learning_app/features/pathway/screens/linux_pathway_screen.dart';
import 'package:devops_learning_app/features/pathway/screens/terraform_pathway_screen.dart';
import 'package:devops_learning_app/models/user_model.dart';
import 'package:devops_learning_app/providers/auth_provider.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';

import 'auth_provider_test.dart';

class _LockedKubernetesMockApiClient extends FakeApiClient {
  _LockedKubernetesMockApiClient({required super.storageService});

  bool returnServerLockedStatus = true;
  bool return403OnGet = true;
  bool return403OnToggle = true;

  @override
  Future<Map<String, dynamic>> getPathwaysStatus() async {
    return {
      'success': true,
      'pathways': {
        'kubernetes': {
          'isLocked': returnServerLockedStatus,
          'isCompleted': false,
          'completedModules': <String>[],
        },
      },
    };
  }

  @override
  Future<Map<String, dynamic>> getProgress({String pathwayId = 'git'}) async {
    if (return403OnGet) {
      throw const ApiException(
        message: 'Pathway is locked on server.',
        statusCode: 403,
      );
    }
    return {'success': true, 'completedModules': <String>[]};
  }

  @override
  Future<Map<String, dynamic>> toggleProgress({
    required String moduleId,
    String pathwayId = 'git',
  }) async {
    if (return403OnToggle) {
      throw const ApiException(
        message: 'Pathway is locked on server.',
        statusCode: 403,
      );
    }
    return {
      'success': true,
      'completedModules': [moduleId],
    };
  }
}

class MockAuthProvider extends ChangeNotifier implements AuthProvider {
  @override
  UserModel? user;

  @override
  bool get isAuthenticated => user != null;

  @override
  bool get isLoading => false;

  @override
  bool get isInitialized => true;

  @override
  String? get errorMessage => null;

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  group('Sequential Pathway Locking (Git -> Linux -> Docker -> CI/CD)', () {
    late ProgressService progressService;
    const testUserId = 'test_pathway_user';

    setUp(() {
      progressService = ProgressService();
      progressService.clearCache();
    });

    test('1. Initial state: Git unlocked, Linux locked, Docker locked, CI/CD locked', () {
      expect(
        progressService.isPathwayUnlocked(pathway: 'git', userId: testUserId),
        isTrue,
        reason: 'Git must be unlocked by default',
      );
      expect(
        progressService.isPathwayUnlocked(pathway: 'linux', userId: testUserId),
        isFalse,
        reason: 'Linux must be locked by default',
      );
      expect(
        progressService.isPathwayUnlocked(
          pathway: 'docker',
          userId: testUserId,
        ),
        isFalse,
        reason: 'Docker must be locked by default',
      );
      expect(
        progressService.isPathwayUnlocked(pathway: 'cicd', userId: testUserId),
        isFalse,
        reason: 'CI/CD must be locked by default',
      );
      expect(
        progressService.isPathwayUnlocked(pathway: 'aws', userId: testUserId),
        isFalse,
        reason: 'AWS must be locked by default',
      );
      expect(
        progressService.getPathwayLockReason(
          pathway: 'linux',
          userId: testUserId,
        ),
        contains('Complete all Git modules'),
      );
      expect(
        progressService.getPathwayLockReason(
          pathway: 'docker',
          userId: testUserId,
        ),
        contains('Complete all Git modules first'),
      );
      expect(
        progressService.getPathwayLockReason(
          pathway: 'cicd',
          userId: testUserId,
        ),
        contains('Complete all Git modules first'),
      );
    });

    test('2. Partial Git completion (6 of 7) keeps Linux, Docker, and CI/CD locked', () {
      progressService.setCompletedModulesCache(testUserId, {
        'git-01',
        'git-02',
        'git-03',
        'git-04',
        'git-05',
        'git-06',
      }, pathway: 'git');

      expect(
        progressService.isPathwayCompleted(pathway: 'git', userId: testUserId),
        isFalse,
      );
      expect(
        progressService.isPathwayUnlocked(pathway: 'linux', userId: testUserId),
        isFalse,
        reason:
            'Linux must remain locked with only 6 of 7 Git modules completed',
      );
      expect(
        progressService.isPathwayUnlocked(
          pathway: 'docker',
          userId: testUserId,
        ),
        isFalse,
        reason: 'Docker must remain locked',
      );
      expect(
        progressService.isPathwayUnlocked(pathway: 'cicd', userId: testUserId),
        isFalse,
        reason: 'CI/CD must remain locked',
      );
    });

    test('3. Full Git completion unlocks Linux, but Docker and CI/CD remain locked', () {
      progressService.setCompletedModulesCache(testUserId, {
        'git-01',
        'git-02',
        'git-03',
        'git-04',
        'git-05',
        'git-06',
        'git-07',
      }, pathway: 'git');

      expect(
        progressService.isPathwayCompleted(pathway: 'git', userId: testUserId),
        isTrue,
      );
      expect(
        progressService.isPathwayUnlocked(pathway: 'linux', userId: testUserId),
        isTrue,
        reason: 'Linux must unlock when all 7 Git modules are completed',
      );
      expect(
        progressService.isPathwayUnlocked(
          pathway: 'docker',
          userId: testUserId,
        ),
        isFalse,
        reason: 'Docker must remain locked until Linux is also completed',
      );
      expect(
        progressService.getPathwayLockReason(
          pathway: 'docker',
          userId: testUserId,
        ),
        contains('Complete the Linux module to unlock the Docker module'),
      );
      expect(
        progressService.isPathwayUnlocked(pathway: 'cicd', userId: testUserId),
        isFalse,
        reason: 'CI/CD must remain locked',
      );
    });

    test('4. Full Linux completion (with Git complete) unlocks Docker, CI/CD remains locked', () {
      progressService.setCompletedModulesCache(testUserId, {
        'git-01',
        'git-02',
        'git-03',
        'git-04',
        'git-05',
        'git-06',
        'git-07',
      }, pathway: 'git');
      progressService.setCompletedModulesCache(testUserId, {
        'linux-01',
        'linux-02',
        'linux-03',
        'linux-04',
        'linux-05',
        'linux-06',
      }, pathway: 'linux');

      expect(
        progressService.isPathwayCompleted(
          pathway: 'linux',
          userId: testUserId,
        ),
        isTrue,
      );
      expect(
        progressService.isPathwayUnlocked(
          pathway: 'docker',
          userId: testUserId,
        ),
        isTrue,
        reason: 'Docker must unlock when all Linux modules are completed',
      );
      expect(
        progressService.getPathwayLockReason(
          pathway: 'docker',
          userId: testUserId,
        ),
        isNull,
      );
      expect(
        progressService.isPathwayUnlocked(pathway: 'cicd', userId: testUserId),
        isFalse,
        reason: 'CI/CD must remain locked until Docker is also completed',
      );
      expect(
        progressService.getPathwayLockReason(
          pathway: 'cicd',
          userId: testUserId,
        ),
        contains('Complete all 7 Docker modules to unlock the CI/CD pathway'),
      );
    });

    test(
      '5. Full Docker completion (with Git and Linux complete) unlocks CI/CD',
      () {
        progressService.setCompletedModulesCache(testUserId, {
          'git-01',
          'git-02',
          'git-03',
          'git-04',
          'git-05',
          'git-06',
          'git-07',
        }, pathway: 'git');
        progressService.setCompletedModulesCache(testUserId, {
          'linux-01',
          'linux-02',
          'linux-03',
          'linux-04',
          'linux-05',
          'linux-06',
        }, pathway: 'linux');
        progressService.setCompletedModulesCache(testUserId, {
          'docker-01',
          'docker-02',
          'docker-03',
          'docker-04',
          'docker-05',
          'docker-06',
          'docker-07',
        }, pathway: 'docker');

        expect(
          progressService.isPathwayCompleted(
            pathway: 'docker',
            userId: testUserId,
          ),
          isTrue,
        );
        expect(
          progressService.isPathwayUnlocked(
            pathway: 'cicd',
            userId: testUserId,
          ),
          isTrue,
          reason: 'CI/CD must unlock when all Docker modules are completed',
        );
        expect(
          progressService.getPathwayLockReason(
            pathway: 'cicd',
            userId: testUserId,
          ),
          isNull,
        );
      },
    );

    test('6. Cascading relocking when user uncompletes Git module preserves historical progress', () {
      // Setup fully completed Git, Linux, and Docker
      progressService.setCompletedModulesCache(testUserId, {
        'git-01',
        'git-02',
        'git-03',
        'git-04',
        'git-05',
        'git-06',
        'git-07',
      }, pathway: 'git');
      progressService.setCompletedModulesCache(testUserId, {
        'linux-01',
        'linux-02',
        'linux-03',
        'linux-04',
        'linux-05',
        'linux-06',
      }, pathway: 'linux');
      final dockerModules = {
        'docker-01',
        'docker-02',
        'docker-03',
        'docker-04',
        'docker-05',
        'docker-06',
        'docker-07',
      };
      progressService.setCompletedModulesCache(
        testUserId,
        dockerModules,
        pathway: 'docker',
      );

      expect(
        progressService.isPathwayUnlocked(pathway: 'linux', userId: testUserId),
        isTrue,
      );
      expect(
        progressService.isPathwayUnlocked(
          pathway: 'docker',
          userId: testUserId,
        ),
        isTrue,
      );
      expect(
        progressService.isPathwayUnlocked(pathway: 'cicd', userId: testUserId),
        isTrue,
      );

      // User uncompletes git-07
      progressService.setCompletedModulesCache(testUserId, {
        'git-01',
        'git-02',
        'git-03',
        'git-04',
        'git-05',
        'git-06',
      }, pathway: 'git');

      // Linux, Docker, and CI/CD must immediately relock!
      expect(
        progressService.isPathwayUnlocked(pathway: 'linux', userId: testUserId),
        isFalse,
        reason: 'Linux must immediately relock when Git is no longer complete',
      );
      expect(
        progressService.isPathwayUnlocked(
          pathway: 'docker',
          userId: testUserId,
        ),
        isFalse,
        reason: 'Docker must immediately relock when Git is no longer complete',
      );
      expect(
        progressService.isPathwayUnlocked(pathway: 'cicd', userId: testUserId),
        isFalse,
        reason: 'CI/CD must immediately relock when Git is no longer complete',
      );

      // Crucial: Historical progress in Docker and Linux must NOT be deleted!
      final preservedLinux = progressService.getCompletedModulesSync(
        testUserId,
        pathway: 'linux',
      );
      expect(
        preservedLinux.length,
        equals(6),
        reason: 'Historical Linux completion records must be preserved',
      );
      final preservedDocker = progressService.getCompletedModulesSync(
        testUserId,
        pathway: 'docker',
      );
      expect(
        preservedDocker.length,
        equals(7),
        reason: 'Historical Docker completion records must be preserved',
      );

      // Re-completing git-07 restores Linux, Docker, and CI/CD access immediately
      progressService.setCompletedModulesCache(testUserId, {
        'git-01',
        'git-02',
        'git-03',
        'git-04',
        'git-05',
        'git-06',
        'git-07',
      }, pathway: 'git');
      expect(
        progressService.isPathwayUnlocked(pathway: 'linux', userId: testUserId),
        isTrue,
        reason: 'Linux unlocks again when Git is re-completed',
      );
      expect(
        progressService.isPathwayUnlocked(
          pathway: 'docker',
          userId: testUserId,
        ),
        isTrue,
        reason: 'Docker unlocks again because preserved Linux modules make Linux complete',
      );
      expect(
        progressService.isPathwayUnlocked(pathway: 'cicd', userId: testUserId),
        isTrue,
        reason: 'CI/CD unlocks again because preserved Docker modules make Docker complete',
      );
    });

    test('7. Attempting to toggle module in locked pathway returns false and does not complete', () async {
      // User has no Git progress
      final result = await progressService.toggleModuleCompletion(
        testUserId,
        'docker-01',
        pathway: 'docker',
      );

      expect(
        result,
        isFalse,
        reason: 'Must not allow toggling module in locked Docker pathway',
      );
      final completed = progressService.getCompletedModulesSync(
        testUserId,
        pathway: 'docker',
      );
      expect(completed.contains('docker-01'), isFalse);
    });

    testWidgets(
      '8. LearningTrackCard displays locked badge and hint when locked',
      (tester) async {
        bool tapped = false;
        const track = LearningPathTrack(
          id: 'docker',
          title: 'Docker & Container Engineering',
          level: 'Intermediate',
          modules: '7 Modules · Interactive Pathway',
          description: 'Container isolation and Dockerfile engineering.',
          hasPathway: true,
        );

        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: LearningTrackCard(
                track: track,
                isActive: false,
                isLocked: true,
                lockReason:
                    'Complete the Linux module to unlock the Docker module.',
                onSelect: () => tapped = true,
              ),
            ),
          ),
        );

        expect(find.text('Locked'), findsWidgets);
        expect(find.byIcon(Icons.lock_outline), findsWidgets);
        expect(
          find.text('Complete the Linux module to unlock the Docker module.'),
          findsOneWidget,
        );

        await tester.tap(find.text('Locked').last);
        expect(tapped, isTrue);
      },
    );

    testWidgets('9. ContinueLearningCard displays locked badge when locked', (
      tester,
    ) async {
      const track = LearningPathTrack(
        id: 'cicd',
        title: 'CI/CD & GitOps Delivery',
        level: 'Advanced',
        modules: '7 Modules · Interactive Pathway',
        description: 'Automated testing and continuous deployment.',
        hasPathway: true,
      );

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: ContinueLearningCard(
              track: track,
              isLocked: true,
              lockReason:
                  'Complete all 7 Docker modules to unlock the CI/CD pathway.',
              onContinue: () {},
            ),
          ),
        ),
      );

      expect(find.text('Locked'), findsWidgets);
      expect(find.byIcon(Icons.lock_outline), findsWidgets);
      expect(
        find.text('Complete all 7 Docker modules to unlock the CI/CD pathway.'),
        findsOneWidget,
      );
    });

    testWidgets(
      '10. DockerPathwayScreen renders locked state when Docker is locked',
      (tester) async {
        final mockAuth = MockAuthProvider();

        await tester.pumpWidget(
          ChangeNotifierProvider<AuthProvider>.value(
            value: mockAuth,
            child: const MaterialApp(home: DockerPathwayScreen()),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('Pathway Locked'), findsOneWidget);
        expect(find.text('Docker & Containerization'), findsOneWidget);
        expect(find.text('Go to Git Pathway'), findsOneWidget);
        expect(find.text('Back to Dashboard'), findsOneWidget);
      },
    );

    testWidgets(
      '11. LinuxPathwayScreen renders locked state when Linux is locked',
      (tester) async {
        final mockAuth = MockAuthProvider();

        await tester.pumpWidget(
          ChangeNotifierProvider<AuthProvider>.value(
            value: mockAuth,
            child: const MaterialApp(home: LinuxPathwayScreen()),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('Pathway Locked'), findsOneWidget);
        expect(find.text('Linux Essentials'), findsOneWidget);
        expect(find.text('Go to Git Pathway'), findsOneWidget);
        expect(find.text('Back to Dashboard'), findsOneWidget);
      },
    );

    testWidgets(
      '12. CicdPathwayScreen renders locked state when CI/CD is locked',
      (tester) async {
        final mockAuth = MockAuthProvider();

        await tester.pumpWidget(
          ChangeNotifierProvider<AuthProvider>.value(
            value: mockAuth,
            child: const MaterialApp(home: CicdPathwayScreen()),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('Pathway Locked'), findsOneWidget);
        expect(find.text('CI/CD & GitOps Delivery'), findsOneWidget);
        expect(find.text('Go to Git Pathway'), findsOneWidget);
        expect(find.text('Back to Dashboard'), findsOneWidget);
      },
    );

    test('13. Docker completion unlocks Kubernetes & CI/CD immediately without AWS; AWS unlocks after CI/CD; Terraform requires AWS and Kubernetes', () {
      expect(
        progressService.isPathwayUnlocked(
          pathway: 'kubernetes',
          userId: testUserId,
        ),
        isFalse,
        reason: 'Kubernetes must be locked before Docker completion',
      );
      expect(
        progressService.getPathwayLockReason(
          pathway: 'kubernetes',
          userId: testUserId,
        ),
        contains('Complete all Git modules first'),
      );

      progressService.setCompletedModulesCache(testUserId, {
        'git-01',
        'git-02',
        'git-03',
        'git-04',
        'git-05',
        'git-06',
        'git-07',
      }, pathway: 'git');
      progressService.setCompletedModulesCache(testUserId, {
        'linux-01',
        'linux-02',
        'linux-03',
        'linux-04',
        'linux-05',
        'linux-06',
      }, pathway: 'linux');
      progressService.setCompletedModulesCache(testUserId, {
        'docker-01',
        'docker-02',
        'docker-03',
        'docker-04',
        'docker-05',
        'docker-06',
        'docker-07',
      }, pathway: 'docker');

      expect(
        progressService.isPathwayUnlocked(
          pathway: 'kubernetes',
          userId: testUserId,
        ),
        isTrue,
        reason: 'Kubernetes MUST unlock immediately after Docker without CI/CD or AWS',
      );
      expect(
        progressService.getPathwayLockReason(
          pathway: 'kubernetes',
          userId: testUserId,
        ),
        isNull,
      );
      expect(
        progressService.isPathwayUnlocked(pathway: 'cicd', userId: testUserId),
        isTrue,
      );
      expect(
        progressService.isPathwayUnlocked(pathway: 'aws', userId: testUserId),
        isFalse,
      );
      expect(
        progressService.isPathwayUnlocked(
          pathway: 'terraform',
          userId: testUserId,
        ),
        isFalse,
      );

      // Completing Kubernetes without AWS still keeps Terraform locked
      progressService.setCompletedModulesCache(
        testUserId,
        ProgressService.pathwayModules['kubernetes']!.toSet(),
        pathway: 'kubernetes',
      );
      expect(
        progressService.isPathwayCompleted(
          pathway: 'kubernetes',
          userId: testUserId,
        ),
        isTrue,
      );
      expect(
        progressService.isPathwayUnlocked(
          pathway: 'terraform',
          userId: testUserId,
        ),
        isFalse,
      );

      // Completing CI/CD unlocks AWS (AWS remains after CI/CD)
      progressService.setCompletedModulesCache(
        testUserId,
        ProgressService.pathwayModules['cicd']!.toSet(),
        pathway: 'cicd',
      );
      expect(
        progressService.isPathwayUnlocked(pathway: 'aws', userId: testUserId),
        isTrue,
      );
      expect(
        progressService.getPathwayLockReason(
          pathway: 'aws',
          userId: testUserId,
        ),
        isNull,
      );
      expect(
        progressService.isPathwayUnlocked(
          pathway: 'terraform',
          userId: testUserId,
        ),
        isFalse,
      );

      // Completing AWS unlocks Terraform
      progressService.setCompletedModulesCache(
        testUserId,
        ProgressService.pathwayModules['aws']!.toSet(),
        pathway: 'aws',
      );
      expect(
        progressService.isPathwayCompleted(pathway: 'aws', userId: testUserId),
        isTrue,
      );
      expect(
        progressService.isPathwayUnlocked(
          pathway: 'terraform',
          userId: testUserId,
        ),
        isTrue,
      );
    });

    testWidgets(
      '14. AwsPathwayScreen renders locked state when AWS is locked',
      (tester) async {
        final mockAuth = MockAuthProvider();

        await tester.pumpWidget(
          ChangeNotifierProvider<AuthProvider>.value(
            value: mockAuth,
            child: const MaterialApp(home: AwsPathwayScreen()),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('Pathway Locked'), findsOneWidget);
        expect(find.text('AWS Essentials for Docker Pathway'), findsOneWidget);
        expect(find.text('Go to Git Pathway'), findsOneWidget);
        expect(find.text('Back to Dashboard'), findsOneWidget);
      },
    );

    testWidgets(
      '15. KubernetesPathwayScreen unlocks immediately after Docker without AWS',
      (tester) async {
        progressService.setCompletedModulesCache(
          testUserId,
          ProgressService.pathwayModules['git']!.toSet(),
          pathway: 'git',
        );
        progressService.setCompletedModulesCache(
          testUserId,
          ProgressService.pathwayModules['linux']!.toSet(),
          pathway: 'linux',
        );
        progressService.setCompletedModulesCache(
          testUserId,
          ProgressService.pathwayModules['docker']!.toSet(),
          pathway: 'docker',
        );

        final mockAuth = MockAuthProvider();
        mockAuth.user = const UserModel(
          id: testUserId,
          name: 'Test User',
          email: 'test@example.com',
        );

        await tester.pumpWidget(
          ChangeNotifierProvider<AuthProvider>.value(
            value: mockAuth,
            child: const MaterialApp(home: KubernetesPathwayScreen()),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('Pathway Locked'), findsNothing);
        expect(find.text('Kubernetes Pathway'), findsOneWidget);
      },
    );

    test('16. Backend lock responses (isLocked / HTTP 403) preserve pending local progress mutations', () async {
      final storage = MockSecureStorageService();
      await storage.saveToken('jwt-test-token');
      final lockApi = _LockedKubernetesMockApiClient(storageService: storage);
      progressService.init(apiClient: lockApi, storageService: storage);

      // Unlock locally via completed Git, Linux, Docker
      progressService.setCompletedModulesCache(
        testUserId,
        ProgressService.pathwayModules['git']!.toSet(),
        pathway: 'git',
      );
      progressService.setCompletedModulesCache(
        testUserId,
        ProgressService.pathwayModules['linux']!.toSet(),
        pathway: 'linux',
      );
      progressService.setCompletedModulesCache(
        testUserId,
        ProgressService.pathwayModules['docker']!.toSet(),
        pathway: 'docker',
      );

      // Toggle kubernetes-01 when backend rejects with 403
      final result = await progressService.toggleModuleCompletion(
        testUserId,
        'kubernetes-01',
        pathway: 'kubernetes',
      );
      expect(result, isTrue);
      expect(
        progressService.getPendingChanges(
          testUserId,
          pathway: 'kubernetes',
        )['kubernetes-01'],
        isTrue,
      );

      // Status sync reporting isLocked: true must NOT wipe pending local mutation
      await progressService.fetchAllPathwaysStatus(testUserId);
      expect(
        progressService.getPendingChanges(
          testUserId,
          pathway: 'kubernetes',
        )['kubernetes-01'],
        isTrue,
      );

      // GET returning HTTP 403 must NOT wipe pending local mutation
      final fetched = await progressService.fetchUserProgress(
        testUserId,
        pathway: 'kubernetes',
      );
      expect(fetched.contains('kubernetes-01'), isTrue);
      expect(
        progressService.getPendingChanges(
          testUserId,
          pathway: 'kubernetes',
        )['kubernetes-01'],
        isTrue,
      );
    });

    test('17. Docker, Kubernetes, and Terraform locked fallback & dynamic prerequisite messages are accurate', () {
      // Docker fallback references 6 Linux modules, while preserving dynamic lockReason
      expect(
        DockerPathwayScreen.resolveLockMessage(null),
        'Complete all 6 Linux modules to unlock the Docker pathway.',
      );
      expect(
        DockerPathwayScreen.resolveLockMessage(
          'Docker pathway is locked. Complete all Git modules first.',
        ),
        'Docker pathway is locked. Complete all Git modules first.',
      );

      // Kubernetes fallback references 7 Docker modules, while preserving dynamic lockReason
      expect(
        KubernetesPathwayScreen.resolveLockMessage(null),
        'Complete all 7 Docker modules to unlock the Kubernetes pathway.',
      );
      expect(
        KubernetesPathwayScreen.resolveLockMessage(
          'Kubernetes pathway is locked. Complete all Linux lessons first.',
        ),
        'Kubernetes pathway is locked. Complete all Linux lessons first.',
      );

      // Terraform handles earlier dynamic lockReason, both AWS & Kubernetes missing, and single missing prerequisite
      expect(
        TerraformPathwayScreen.resolveLockMessage(
          lockReason:
              'Terraform pathway is locked. Complete all Git modules first.',
          isGitDone: false,
        ),
        'Terraform pathway is locked. Complete all Git modules first.',
      );
      expect(
        TerraformPathwayScreen.resolveLockMessage(
          lockReason: 'Complete all 7 Kubernetes modules first.',
          isGitDone: true,
          isLinuxDone: true,
          isDockerDone: true,
          isCicdDone: true,
          isAwsDone: false,
          isKubernetesDone: false,
        ),
        'Complete all 9 AWS modules and all 7 Kubernetes modules to unlock the Terraform pathway.',
      );
      expect(
        TerraformPathwayScreen.resolveLockMessage(
          lockReason:
              'Complete all 9 AWS modules to unlock the Terraform pathway.',
          isGitDone: true,
          isLinuxDone: true,
          isDockerDone: true,
          isCicdDone: true,
          isAwsDone: false,
          isKubernetesDone: true,
        ),
        'Complete all 9 AWS modules to unlock the Terraform pathway.',
      );
      expect(
        TerraformPathwayScreen.resolveLockMessage(
          lockReason: 'Complete all 7 Kubernetes modules first.',
          isGitDone: true,
          isLinuxDone: true,
          isDockerDone: true,
          isCicdDone: true,
          isAwsDone: true,
          isKubernetesDone: false,
        ),
        'Complete all 7 Kubernetes modules to unlock the Terraform pathway.',
      );
    });

    testWidgets(
      '18. Locked TerraformPathwayScreen renders dual-prerequisite message when both AWS and Kubernetes are incomplete',
      (tester) async {
        final mockAuth = MockAuthProvider()
          ..user = const UserModel(
            id: testUserId,
            name: 'Tester',
            email: 'tester@example.com',
          );
        for (final p in ['git', 'linux', 'docker', 'cicd']) {
          progressService.setCompletedModulesCache(
            testUserId,
            ProgressService.pathwayModules[p]!.toSet(),
            pathway: p,
          );
        }

        await tester.pumpWidget(
          ChangeNotifierProvider<AuthProvider>.value(
            value: mockAuth,
            child: const MaterialApp(home: TerraformPathwayScreen()),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('Pathway Locked'), findsOneWidget);
        expect(
          find.text(
            'Complete all 9 AWS modules and all 7 Kubernetes modules to unlock the Terraform pathway.',
          ),
          findsOneWidget,
        );
      },
    );

    test(
      '17. Docker, Kubernetes, and Terraform locked fallback & dynamic prerequisite messages are accurate',
      () {
        // Docker fallback references 6 Linux modules, while preserving dynamic lockReason
        expect(
          DockerPathwayScreen.resolveLockMessage(null),
          'Complete all 6 Linux modules to unlock the Docker pathway.',
        );
        expect(
          DockerPathwayScreen.resolveLockMessage(
            'Docker pathway is locked. Complete all Git modules first.',
          ),
          'Docker pathway is locked. Complete all Git modules first.',
        );

        // Kubernetes fallback references 7 Docker modules, while preserving dynamic lockReason
        expect(
          KubernetesPathwayScreen.resolveLockMessage(null),
          'Complete all 7 Docker modules to unlock the Kubernetes pathway.',
        );
        expect(
          KubernetesPathwayScreen.resolveLockMessage(
            'Kubernetes pathway is locked. Complete all Linux lessons first.',
          ),
          'Kubernetes pathway is locked. Complete all Linux lessons first.',
        );

        // Terraform handles earlier dynamic lockReason, both AWS & Kubernetes missing, and single missing prerequisite
        expect(
          TerraformPathwayScreen.resolveLockMessage(
            lockReason:
                'Terraform pathway is locked. Complete all Git modules first.',
            isGitDone: false,
          ),
          'Terraform pathway is locked. Complete all Git modules first.',
        );
        expect(
          TerraformPathwayScreen.resolveLockMessage(
            lockReason: 'Complete all 7 Kubernetes modules first.',
            isGitDone: true,
            isLinuxDone: true,
            isDockerDone: true,
            isCicdDone: true,
            isAwsDone: false,
            isKubernetesDone: false,
          ),
          'Complete all 9 AWS modules and all 7 Kubernetes modules to unlock the Terraform pathway.',
        );
        expect(
          TerraformPathwayScreen.resolveLockMessage(
            lockReason:
                'Complete all 9 AWS modules to unlock the Terraform pathway.',
            isGitDone: true,
            isLinuxDone: true,
            isDockerDone: true,
            isCicdDone: true,
            isAwsDone: false,
            isKubernetesDone: true,
          ),
          'Complete all 9 AWS modules to unlock the Terraform pathway.',
        );
        expect(
          TerraformPathwayScreen.resolveLockMessage(
            lockReason: 'Complete all 7 Kubernetes modules first.',
            isGitDone: true,
            isLinuxDone: true,
            isDockerDone: true,
            isCicdDone: true,
            isAwsDone: true,
            isKubernetesDone: false,
          ),
          'Complete all 7 Kubernetes modules to unlock the Terraform pathway.',
        );
      },
    );

    testWidgets(
      '18. Locked TerraformPathwayScreen renders dual-prerequisite message when both AWS and Kubernetes are incomplete',
      (tester) async {
        final mockAuth = MockAuthProvider()
          ..user = const UserModel(
            id: testUserId,
            name: 'Tester',
            email: 'tester@example.com',
          );
        for (final p in ['git', 'linux', 'docker', 'cicd']) {
          progressService.setCompletedModulesCache(
            testUserId,
            ProgressService.pathwayModules[p]!.toSet(),
            pathway: p,
          );
        }

        await tester.pumpWidget(
          ChangeNotifierProvider<AuthProvider>.value(
            value: mockAuth,
            child: const MaterialApp(home: TerraformPathwayScreen()),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('Pathway Locked'), findsOneWidget);
        expect(
          find.text(
            'Complete all 9 AWS modules and all 7 Kubernetes modules to unlock the Terraform pathway.',
          ),
          findsOneWidget,
        );
      },
    );
  });
}
