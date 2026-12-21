import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

import '../../models/user_model.dart';
import '../config/app_config.dart';
import '../storage/secure_storage_service.dart';
import 'api_exceptions.dart';
import 'auth_interceptor.dart';

/// Centralized HTTP API client communicating with the Express backend.
class ApiClient {
  final Dio _dio;

  ApiClient({
    Dio? dio,
    required ISecureStorageService storageService,
    String? baseUrl,
  }) : _dio =
           dio ??
           Dio(
             BaseOptions(
               baseUrl: baseUrl ?? AppConfig.defaultBaseUrl,
               connectTimeout: const Duration(seconds: 45),
               receiveTimeout: const Duration(seconds: 30),
               headers: {
                 'Content-Type': 'application/json',
                 'Accept': 'application/json',
               },
             ),
           ) {
    _dio.interceptors.add(AuthInterceptor(storageService: storageService));
  }

  /// Register a new user account.
  ///
  /// Calls `POST /api/auth/register`.
  /// Returns a map with `{ "requireOtp": true, "email": "...", "message": "..." }`.
  Future<Map<String, dynamic>> register({
    required String name,
    required String email,
    required String password,
  }) async {
    try {
      final response = await _dio.post(
        '/auth/register',
        data: {
          'name': name.trim(),
          'email': email.trim().toLowerCase(),
          'password': password,
        },
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Verify email using the 6-digit OTP.
  ///
  /// Calls `POST /api/auth/verify-email`.
  /// Returns `{ "token": "...", "user": UserModel }`.
  Future<({String token, UserModel user})> verifyEmail({
    required String email,
    required String otp,
  }) async {
    try {
      final response = await _dio.post(
        '/auth/verify-email',
        data: {'email': email.trim().toLowerCase(), 'otp': otp.trim()},
      );

      final data = response.data as Map<String, dynamic>;
      final token = data['token'] as String;
      final userJson = data['user'] as Map<String, dynamic>;
      final user = UserModel.fromJson(userJson);

      return (token: token, user: user);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Resend a 6-digit OTP code.
  ///
  /// Calls `POST /api/auth/resend-otp`.
  Future<String> resendOtp({required String email}) async {
    try {
      final response = await _dio.post(
        '/auth/resend-otp',
        data: {'email': email.trim().toLowerCase()},
      );
      final data = response.data as Map<String, dynamic>;
      return (data['message'] ?? 'Verification code sent successfully.')
          .toString();
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Authenticate user with email and password.
  ///
  /// Calls `POST /api/auth/login`.
  /// Returns `{ "token": "...", "user": UserModel }`.
  Future<({String token, UserModel user})> login({
    required String email,
    required String password,
  }) async {
    try {
      final response = await _dio.post(
        '/auth/login',
        data: {'email': email.trim().toLowerCase(), 'password': password},
      );

      final data = response.data as Map<String, dynamic>;
      final token = data['token'] as String;
      final userJson = data['user'] as Map<String, dynamic>;
      final user = UserModel.fromJson(userJson);

      return (token: token, user: user);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Fetch currently authenticated user's profile.
  ///
  /// Calls `GET /api/auth/me`.
  Future<UserModel> getMe() async {
    try {
      final response = await _dio.get('/auth/me');
      final data = response.data as Map<String, dynamic>;
      final userJson = data['user'] as Map<String, dynamic>;
      return UserModel.fromJson(userJson);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Authenticate with a verified Google ID token.
  ///
  /// Calls existing `POST /api/auth/google`.
  /// Returns `{ "token": "...", "user": UserModel }`.
  Future<({String token, UserModel user})> googleLogin({
    required String idToken,
  }) async {
    try {
      debugPrint('[ApiClient] POST /auth/google initiating with ID token...');
      final response = await _dio.post(
        '/auth/google',
        data: {'idToken': idToken},
      );
      debugPrint(
        '[ApiClient] POST /auth/google response received: status=${response.statusCode}',
      );

      final data = response.data as Map<String, dynamic>;
      final token = data['token'] as String;
      final userJson = data['user'] as Map<String, dynamic>;
      final user = UserModel.fromJson(userJson);

      return (token: token, user: user);
    } on DioException catch (e) {
      debugPrint(
        '[ApiClient] POST /auth/google DioException: status=${e.response?.statusCode}, data=${e.response?.data}',
      );
      throw ApiException.fromDioException(e);
    }
  }

  /// Update the authenticated user's profile name.
  ///
  /// Calls `PUT /api/auth/profile`.
  /// Returns the updated [UserModel].
  Future<UserModel> updateProfile({required String name}) async {
    try {
      final response = await _dio.put(
        '/auth/profile',
        data: {'name': name.trim()},
      );
      final data = response.data as Map<String, dynamic>;
      final userJson = data['user'] as Map<String, dynamic>;
      return UserModel.fromJson(userJson);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Fetch learning pathway progress for the authenticated user.
  ///
  /// Calls `GET /api/progress/:pathwayId`.
  /// Returns `{ "success": true, "pathwayId": "git", "completedModules": [...] }`.
  Future<Map<String, dynamic>> getPathwaysStatus() async {
    try {
      final response = await _dio.get('/progress/pathways/status');
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<Map<String, dynamic>> getProgress({String pathwayId = 'git'}) async {
    try {
      final response = await _dio.get(
        '/progress/${Uri.encodeComponent(pathwayId)}',
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Toggle completion of a module on the backend.
  ///
  /// Calls `POST /api/progress/:pathwayId/toggle`.
  /// Returns `{ "success": true, "pathwayId": "git", "moduleId": "...", "isCompleted": bool, "completedModules": [...] }`.
  Future<Map<String, dynamic>> toggleProgress({
    required String moduleId,
    String pathwayId = 'git',
  }) async {
    try {
      final response = await _dio.post(
        '/progress/${Uri.encodeComponent(pathwayId)}/toggle',
        data: {'moduleId': moduleId},
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Log client activity event (e.g. lesson_viewed or animation_finished).
  ///
  /// Calls `POST /api/activity/log`.
  /// Returns `{ "success": true, "logged": bool }`.
  Future<Map<String, dynamic>> logActivity({
    required String type,
    required String stopSlug,
    String pathwayId = 'git',
  }) async {
    try {
      final response = await _dio.post(
        '/activity/log',
        data: {'type': type, 'pathwayId': pathwayId, 'stopSlug': stopSlug},
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Fetch quiz questions for a pathway.
  ///
  /// Calls `GET /api/quiz/:pathwayId`.
  Future<Map<String, dynamic>> getQuiz({required String pathwayId}) async {
    try {
      final response = await _dio.get(
        '/quiz/${Uri.encodeComponent(pathwayId)}',
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Submit quiz answers for evaluation.
  ///
  /// Calls `POST /api/quiz/:pathwayId/submit`.
  Future<Map<String, dynamic>> submitQuiz({
    required String pathwayId,
    required Map<String, int> answers,
  }) async {
    try {
      final response = await _dio.post(
        '/quiz/${Uri.encodeComponent(pathwayId)}/submit',
        data: {'answers': answers},
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Get current quiz status and eligibility.
  ///
  /// Calls `GET /api/quiz/:pathwayId/status`.
  Future<Map<String, dynamic>> getQuizStatus({
    required String pathwayId,
  }) async {
    try {
      final response = await _dio.get(
        '/quiz/${Uri.encodeComponent(pathwayId)}/status',
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Fetch aggregated daily activity counts over the last 365 days ending today.
  ///
  /// Calls `GET /api/activity?tz=...`.
  /// Returns `{ "total": int, "days": [{ "date": "YYYY-MM-DD", "count": int }] }`.
  Future<Map<String, dynamic>> getActivity({String? tz}) async {
    try {
      final queryParams = <String, dynamic>{};
      if (tz != null && tz.isNotEmpty) {
        queryParams['tz'] = tz;
      }
      final response = await _dio.get(
        '/activity',
        queryParameters: queryParams,
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Fetch fast-track quiz questions for a pathway.
  ///
  /// Calls `GET /api/quiz/:pathwayId/fast-track`.
  Future<Map<String, dynamic>> getFastTrackQuiz({
    required String pathwayId,
  }) async {
    try {
      final response = await _dio.get(
        '/quiz/${Uri.encodeComponent(pathwayId)}/fast-track',
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Submit fast-track quiz answers for evaluation.
  ///
  /// Calls `POST /api/quiz/:pathwayId/fast-track/submit`.
  Future<Map<String, dynamic>> submitFastTrackQuiz({
    required String pathwayId,
    required Map<String, int> answers,
  }) async {
    try {
      final response = await _dio.post(
        '/quiz/${Uri.encodeComponent(pathwayId)}/fast-track',
        data: {'answers': answers},
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Submit quiz answers with an optional signed session attemptToken.
  Future<Map<String, dynamic>> submitQuizWithToken({
    required String pathwayId,
    required Map<String, int> answers,
    String? attemptToken,
    bool isFastTrack = false,
  }) async {
    try {
      final pathSuffix = isFastTrack ? 'fast-track' : 'submit';
      final response = await _dio.post(
        '/quiz/${Uri.encodeComponent(pathwayId)}/$pathSuffix',
        data: {
          'answers': answers,
          if (attemptToken != null && attemptToken.isNotEmpty)
            'attemptToken': attemptToken,
        },
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Fetch learning streak metrics.
  ///
  /// Calls `GET /api/activity/streak?tz=...`.
  /// Returns `{ "success": bool, "streak": { "currentStreak": int, "longestStreak": int, "isActiveToday": bool, "hasActivityYesterday": bool } }`.
  Future<Map<String, dynamic>> getStreak({String? tz}) async {
    try {
      final queryParams = <String, dynamic>{};
      if (tz != null && tz.isNotEmpty) {
        queryParams['tz'] = tz;
      }
      final response = await _dio.get(
        '/activity/streak',
        queryParameters: queryParams,
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  // ===========================================================================
  // PRACTICAL ASSIGNMENTS (Git, Linux, Docker)
  // ===========================================================================

  /// List assignments for a pathway (`git`, `linux`, `docker`).
  Future<Map<String, dynamic>> listAssignments({
    required String pathwayId,
  }) async {
    try {
      final response = await _dio.get(
        '/assignments/${Uri.encodeComponent(pathwayId)}',
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Fetch assignment definition and persisted progress/environment state.
  Future<Map<String, dynamic>> getAssignment({
    required String pathwayId,
    required String assignmentId,
  }) async {
    try {
      final response = await _dio.get(
        '/assignments/${Uri.encodeComponent(pathwayId)}/${Uri.encodeComponent(assignmentId)}',
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Execute a virtual terminal command inside the assignment's shared environment.
  Future<Map<String, dynamic>> runAssignmentCommand({
    required String pathwayId,
    required String assignmentId,
    required String command,
    String? taskId,
  }) async {
    try {
      final response = await _dio.post(
        '/assignments/${Uri.encodeComponent(pathwayId)}/${Uri.encodeComponent(assignmentId)}/command',
        data: {
          'command': command,
          if (taskId != null && taskId.isNotEmpty) 'taskId': taskId,
        },
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Submit simulated file editor contents (`git`, `linux`, `docker`).
  Future<Map<String, dynamic>> submitAssignmentEditor({
    required String pathwayId,
    required String assignmentId,
    required String filePath,
    required String content,
    String? editorMode,
    String? secondaryFile,
    String? secondaryContent,
  }) async {
    try {
      final response = await _dio.post(
        '/assignments/${Uri.encodeComponent(pathwayId)}/${Uri.encodeComponent(assignmentId)}/editor',
        data: {
          'filePath': filePath,
          'content': content,
          'editorMode': ?editorMode,
          'secondaryFile': ?secondaryFile,
          'secondaryContent': ?secondaryContent,
        },
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Submit a simulated Bash script for Linux assignment 06.
  Future<Map<String, dynamic>> submitLinuxScript({
    required String assignmentId,
    required String filePath,
    required String content,
  }) async {
    try {
      final response = await _dio.post(
        '/assignments/linux/${Uri.encodeComponent(assignmentId)}/script',
        data: {'filePath': filePath, 'content': content},
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Submit networking quiz answers for Linux assignment 04.
  Future<Map<String, dynamic>> submitLinuxNetworking({
    required String assignmentId,
    required Map<String, int> answers,
  }) async {
    try {
      final response = await _dio.post(
        '/assignments/linux/${Uri.encodeComponent(assignmentId)}/networking-quiz',
        data: {'answers': answers},
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Submit a simulated GitHub Pull Request for Git assignments 06/07.
  Future<Map<String, dynamic>> submitGitPullRequest({
    required String assignmentId,
    required String sourceBranch,
    required String targetBranch,
    required String title,
    required String description,
  }) async {
    try {
      final response = await _dio.post(
        '/assignments/git/${Uri.encodeComponent(assignmentId)}/pull-request',
        data: {
          'sourceBranch': sourceBranch,
          'targetBranch': targetBranch,
          'title': title,
          'description': description,
        },
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Submit CI/CD workflow decisions for Git assignment 07.
  Future<Map<String, dynamic>> submitGitCicdDecisions({
    required String assignmentId,
    required Map<String, int> decisions,
  }) async {
    try {
      final response = await _dio.post(
        '/assignments/git/${Uri.encodeComponent(assignmentId)}/cicd-decisions',
        data: {'decisions': decisions},
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Submit a knowledge selection task for Docker assignments.
  Future<Map<String, dynamic>> submitDockerKnowledge({
    required String assignmentId,
    required String taskId,
    required int selectedOption,
  }) => submitAssignmentKnowledge(
    pathwayId: 'docker',
    assignmentId: assignmentId,
    taskId: taskId,
    selectedOption: selectedOption,
  );

  /// Submit a knowledge selection task for any assignment pathway.
  Future<Map<String, dynamic>> submitAssignmentKnowledge({
    required String pathwayId,
    required String assignmentId,
    required String taskId,
    required int selectedOption,
  }) async {
    try {
      final response = await _dio.post(
        '/assignments/${Uri.encodeComponent(pathwayId)}/${Uri.encodeComponent(assignmentId)}/knowledge',
        data: {'taskId': taskId, 'selectedOption': selectedOption},
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Submit an external action confirmation for Docker assignments.
  Future<Map<String, dynamic>> submitDockerConfirm({
    required String assignmentId,
    required String taskId,
    required bool confirmed,
  }) async {
    try {
      final response = await _dio.post(
        '/assignments/docker/${Uri.encodeComponent(assignmentId)}/confirm',
        data: {'taskId': taskId, 'confirmed': confirmed},
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Reset a single assignment's progress, outputs, and virtual environment state.
  Future<Map<String, dynamic>> resetAssignment({
    required String pathwayId,
    required String assignmentId,
  }) async {
    try {
      final response = await _dio.post(
        '/assignments/${Uri.encodeComponent(pathwayId)}/${Uri.encodeComponent(assignmentId)}/reset',
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Explicitly reveal the solution for a single task on demand.
  Future<Map<String, dynamic>> revealAssignmentSolution({
    required String pathwayId,
    required String assignmentId,
    required String taskId,
  }) async {
    try {
      final response = await _dio.post(
        '/assignments/${Uri.encodeComponent(pathwayId)}/${Uri.encodeComponent(assignmentId)}/tasks/${Uri.encodeComponent(taskId)}/solution',
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  // ===========================================================================
  // SMART PUSH NOTIFICATIONS (Mobile Only)
  // ===========================================================================

  /// Register or update an FCM device token for push notification delivery.
  Future<Map<String, dynamic>> registerDeviceToken({
    required String token,
    String platform = 'android',
    String? deviceId,
    String? appVersion,
    String? timezone,
  }) async {
    try {
      final response = await _dio.post(
        '/notifications/devices/register',
        data: {
          'token': token,
          'platform': platform,
          'deviceId': ?deviceId,
          'appVersion': ?appVersion,
          'timezone': ?timezone,
        },
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Unregister an FCM device token on sign out.
  Future<Map<String, dynamic>> unregisterDeviceToken({
    String? token,
    String? deviceId,
  }) async {
    try {
      final response = await _dio.post(
        '/notifications/devices/unregister',
        data: {'token': ?token, 'deviceId': ?deviceId},
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Fetch user's notification preferences from MongoDB.
  Future<Map<String, dynamic>> getNotificationPreferences({
    String? timezone,
  }) async {
    try {
      final response = await _dio.get(
        '/notifications/preferences',
        queryParameters: timezone != null && timezone.isNotEmpty
            ? {'tz': timezone}
            : null,
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Update user's notification preferences and timezone in MongoDB.
  Future<Map<String, dynamic>> updateNotificationPreferences({
    String? timezone,
    required Map<String, dynamic> notifications,
  }) async {
    try {
      final response = await _dio.put(
        '/notifications/preferences',
        data: {'timezone': ?timezone, 'notifications': notifications},
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Reset notification preferences to default values on the backend.
  Future<Map<String, dynamic>> resetNotificationPreferences({
    String? timezone,
  }) async {
    try {
      final response = await _dio.post(
        '/notifications/preferences/reset',
        data: {'timezone': ?timezone},
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Retrieve recent push notification history for the authenticated user.
  Future<Map<String, dynamic>> getNotificationHistory({
    int limit = 30,
    bool includeSimulated = false,
  }) async {
    try {
      final response = await _dio.get(
        '/notifications/history',
        queryParameters: {
          'limit': limit,
          if (includeSimulated) 'includeSimulated': 'true',
        },
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Mark a notification record as read.
  Future<Map<String, dynamic>> markNotificationRead(String recordId) async {
    try {
      final response = await _dio.patch(
        '/notifications/history/${Uri.encodeComponent(recordId)}/read',
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Fetch isolated developer notification test state.
  Future<Map<String, dynamic>> getDeveloperNotificationState() async {
    try {
      final response = await _dio.get('/notifications/dev/state');
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Trigger an immediate direct FCM test push notification (authorized dev accounts only).
  Future<Map<String, dynamic>> sendDeveloperTestNotification(
    String type,
  ) async {
    try {
      final response = await _dio.post(
        '/notifications/dev/test-send',
        data: {'type': type},
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Evaluate an isolated simulated notification scenario on the backend.
  Future<Map<String, dynamic>> simulateDeveloperNotificationScenario({
    required bool activeStreak,
    required bool todayCompleted,
    required int inactiveDays,
    required int streakDays,
    String? timezone,
    bool deliverPush = true,
  }) async {
    try {
      final response = await _dio.post(
        '/notifications/dev/simulate',
        data: {
          'activeStreak': activeStreak,
          'todayCompleted': todayCompleted,
          'inactiveDays': inactiveDays,
          'streakDays': streakDays,
          'timezone': ?timezone,
          'deliverPush': deliverPush,
        },
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Clear isolated developer test state and simulated notification history.
  Future<Map<String, dynamic>> clearDeveloperNotificationState() async {
    try {
      final response = await _dio.delete('/notifications/dev/state');
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  // ---------------------------------------------------------------------------
  // Learning Points (LP) & Assignment Assistance APIs
  // ---------------------------------------------------------------------------

  /// Fetch the authenticated user's Learning Points wallet and server rules/pricing.
  Future<Map<String, dynamic>> getLpWallet() async {
    try {
      final response = await _dio.get('/learning-points/wallet');
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Fetch paginated Learning Points transaction history (earned & spent).
  Future<Map<String, dynamic>> getLpHistory({
    int page = 1,
    int limit = 20,
    String type = 'all',
  }) async {
    try {
      final response = await _dio.get(
        '/learning-points/history',
        queryParameters: {
          'page': page,
          'limit': limit,
          if (type == 'earned' || type == 'spent') 'type': type,
        },
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Fetch server-defined hint/solution pricing, lock states, wallet balance,
  /// and unlocked content for one assignment.
  Future<Map<String, dynamic>> getAssignmentAssistance({
    required String pathwayId,
    required String assignmentId,
  }) async {
    try {
      final response = await _dio.get(
        '/assignments/${Uri.encodeComponent(pathwayId)}/${Uri.encodeComponent(assignmentId)}/assistance',
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Purchase and permanently unlock an assignment assistance tier
  /// ('hint_1', 'hint_2', 'hint_3', or 'solution') using backend-enforced pricing.
  Future<Map<String, dynamic>> unlockAssignmentAssistance({
    required String pathwayId,
    required String assignmentId,
    required String tier,
  }) async {
    try {
      final response = await _dio.post(
        '/assignments/${Uri.encodeComponent(pathwayId)}/${Uri.encodeComponent(assignmentId)}/assistance/${Uri.encodeComponent(tier)}/unlock',
      );
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }
}
