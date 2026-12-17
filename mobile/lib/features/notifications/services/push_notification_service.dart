import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:flutter_timezone/flutter_timezone.dart';
import 'package:go_router/go_router.dart';

import '../../../core/api/api_client.dart';
import '../../../core/router/route_names.dart';
import '../../../core/storage/secure_storage_service.dart';

const String kNotificationChannelId = 'devops_learning_notifications';
const String kNotificationChannelName = 'DevOps Learning Alerts';
const String kNotificationChannelDesc =
    'Streak warnings, milestone achievements, and learning return reminders.';

const String _kDeviceIdStorageKey = 'notif_device_id_v1';
const String _kPermissionPromptedKey = 'notif_permission_prompted_v1';

/// Top-level background FCM message handler for background/terminated states.
@pragma('vm:entry-point')
Future<void> firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  try {
    if (Firebase.apps.isEmpty) {
      await Firebase.initializeApp();
    }
  } catch (e) {
    debugPrint('[PushNotifications] Background Firebase init skipped: $e');
  }
}

/// Manages Firebase Cloud Messaging (FCM), local foreground notification
/// presentation, permission requests, token lifecycle, and tap navigation.
class PushNotificationService {
  static final PushNotificationService _instance =
      PushNotificationService._internal();
  factory PushNotificationService() => _instance;
  PushNotificationService._internal();

  final FlutterLocalNotificationsPlugin _localNotifications =
      FlutterLocalNotificationsPlugin();

  ApiClient? _apiClient;
  ISecureStorageService? _storageService;
  GoRouter? _router;

  bool _initialized = false;
  bool _firebaseReady = false;
  bool _pendingAuthSync = false;
  String? _fcmToken;
  String? _lastRegisteredToken;
  int? _lastRegisteredTokenVersion;
  String? _pendingNavigationRoute;
  Future<void>? _initFuture;
  Future<void>? _syncFuture;
  Future<void>? _registerFuture;
  String? _inFlightRegisterToken;
  int? _inFlightRegisterVersion;
  StreamSubscription<RemoteMessage>? _onMessageSub;
  StreamSubscription<RemoteMessage>? _onMessageOpenedSub;
  StreamSubscription<String>? _onTokenRefreshSub;

  bool get isFirebaseReady => _firebaseReady;
  String? get currentFcmToken => _fcmToken;

  /// Resolves the target route for a notification tap payload.
  static String resolveRouteForPayload(Map<String, dynamic> data) {
    final type = (data['type'] ?? '').toString();
    final explicitRoute = (data['route'] ?? '').toString().trim();

    if (explicitRoute.startsWith('/')) {
      return explicitRoute;
    }

    switch (type) {
      case 'streak_warning':
      case 'three_day_milestone':
      case 'seven_day_milestone':
      case 'two_day_inactivity':
      default:
        return RouteNames.dashboard;
    }
  }

  /// Initializes Firebase, local notifications, and FCM listeners safely.
  Future<void> initialize({
    required ApiClient apiClient,
    required ISecureStorageService storageService,
    required GoRouter router,
  }) async {
    _apiClient = apiClient;
    _storageService = storageService;
    _router = router;

    if (_initFuture != null) {
      return _initFuture!;
    }
    if (_initialized) return;
    _initialized = true;

    _initFuture = _performInitialization();
    return _initFuture!;
  }

  Future<void> _performInitialization() async {
    await _initLocalNotifications();
    await _initFirebaseMessaging();

    if (_firebaseReady) {
      bool hasAuth = false;
      try {
        hasAuth = await _storageService?.hasToken() ?? false;
      } catch (_) {}

      if (_pendingAuthSync || hasAuth) {
        _pendingAuthSync = false;
        await syncOnAuthenticatedSession();
      }
    }
  }

  Future<void> _initLocalNotifications() async {
    try {
      const androidSettings = AndroidInitializationSettings(
        '@mipmap/ic_launcher',
      );
      const darwinSettings = DarwinInitializationSettings(
        requestAlertPermission: false,
        requestBadgePermission: false,
        requestSoundPermission: false,
      );
      const initSettings = InitializationSettings(
        android: androidSettings,
        iOS: darwinSettings,
      );

      await _localNotifications.initialize(
        settings: initSettings,
        onDidReceiveNotificationResponse: (NotificationResponse response) {
          final payload = response.payload;
          if (payload != null && payload.isNotEmpty) {
            try {
              final data = jsonDecode(payload) as Map<String, dynamic>;
              handleNotificationTapData(data);
            } catch (_) {
              handleNotificationTapData({'route': RouteNames.dashboard});
            }
          }
        },
      );

      final androidPlugin = _localNotifications
          .resolvePlatformSpecificImplementation<
            AndroidFlutterLocalNotificationsPlugin
          >();
      if (androidPlugin != null) {
        await androidPlugin.createNotificationChannel(
          const AndroidNotificationChannel(
            kNotificationChannelId,
            kNotificationChannelName,
            description: kNotificationChannelDesc,
            importance: Importance.high,
          ),
        );
      }
    } catch (e) {
      debugPrint('[PushNotifications] Local notifications init skipped: $e');
    }
  }

  Future<void> _initFirebaseMessaging() async {
    try {
      if (Firebase.apps.isEmpty) {
        await Firebase.initializeApp();
      }
      _firebaseReady = true;
    } catch (e) {
      _firebaseReady = false;
      debugPrint(
        '[PushNotifications] Firebase unavailable (missing google-services.json or test env): $e',
      );
      return;
    }

    try {
      FirebaseMessaging.onBackgroundMessage(firebaseMessagingBackgroundHandler);

      await FirebaseMessaging.instance
          .setForegroundNotificationPresentationOptions(
            alert: true,
            badge: true,
            sound: true,
          );

      // Foreground messages -> present using local notifications channel
      await _onMessageSub?.cancel();
      _onMessageSub = FirebaseMessaging.onMessage.listen((RemoteMessage msg) {
        _presentForegroundNotification(msg);
      });

      // Background tap -> navigate
      await _onMessageOpenedSub?.cancel();
      _onMessageOpenedSub = FirebaseMessaging.onMessageOpenedApp.listen((
        RemoteMessage msg,
      ) {
        handleNotificationTapData(msg.data);
      });

      // Terminated cold-start tap -> queue navigation until auth completes
      final initialMessage = await FirebaseMessaging.instance
          .getInitialMessage();
      if (initialMessage != null) {
        handleNotificationTapData(initialMessage.data);
      }

      // Token registration & refresh -> update backend registration
      await _onTokenRefreshSub?.cancel();
      _onTokenRefreshSub = FirebaseMessaging.instance.onTokenRefresh.listen((
        String newToken,
      ) {
        _fcmToken = newToken;
        _registerTokenWithBackend(newToken);
      });
    } catch (e) {
      debugPrint('[PushNotifications] FCM listener setup error: $e');
    }
  }

  Future<void> _presentForegroundNotification(RemoteMessage message) async {
    final notification = message.notification;
    final title =
        notification?.title ??
        (message.data['title'] as String?) ??
        'DevOps Learning Platform';
    final body = notification?.body ?? (message.data['body'] as String?) ?? '';

    try {
      await _localNotifications.show(
        id: message.hashCode & 0x7fffffff,
        title: title,
        body: body,
        notificationDetails: const NotificationDetails(
          android: AndroidNotificationDetails(
            kNotificationChannelId,
            kNotificationChannelName,
            channelDescription: kNotificationChannelDesc,
            importance: Importance.high,
            priority: Priority.high,
            icon: '@mipmap/ic_launcher',
          ),
          iOS: DarwinNotificationDetails(
            presentAlert: true,
            presentBadge: true,
            presentSound: true,
          ),
        ),
        payload: jsonEncode(message.data),
      );
    } catch (e) {
      debugPrint(
        '[PushNotifications] Foreground notification display error: $e',
      );
    }
  }

  /// Handles notification taps across foreground, background, and terminated states.
  void handleNotificationTapData(Map<String, dynamic> data) {
    final route = resolveRouteForPayload(data);
    final recordId = (data['recordId'] ?? '').toString().trim();

    if (recordId.isNotEmpty && _apiClient != null) {
      _apiClient!
          .markNotificationRead(recordId)
          .catchError((_) => <String, dynamic>{});
    }

    if (_router == null) {
      _pendingNavigationRoute = route;
      return;
    }

    try {
      _pendingNavigationRoute = route;
      _router!.go(route);
    } catch (e) {
      debugPrint('[PushNotifications] Navigation error: $e');
    }
  }

  /// Flushes any pending notification route once the user is authenticated.
  void flushPendingNavigation() {
    final route = _pendingNavigationRoute;
    if (route != null && _router != null) {
      _pendingNavigationRoute = null;
      _router!.go(route);
    }
  }

  /// Returns current OS authorization status (`authorized`, `provisional`, `denied`, `notDetermined`, or `unavailable`).
  Future<AuthorizationStatus> getPermissionStatus() async {
    if (!_firebaseReady) return AuthorizationStatus.notDetermined;
    try {
      final settings = await FirebaseMessaging.instance
          .getNotificationSettings();
      return settings.authorizationStatus;
    } catch (_) {
      return AuthorizationStatus.notDetermined;
    }
  }

  /// Explicitly requests permission from the Settings screen.
  Future<AuthorizationStatus> requestPermissionExplicitly() async {
    if (!_firebaseReady) return AuthorizationStatus.notDetermined;
    try {
      final settings = await FirebaseMessaging.instance.requestPermission(
        alert: true,
        badge: true,
        sound: true,
      );
      await _storageService?.write(_kPermissionPromptedKey, 'true');
      if (settings.authorizationStatus == AuthorizationStatus.authorized ||
          settings.authorizationStatus == AuthorizationStatus.provisional) {
        await syncDeviceToken();
      }
      return settings.authorizationStatus;
    } catch (e) {
      debugPrint('[PushNotifications] Permission request error: $e');
      return AuthorizationStatus.denied;
    }
  }

  /// Called after login / session restoration: requests permission only if not yet decided,
  /// retrieves the FCM token, and registers device + timezone with the Node.js backend.
  Future<void> syncOnAuthenticatedSession() async {
    if (!_firebaseReady) {
      if (_initFuture != null) {
        _pendingAuthSync = true;
        await _initFuture!;
      }
      if (!_firebaseReady) return;
    }

    if (_syncFuture != null) {
      return _syncFuture!;
    }

    final future = _doSyncOnAuthenticatedSession();
    _syncFuture = future;
    try {
      await future;
    } finally {
      if (identical(_syncFuture, future)) {
        _syncFuture = null;
      }
    }
  }

  Future<void> _doSyncOnAuthenticatedSession() async {
    if (!_firebaseReady) return;
    try {
      final hasAuth = await _storageService?.hasToken() ?? false;
      if (!hasAuth) return;

      final current = await FirebaseMessaging.instance
          .getNotificationSettings();
      final alreadyPrompted = await _storageService?.read(
        _kPermissionPromptedKey,
      );

      if (current.authorizationStatus == AuthorizationStatus.notDetermined &&
          alreadyPrompted != 'true') {
        await FirebaseMessaging.instance.requestPermission(
          alert: true,
          badge: true,
          sound: true,
        );
        await _storageService?.write(_kPermissionPromptedKey, 'true');
      }

      await syncDeviceToken();
    } catch (e) {
      debugPrint('[PushNotifications] syncOnAuthenticatedSession error: $e');
    }
  }

  Future<void> syncDeviceToken() async {
    if (!_firebaseReady) return;
    try {
      final token = await FirebaseMessaging.instance.getToken();
      if (token != null && token.isNotEmpty) {
        _fcmToken = token;
        await _registerTokenWithBackend(token);
      }
    } catch (e) {
      debugPrint('[PushNotifications] getToken error: $e');
    }
  }

  Future<String> getLocalTimeZoneIdentifier() async {
    try {
      final info = await FlutterTimezone.getLocalTimezone().timeout(
        const Duration(seconds: 1),
      );
      if (info.identifier.isNotEmpty) {
        return info.identifier;
      }
    } catch (e) {
      debugPrint('[PushNotifications] Timezone lookup fallback to UTC: $e');
    }
    return 'UTC';
  }

  Future<String> _getOrCreateDeviceId() async {
    final existing = await _storageService?.read(_kDeviceIdStorageKey);
    if (existing != null && existing.isNotEmpty) {
      return existing;
    }
    final rnd = Random.secure();
    final bytes = List<int>.generate(12, (_) => rnd.nextInt(256));
    final generated =
        'dev_${bytes.map((b) => b.toRadixString(16).padLeft(2, '0')).join()}';
    await _storageService?.write(_kDeviceIdStorageKey, generated);
    return generated;
  }

  Future<void> _registerTokenWithBackend(String token) async {
    if (_apiClient == null || _storageService == null) return;
    final hasAuth = await _storageService!.hasToken();
    if (!hasAuth) return;

    final tokenVersion = _storageService!.tokenVersion;
    if (_lastRegisteredToken == token &&
        _lastRegisteredTokenVersion == tokenVersion) {
      return;
    }

    if (_registerFuture != null &&
        _inFlightRegisterToken == token &&
        _inFlightRegisterVersion == tokenVersion) {
      return _registerFuture!;
    }

    final future = () async {
      try {
        final tz = await getLocalTimeZoneIdentifier();
        final deviceId = await _getOrCreateDeviceId();
        final platform = defaultTargetPlatform == TargetPlatform.iOS
            ? 'ios'
            : 'android';

        await _apiClient!.registerDeviceToken(
          token: token,
          platform: platform,
          deviceId: deviceId,
          timezone: tz,
        );
        _lastRegisteredToken = token;
        _lastRegisteredTokenVersion = tokenVersion;
      } catch (e) {
        debugPrint('[PushNotifications] Token registration failed: $e');
      }
    }();

    _inFlightRegisterToken = token;
    _inFlightRegisterVersion = tokenVersion;
    _registerFuture = future;
    try {
      await future;
    } finally {
      if (identical(_registerFuture, future)) {
        _registerFuture = null;
        _inFlightRegisterToken = null;
        _inFlightRegisterVersion = null;
      }
    }
  }

  /// Unregisters the current device token before clearing the JWT on logout.
  Future<void> unregisterOnLogout() async {
    _pendingAuthSync = false;
    _lastRegisteredToken = null;
    _lastRegisteredTokenVersion = null;
    if (_apiClient == null || _storageService == null) return;
    try {
      final hasAuth = await _storageService!.hasToken();
      if (!hasAuth) return;
      final deviceId = await _storageService!.read(_kDeviceIdStorageKey);
      if ((_fcmToken != null && _fcmToken!.isNotEmpty) ||
          (deviceId != null && deviceId.isNotEmpty)) {
        await _apiClient!.unregisterDeviceToken(
          token: _fcmToken,
          deviceId: deviceId,
        );
      }
    } catch (e) {
      debugPrint('[PushNotifications] Unregister on logout ignored: $e');
    }
  }

  void dispose() {
    _onMessageSub?.cancel();
    _onMessageOpenedSub?.cancel();
    _onTokenRefreshSub?.cancel();
    _onMessageSub = null;
    _onMessageOpenedSub = null;
    _onTokenRefreshSub = null;
    _initialized = false;
    _firebaseReady = false;
    _pendingAuthSync = false;
    _initFuture = null;
    _syncFuture = null;
    _registerFuture = null;
    _lastRegisteredToken = null;
    _lastRegisteredTokenVersion = null;
  }
}
