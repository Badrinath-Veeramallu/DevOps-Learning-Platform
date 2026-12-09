import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';

import 'package:devops_learning_app/core/theme/app_theme.dart';
import 'package:devops_learning_app/features/animations/services/animation_loader.dart';
import 'package:devops_learning_app/features/animations/services/step_engine.dart';
import 'package:devops_learning_app/features/animations/widgets/actor_widget.dart';
import 'package:devops_learning_app/features/animations/widgets/animation_controls.dart';
import 'package:devops_learning_app/features/animations/widgets/k8s_animation_player.dart';
import 'package:devops_learning_app/features/animations/widgets/stage_canvas.dart';
import 'package:devops_learning_app/features/animations/widgets/step_animation_player.dart';
import 'package:devops_learning_app/features/animations/widgets/terminal_view.dart';
import 'package:devops_learning_app/features/module/screens/kubernetes_module_screen.dart';
import 'package:devops_learning_app/features/module/widgets/learning_content_renderer.dart';
import 'package:devops_learning_app/features/pathway/data/progress_service.dart';
import 'package:devops_learning_app/models/animation_model.dart';
import 'package:devops_learning_app/models/curriculum_model.dart';
import 'package:devops_learning_app/models/user_model.dart';
import 'package:devops_learning_app/providers/auth_provider.dart';

import 'auth_provider_test.dart';

Widget _wrapWidget({
  required Widget child,
  WidgetTester? tester,
  Size screenSize = const Size(390, 844),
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
    child: MaterialApp(
      theme: AppTheme.darkTheme,
      home: Scaffold(body: SingleChildScrollView(child: child)),
    ),
  );
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late List<AnimationModule> k8sDesktopModules;
  late List<AnimationModule> k8sMobileModules;
  late List<SubtopicAnimation> desktopSubtopics;
  late List<SubtopicAnimation> mobileSubtopics;
  late List<CurriculumModule> k8sCurriculum;

  setUpAll(() {
    final desktopJson = File('assets/data/kubernetes_animations.json')
        .readAsStringSync();
    final Map<String, dynamic> decodedDesktop =
        json.decode(desktopJson) as Map<String, dynamic>;
    final rawDesktop = decodedDesktop['modules'] as List? ?? [];
    k8sDesktopModules = rawDesktop
        .map((m) => AnimationModule.fromJson(m as Map<String, dynamic>))
        .toList();
    desktopSubtopics = k8sDesktopModules.expand((m) => m.subtopics).toList();

    final mobileJson = File('assets/data/kubernetes_animations.mobile.json')
        .readAsStringSync();
    final Map<String, dynamic> decodedMobile =
        json.decode(mobileJson) as Map<String, dynamic>;
    final rawMobile = decodedMobile['modules'] as List? ?? [];
    k8sMobileModules = rawMobile
        .map((m) => AnimationModule.fromJson(m as Map<String, dynamic>))
        .toList();
    mobileSubtopics = k8sMobileModules.expand((m) => m.subtopics).toList();

    final currJson = File('assets/data/kubernetes_curriculum.json')
        .readAsStringSync();
    final List<dynamic> decodedCurr = json.decode(currJson) as List<dynamic>;
    k8sCurriculum = decodedCurr
        .map((c) => CurriculumModule.fromJson(c as Map<String, dynamic>))
        .toList();
  });

  setUp(() {
    AnimationLoader.clearCache(pathway: 'kubernetes');
    AnimationLoader.setCachedModules(
      k8sDesktopModules,
      pathway: 'kubernetes',
      isMobile: false,
    );
    AnimationLoader.setCachedModules(
      k8sMobileModules,
      pathway: 'kubernetes',
      isMobile: true,
    );
  });

  tearDown(() {
    AnimationLoader.clearCache(pathway: 'kubernetes');
  });

  group('Kubernetes Animation Data Package Integrity', () {
    test('1. Mobile and desktop packages contain 7 modules, 38 subtopics, 139 steps', () {
      expect(k8sMobileModules.length, 7);
      expect(k8sDesktopModules.length, 7);
      expect(mobileSubtopics.length, 38);
      expect(desktopSubtopics.length, 38);

      int mobileStepCount = 0;
      int desktopStepCount = 0;
      for (final sub in mobileSubtopics) {
        expect(sub.id, isNotEmpty);
        expect(sub.title, isNotEmpty);
        expect(sub.steps, isNotEmpty);
        expect(sub.stageWidth, 360);
        expect(sub.stageHeight, greaterThanOrEqualTo(300));
        mobileStepCount += sub.steps.length;
      }
      for (final sub in desktopSubtopics) {
        expect(sub.stageWidth, 1000);
        expect(sub.stageHeight, 400);
        desktopStepCount += sub.steps.length;
      }
      expect(mobileStepCount, 139);
      expect(desktopStepCount, 139);
    });

    test('2. StepEngine.buildFrames compiles all 38 subtopics and 139 steps accurately', () {
      for (final sub in mobileSubtopics) {
        final frames = StepEngine.buildFrames(sub.steps);
        expect(frames.length, sub.steps.length);
        for (final frame in frames) {
          expect(frame.actors, isNotNull);
          expect(frame.edges, isNotNull);
          expect(frame.term, isNotNull);
        }
      }
      for (final sub in desktopSubtopics) {
        final frames = StepEngine.buildFrames(sub.steps);
        expect(frames.length, sub.steps.length);
      }
    });

    test('3. All 37 curriculum sections plus split practical project 07.6 resolve across all 38 subtopics', () {
      final resolvedIds = <String>{};
      int sectionCount = 0;
      for (final mod in k8sCurriculum) {
        for (final sec in mod.sections) {
          final expectedKey = sec.animationId ?? '${mod.number}.${sec.number}';
          final mobileMatch = AnimationLoader.findAnimation(
            expectedKey,
            pathway: 'kubernetes',
            isMobile: true,
          );
          expect(
            mobileMatch,
            isNotNull,
            reason:
                'Missing mobile Kubernetes animation for $expectedKey (${sec.title})',
          );
          expect(mobileMatch!.stageWidth, 360);

          final desktopMatch = AnimationLoader.findAnimation(
            expectedKey,
            pathway: 'kubernetes',
            isMobile: false,
          );
          expect(
            desktopMatch,
            isNotNull,
            reason:
                'Missing desktop Kubernetes animation for $expectedKey (${sec.title})',
          );
          expect(desktopMatch!.stageWidth, 1000);

          resolvedIds.add(mobileMatch.id);
          sectionCount++;
        }
      }

      // Module 07 Section 5 covers steps 1-5 (07.5) and steps 6-8 (07.6)
      final projPart2Mobile = AnimationLoader.findAnimation(
        '07.6',
        pathway: 'kubernetes',
        isMobile: true,
      );
      final projPart2Desktop = AnimationLoader.findAnimation(
        '07.6',
        pathway: 'kubernetes',
        isMobile: false,
      );
      expect(projPart2Mobile, isNotNull);
      expect(projPart2Desktop, isNotNull);
      resolvedIds.add(projPart2Mobile!.id);

      expect(sectionCount, 37);
      expect(resolvedIds.length, 38);
    });

    test('4. AnimationLoader loads real bundled Kubernetes JSON assets from rootBundle', () async {
      AnimationLoader.clearCache(pathway: 'kubernetes');
      expect(
        AnimationLoader.cachedModules(pathway: 'kubernetes', isMobile: true),
        isNull,
      );

      final loadedMobile = await AnimationLoader.loadAnimations(
        pathway: 'kubernetes',
        isMobile: true,
      );
      expect(loadedMobile.length, 7);
      final firstMobile = AnimationLoader.findAnimation(
        '01.1',
        pathway: 'kubernetes',
        isMobile: true,
      );
      expect(firstMobile, isNotNull);
      expect(firstMobile!.stageWidth, 360);

      final loadedDesktop = await AnimationLoader.loadAnimations(
        pathway: 'kubernetes',
        isMobile: false,
      );
      expect(loadedDesktop.length, 7);
      final firstDesktop = AnimationLoader.findAnimation(
        '01.1',
        pathway: 'kubernetes',
        isMobile: false,
      );
      expect(firstDesktop, isNotNull);
      expect(firstDesktop!.stageWidth, 1000);
    });
  });

  group('K8sAnimationPlayer Interactive Behavior, Controls & Portrait Responsiveness', () {
    testWidgets(
      '5. K8sAnimationPlayer navigates first, middle, and final steps with captions and actors (01.4)',
      (tester) async {
        const keyId = '01.4';
        final anim = AnimationLoader.findAnimation(
          keyId,
          pathway: 'kubernetes',
          isMobile: true,
        )!;

        await tester.pumpWidget(
          _wrapWidget(
            tester: tester,
            screenSize: const Size(390, 844),
            child: const K8sAnimationPlayer(animationId: keyId),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.byType(StepAnimationPlayer), findsOneWidget);
        expect(find.byType(StageCanvas), findsOneWidget);
        expect(find.byType(ActorWidget), findsWidgets);
        expect(find.byType(AnimationControls), findsOneWidget);

        expect(find.text('Step 1 / ${anim.steps.length}'), findsOneWidget);
        if (anim.steps.first.say != null) {
          expect(find.text(anim.steps.first.say!), findsOneWidget);
        }

        for (int idx = 1; idx < anim.steps.length; idx++) {
          final nextBtn = find.text('›');
          await tester.ensureVisible(nextBtn);
          await tester.tap(nextBtn);
          await tester.pumpAndSettle();
          expect(
            find.text('Step ${idx + 1} / ${anim.steps.length}'),
            findsOneWidget,
          );
          if (anim.steps[idx].say != null) {
            expect(find.text(anim.steps[idx].say!), findsOneWidget);
          }
        }

        expect(find.text('↻ Replay'), findsOneWidget);

        final restartBtn = find.text('↺');
        await tester.ensureVisible(restartBtn);
        await tester.tap(restartBtn);
        await tester.pumpAndSettle();
        expect(find.text('Step 1 / ${anim.steps.length}'), findsOneWidget);
        expect(find.text('▶ Play'), findsOneWidget);
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets(
      '6. Play, Pause, Replay, and auto-progression with terminal commands & output (01.6)',
      (tester) async {
        const keyId = '01.6';
        bool finishedCalled = false;

        await tester.pumpWidget(
          _wrapWidget(
            tester: tester,
            screenSize: const Size(390, 844),
            child: StepAnimationPlayer(
              animation: AnimationLoader.findAnimation(
                keyId,
                pathway: 'kubernetes',
                isMobile: true,
              )!,
              stepMs: 250,
              onFinish: () => finishedCalled = true,
            ),
          ),
        );
        await tester.pumpAndSettle();

        final playBtn = find.text('▶ Play');
        await tester.ensureVisible(playBtn);
        await tester.tap(playBtn);
        await tester.pump();
        expect(find.text('❚❚ Pause'), findsOneWidget);

        final pauseBtn = find.text('❚❚ Pause');
        await tester.ensureVisible(pauseBtn);
        await tester.tap(pauseBtn);
        await tester.pump();
        expect(find.text('▶ Play'), findsOneWidget);

        final nextBtn = find.text('›');
        await tester.ensureVisible(nextBtn);
        await tester.tap(nextBtn);
        await tester.pumpAndSettle();
        expect(find.byType(TerminalView), findsOneWidget);
        expect(
          find.textContaining('kubectl get pods', findRichText: true),
          findsWidgets,
        );

        final totalSteps = AnimationLoader.findAnimation(
          keyId,
          pathway: 'kubernetes',
          isMobile: true,
        )!.steps.length;
        for (int step = 2; step < totalSteps; step++) {
          final stepNext = find.text('›');
          await tester.ensureVisible(stepNext);
          await tester.tap(stepNext);
          await tester.pumpAndSettle();
        }
        expect(finishedCalled, isTrue);
        expect(find.text('↻ Replay'), findsOneWidget);

        final replayBtn = find.text('↻ Replay');
        await tester.ensureVisible(replayBtn);
        await tester.tap(replayBtn);
        await tester.pump();
        expect(find.text('Step 1 / $totalSteps'), findsOneWidget);
        expect(find.text('❚❚ Pause'), findsOneWidget);

        await tester.pumpWidget(const SizedBox.shrink());
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets(
      '7. Renders all 38 Kubernetes portrait animations across all 139 steps on 360px phone screens with zero overflow',
      (tester) async {
        for (final sub in mobileSubtopics) {
          await tester.pumpWidget(
            _wrapWidget(
              tester: tester,
              screenSize: const Size(360, 820),
              child: K8sAnimationPlayer(animationId: sub.id),
            ),
          );
          await tester.pumpAndSettle();

          expect(find.byType(StepAnimationPlayer), findsOneWidget);
          expect(
            tester.takeException(),
            isNull,
            reason: 'Step 1 of K8s ${sub.id} threw layout error',
          );

          for (int s = 1; s < sub.steps.length; s++) {
            final nextBtn = find.text('›');
            await tester.ensureVisible(nextBtn);
            await tester.tap(nextBtn);
            await tester.pumpAndSettle();
            expect(
              tester.takeException(),
              isNull,
              reason: 'Step ${s + 1} of K8s ${sub.id} threw layout error',
            );
          }
        }
      },
    );

    testWidgets(
      '8. Renders Module 07 Section 5 with both 07.5 and 07.6 animations and resets to Step 1 on subtopic switch',
      (tester) async {
        final mod7 = k8sCurriculum.firstWhere((m) => m.number == '07');
        final storage = MockSecureStorageService();
        final api = FakeApiClient(storageService: storage);
        api.mockUser = const UserModel(
          id: 'k8s_test_usr',
          name: 'K8s Learner',
          email: 'k8s@example.com',
        );
        final auth = AuthProvider(apiClient: api, storageService: storage);
        await auth.login(email: 'k8s@example.com', password: 'password123');
        ProgressService().init(apiClient: api, storageService: storage);
        ProgressService().clearCache();
        for (final p in ['git', 'linux', 'docker', 'cicd', 'aws']) {
          ProgressService().setCompletedModulesCache(
            'k8s_test_usr',
            ProgressService.pathwayModules[p]!.toSet(),
            pathway: p,
          );
        }

        // First verify LearningContentRenderer directly renders both 07.5 and 07.6
        final sec5 = mod7.sections[4];
        await tester.pumpWidget(
          _wrapWidget(
            tester: tester,
            screenSize: const Size(390, 900),
            child: LearningContentRenderer(
              section: sec5,
              moduleNumber: '07',
              pathway: 'kubernetes',
            ),
          ),
        );
        await tester.pumpAndSettle();
        expect(find.byType(K8sAnimationPlayer), findsNWidgets(2));
        expect(
          find.text('Practical Project: Deploy and Expose an App'),
          findsOneWidget,
        );
        expect(
          find.text('Practical Project: Self-Healing, Scaling and Clean Up'),
          findsOneWidget,
        );

        // Verify KubernetesModuleScreen subtopic navigation starts at Step 1 and preserves completion false
        await tester.pumpWidget(
          ChangeNotifierProvider<AuthProvider>.value(
            value: auth,
            child: MediaQuery(
              data: const MediaQueryData(size: Size(390, 844)),
              child: MaterialApp(
                theme: AppTheme.darkTheme,
                home: KubernetesModuleScreen(
                  moduleId: 'kubernetes-01',
                  initialModules: k8sCurriculum,
                ),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();
        expect(
          find.descendant(
            of: find.byType(K8sAnimationPlayer),
            matching: find.text('What Is Container Orchestration?'),
          ),
          findsOneWidget,
        );
        expect(find.text('Step 1 / 4'), findsOneWidget);

        // Switch to subtopic 2
        final sub2Tab = find.text('What Is Kubernetes?');
        await tester.ensureVisible(sub2Tab.first);
        await tester.tap(sub2Tab.first);
        await tester.pumpAndSettle();
        expect(
          find.descendant(
            of: find.byType(K8sAnimationPlayer),
            matching: find.text('What Is Kubernetes?'),
          ),
          findsOneWidget,
        );
        expect(
          find.text(
            'Step 1 / ${k8sMobileModules[0].subtopics[1].steps.length}',
          ),
          findsOneWidget,
        );
        expect(
          ProgressService().isModuleCompleted(
            'k8s_test_usr',
            'kubernetes-01',
            pathway: 'kubernetes',
          ),
          isFalse,
        );
      },
    );

    testWidgets(
      '9. Missing Kubernetes animation ID hides gracefully with SizedBox.shrink',
      (tester) async {
        await tester.pumpWidget(
          _wrapWidget(
            tester: tester,
            child: const K8sAnimationPlayer(animationId: '99.99'),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.byType(StepAnimationPlayer), findsNothing);
        expect(tester.takeException(), isNull);
      },
    );
  });
}
