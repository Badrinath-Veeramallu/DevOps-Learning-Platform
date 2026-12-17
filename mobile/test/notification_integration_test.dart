import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import 'package:devops_learning_app/core/router/route_names.dart';
import 'package:devops_learning_app/core/theme/app_theme.dart';
import 'package:devops_learning_app/features/notifications/screens/notification_preferences_screen.dart';
import 'package:devops_learning_app/features/notifications/services/push_notification_service.dart';
import 'package:devops_learning_app/features/profile/screens/profile_screen.dart';
import 'package:devops_learning_app/models/user_model.dart';
import 'package:devops_learning_app/providers/auth_provider.dart';

import 'auth_provider_test.dart';

class _NotificationTestApiClient extends FakeApiClient {
  int getPrefsCalls = 0;
  int updatePrefsCalls = 0;
  Map<String, dynamic>? lastSavedNotifications;
  String? lastSavedTimezone;

  Map<String, dynamic> storedNotifications = {
    'streakWarning': {'enabled': true, 'time': '20:00'},
    'threeDayMilestone': {'enabled': true},
    'sevenDayMilestone': {'enabled': false},
    'twoDayInactivity': {'enabled': true, 'time': '10:00'},
    'quietHours': {'enabled': true, 'start': '22:00', 'end': '08:00'},
  };

  _NotificationTestApiClient({required super.storageService});

  @override
  Future<Map<String, dynamic>> getNotificationPreferences({
    String? timezone,
  }) async {
    getPrefsCalls++;
    return {
      'success': true,
      'preferences': {
        'timezone': timezone ?? 'Asia/Kolkata',
        'notifications': storedNotifications,
      },
      'canUseDeveloperTools': true,
      'registeredDevicesCount': 1,
      'fcmStatus': {'configured': true, 'error': null},
    };
  }

  @override
  Future<Map<String, dynamic>> updateNotificationPreferences({
    String? timezone,
    required Map<String, dynamic> notifications,
  }) async {
    updatePrefsCalls++;
    lastSavedTimezone = timezone;
    lastSavedNotifications = notifications;
    storedNotifications = notifications;
    return {
      'success': true,
      'preferences': {
        'timezone': timezone ?? 'Asia/Kolkata',
        'notifications': storedNotifications,
      },
    };
  }
}

void main() {
  testWidgets(
    'ProfileScreen displays Notification Preferences card and navigates to NotificationPreferencesScreen',
    (WidgetTester tester) async {
      final storage = MockSecureStorageService();
      await storage.saveToken('jwt_test_token');
      final api = _NotificationTestApiClient(storageService: storage);
      api.mockUser = const UserModel(
        id: 'user-1',
        name: 'Test User',
        email: 'test@example.com',
        isEmailVerified: true,
        authProvider: 'local',
      );

      final authProvider = AuthProvider(
        apiClient: api,
        storageService: storage,
        googleAuthService: MockGoogleAuthService(),
      );
      await authProvider.checkAuthStatus();

      final router = GoRouter(
        initialLocation: RouteNames.profile,
        routes: [
          GoRoute(
            path: RouteNames.profile,
            builder: (_, _) => const ProfileScreen(),
          ),
          GoRoute(
            path: RouteNames.notificationSettings,
            builder: (_, _) => NotificationPreferencesScreen(
              apiClient: api,
              permissionStatusLoader: () async =>
                  AuthorizationStatus.authorized,
              timezoneLoader: () async => 'Asia/Kolkata',
            ),
          ),
        ],
      );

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

      expect(find.text('Settings'), findsOneWidget);
      expect(find.text('Notification Preferences'), findsOneWidget);
      expect(
        find.text('Streak warnings, milestones, quiet hours'),
        findsOneWidget,
      );

      final tile = find.byKey(
        const Key('profile_notification_preferences_tile'),
      );
      await tester.ensureVisible(tile);
      await tester.tap(tile);
      await tester.pumpAndSettle();

      expect(find.byType(NotificationPreferencesScreen), findsOneWidget);
      expect(api.getPrefsCalls, equals(1));
      expect(find.text('Save Preferences'), findsOneWidget);

      final saveBtn = find.text('Save Preferences');
      await tester.ensureVisible(saveBtn);
      await tester.tap(saveBtn);
      await tester.pumpAndSettle();

      expect(api.updatePrefsCalls, equals(1));
      expect(api.lastSavedTimezone, equals('Asia/Kolkata'));
      expect(
        find.text('Notification preferences saved and synced.'),
        findsOneWidget,
      );
    },
  );

  test(
    'PushNotificationService safely handles sync before Firebase init',
    () async {
      final service = PushNotificationService();
      service.dispose();
      await service.syncOnAuthenticatedSession();
      expect(service.isFirebaseReady, isFalse);
      expect(
        PushNotificationService.resolveRouteForPayload({
          'type': 'streak_warning',
        }),
        equals(RouteNames.dashboard),
      );
    },
  );
}

