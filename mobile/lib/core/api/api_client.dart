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
}
