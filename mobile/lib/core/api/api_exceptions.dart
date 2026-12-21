import 'package:dio/dio.dart';

/// Centralized exception class representing API errors from the backend.
class ApiException implements Exception {
  final String message;
  final int? statusCode;
  final String? code;
  final bool isEmailVerified;
  final String? email;
  final int? retryAfter;
  final bool isLocked;
  final bool battleExpired;
  final String? subtopicId;

  const ApiException({
    required this.message,
    this.statusCode,
    this.code,
    this.isEmailVerified = true,
    this.email,
    this.retryAfter,
    this.isLocked = false,
    this.battleExpired = false,
    this.subtopicId,
  });

  /// Factory constructor to parse Dio exceptions into clear, actionable [ApiException]s.
  factory ApiException.fromDioException(DioException dioException) {
    switch (dioException.type) {
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.sendTimeout:
      case DioExceptionType.receiveTimeout:
        return const ApiException(
          message: 'Connection timed out. Please check your internet connection or server availability and try again.',
          statusCode: 408,
        );

      case DioExceptionType.connectionError:
        return const ApiException(
          message: 'Unable to reach the backend server. Please verify your internet connection or try again later.',
          statusCode: 503,
        );

      case DioExceptionType.badResponse:
        final response = dioException.response;
        final statusCode = response?.statusCode;
        final data = response?.data;
        final serverHeader =
            response?.headers.value('server')?.toLowerCase() ?? '';

        // Detect macOS AirTunes / AirPlay Receiver port collision
        if (serverHeader.contains('airtunes') ||
            (statusCode == 403 && (data == null || data == ''))) {
          return const ApiException(
            message: 'Port 5000 is blocked by macOS AirPlay Receiver. Please turn off AirPlay Receiver in Mac System Settings > General > AirDrop & AirPlay.',
            statusCode: 403,
            code: 'AIRPLAY_COLLISION',
          );
        }

        if (data is Map<String, dynamic>) {
          final message =
              data['message'] as String? ??
              'An unexpected server error occurred.';
          final code = (data['code'] ?? data['errorCode'])?.toString();
          final isEmailVerified = data['isEmailVerified'] ?? true;
          final email = data['email'] as String?;
          final rawRetryAfter = data['retryAfter'] ?? data['retryAfterSeconds'];
          final retryAfter = rawRetryAfter is int
              ? rawRetryAfter
              : (rawRetryAfter != null
                    ? int.tryParse(rawRetryAfter.toString())
                    : null);

          return ApiException(
            message: message,
            statusCode: statusCode,
            code: code,
            isEmailVerified: isEmailVerified == true,
            email: email,
            retryAfter: retryAfter,
            isLocked: data['isLocked'] == true,
            battleExpired: data['battleExpired'] == true,
            subtopicId: data['subtopicId']?.toString(),
          );
        }

        return ApiException(
          message: 'Server returned error status $statusCode.',
          statusCode: statusCode,
        );

      case DioExceptionType.cancel:
        return const ApiException(message: 'Request was cancelled.');

      case DioExceptionType.badCertificate:
        return const ApiException(
          message: 'Secure connection certificate verification failed.',
        );

      case DioExceptionType.unknown:
      default:
        return ApiException(
          message:
              dioException.message ?? 'A network communication error occurred.',
        );
    }
  }

  @override
  String toString() => message;
}
