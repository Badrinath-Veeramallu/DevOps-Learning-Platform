import 'package:flutter/foundation.dart';

import '../core/api/api_client.dart';
import '../core/api/api_exceptions.dart';
import '../core/auth/google_auth_service.dart';
import '../core/storage/secure_storage_service.dart';
import '../features/arena/services/battle_socket_service.dart';
import '../features/notifications/services/push_notification_service.dart';
import '../features/pathway/data/activity_service.dart';
import '../features/pathway/data/progress_service.dart';
import '../models/learning_points_model.dart';
import '../models/user_model.dart';

/// Central state manager for authentication and user sessions.
///
/// Utilizes Flutter's [ChangeNotifier] to broadcast state updates to widgets.
class AuthProvider extends ChangeNotifier {
  final ApiClient apiClient;
  final ISecureStorageService storageService;
  final IGoogleAuthService googleAuthService;

  static const String _envAuthMode = String.fromEnvironment(
    'AUTH_MODE',
    defaultValue: '',
  );

  static String _resolveDefaultAuthMode() {
    final configured = _envAuthMode.trim().toLowerCase();
    if (configured == 'invite_only' || configured == 'normal') {
      return configured;
    }
    // Fail closed in release builds when the backend mode has not been verified.
    return kReleaseMode ? 'invite_only' : 'normal';
  }

  UserModel? _user;
  bool _isLoading = false;
  String? _errorMessage;
  bool _isInitialized = false;
  String _authMode = _resolveDefaultAuthMode();
  bool _authModeLoaded = false;
  bool _authModeReachable = true;
  String? _authModeError;

  AuthProvider({
    required this.apiClient,
    required this.storageService,
    IGoogleAuthService? googleAuthService,
  }) : googleAuthService = googleAuthService ?? GoogleAuthService();

  // Public Getters
  UserModel? get user => _user;
  bool get isAuthenticated => _user != null;
  bool get isLoading => _isLoading;
  String? get errorMessage => _errorMessage;
  bool get isInitialized => _isInitialized || _user != null;
  String get authMode => _authMode;
  bool get authModeLoaded => _authModeLoaded;
  bool get authModeReachable => _authModeReachable;
  String? get authModeError => _authModeError;
  bool get isInviteOnly => _authMode == 'invite_only';

  /// Fetch active backend authentication mode (`normal` or `invite_only`).
  Future<String> refreshAuthMode({bool notify = true}) async {
    try {
      final mode = await apiClient.getAuthMode();
      _authMode = mode == 'invite_only' ? 'invite_only' : 'normal';
      _authModeReachable = true;
      _authModeError = null;
    } catch (_) {
      _authModeReachable = false;
      _authModeError = 'Unable to connect to the LearnOps server. Check your internet connection and tap Retry.';
      // Never downgrade an invite-only or release session back to open registration while offline.
      if (kReleaseMode || _authMode == 'invite_only') {
        _authMode = 'invite_only';
      }
    } finally {
      _authModeLoaded = true;
      if (notify) {
        notifyListeners();
      }
    }
    return _authMode;
  }

  /// Check whether an authenticated session exists on app startup.
  Future<void> checkAuthStatus() async {
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();

    try {
      await refreshAuthMode(notify: false);
      final hasToken = await storageService.hasToken();
      if (!hasToken) {
        _user = null;
        _isInitialized = true;
        _isLoading = false;
        notifyListeners();
        return;
      }

      // Validate session with the backend
      final verifiedUser = await apiClient.getMe();
      _user = verifiedUser;
    } on ApiException catch (e) {
      if (e.statusCode == 401 || e.statusCode == 403) {
        // Token has expired or is invalid -> safely wipe it
        await storageService.deleteToken();
        _user = null;
      } else {
        // Network timeout / temporary connectivity failure:
        // Do NOT wipe potentially valid credentials if the server is simply offline
        _errorMessage = e.message;
      }
    } catch (_) {
      _user = null;
    } finally {
      _isLoading = false;
      _isInitialized = true;
      notifyListeners();
    }
  }

  /// Authenticate user credentials.
  Future<void> login({required String email, required String password}) async {
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();

    try {
      final result = await apiClient.login(email: email, password: password);

      if (_user == null || _user!.id != result.user.id) {
        ProgressService().clearCache();
        ActivityService().clearCache();
      }

      // Securely persist token in Android KeyStore
      await storageService.saveToken(result.token);
      _user = result.user;
      _isInitialized = true;
      _errorMessage = null;
    } on ApiException catch (e) {
      _errorMessage = e.message;
      rethrow;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  /// Register a new account (triggers OTP dispatch on backend).
  Future<Map<String, dynamic>> register({
    required String name,
    required String email,
    required String password,
    String? username,
  }) async {
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();

    try {
      final cleanUser = username?.trim();
      final response = (cleanUser != null && cleanUser.isNotEmpty)
          ? await apiClient.registerWithUsername(
              name: name,
              email: email,
              password: password,
              username: cleanUser,
            )
          : await apiClient.register(
              name: name,
              email: email,
              password: password,
            );
      _errorMessage = null;
      return response;
    } on ApiException catch (e) {
      _errorMessage = e.message;
      rethrow;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  /// Check live availability for a proposed username handle.
  Future<({bool available, String username, String message})>
  checkUsernameAvailability(String username) {
    return apiClient.checkUsernameAvailability(username);
  }

  /// Set the authenticated user's one-time unique username.
  Future<UserModel> setUsername(String username) async {
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();

    try {
      final updatedUser = await apiClient.setUsername(username);
      _user = updatedUser;
      _errorMessage = null;
      return updatedUser;
    } on ApiException catch (e) {
      _errorMessage = e.message;
      rethrow;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  /// Verify email with the 6-digit OTP and establish session.
  Future<void> verifyEmail({required String email, required String otp}) async {
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();

    try {
      final result = await apiClient.verifyEmail(email: email, otp: otp);

      if (_user == null || _user!.id != result.user.id) {
        ProgressService().clearCache();
        ActivityService().clearCache();
      }

      await storageService.saveToken(result.token);
      _user = result.user;
      _isInitialized = true;
      _errorMessage = null;
    } on ApiException catch (e) {
      _errorMessage = e.message;
      rethrow;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  /// Resend a verification OTP.
  Future<String> resendOtp({required String email}) async {
    _errorMessage = null;
    notifyListeners();

    try {
      final message = await apiClient.resendOtp(email: email);
      return message;
    } on ApiException catch (e) {
      _errorMessage = e.message;
      rethrow;
    }
  }

  /// Request a 6-digit invite-only verification OTP (`POST /api/auth/invite/request-otp`).
  Future<
    ({
      String message,
      String email,
      int expiresInSeconds,
      int resendCooldownSeconds,
    })
  >
  requestInviteOtp(String email) async {
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();

    try {
      return await apiClient.requestInviteOtp(email);
    } on ApiException catch (e) {
      _errorMessage = e.message;
      rethrow;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  /// Verify a 6-digit invite OTP (`POST /api/auth/invite/verify-otp`).
  Future<
    ({
      bool verified,
      bool requiresPasswordSetup,
      bool isExistingUser,
      UserModel? user,
      String? setupToken,
      String? email,
      String? name,
      String? username,
      String message,
    })
  >
  verifyInviteOtp({required String email, required String otp}) async {
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();

    try {
      final result = await apiClient.verifyInviteOtp(email: email, otp: otp);
      if (!result.requiresPasswordSetup &&
          result.token != null &&
          result.user != null) {
        if (_user == null || _user!.id != result.user!.id) {
          ProgressService().clearCache();
          ActivityService().clearCache();
        }
        await storageService.saveToken(result.token!);
        _user = result.user;
        _isInitialized = true;
      }
      _errorMessage = null;
      return (
        verified: result.verified,
        requiresPasswordSetup: result.requiresPasswordSetup,
        isExistingUser: result.isExistingUser,
        user: result.user,
        setupToken: result.setupToken,
        email: result.email,
        name: result.name,
        username: result.username,
        message: result.message,
      );
    } on ApiException catch (e) {
      _errorMessage = e.message;
      rethrow;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  /// Complete invite-only username + strong password setup (`POST /api/auth/invite/complete`).
  Future<UserModel> completeInviteAuth({
    required String setupToken,
    required String password,
    String? name,
    String? username,
  }) async {
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();

    try {
      final result = await apiClient.completeInviteAuth(
        setupToken: setupToken,
        password: password,
        name: name,
        username: username,
      );
      if (_user == null || _user!.id != result.user.id) {
        ProgressService().clearCache();
        ActivityService().clearCache();
      }
      await storageService.saveToken(result.token);
      _user = result.user;
      _isInitialized = true;
      _errorMessage = null;
      return result.user;
    } on ApiException catch (e) {
      _errorMessage = e.message;
      rethrow;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  /// Authenticate using Google OAuth.
  ///
  /// Returns `true` if authentication succeeded and session was saved.
  /// Returns `false` if the user dismissed the Google prompt.
  Future<bool> loginWithGoogle() async {
    debugPrint('[AuthProvider] loginWithGoogle: initiated');
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();

    try {
      final idToken = await googleAuthService.signIn();
      if (idToken == null) {
        debugPrint(
          '[AuthProvider] loginWithGoogle: signIn returned null (cancelled)',
        );
        _isLoading = false;
        notifyListeners();
        return false;
      }

      debugPrint(
        '[AuthProvider] loginWithGoogle: sending ID token to backend...',
      );
      final result = await apiClient.googleLogin(idToken: idToken);
      debugPrint(
        '[AuthProvider] loginWithGoogle: backend response successful. user=${result.user.name}, email=${result.user.email}',
      );

      if (_user == null || _user!.id != result.user.id) {
        ProgressService().clearCache();
        ActivityService().clearCache();
      }

      await storageService.saveToken(result.token);
      _user = result.user;
      _isInitialized = true;
      _errorMessage = null;
      debugPrint(
        '[AuthProvider] loginWithGoogle: session token saved. isAuthenticated=$isAuthenticated',
      );
      return true;
    } on ApiException catch (e) {
      debugPrint(
        '[AuthProvider] loginWithGoogle: ApiException: ${e.message} (status: ${e.statusCode})',
      );
      _errorMessage = e.message;
      rethrow;
    } catch (e, stack) {
      debugPrint(
        '[AuthProvider] loginWithGoogle: unexpected error: $e\n$stack',
      );
      _errorMessage = e.toString();
      rethrow;
    } finally {
      _isLoading = false;
      notifyListeners();
      debugPrint(
        '[AuthProvider] loginWithGoogle: finished. isLoading=$_isLoading, isAuthenticated=$isAuthenticated',
      );
    }
  }

  /// Update the authenticated user's profile name.
  Future<UserModel> updateProfile({required String name}) async {
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();

    try {
      final updatedUser = await apiClient.updateProfile(name: name);
      _user = updatedUser;
      _errorMessage = null;
      return updatedUser;
    } on ApiException catch (e) {
      _errorMessage = e.message;
      rethrow;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  /// Update profile name, bio, and privacy flags.
  Future<UserModel> updateProfileDetails({
    String? name,
    String? bio,
    UserPrivacyModel? privacy,
  }) async {
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();

    try {
      final updatedUser = await apiClient.updateProfileDetails(
        name: name,
        bio: bio,
        privacy: privacy,
      );
      _user = updatedUser;
      _errorMessage = null;
      return updatedUser;
    } on ApiException catch (e) {
      _errorMessage = e.message;
      rethrow;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  /// Log out by wiping the token from secure storage, clearing caches, and resetting state.
  Future<void> logout() async {
    try {
      BattleSocketService().disconnect();
    } catch (_) {}
    try {
      await PushNotificationService().unregisterOnLogout();
    } catch (_) {}
    try {
      if (await storageService.hasToken()) {
        await apiClient.logout();
      }
    } catch (_) {}
    await storageService.deleteToken();
    try {
      await googleAuthService.signOut();
    } catch (_) {}
    ProgressService().clearCache();
    ActivityService().clearCache();
    _user = null;
    _errorMessage = null;
    _isInitialized = true;
    notifyListeners();
  }

  /// Update the locally cached Learning Points wallet without mutating auth state.
  void updateWallet(LpWalletModel wallet) {
    if (_user == null) return;
    if (_user!.learningPoints.balance == wallet.balance &&
        _user!.learningPoints.totalEarned == wallet.totalEarned &&
        _user!.learningPoints.totalSpent == wallet.totalSpent) {
      return;
    }
    _user = _user!.copyWith(learningPoints: wallet);
    notifyListeners();
  }

  /// Clear any active error message.
  void clearError() {
    if (_errorMessage != null) {
      _errorMessage = null;
      notifyListeners();
    }
  }
}
