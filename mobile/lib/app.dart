import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import 'core/api/api_client.dart';
import 'core/config/app_config.dart';
import 'core/router/app_router.dart';
import 'core/storage/secure_storage_service.dart';
import 'core/theme/app_theme.dart';
import 'features/arena/services/battle_socket_service.dart';
import 'features/arena/widgets/battle_invitation_overlay.dart';
import 'features/notifications/services/push_notification_service.dart';
import 'features/pathway/data/activity_service.dart';
import 'features/pathway/data/progress_service.dart';
import 'providers/auth_provider.dart';

/// Root application widget.
///
/// Sets up:
/// - Dependency injection via Provider
/// - Session restoration on startup (`checkAuthStatus()`)
/// - Dynamic GoRouter with authentication guards
/// - Cyber Midnight dark theme
class DevOpsLearningApp extends StatefulWidget {
  final ISecureStorageService? storageService;
  final ApiClient? apiClient;
  final AuthProvider? authProvider;

  const DevOpsLearningApp({
    super.key,
    this.storageService,
    this.apiClient,
    this.authProvider,
  });

  @override
  State<DevOpsLearningApp> createState() => _DevOpsLearningAppState();
}

class _DevOpsLearningAppState extends State<DevOpsLearningApp> {
  late final ISecureStorageService _storageService;
  late final ApiClient _apiClient;
  late final AuthProvider _authProvider;
  late final GoRouter _router;
  final ValueNotifier<bool> _introCompleted = ValueNotifier<bool>(false);
  String? _lastSyncedUserId;

  @override
  void initState() {
    super.initState();
    _storageService = widget.storageService ?? SecureStorageService();
    _apiClient = widget.apiClient ?? ApiClient(storageService: _storageService);
    ProgressService().init(
      apiClient: _apiClient,
      storageService: _storageService,
    );
    ActivityService().init(
      apiClient: _apiClient,
      storageService: _storageService,
    );
    _authProvider =
        widget.authProvider ??
        AuthProvider(apiClient: _apiClient, storageService: _storageService);
    _router = AppRouter.createRouter(
      _authProvider,
      introCompleted: _introCompleted,
      onIntroComplete: () {
        if (!_introCompleted.value) {
          _introCompleted.value = true;
        }
      },
    );
    _authProvider.addListener(_onAuthStateChanged);

    // Asynchronously restore previous session if token exists in KeyStore
    WidgetsBinding.instance.addPostFrameCallback((_) {
      PushNotificationService().initialize(
        apiClient: _apiClient,
        storageService: _storageService,
        router: _router,
      );
      if (!_authProvider.isInitialized) {
        _authProvider.checkAuthStatus();
      }
    });
  }

  void _onAuthStateChanged() {
    final user = _authProvider.user;
    if (user != null) {
      if (_lastSyncedUserId != user.id) {
        _lastSyncedUserId = user.id;
        PushNotificationService().syncOnAuthenticatedSession();
        if (user.hasUsername) {
          BattleSocketService().ensureConnected(
            storageService: _storageService,
          );
        }
      }
      PushNotificationService().flushPendingNavigation();
    } else {
      _lastSyncedUserId = null;
      BattleSocketService().disconnect();
    }
  }

  @override
  void dispose() {
    _introCompleted.dispose();
    _authProvider.removeListener(_onAuthStateChanged);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ChangeNotifierProvider<AuthProvider>.value(
      value: _authProvider,
      child: MaterialApp.router(
        title: AppConfig.appName,
        debugShowCheckedModeBanner: false,
        theme: AppTheme.lightTheme,
        routerConfig: _router,
        builder: (context, child) {
          return BattleInvitationOverlay(
            authProvider: _authProvider,
            apiClient: _apiClient,
            router: _router,
            child: child ?? const SizedBox.shrink(),
          );
        },
      ),
    );
  }
}
