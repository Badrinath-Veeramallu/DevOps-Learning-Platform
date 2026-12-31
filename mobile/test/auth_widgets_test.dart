import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';
import 'package:devops_learning_app/core/api/api_exceptions.dart';
import 'package:devops_learning_app/core/theme/app_theme.dart';
import 'package:devops_learning_app/core/widgets/app_button.dart';
import 'package:devops_learning_app/features/auth/screens/login_screen.dart';
import 'package:devops_learning_app/features/auth/screens/register_screen.dart';
import 'package:devops_learning_app/features/auth/screens/verify_otp_screen.dart';
import 'package:devops_learning_app/features/dashboard/screens/dashboard_screen.dart';
import 'package:devops_learning_app/features/profile/widgets/user_profile_sheet.dart';
import 'package:devops_learning_app/models/user_model.dart';
import 'package:devops_learning_app/providers/auth_provider.dart';

import 'auth_provider_test.dart';

Widget _wrapWithProvider(Widget child, AuthProvider authProvider) {
  return ChangeNotifierProvider<AuthProvider>.value(
    value: authProvider,
    child: MaterialApp(theme: AppTheme.darkTheme, home: child),
  );
}

void main() {
  group('Auth Form Widgets Validation Tests', () {
    late MockSecureStorageService storageService;
    late FakeApiClient fakeApi;
    late MockGoogleAuthService mockGoogleAuth;
    late AuthProvider authProvider;

    setUp(() {
      storageService = MockSecureStorageService();
      fakeApi = FakeApiClient(storageService: storageService);
      mockGoogleAuth = MockGoogleAuthService();
      authProvider = AuthProvider(
        apiClient: fakeApi,
        storageService: storageService,
        googleAuthService: mockGoogleAuth,
      );
    });

    testWidgets('LoginScreen shows validation error for invalid email', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        _wrapWithProvider(const LoginScreen(), authProvider),
      );
      await tester.pumpAndSettle();

      // Enter invalid email
      await tester.enterText(find.byType(TextFormField).first, 'invalid-email');
      await tester.enterText(find.byType(TextFormField).last, 'Password123!');

      // Tap Sign In button
      await tester.tap(find.widgetWithText(ElevatedButton, 'Sign In'));
      await tester.pumpAndSettle();

      // Expect validation error
      expect(find.text('Please enter a valid email address'), findsOneWidget);
    });

    testWidgets('LoginScreen shows error when required fields are empty', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        _wrapWithProvider(const LoginScreen(), authProvider),
      );
      await tester.pumpAndSettle();

      // Tap Sign In without entering any data
      await tester.tap(find.widgetWithText(ElevatedButton, 'Sign In'));
      await tester.pumpAndSettle();

      expect(find.text('Email address is required'), findsOneWidget);
      expect(find.text('Password is required'), findsOneWidget);
    });

    testWidgets(
      'RegisterScreen validates short password and password mismatch',
      (WidgetTester tester) async {
        await tester.pumpWidget(
          _wrapWithProvider(const RegisterScreen(), authProvider),
        );
        await tester.pumpAndSettle();

        final textFields = find.byType(TextFormField);

        // Name (index 0); Username (optional) is index 1
        await tester.enterText(textFields.at(0), 'Alex Mercer');
        // Email (index 2)
        await tester.enterText(textFields.at(2), 'alex@example.com');
        // Password (index 3, too short < 8 chars)
        await tester.enterText(textFields.at(3), 'short');
        // Confirm Password (index 4, mismatch)
        await tester.enterText(textFields.at(4), 'mismatch123');

        // Scroll button into viewport (5-field form exceeds default 800x600 test height)
        final createButton = find.widgetWithText(
          ElevatedButton,
          'Create Account',
        );
        await tester.ensureVisible(createButton);
        await tester.pumpAndSettle();

        // Submit
        await tester.tap(createButton);
        await tester.pumpAndSettle();

        expect(
          find.text('Password must be at least 8 characters long'),
          findsOneWidget,
        );
        expect(find.text('Passwords do not match'), findsOneWidget);
      },
    );

    testWidgets('VerifyOtpScreen renders email and countdown cooldown timer', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        _wrapWithProvider(
          const VerifyOtpScreen(email: 'dev@example.com'),
          authProvider,
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('dev@example.com'), findsOneWidget);
      expect(find.text('Verify Your Email'), findsOneWidget);
      expect(find.textContaining('Resend code in'), findsOneWidget);
    });

    testWidgets('DashboardScreen renders dynamic greeting and profile menu', (
      WidgetTester tester,
    ) async {
      fakeApi.mockUser = const UserModel(
        id: 'user_123',
        name: 'Badrinath',
        email: 'badrinath@example.com',
        role: 'user',
        isEmailVerified: true,
      );
      await authProvider.login(
        email: 'badrinath@example.com',
        password: 'Password123!',
      );

      await tester.pumpWidget(
        _wrapWithProvider(const DashboardScreen(), authProvider),
      );
      await tester.pumpAndSettle();

      // Check dynamic greeting for Badrinath matching Web
      expect(find.text('Welcome back, Badrinath'), findsOneWidget);
      expect(find.text('Continue Learning'), findsOneWidget);
      expect(find.text('Available Learning Paths'), findsOneWidget);
      expect(find.text('Git & Collaborative Workflows'), findsWidgets);

      // Tap user profile avatar to open menu sheet
      UserProfileSheet.show(
        tester.element(find.byType(DashboardScreen)),
        user: fakeApi.mockUser!,
        authProvider: authProvider,
      );
      await tester.pumpAndSettle();

      // Check user details and sign out action in profile menu
      expect(find.text('badrinath@example.com'), findsOneWidget);
      expect(find.text('My Profile'), findsOneWidget);
      expect(find.text('Sign Out'), findsOneWidget);
    });

    testWidgets(
      'DashboardScreen extracts first name dynamically for other users',
      (WidgetTester tester) async {
        fakeApi.mockUser = const UserModel(
          id: 'user_456',
          name: 'Alex Mercer',
          email: 'alex@example.com',
          role: 'user',
          isEmailVerified: true,
        );
        await authProvider.login(
          email: 'alex@example.com',
          password: 'Password123!',
        );

        await tester.pumpWidget(
          _wrapWithProvider(const DashboardScreen(), authProvider),
        );
        await tester.pumpAndSettle();

        // Greets other user by dynamic name matching Web
        expect(find.text('Welcome back, Alex'), findsOneWidget);
      },
    );

    testWidgets(
      'LoginScreen does not render Google Sign-In button or OR divider',
      (WidgetTester tester) async {
        await tester.pumpWidget(
          _wrapWithProvider(const LoginScreen(), authProvider),
        );
        await tester.pumpAndSettle();

        expect(find.text('Continue with Google'), findsNothing);
        expect(find.text('OR'), findsNothing);
        expect(find.widgetWithText(ElevatedButton, 'Sign In'), findsOneWidget);
      },
    );

    testWidgets(
      'RegisterScreen does not render Google Sign-In button or OR divider',
      (WidgetTester tester) async {
        await tester.pumpWidget(
          _wrapWithProvider(const RegisterScreen(), authProvider),
        );
        await tester.pumpAndSettle();

        expect(find.text('Continue with Google'), findsNothing);
        expect(find.text('OR'), findsNothing);
        expect(
          find.widgetWithText(ElevatedButton, 'Create Account'),
          findsOneWidget,
        );
      },
    );

    testWidgets(
      'LoginScreen in invite_only shows balanced Email OTP and Password options without Google Sign-In',
      (WidgetTester tester) async {
        fakeApi.mockAuthMode = 'invite_only';
        await authProvider.refreshAuthMode();

        await tester.pumpWidget(
          _wrapWithProvider(const LoginScreen(), authProvider),
        );
        await tester.pumpAndSettle();

        expect(find.text('Invite-Only Beta Access'), findsOneWidget);
        expect(find.text('Choose Sign-In Method'), findsOneWidget);
        expect(find.text('Continue with Email OTP'), findsOneWidget);
        expect(find.text('Sign In with Password'), findsOneWidget);
        expect(find.byType(AppButton), findsNWidgets(2));
        expect(find.text('Continue with Google'), findsNothing);
        expect(find.text('OR'), findsNothing);

        // Verify balanced sizing on both choice buttons
        final otpSize = tester.getSize(
          find.widgetWithText(ElevatedButton, 'Continue with Email OTP'),
        );
        final pwSize = tester.getSize(
          find.widgetWithText(OutlinedButton, 'Sign In with Password'),
        );
        expect(otpSize.height, equals(pwSize.height));
        expect(otpSize.width, equals(pwSize.width));
      },
    );

    testWidgets(
      'Selecting Continue with Email OTP preserves invite-only checks and reaches OTP step',
      (WidgetTester tester) async {
        fakeApi.mockAuthMode = 'invite_only';
        await authProvider.refreshAuthMode();

        await tester.pumpWidget(
          _wrapWithProvider(const LoginScreen(), authProvider),
        );
        await tester.pumpAndSettle();

        await tester.tap(find.text('Continue with Email OTP'));
        await tester.pumpAndSettle();

        expect(find.text('Tester Sign In'), findsOneWidget);
        expect(find.text('Send Verification Code'), findsOneWidget);

        // Unapproved email is rejected cleanly
        await tester.enterText(
          find.byType(TextFormField).first,
          'unapproved@example.com',
        );
        await tester.tap(find.text('Send Verification Code'));
        await tester.pumpAndSettle();

        expect(
          find.textContaining('Access is restricted to invited testers'),
          findsOneWidget,
        );
        expect(find.text('Verify Your Email'), findsNothing);

        // Approved email advances to 6-digit OTP verification
        await tester.enterText(
          find.byType(TextFormField).first,
          'tester@example.com',
        );
        await tester.tap(find.text('Send Verification Code'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 50));

        expect(find.text('Verify Your Email'), findsOneWidget);
        expect(find.text('Verify Code'), findsOneWidget);
      },
    );

    testWidgets(
      'Selecting Sign In with Password validates fields, surfaces errors, and returns to options cleanly',
      (WidgetTester tester) async {
        fakeApi.mockAuthMode = 'invite_only';
        await authProvider.refreshAuthMode();

        await tester.pumpWidget(
          _wrapWithProvider(const LoginScreen(), authProvider),
        );
        await tester.pumpAndSettle();

        await tester.tap(find.text('Sign In with Password'));
        await tester.pumpAndSettle();

        expect(find.text('Password Sign In'), findsOneWidget);
        expect(find.byType(TextFormField), findsNWidgets(2));

        // Empty validation matches existing password login behavior
        await tester.tap(find.widgetWithText(ElevatedButton, 'Sign In'));
        await tester.pumpAndSettle();
        expect(find.text('Email address is required'), findsOneWidget);
        expect(find.text('Password is required'), findsOneWidget);

        // Invalid credentials / unapproved user error banner preserved
        fakeApi.shouldThrowLogin = true;
        fakeApi.loginException = const ApiException(
          message: 'Access is restricted to invited testers.',
          statusCode: 403,
        );
        await tester.enterText(
          find.byType(TextFormField).first,
          'tester@example.com',
        );
        await tester.enterText(find.byType(TextFormField).last, 'Password123!');
        await tester.tap(find.widgetWithText(ElevatedButton, 'Sign In'));
        await tester.pumpAndSettle();
        expect(
          find.text('Access is restricted to invited testers.'),
          findsOneWidget,
        );

        // Back link returns cleanly to method selection
        await tester.tap(find.text('Back to sign-in options'));
        await tester.pumpAndSettle();
        expect(find.text('Choose Sign-In Method'), findsOneWidget);
        expect(find.text('Continue with Email OTP'), findsOneWidget);
        expect(find.text('Sign In with Password'), findsOneWidget);
      },
    );
  });
}
