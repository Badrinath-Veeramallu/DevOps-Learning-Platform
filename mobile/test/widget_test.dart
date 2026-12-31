import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:devops_learning_app/app.dart';
import 'package:devops_learning_app/core/theme/app_theme.dart';
import 'package:devops_learning_app/core/widgets/animated_learnops_icon.dart';
import 'package:devops_learning_app/core/widgets/app_button.dart';
import 'package:devops_learning_app/core/widgets/app_header_bar.dart';
import 'package:devops_learning_app/core/widgets/learnops_logo.dart';
import 'package:devops_learning_app/features/onboarding/screens/splash_screen.dart';
import 'package:devops_learning_app/models/user_model.dart';
import 'package:devops_learning_app/providers/auth_provider.dart';

import 'auth_provider_test.dart';

void main() {
  testWidgets(
    'Animated intro screen renders LearnOps branding and completes animation',
    (WidgetTester tester) async {
      var completed = false;
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.lightTheme,
          home: SplashScreen(onAnimationComplete: () => completed = true),
        ),
      );

      expect(find.byType(AnimatedLearnOpsIcon), findsOneWidget);
      expect(find.byType(LearnOpsLogo), findsOneWidget);
      expect(find.text('Learn. Build. Operate.'), findsOneWidget);
      expect(find.text('Your DevOps journey starts here.'), findsOneWidget);

      await tester.pumpAndSettle();
      expect(completed, isTrue);
    },
  );

  testWidgets(
    'Welcome screen renders LearnOps branding and single Sign In action',
    (WidgetTester tester) async {
      final storage = MockSecureStorageService();
      final api = FakeApiClient(storageService: storage);

      await tester.pumpWidget(
        DevOpsLearningApp(storageService: storage, apiClient: api),
      );
      await tester.pumpAndSettle();

      expect(find.byType(LearnOpsLogo), findsOneWidget);
      expect(find.text('Welcome to LearnOps'), findsOneWidget);
      expect(
        find.text('Build practical skills. Grow with every step.'),
        findsOneWidget,
      );
      expect(find.byType(AppButton), findsOneWidget);
      expect(find.text('Sign In'), findsOneWidget);
      expect(find.text('Verify Invite Email'), findsNothing);
      expect(find.text('Invite-only beta access'), findsOneWidget);
    },
  );

  testWidgets(
    'AppHeaderBar renders LearnOps logo instead of DevOps Platform text',
    (WidgetTester tester) async {
      final storage = MockSecureStorageService();
      final api = FakeApiClient(storageService: storage);
      final authProvider = AuthProvider(
        apiClient: api,
        storageService: storage,
      );

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.lightTheme,
          home: Scaffold(
            appBar: AppHeaderBar(
              user: const UserModel(
                id: 'u1',
                name: 'Alex Hunter',
                email: 'alex@example.com',
              ),
              authProvider: authProvider,
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byType(LearnOpsLogo), findsOneWidget);
      expect(find.textContaining('DevOps'), findsNothing);
    },
  );
}
