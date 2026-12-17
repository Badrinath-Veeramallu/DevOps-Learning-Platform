import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:devops_learning_app/core/theme/app_theme.dart';
import 'package:devops_learning_app/features/animations/services/animation_loader.dart';
import 'package:devops_learning_app/features/animations/services/step_engine.dart';
import 'package:devops_learning_app/features/animations/widgets/actor_widget.dart';
import 'package:devops_learning_app/features/animations/widgets/animation_controls.dart';
import 'package:devops_learning_app/features/animations/widgets/aws_animation_player.dart';
import 'package:devops_learning_app/features/animations/widgets/stage_canvas.dart';
import 'package:devops_learning_app/features/animations/widgets/step_animation_player.dart';
import 'package:devops_learning_app/features/animations/widgets/terminal_view.dart';
import 'package:devops_learning_app/models/animation_model.dart';
import 'package:devops_learning_app/models/curriculum_model.dart';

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

  late List<AnimationModule> awsDesktopModules;
  late List<AnimationModule> awsMobileModules;
  late List<SubtopicAnimation> desktopSubtopics;
  late List<SubtopicAnimation> mobileSubtopics;
  late List<CurriculumModule> awsCurriculum;

  setUpAll(() {
    final desktopJson = File('assets/data/aws_animations.json')
        .readAsStringSync();
    final Map<String, dynamic> decodedDesktop =
        json.decode(desktopJson) as Map<String, dynamic>;
    final rawDesktop = decodedDesktop['modules'] as List? ?? [];
    awsDesktopModules = rawDesktop
        .map((m) => AnimationModule.fromJson(m as Map<String, dynamic>))
        .toList();
    desktopSubtopics = awsDesktopModules.expand((m) => m.subtopics).toList();

    final mobileJson = File('assets/data/aws_animations.mobile.json')
        .readAsStringSync();
    final Map<String, dynamic> decodedMobile =
        json.decode(mobileJson) as Map<String, dynamic>;
    final rawMobile = decodedMobile['modules'] as List? ?? [];
    awsMobileModules = rawMobile
        .map((m) => AnimationModule.fromJson(m as Map<String, dynamic>))
        .toList();
    mobileSubtopics = awsMobileModules.expand((m) => m.subtopics).toList();

    final currJson = File('assets/data/aws_curriculum.json').readAsStringSync();
    final List<dynamic> decodedCurr = json.decode(currJson) as List<dynamic>;
    awsCurriculum = decodedCurr
        .map((c) => CurriculumModule.fromJson(c as Map<String, dynamic>))
        .toList();
  });

  setUp(() {
    AnimationLoader.clearCache(pathway: 'aws');
    AnimationLoader.setCachedModules(
      awsDesktopModules,
      pathway: 'aws',
      isMobile: false,
    );
    AnimationLoader.setCachedModules(
      awsMobileModules,
      pathway: 'aws',
      isMobile: true,
    );
  });

  tearDown(() {
    AnimationLoader.clearCache(pathway: 'aws');
  });

  group('AWS Animation Data Package Integrity', () {
    test('1. Mobile animations package contains 9 modules, 65 subtopics, 207 steps with portrait stages', () {
      expect(awsMobileModules.length, 9);
      expect(mobileSubtopics.length, 65);

      final totalSteps = mobileSubtopics.fold<int>(
        0,
        (sum, s) => sum + s.steps.length,
      );
      expect(totalSteps, 207);

      for (final s in mobileSubtopics) {
        expect(s.stageWidth, 360);
        expect(s.stageHeight, anyOf(480, 520, 560, 600, 640));
        expect(s.steps, isNotEmpty);

        final frames = StepEngine.buildFrames(s.steps);
        expect(frames.length, s.steps.length);
        for (final frame in frames) {
          expect(frame.actors, isNotEmpty);
          for (final edge in frame.edges) {
            final a = frame.actors[edge.from];
            final b = frame.actors[edge.to];
            if (a != null && b != null && !a.hide && !b.hide) {
              StepEngine.edgeGeometry(
                a,
                b,
                stageWidth: s.stageWidth,
                stageHeight: s.stageHeight,
              );
            }
          }
        }
      }
    });

    test('2. Desktop animations package contains 9 modules, 65 subtopics, 207 steps with exact ID parity', () {
      expect(awsDesktopModules.length, 9);
      expect(desktopSubtopics.length, 65);

      final totalSteps = desktopSubtopics.fold<int>(
        0,
        (sum, s) => sum + s.steps.length,
      );
      expect(totalSteps, 207);

      final mobileIds = mobileSubtopics.map((s) => s.id).toList();
      final desktopIds = desktopSubtopics.map((s) => s.id).toList();
      expect(mobileIds, equals(desktopIds));
    });

    test('3. All 65 AWS animated curriculum subtopics (01.1 through 09.11) map to valid animations without gaps', () {
      int mappedCount = 0;
      for (final mod in awsCurriculum) {
        for (final sec in mod.sections) {
          if (sec.animationId == null) {
            expect(sec.number, 0);
            continue;
          }
          final expectedKey = sec.animationId!;
          final mobileMatch = AnimationLoader.findAnimation(
            expectedKey,
            pathway: 'aws',
            isMobile: true,
          );
          expect(
            mobileMatch,
            isNotNull,
            reason:
                'Missing mobile AWS animation for $expectedKey (${sec.title})',
          );
          expect(mobileMatch!.stageWidth, 360);

          final desktopMatch = AnimationLoader.findAnimation(
            expectedKey,
            pathway: 'aws',
            isMobile: false,
          );
          expect(
            desktopMatch,
            isNotNull,
            reason:
                'Missing desktop AWS animation for $expectedKey (${sec.title})',
          );
          mappedCount++;
        }
      }
      expect(mappedCount, 65);
    });

    test('4. AnimationLoader loads real bundled AWS assets from rootBundle when cache cleared', () async {
      AnimationLoader.clearCache(pathway: 'aws');
      expect(
        AnimationLoader.cachedModules(pathway: 'aws', isMobile: true),
        isNull,
      );

      final loadedMobile = await AnimationLoader.loadAnimations(
        pathway: 'aws',
        isMobile: true,
      );
      expect(loadedMobile.length, 9);
      final firstMobile = AnimationLoader.findAnimation(
        '01.1',
        pathway: 'aws',
        isMobile: true,
      );
      expect(firstMobile, isNotNull);
      expect(firstMobile!.stageWidth, 360);

      final s3Mobile = AnimationLoader.findAnimation(
        '08.5',
        pathway: 'aws',
        isMobile: true,
      );
      expect(s3Mobile, isNotNull);
      expect(s3Mobile!.stageWidth, 360);

      final lambdaMobile = AnimationLoader.findAnimation(
        '09.11',
        pathway: 'aws',
        isMobile: true,
      );
      expect(lambdaMobile, isNotNull);
      expect(lambdaMobile!.stageWidth, 360);

      final loadedDesktop = await AnimationLoader.loadAnimations(
        pathway: 'aws',
        isMobile: false,
      );
      expect(loadedDesktop.length, 9);
      final firstDesktop = AnimationLoader.findAnimation(
        '01.1',
        pathway: 'aws',
        isMobile: false,
      );
      expect(firstDesktop, isNotNull);
      expect(firstDesktop!.stageWidth, 1000);
    });
  });

  group('AwsAnimationPlayer Interactive Behavior & Portrait Responsiveness', () {
    testWidgets(
      '5. AwsAnimationPlayer navigates first, middle, and final steps with captions and actors',
      (tester) async {
        const keyId =
            '04.3'; // Public and Private Subnets (has zones, edges, actors)
        final anim = AnimationLoader.findAnimation(
          keyId,
          pathway: 'aws',
          isMobile: true,
        )!;

        await tester.pumpWidget(
          _wrapWidget(
            tester: tester,
            screenSize: const Size(390, 844),
            child: const AwsAnimationPlayer(animationId: keyId),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.byType(StepAnimationPlayer), findsOneWidget);
        expect(find.byType(StageCanvas), findsOneWidget);
        expect(find.byType(ActorWidget), findsWidgets);
        expect(find.byType(AnimationControls), findsOneWidget);

        // First step
        expect(find.text('Step 1 / ${anim.steps.length}'), findsOneWidget);
        if (anim.steps.first.say != null) {
          expect(find.text(anim.steps.first.say!), findsOneWidget);
        }

        // Advance through middle steps to final step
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

        // Final step shows Replay
        expect(find.text('↻ Replay'), findsOneWidget);

        // Restart returns to Step 1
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
      '6. Play, Pause, Replay, and auto-progression with terminal commands & output (01.4)',
      (tester) async {
        const keyId =
            '01.4'; // AWS Console and CLI (has code panel + terminal commands)
        bool finishedCalled = false;

        await tester.pumpWidget(
          _wrapWidget(
            tester: tester,
            screenSize: const Size(390, 844),
            child: StepAnimationPlayer(
              animation: AnimationLoader.findAnimation(
                keyId,
                pathway: 'aws',
                isMobile: true,
              )!,
              stepMs: 250,
              onFinish: () => finishedCalled = true,
            ),
          ),
        );
        await tester.pumpAndSettle();

        // Start Play -> Pause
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

        // Step forward until terminal appears
        final nextBtn = find.text('›');
        await tester.ensureVisible(nextBtn);
        await tester.tap(nextBtn);
        await tester.pumpAndSettle();
        expect(find.byType(TerminalView), findsOneWidget);
        expect(find.textContaining('aws --version'), findsOneWidget);

        // Advance to end via Previous/Next and confirm onFinish fires once
        final totalSteps = AnimationLoader.findAnimation(
          keyId,
          pathway: 'aws',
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

        // Tap Replay -> restarts at Step 1 and enters playing mode, then pause cleanly
        final replayBtn = find.text('↻ Replay');
        await tester.ensureVisible(replayBtn);
        await tester.tap(replayBtn);
        await tester.pump();
        expect(find.text('Step 1 / $totalSteps'), findsOneWidget);
        expect(find.text('❚❚ Pause'), findsOneWidget);

        // Unmount cleans up timer cleanly without errors
        await tester.pumpWidget(const SizedBox.shrink());
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets(
      '7. Renders all 65 AWS portrait animations across all 207 steps on 360px phone screens with zero overflow',
      (tester) async {
        for (final sub in mobileSubtopics) {
          await tester.pumpWidget(
            _wrapWidget(
              tester: tester,
              screenSize: const Size(360, 820),
              child: AwsAnimationPlayer(animationId: sub.id),
            ),
          );
          await tester.pumpAndSettle();

          expect(find.byType(StepAnimationPlayer), findsOneWidget);
          expect(
            tester.takeException(),
            isNull,
            reason: 'Step 1 of AWS ${sub.id} threw layout error',
          );

          for (int s = 1; s < sub.steps.length; s++) {
            final nextBtn = find.text('›');
            await tester.ensureVisible(nextBtn);
            await tester.tap(nextBtn);
            await tester.pumpAndSettle();
            expect(
              tester.takeException(),
              isNull,
              reason: 'Step ${s + 1} of AWS ${sub.id} threw layout error',
            );
          }
        }
      },
    );

    testWidgets(
      '8. Missing AWS animation ID hides gracefully with SizedBox.shrink',
      (tester) async {
        await tester.pumpWidget(
          _wrapWidget(
            tester: tester,
            child: const AwsAnimationPlayer(animationId: '99.99'),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.byType(StepAnimationPlayer), findsNothing);
        expect(tester.takeException(), isNull);
      },
    );
  });
}
