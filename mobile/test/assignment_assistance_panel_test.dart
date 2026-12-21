import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';

import 'package:devops_learning_app/core/api/api_client.dart';
import 'package:devops_learning_app/core/api/api_exceptions.dart';
import 'package:devops_learning_app/core/storage/secure_storage_service.dart';
import 'package:devops_learning_app/features/assignments/widgets/assignment_assistance_panel.dart';
import 'package:devops_learning_app/models/learning_points_model.dart';
import 'package:devops_learning_app/providers/auth_provider.dart';

class _FakeAssistanceApiClient extends ApiClient {
  _FakeAssistanceApiClient() : super(storageService: _FakeStorageService());

  @override
  Future<Map<String, dynamic>> getAssignmentAssistance({
    required String pathwayId,
    required String assignmentId,
  }) async {
    return {
      'wallet': {'balance': 40, 'totalEarned': 50, 'totalSpent': 10},
      'assistance': [
        {
          'tier': 'hint_1',
          'label': 'Hint 1 — Basic Hint',
          'shortLabel': 'Hint 1',
          'description': 'Direction on where to start.',
          'price': 5,
          'available': true,
          'unlocked': true,
          'content': {
            'title': 'Hint 1 — Basic Direction',
            'text':
                'Enter the taskflow folder, verify your Git installation, and configure your global Git identity.',
          },
        },
        {
          'tier': 'hint_2',
          'label': 'Hint 2 — Concept Hint',
          'shortLabel': 'Hint 2',
          'description': 'Concept and approach.',
          'price': 10,
          'available': true,
          'unlocked': true,
          'content': {
            'title': 'Hint 2 — Concept Guidance',
            'text':
                'Git stores author metadata globally using config keys for user.name and user.email. Verify the installed version first, then list global settings to confirm.',
          },
        },
        {
          'tier': 'hint_3',
          'label': 'Hint 3 — Guided Steps',
          'shortLabel': 'Hint 3',
          'description': 'Step-by-step guidance.',
          'price': 15,
          'available': true,
          'unlocked': true,
          'content': {
            'title': 'Hint 3 — Guided Steps',
            'text':
                '1) Change into taskflow. 2) Check Git version. 3) Set global user.name and user.email. 4) List global config to verify.',
          },
        },
        {
          'tier': 'solution',
          'label': 'Complete Solution',
          'shortLabel': 'Complete Solution',
          'description': 'Full commands and verification.',
          'price': 30,
          'available': true,
          'unlocked': true,
          'content': {
            'title': 'Complete Solution — Prepare Your Development Environment',
            'overview': 'Navigate into taskflow and configure Git.',
            'tasks': [
              {
                'taskId': 'task-1',
                'title': 'Task 1 — Navigate to the project',
                'commands': ['cd taskflow'],
                'explanation': 'Moves into the project folder.',
                'expectedOutput': '/home/student/taskflow',
              },
            ],
            'verificationSteps': ['git --version prints 2.45.1'],
            'troubleshooting': ['Ensure you are inside taskflow.'],
          },
        },
      ],
      'earningGuide': [],
    };
  }
}

class _FakeStorageService implements ISecureStorageService {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _FakeAuthProvider extends AuthProvider {
  _FakeAuthProvider(ApiClient client)
      : super(apiClient: client, storageService: _FakeStorageService());

  @override
  void updateWallet(LpWalletModel wallet) {}
}

void main() {
  test('AssistanceContentModel parses compact text and falls back to summary', () {
    final fromText = AssistanceContentModel.fromJson({
      'title': 'Hint 1',
      'text': 'Compact hint text.',
    });
    expect(fromText.hintText, 'Compact hint text.');

    final fromSummary = AssistanceContentModel.fromJson({
      'title': 'Hint 1',
      'summary': 'Legacy summary text.',
    });
    expect(fromSummary.hintText, 'Legacy summary text.');
  });

  testWidgets(
    'AssignmentAssistancePanel renders compact hints, View/Hide toggle, and detailed solution on narrow mobile',
    (tester) async {
      tester.view.physicalSize = const Size(360, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      final fakeAuth = _FakeAuthProvider(_FakeAssistanceApiClient());

      await tester.pumpWidget(
        ChangeNotifierProvider<AuthProvider>.value(
          value: fakeAuth,
          child: const MaterialApp(
            home: Scaffold(
              body: SingleChildScrollView(
                child: AssignmentAssistancePanel(
                  pathwayId: 'git',
                  assignmentId: 'git-assignment-01',
                ),
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('UNLOCKED'), findsNWidgets(4));
      expect(find.text('View'), findsNWidgets(4));

      // Expand Hint 1 and verify compact text (no bullet points)
      await tester.tap(find.text('View').first);
      await tester.pumpAndSettle();

      expect(
        find.text(
          'Enter the taskflow folder, verify your Git installation, and configure your global Git identity.',
        ),
        findsOneWidget,
      );
      expect(find.text('Hide'), findsOneWidget);
      expect(find.textContaining('• '), findsNothing);

      // Collapse Hint 1
      await tester.tap(find.text('Hide'));
      await tester.pumpAndSettle();
      expect(find.text('View'), findsNWidgets(4));

      // Expand Complete Solution and verify detailed content remains intact
      await tester.tap(find.text('View').last);
      await tester.pumpAndSettle();
      expect(find.text('Navigate into taskflow and configure Git.'), findsOneWidget);
      expect(find.text('Task 1 — Navigate to the project'), findsOneWidget);
      expect(find.text('Verification Steps'), findsOneWidget);
      expect(find.text('Troubleshooting'), findsOneWidget);
    },
  );

  testWidgets(
    'AssignmentAssistancePanel hides raw endpoint paths on 404, avoids 0 LP, and recovers on Retry',
    (tester) async {
      final api = _FailingThenRecoveringApiClient();
      final fakeAuth = _FakeAuthProvider(api);

      await tester.pumpWidget(
        ChangeNotifierProvider<AuthProvider>.value(
          value: fakeAuth,
          child: const MaterialApp(
            home: Scaffold(
              body: SingleChildScrollView(
                child: AssignmentAssistancePanel(
                  pathwayId: 'aws',
                  assignmentId: 'aws-assignment-08',
                ),
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.textContaining('/api/'), findsNothing);
      expect(find.textContaining('does not exist'), findsNothing);
      expect(find.text('0 LP'), findsNothing);
      expect(find.text('-- LP'), findsOneWidget);
      expect(find.text('Retry'), findsOneWidget);

      await tester.tap(find.text('Retry'));
      await tester.pumpAndSettle();

      expect(find.text('40 LP'), findsOneWidget);
      expect(find.text('UNLOCKED'), findsNWidgets(4));
      expect(find.text('Retry'), findsNothing);
    },
  );
}

class _FailingThenRecoveringApiClient extends _FakeAssistanceApiClient {
  bool _shouldFail = true;

  @override
  Future<Map<String, dynamic>> getAssignmentAssistance({
    required String pathwayId,
    required String assignmentId,
  }) async {
    if (_shouldFail) {
      _shouldFail = false;
      throw const ApiException(
        message:
            'Assignment endpoint "GET /api/assignments/aws/aws-assignment-08/assistance" does not exist.',
        statusCode: 404,
        code: 'INVALID_ASSIGNMENT_ROUTE',
      );
    }
    return super.getAssignmentAssistance(
      pathwayId: pathwayId,
      assignmentId: assignmentId,
    );
  }
}
