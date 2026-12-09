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
import 'package:devops_learning_app/features/animations/widgets/stage_canvas.dart';
import 'package:devops_learning_app/features/animations/widgets/step_animation_player.dart';
import 'package:devops_learning_app/features/animations/widgets/terraform_animation_player.dart';
import 'package:devops_learning_app/features/animations/widgets/terminal_view.dart';
import 'package:devops_learning_app/features/module/screens/terraform_module_screen.dart';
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

  late List<AnimationModule> tfDesktopModules;
  late List<AnimationModule> tfMobileModules;
  late List<SubtopicAnimation> desktopSubtopics;
  late List<SubtopicAnimation> mobileSubtopics;
  late List<CurriculumModule> tfCurriculum;

  setUpAll(() {
    final desktopJson = File('assets/data/terraform_animations.json')
        .readAsStringSync();
    final Map<String, dynamic> decodedDesktop =
        json.decode(desktopJson) as Map<String, dynamic>;
    final rawDesktop = decodedDesktop['modules'] as List? ?? [];
    tfDesktopModules = rawDesktop
        .map((m) => AnimationModule.fromJson(m as Map<String, dynamic>))
        .toList();
    desktopSubtopics = tfDesktopModules.expand((m) => m.subtopics).toList();

    final mobileJson = File('assets/data/terraform_animations.mobile.json')
        .readAsStringSync();
    final Map<String, dynamic> decodedMobile =
        json.decode(mobileJson) as Map<String, dynamic>;
    final rawMobile = decodedMobile['modules'] as List? ?? [];
    tfMobileModules = rawMobile
        .map((m) => AnimationModule.fromJson(m as Map<String, dynamic>))
        .toList();
    mobileSubtopics = tfMobileModules.expand((m) => m.subtopics).toList();

    final currJson = File('assets/data/terraform_curriculum.json')
        .readAsStringSync();
    final List<dynamic> decodedCurr = json.decode(currJson) as List<dynamic>;
    tfCurriculum = decodedCurr
        .map((c) => CurriculumModule.fromJson(c as Map<String, dynamic>))
        .toList();
  });

  setUp(() {
    AnimationLoader.clearCache(pathway: 'terraform');
    AnimationLoader.setCachedModules(
      tfDesktopModules,
      pathway: 'terraform',
      isMobile: false,
    );
    AnimationLoader.setCachedModules(
      tfMobileModules,
      pathway: 'terraform',
      isMobile: true,
    );
  });

  tearDown(() {
    AnimationLoader.clearCache(pathway: 'terraform');
  });

  group('Terraform Animation Data Package Integrity & Parity', () {
    test('1. Mobile and desktop packages contain 7 modules, 48 subtopics, 193 steps with exact parity', () {
      expect(tfMobileModules.length, 7);
      expect(tfDesktopModules.length, 7);
      expect(mobileSubtopics.length, 48);
      expect(desktopSubtopics.length, 48);

      int mobileStepCount = 0;
      int desktopStepCount = 0;
      for (int i = 0; i < mobileSubtopics.length; i++) {
        final mSub = mobileSubtopics[i];
        final dSub = desktopSubtopics[i];
        expect(mSub.id, dSub.id);
        expect(mSub.title, dSub.title);
        expect(mSub.steps.length, dSub.steps.length);
        expect(mSub.stageWidth, 360);
        expect(mSub.stageHeight, greaterThanOrEqualTo(480));
        expect(dSub.stageWidth, 1000);
        expect(dSub.stageHeight, 400);

        for (int sIdx = 0; sIdx < mSub.steps.length; sIdx++) {
          expect(mSub.steps[sIdx].say, dSub.steps[sIdx].say);
          expect(mSub.steps[sIdx].term, dSub.steps[sIdx].term);
        }

        mobileStepCount += mSub.steps.length;
        desktopStepCount += dSub.steps.length;
      }
      expect(mobileStepCount, 193);
      expect(desktopStepCount, 193);
    });

    test('2. StepEngine.buildFrames compiles all 48 subtopics and 193 steps cleanly', () {
      for (final sub in mobileSubtopics) {
        final frames = StepEngine.buildFrames(sub.steps);
        expect(frames.length, sub.steps.length);
        for (final frame in frames) {
          expect(frame.actors, isNotEmpty);
          for (final edge in frame.edges) {
            final a = frame.actors[edge.from];
            final b = frame.actors[edge.to];
            if (a != null && b != null && !a.hide && !b.hide) {
              StepEngine.edgeGeometry(
                a,
                b,
                stageWidth: sub.stageWidth,
                stageHeight: sub.stageHeight,
              );
            }
          }
        }
      }
      for (final sub in desktopSubtopics) {
        final frames = StepEngine.buildFrames(sub.steps);
        expect(frames.length, sub.steps.length);
      }
    });

    test('3. All 48 Terraform curriculum sections (01.1 through 07.14) resolve across mobile and desktop', () {
      int mappedCount = 0;
      for (final mod in tfCurriculum) {
        for (final sec in mod.sections) {
          final expectedKey = sec.animationId ?? '${mod.number}.${sec.number}';
          final mobileMatch = AnimationLoader.findAnimation(
            expectedKey,
            pathway: 'terraform',
            isMobile: true,
          );
          expect(
            mobileMatch,
            isNotNull,
            reason:
                'Missing mobile Terraform animation for $expectedKey (${sec.title})',
          );
          expect(mobileMatch!.stageWidth, 360);

          final desktopMatch = AnimationLoader.findAnimation(
            expectedKey,
            pathway: 'terraform',
            isMobile: false,
          );
          expect(
            desktopMatch,
            isNotNull,
            reason:
                'Missing desktop Terraform animation for $expectedKey (${sec.title})',
          );
          expect(desktopMatch!.stageWidth, 1000);
          mappedCount++;
        }
      }
      expect(mappedCount, 48);
    });

    test('4. AnimationLoader loads real bundled Terraform JSON assets from rootBundle', () async {
      AnimationLoader.clearCache(pathway: 'terraform');
      expect(
        AnimationLoader.cachedModules(pathway: 'terraform', isMobile: true),
        isNull,
      );

      final loadedMobile = await AnimationLoader.loadAnimations(
        pathway: 'terraform',
        isMobile: true,
      );
      expect(loadedMobile.length, 7);
      final firstMobile = AnimationLoader.findAnimation(
        '01.1',
        pathway: 'terraform',
        isMobile: true,
      );
      expect(firstMobile, isNotNull);
      expect(firstMobile!.stageWidth, 360);

      final loadedDesktop = await AnimationLoader.loadAnimations(
        pathway: 'terraform',
        isMobile: false,
      );
      expect(loadedDesktop.length, 7);
      final firstDesktop = AnimationLoader.findAnimation(
        '01.1',
        pathway: 'terraform',
        isMobile: false,
      );
      expect(firstDesktop, isNotNull);
      expect(firstDesktop!.stageWidth, 1000);
    });
  });

  group(
    'TerraformAnimationPlayer Interactive Behavior & Responsive Rendering',
    () {
      testWidgets(
        '5. TerraformAnimationPlayer navigates steps with captions and actors (01.3)',
        (tester) async {
          const keyId = '01.3';
          final anim = AnimationLoader.findAnimation(
            keyId,
            pathway: 'terraform',
            isMobile: true,
          )!;

          await tester.pumpWidget(
            _wrapWidget(
              tester: tester,
              screenSize: const Size(390, 844),
              child: const TerraformAnimationPlayer(animationId: keyId),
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
        '6. Play, Pause, Replay, and terminal output (02.4 workflow)',
        (tester) async {
          const keyId = '02.4';
          bool finishedCalled = false;

          await tester.pumpWidget(
            _wrapWidget(
              tester: tester,
              screenSize: const Size(390, 844),
              child: StepAnimationPlayer(
                animation: AnimationLoader.findAnimation(
                  keyId,
                  pathway: 'terraform',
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

          expect(find.byType(TerminalView), findsOneWidget);
          expect(
            find.textContaining('terraform init', findRichText: true),
            findsWidgets,
          );

          final totalSteps = AnimationLoader.findAnimation(
            keyId,
            pathway: 'terraform',
            isMobile: true,
          )!.steps.length;
          for (int step = 1; step < totalSteps; step++) {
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
        '7. Renders all 48 Terraform portrait animations across all 193 steps on 360px phone screens with zero overflow',
        (tester) async {
          for (final sub in mobileSubtopics) {
            await tester.pumpWidget(
              _wrapWidget(
                tester: tester,
                screenSize: const Size(360, 820),
                child: TerraformAnimationPlayer(animationId: sub.id),
              ),
            );
            await tester.pumpAndSettle();

            expect(find.byType(StepAnimationPlayer), findsOneWidget);
            expect(
              tester.takeException(),
              isNull,
              reason: 'Step 1 of Terraform ${sub.id} threw layout error',
            );

            for (int s = 1; s < sub.steps.length; s++) {
              final nextBtn = find.text('›');
              await tester.ensureVisible(nextBtn);
              await tester.tap(nextBtn);
              await tester.pumpAndSettle();
              expect(
                tester.takeException(),
                isNull,
                reason:
                    'Step ${s + 1} of Terraform ${sub.id} threw layout error',
              );
            }
          }
        },
      );

      testWidgets(
        '8. Renders tablet/desktop layout (>= 600px) cleanly without overflow (05.6)',
        (tester) async {
          await tester.pumpWidget(
            _wrapWidget(
              tester: tester,
              screenSize: const Size(840, 1024),
              child: const TerraformAnimationPlayer(animationId: '05.6'),
            ),
          );
          await tester.pumpAndSettle();

          expect(find.byType(StepAnimationPlayer), findsOneWidget);
          expect(
            find.text('Understanding Infrastructure Drift'),
            findsOneWidget,
          );
          expect(tester.takeException(), isNull);
        },
      );

      testWidgets(
        '9. TerraformModuleScreen integrates TerraformAnimationPlayer, resets on subtopic switch, and does not alter progress',
        (tester) async {
          final mod1 = tfCurriculum.firstWhere((m) => m.number == '01');
          final storage = MockSecureStorageService();
          final api = FakeApiClient(storageService: storage);
          api.mockUser = const UserModel(
            id: 'tf_test_usr',
            name: 'TF Learner',
            email: 'tf@example.com',
          );
          final auth = AuthProvider(apiClient: api, storageService: storage);
          await auth.login(email: 'tf@example.com', password: 'password123');
          ProgressService().init(apiClient: api, storageService: storage);
          ProgressService().clearCache();
          for (final p in [
            'git',
            'linux',
            'docker',
            'cicd',
            'aws',
            'kubernetes',
          ]) {
            ProgressService().setCompletedModulesCache(
              'tf_test_usr',
              ProgressService.pathwayModules[p]!.toSet(),
              pathway: p,
            );
          }

          await tester.pumpWidget(
            _wrapWidget(
              tester: tester,
              screenSize: const Size(390, 900),
              child: LearningContentRenderer(
                section: mod1.sections.first,
                moduleNumber: '01',
                pathway: 'terraform',
              ),
            ),
          );
          await tester.pumpAndSettle();
          expect(find.byType(TerraformAnimationPlayer), findsOneWidget);

          await tester.pumpWidget(
            ChangeNotifierProvider<AuthProvider>.value(
              value: auth,
              child: MediaQuery(
                data: const MediaQueryData(size: Size(390, 844)),
                child: MaterialApp(
                  theme: AppTheme.darkTheme,
                  home: TerraformModuleScreen(
                    moduleId: 'terraform-01',
                    initialModules: tfCurriculum,
                  ),
                ),
              ),
            ),
          );
          await tester.pumpAndSettle();
          expect(
            find.descendant(
              of: find.byType(TerraformAnimationPlayer),
              matching: find.text('What Is Infrastructure as Code?'),
            ),
            findsOneWidget,
          );
          expect(find.text('Step 1 / 4'), findsOneWidget);

          // Switch to subtopic 3 ("How Terraform Works")
          final sub3Tab = find.text('How Terraform Works');
          await tester.ensureVisible(sub3Tab.first);
          await tester.tap(sub3Tab.first);
          await tester.pumpAndSettle();
          expect(
            find.descendant(
              of: find.byType(TerraformAnimationPlayer),
              matching: find.text('How Terraform Works'),
            ),
            findsOneWidget,
          );
          expect(
            find.text(
              'Step 1 / ${tfMobileModules[0].subtopics[2].steps.length}',
            ),
            findsOneWidget,
          );
          expect(
            ProgressService().isModuleCompleted(
              'tf_test_usr',
              'terraform-01',
              pathway: 'terraform',
            ),
            isFalse,
          );
        },
      );

      testWidgets(
        '10. Missing Terraform animation ID hides gracefully with SizedBox.shrink',
        (tester) async {
          await tester.pumpWidget(
            _wrapWidget(
              tester: tester,
              child: const TerraformAnimationPlayer(animationId: '99.99'),
            ),
          );
          await tester.pumpAndSettle();

          expect(find.byType(StepAnimationPlayer), findsNothing);
          expect(tester.takeException(), isNull);
        },
      );
    },
  );
}
