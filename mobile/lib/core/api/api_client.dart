import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

import '../../models/arena_models.dart';
import '../../models/learning_points_model.dart';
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

  /// Register a new user account with an optional username handle.
  Future<Map<String, dynamic>> registerWithUsername({
    required String name,
    required String email,
    required String password,
    String? username,
  }) async {
    try {
      final payload = <String, dynamic>{
        'name': name.trim(),
        'email': email.trim().toLowerCase(),
        'password': password,
      };
      final cleanUser = username?.trim().toLowerCase();
      if (cleanUser != null && cleanUser.isNotEmpty) {
        payload['username'] = cleanUser;
      }
      final response = await _dio.post('/auth/register', data: payload);
      return response.data as Map<String, dynamic>;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Check whether a public username is available (`GET /api/auth/username-available`).
  Future<({bool available, String username, String message})>
  checkUsernameAvailability(String username) async {
    try {
      final response = await _dio.get(
        '/auth/username-available',
        queryParameters: {'username': username.trim().toLowerCase()},
      );
      final data = response.data as Map<String, dynamic>;
      return (
        available: data['available'] == true,
        username: (data['username'] ?? username.trim().toLowerCase())
            .toString(),
        message: (data['message'] ?? '').toString(),
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Claim the one-time unique username (`POST /api/auth/username`).
  Future<UserModel> setUsername(String username) async {
    try {
      final response = await _dio.post(
        '/auth/username',
        data: {'username': username.trim().toLowerCase()},
      );
      final data = response.data as Map<String, dynamic>;
      final userJson = Map<String, dynamic>.from(data['user'] as Map);
      return UserModel.fromJson(userJson);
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

  /// Fetch the server's active authentication mode (`GET /api/auth/mode`).
  ///
  /// Returns `'invite_only'` or `'normal'`.
  Future<String> getAuthMode() async {
    try {
      final response = await _dio.get(
        '/auth/mode',
        options: Options(
          sendTimeout: const Duration(seconds: 5),
          receiveTimeout: const Duration(seconds: 5),
        ),
      );
      final data = response.data as Map<String, dynamic>;
      final mode = (data['authMode'] ?? 'normal')
          .toString()
          .trim()
          .toLowerCase();
      return mode == 'invite_only' ? 'invite_only' : 'normal';
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Request a 6-digit invite-only login/onboarding OTP (`POST /api/auth/invite/request-otp`).
  Future<
    ({
      String message,
      String email,
      int expiresInSeconds,
      int resendCooldownSeconds,
    })
  >
  requestInviteOtp(String email) async {
    try {
      final response = await _dio.post(
        '/auth/invite/request-otp',
        data: {'email': email.trim().toLowerCase()},
      );
      final data = response.data as Map<String, dynamic>;
      return (
        message: (data['message'] ?? 'Verification code sent to your email.')
            .toString(),
        email: (data['email'] ?? email.trim().toLowerCase()).toString(),
        expiresInSeconds: (data['expiresInSeconds'] as num?)?.toInt() ?? 300,
        resendCooldownSeconds:
            (data['resendCooldownSeconds'] as num?)?.toInt() ?? 60,
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Verify a 6-digit invite OTP (`POST /api/auth/invite/verify-otp`).
  Future<
    ({
      bool verified,
      bool requiresPasswordSetup,
      bool isExistingUser,
      String? token,
      UserModel? user,
      String? setupToken,
      String? email,
      String? name,
      String? username,
      String message,
    })
  >
  verifyInviteOtp({required String email, required String otp}) async {
    try {
      final response = await _dio.post(
        '/auth/invite/verify-otp',
        data: {'email': email.trim().toLowerCase(), 'otp': otp.trim()},
      );
      final data = response.data as Map<String, dynamic>;
      final requiresSetup = data['requiresPasswordSetup'] == true;
      final token = data['token']?.toString();
      final userJson = data['user'] is Map
          ? Map<String, dynamic>.from(data['user'] as Map)
          : null;
      return (
        verified: data['verified'] == true,
        requiresPasswordSetup: requiresSetup,
        isExistingUser: data['isExistingUser'] == true,
        token: token,
        user: userJson != null ? UserModel.fromJson(userJson) : null,
        setupToken: data['setupToken']?.toString(),
        email: data['email']?.toString(),
        name: data['name']?.toString(),
        username: data['username']?.toString(),
        message: (data['message'] ?? 'Email verified.').toString(),
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  /// Complete invite-only onboarding with username and strong password (`POST /api/auth/invite/complete`).
  Future<({String token, UserModel user, String message})> completeInviteAuth({
    required String setupToken,
    required String password,
    String? name,
    String? username,
  }) async {
    try {
      final payload = <String, dynamic>{
        'setupToken': setupToken,
        'password': password,
      };
      final cleanName = name?.trim();
      if (cleanName != null && cleanName.isNotEmpty) {
        payload['name'] = cleanName;
      }
      final cleanUsername = username?.trim().toLowerCase();
      if (cleanUsername != null && cleanUsername.isNotEmpty) {
        payload['username'] = cleanUsername;
      }
      final response = await _dio.post('/auth/invite/complete', data: payload);
      final data = response.data as Map<String, dynamic>;
      final token = data['token'] as String;
      final userJson = Map<String, dynamic>.from(data['user'] as Map);
      return (
        token: token,
        user: UserModel.fromJson(userJson),
        message: (data['message'] ?? 'Account setup completed.').toString(),
      );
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

  /// Revoke the active JWT token on the server during logout.
  ///
  /// Calls `POST /api/auth/logout`. Uses a short timeout so offline logouts
  /// never block clearing local session credentials.
  Future<void> logout() async {
    try {
      await _dio.post(
        '/auth/logout',
        options: Options(
          sendTimeout: const Duration(seconds: 4),
          receiveTimeout: const Duration(seconds: 4),
        ),
      );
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

  /// Update profile name, bio, and privacy settings (`PUT /api/auth/profile`).
  Future<UserModel> updateProfileDetails({
    String? name,
    String? bio,
    UserPrivacyModel? privacy,
  }) async {
    try {
      final payload = <String, dynamic>{};
      if (name != null) payload['name'] = name.trim();
      if (bio != null) payload['bio'] = bio.trim();
      if (privacy != null) payload['privacy'] = privacy.toJson();
      final response = await _dio.put('/auth/profile', data: payload);
      final data = response.data as Map<String, dynamic>;
      final userJson = Map<String, dynamic>.from(data['user'] as Map);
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

  // ===========================================================================
  // FRIENDS API (/api/friends/*)
  // ===========================================================================

  Future<({List<FriendUserSummary> results, PaginationInfo pagination})>
  searchUsers({required String query, int page = 1, int limit = 12}) async {
    try {
      final response = await _dio.get(
        '/friends/search',
        queryParameters: {'q': query, 'page': page, 'limit': limit},
      );
      final data = Map<String, dynamic>.from(response.data as Map);
      final raw = (data['results'] as List?) ?? const [];
      return (
        results: raw
            .whereType<Map>()
            .map(
              (e) => FriendUserSummary.fromJson(Map<String, dynamic>.from(e)),
            )
            .toList(),
        pagination: PaginationInfo.fromJson(
          data['pagination'] is Map
              ? Map<String, dynamic>.from(data['pagination'] as Map)
              : null,
        ),
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<({List<FriendUserSummary> friends, PaginationInfo pagination})>
  getMyFriends({String query = '', int page = 1, int limit = 20}) async {
    try {
      final response = await _dio.get(
        '/friends/me',
        queryParameters: {
          if (query.trim().isNotEmpty) 'q': query.trim(),
          'page': page,
          'limit': limit,
        },
      );
      final data = Map<String, dynamic>.from(response.data as Map);
      final raw = (data['friends'] as List?) ?? const [];
      return (
        friends: raw
            .whereType<Map>()
            .map(
              (e) => FriendUserSummary.fromJson(Map<String, dynamic>.from(e)),
            )
            .toList(),
        pagination: PaginationInfo.fromJson(
          data['pagination'] is Map
              ? Map<String, dynamic>.from(data['pagination'] as Map)
              : null,
        ),
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<Map<String, dynamic>> sendFriendRequest({
    String? targetUserId,
    String? friendId,
    String? username,
  }) async {
    try {
      final body = <String, dynamic>{};
      if (targetUserId != null) body['targetUserId'] = targetUserId;
      if (friendId != null) body['friendId'] = friendId;
      if (username != null) body['username'] = username;
      final response = await _dio.post('/friends/requests', data: body);
      return Map<String, dynamic>.from(response.data as Map);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<({List<FriendRequestItem> requests, PaginationInfo pagination})>
  getReceivedFriendRequests({int page = 1, int limit = 20}) async {
    try {
      final response = await _dio.get(
        '/friends/requests/received',
        queryParameters: {'page': page, 'limit': limit},
      );
      final data = Map<String, dynamic>.from(response.data as Map);
      final raw = (data['requests'] as List?) ?? const [];
      return (
        requests: raw
            .whereType<Map>()
            .map(
              (e) => FriendRequestItem.fromJson(
                Map<String, dynamic>.from(e),
                isReceived: true,
              ),
            )
            .toList(),
        pagination: PaginationInfo.fromJson(
          data['pagination'] is Map
              ? Map<String, dynamic>.from(data['pagination'] as Map)
              : null,
        ),
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<({List<FriendRequestItem> requests, PaginationInfo pagination})>
  getSentFriendRequests({int page = 1, int limit = 20}) async {
    try {
      final response = await _dio.get(
        '/friends/requests/sent',
        queryParameters: {'page': page, 'limit': limit},
      );
      final data = Map<String, dynamic>.from(response.data as Map);
      final raw = (data['requests'] as List?) ?? const [];
      return (
        requests: raw
            .whereType<Map>()
            .map(
              (e) => FriendRequestItem.fromJson(
                Map<String, dynamic>.from(e),
                isReceived: false,
              ),
            )
            .toList(),
        pagination: PaginationInfo.fromJson(
          data['pagination'] is Map
              ? Map<String, dynamic>.from(data['pagination'] as Map)
              : null,
        ),
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<void> acceptFriendRequest(String friendshipId) async {
    try {
      await _dio.patch(
        '/friends/requests/${Uri.encodeComponent(friendshipId)}/accept',
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<void> rejectFriendRequest(String friendshipId) async {
    try {
      await _dio.patch(
        '/friends/requests/${Uri.encodeComponent(friendshipId)}/reject',
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<void> cancelFriendRequest(String friendshipId) async {
    try {
      await _dio.delete(
        '/friends/requests/${Uri.encodeComponent(friendshipId)}',
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<void> removeFriend(String userId) async {
    try {
      await _dio.delete('/friends/${Uri.encodeComponent(userId)}');
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<FriendPublicProfile> getFriendPublicProfile(String identifier) async {
    try {
      final response = await _dio.get(
        '/friends/users/${Uri.encodeComponent(identifier)}',
      );
      return FriendPublicProfile.fromJson(
        Map<String, dynamic>.from(response.data as Map),
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<List<BlockedUserItem>> getBlockedUsers() async {
    try {
      final response = await _dio.get('/friends/blocked');
      final data = Map<String, dynamic>.from(response.data as Map);
      final raw =
          (data['blockedUsers'] as List?) ??
          (data['blocked'] as List?) ??
          const [];
      return raw
          .whereType<Map>()
          .map((e) => BlockedUserItem.fromJson(Map<String, dynamic>.from(e)))
          .toList();
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<void> blockUser(String userId) async {
    try {
      await _dio.post('/friends/block/${Uri.encodeComponent(userId)}');
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<void> unblockUser(String userId) async {
    try {
      await _dio.delete('/friends/block/${Uri.encodeComponent(userId)}');
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  // ===========================================================================
  // ARENA API (/api/arena/*)
  // ===========================================================================

  Future<
    ({
      ArenaPlayerCard playerCard,
      List<ArenaAchievementItem> recentAchievements,
    })
  >
  getArenaDashboard({String? tz}) async {
    try {
      final response = await _dio.get(
        '/arena/dashboard',
        queryParameters: tz != null ? {'tz': tz} : null,
      );
      final data = Map<String, dynamic>.from(response.data as Map);
      final rawAchievements = (data['recentAchievements'] as List?) ?? const [];
      return (
        playerCard: ArenaPlayerCard.fromJson(
          data['playerCard'] is Map
              ? Map<String, dynamic>.from(data['playerCard'] as Map)
              : const {},
        ),
        recentAchievements: rawAchievements
            .whereType<Map>()
            .map(
              (e) =>
                  ArenaAchievementItem.fromJson(Map<String, dynamic>.from(e)),
            )
            .toList(),
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<
    ({
      List<ArenaLeaderboardEntry> entries,
      ArenaLeaderboardEntry? currentUserEntry,
      PaginationInfo pagination,
    })
  >
  getArenaLeaderboard({
    String period = 'all',
    int page = 1,
    int limit = 20,
  }) async {
    try {
      final response = await _dio.get(
        '/arena/leaderboard',
        queryParameters: {'period': period, 'page': page, 'limit': limit},
      );
      final data = Map<String, dynamic>.from(response.data as Map);
      final raw = (data['entries'] as List?) ?? const [];
      return (
        entries: raw
            .whereType<Map>()
            .map(
              (e) =>
                  ArenaLeaderboardEntry.fromJson(Map<String, dynamic>.from(e)),
            )
            .toList(),
        currentUserEntry: data['currentUserEntry'] is Map
            ? ArenaLeaderboardEntry.fromJson(
                Map<String, dynamic>.from(data['currentUserEntry'] as Map),
              )
            : null,
        pagination: PaginationInfo.fromJson(
          data['pagination'] is Map
              ? Map<String, dynamic>.from(data['pagination'] as Map)
              : null,
        ),
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<({List<ArenaActivityFeedItem> activities, PaginationInfo pagination})>
  getArenaActivityFeed({int page = 1, int limit = 20}) async {
    try {
      final response = await _dio.get(
        '/arena/activity',
        queryParameters: {'page': page, 'limit': limit},
      );
      final data = Map<String, dynamic>.from(response.data as Map);
      final raw = (data['activities'] as List?) ?? const [];
      return (
        activities: raw
            .whereType<Map>()
            .map(
              (e) =>
                  ArenaActivityFeedItem.fromJson(Map<String, dynamic>.from(e)),
            )
            .toList(),
        pagination: PaginationInfo.fromJson(
          data['pagination'] is Map
              ? Map<String, dynamic>.from(data['pagination'] as Map)
              : null,
        ),
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<List<ArenaAchievementItem>> getArenaAchievements() async {
    try {
      final response = await _dio.get('/arena/achievements');
      final data = Map<String, dynamic>.from(response.data as Map);
      final raw = (data['achievements'] as List?) ?? const [];
      return raw
          .whereType<Map>()
          .map(
            (e) => ArenaAchievementItem.fromJson(Map<String, dynamic>.from(e)),
          )
          .toList();
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<
    ({
      List<LpTransactionModel> transactions,
      LpWalletModel? wallet,
      PaginationInfo pagination,
    })
  >
  getArenaLpHistory({int page = 1, int limit = 20, String type = 'all'}) async {
    try {
      final response = await _dio.get(
        '/arena/lp-history',
        queryParameters: {
          'page': page,
          'limit': limit,
          if (type == 'earned' || type == 'spent') 'type': type,
        },
      );
      final data = Map<String, dynamic>.from(response.data as Map);
      final raw = (data['transactions'] as List?) ?? const [];
      return (
        transactions: raw
            .whereType<Map>()
            .map(
              (e) => LpTransactionModel.fromJson(Map<String, dynamic>.from(e)),
            )
            .toList(),
        wallet: data['wallet'] is Map
            ? LpWalletModel.fromJson(
                Map<String, dynamic>.from(data['wallet'] as Map),
              )
            : null,
        pagination: PaginationInfo.fromJson(
          data['pagination'] is Map
              ? Map<String, dynamic>.from(data['pagination'] as Map)
              : null,
        ),
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<FriendPublicProfile> getArenaPlayerProfile(
    String userId, {
    String? tz,
  }) async {
    try {
      final response = await _dio.get(
        '/arena/profile/${Uri.encodeComponent(userId)}',
        queryParameters: tz != null ? {'tz': tz} : null,
      );
      return FriendPublicProfile.fromJson(
        Map<String, dynamic>.from(response.data as Map),
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  // ===========================================================================
  // BATTLES API (/api/battles/*)
  // ===========================================================================

  Future<({List<BattleOpponentSummary> opponents, BattleRatingStats myRating})>
  getBattleOpponents({String query = ''}) async {
    try {
      final response = await _dio.get(
        '/battles/opponents',
        queryParameters: query.trim().isNotEmpty ? {'q': query.trim()} : null,
      );
      final data = Map<String, dynamic>.from(response.data as Map);
      final raw = (data['opponents'] as List?) ?? const [];
      return (
        opponents: raw
            .whereType<Map>()
            .map(
              (e) =>
                  BattleOpponentSummary.fromJson(Map<String, dynamic>.from(e)),
            )
            .toList(),
        myRating: BattleRatingStats.fromJson(
          data['myRating'] is Map
              ? Map<String, dynamic>.from(data['myRating'] as Map)
              : null,
        ),
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<ActiveBattleSummary?> getActiveBattle() async {
    try {
      final response = await _dio.get('/battles/active');
      final data = Map<String, dynamic>.from(response.data as Map);
      if (data['activeBattle'] is Map) {
        return ActiveBattleSummary.fromJson(
          Map<String, dynamic>.from(data['activeBattle'] as Map),
        );
      }
      return null;
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<({List<BattleHistoryItem> battles, PaginationInfo pagination})>
  getBattleHistory({
    String filter = 'all',
    int page = 1,
    int limit = 10,
  }) async {
    try {
      final response = await _dio.get(
        '/battles/history',
        queryParameters: {'filter': filter, 'page': page, 'limit': limit},
      );
      final data = Map<String, dynamic>.from(response.data as Map);
      final raw = (data['battles'] as List?) ?? const [];
      return (
        battles: raw
            .whereType<Map>()
            .map(
              (e) => BattleHistoryItem.fromJson(Map<String, dynamic>.from(e)),
            )
            .toList(),
        pagination: PaginationInfo.fromJson(
          data['pagination'] is Map
              ? Map<String, dynamic>.from(data['pagination'] as Map)
              : null,
        ),
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<
    ({List<BattleInvitationModel> received, List<BattleInvitationModel> sent})
  >
  getBattleInvitations() async {
    try {
      final response = await _dio.get('/battles/invitations');
      final data = Map<String, dynamic>.from(response.data as Map);
      final rawRec = (data['received'] as List?) ?? const [];
      final rawSent = (data['sent'] as List?) ?? const [];
      return (
        received: rawRec
            .whereType<Map>()
            .map(
              (e) =>
                  BattleInvitationModel.fromJson(Map<String, dynamic>.from(e)),
            )
            .toList(),
        sent: rawSent
            .whereType<Map>()
            .map(
              (e) =>
                  BattleInvitationModel.fromJson(Map<String, dynamic>.from(e)),
            )
            .toList(),
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<BattleInvitationModel> sendBattleInvitation({
    required String opponentId,
    String battleMode = 'quick_battle',
  }) async {
    try {
      final response = await _dio.post(
        '/battles/invitations',
        data: {'opponentId': opponentId, 'battleMode': battleMode},
      );
      final data = Map<String, dynamic>.from(response.data as Map);
      return BattleInvitationModel.fromJson(
        data['invitation'] is Map
            ? Map<String, dynamic>.from(data['invitation'] as Map)
            : const {},
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<BattleStateModel> acceptBattleInvitation(String battleId) async {
    try {
      final response = await _dio.patch(
        '/battles/invitations/${Uri.encodeComponent(battleId)}/accept',
      );
      final data = Map<String, dynamic>.from(response.data as Map);
      return BattleStateModel.fromJson(
        Map<String, dynamic>.from(data['battle'] as Map),
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<void> declineBattleInvitation(String battleId) async {
    try {
      await _dio.patch(
        '/battles/invitations/${Uri.encodeComponent(battleId)}/decline',
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<void> cancelBattleInvitation(String battleId) async {
    try {
      await _dio.delete(
        '/battles/invitations/${Uri.encodeComponent(battleId)}',
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<BattleStateModel> getBattleState(String battleId) async {
    try {
      final response = await _dio.get(
        '/battles/${Uri.encodeComponent(battleId)}',
      );
      final data = Map<String, dynamic>.from(response.data as Map);
      return BattleStateModel.fromJson(
        Map<String, dynamic>.from(data['battle'] as Map),
      );
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<Map<String, dynamic>> submitBattleAnswer({
    required String battleId,
    required String questionId,
    int? selectedOption,
  }) async {
    try {
      final response = await _dio.post(
        '/battles/${Uri.encodeComponent(battleId)}/answer',
        data: {'questionId': questionId, 'selectedOption': selectedOption},
      );
      return Map<String, dynamic>.from(response.data as Map);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<Map<String, dynamic>> executeBattleTerminalCommand({
    required String battleId,
    required String command,
  }) async {
    try {
      final response = await _dio.post(
        '/battles/${Uri.encodeComponent(battleId)}/terminal/exec',
        data: {'command': command},
      );
      return Map<String, dynamic>.from(response.data as Map);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<Map<String, dynamic>> resetBattleTerminal(String battleId) async {
    try {
      final response = await _dio.post(
        '/battles/${Uri.encodeComponent(battleId)}/terminal/reset',
      );
      return Map<String, dynamic>.from(response.data as Map);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<Map<String, dynamic>> inspectIncidentPanel({
    required String battleId,
    required String panelId,
  }) async {
    try {
      final response = await _dio.post(
        '/battles/${Uri.encodeComponent(battleId)}/incident/inspect',
        data: {'panelId': panelId},
      );
      return Map<String, dynamic>.from(response.data as Map);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<Map<String, dynamic>> investigateIncidentProbe({
    required String battleId,
    required String probeId,
  }) async {
    try {
      final response = await _dio.post(
        '/battles/${Uri.encodeComponent(battleId)}/incident/investigate',
        data: {'probeId': probeId},
      );
      return Map<String, dynamic>.from(response.data as Map);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<Map<String, dynamic>> submitIncidentDiagnosis({
    required String battleId,
    required String affectedComponent,
    required String failureCategory,
    required String rootCauseId,
    required List<String> supportingProbeIds,
  }) async {
    try {
      final response = await _dio.post(
        '/battles/${Uri.encodeComponent(battleId)}/incident/diagnose',
        data: {
          'affectedComponent': affectedComponent,
          'failureCategory': failureCategory,
          'rootCauseId': rootCauseId,
          'supportingProbeIds': supportingProbeIds,
        },
      );
      return Map<String, dynamic>.from(response.data as Map);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<Map<String, dynamic>> applyIncidentConfig({
    required String battleId,
    required String configText,
  }) async {
    try {
      final response = await _dio.post(
        '/battles/${Uri.encodeComponent(battleId)}/incident/config',
        data: {'configText': configText},
      );
      return Map<String, dynamic>.from(response.data as Map);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<Map<String, dynamic>> applyIncidentAction({
    required String battleId,
    required String actionId,
  }) async {
    try {
      final response = await _dio.post(
        '/battles/${Uri.encodeComponent(battleId)}/incident/action',
        data: {'actionId': actionId},
      );
      return Map<String, dynamic>.from(response.data as Map);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  Future<Map<String, dynamic>> verifyIncidentRecovery(String battleId) async {
    try {
      final response = await _dio.post(
        '/battles/${Uri.encodeComponent(battleId)}/incident/verify',
      );
      return Map<String, dynamic>.from(response.data as Map);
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
