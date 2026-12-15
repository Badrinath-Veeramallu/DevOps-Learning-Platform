import 'package:flutter/material.dart';

/// Models for Smart Push Notification preferences, delivery history,
/// and isolated developer testing state.

class StreakWarningSettings {
  final bool enabled;
  final String time; // "HH:mm"

  const StreakWarningSettings({
    this.enabled = true,
    this.time = '20:00',
  });

  factory StreakWarningSettings.fromJson(Map<String, dynamic>? json) {
    return StreakWarningSettings(
      enabled: json?['enabled'] is bool ? json!['enabled'] as bool : true,
      time: (json?['time'] as String?) ?? '20:00',
    );
  }

  Map<String, dynamic> toJson() => {
        'enabled': enabled,
        'time': time,
      };

  StreakWarningSettings copyWith({bool? enabled, String? time}) {
    return StreakWarningSettings(
      enabled: enabled ?? this.enabled,
      time: time ?? this.time,
    );
  }
}

class MilestoneSettings {
  final bool enabled;

  const MilestoneSettings({this.enabled = true});

  factory MilestoneSettings.fromJson(Map<String, dynamic>? json) {
    return MilestoneSettings(
      enabled: json?['enabled'] is bool ? json!['enabled'] as bool : true,
    );
  }

  Map<String, dynamic> toJson() => {'enabled': enabled};

  MilestoneSettings copyWith({bool? enabled}) {
    return MilestoneSettings(enabled: enabled ?? this.enabled);
  }
}

class TwoDayInactivitySettings {
  final bool enabled;
  final String time; // "HH:mm"

  const TwoDayInactivitySettings({
    this.enabled = true,
    this.time = '10:00',
  });

  factory TwoDayInactivitySettings.fromJson(Map<String, dynamic>? json) {
    return TwoDayInactivitySettings(
      enabled: json?['enabled'] is bool ? json!['enabled'] as bool : true,
      time: (json?['time'] as String?) ?? '10:00',
    );
  }

  Map<String, dynamic> toJson() => {
        'enabled': enabled,
        'time': time,
      };

  TwoDayInactivitySettings copyWith({bool? enabled, String? time}) {
    return TwoDayInactivitySettings(
      enabled: enabled ?? this.enabled,
      time: time ?? this.time,
    );
  }
}

class QuietHoursSettings {
  final bool enabled;
  final String start; // "HH:mm"
  final String end; // "HH:mm"

  const QuietHoursSettings({
    this.enabled = true,
    this.start = '22:00',
    this.end = '08:00',
  });

  factory QuietHoursSettings.fromJson(Map<String, dynamic>? json) {
    return QuietHoursSettings(
      enabled: json?['enabled'] is bool ? json!['enabled'] as bool : true,
      start: (json?['start'] as String?) ?? '22:00',
      end: (json?['end'] as String?) ?? '08:00',
    );
  }

  Map<String, dynamic> toJson() => {
        'enabled': enabled,
        'start': start,
        'end': end,
      };

  QuietHoursSettings copyWith({bool? enabled, String? start, String? end}) {
    return QuietHoursSettings(
      enabled: enabled ?? this.enabled,
      start: start ?? this.start,
      end: end ?? this.end,
    );
  }
}

class NotificationSettingsData {
  final StreakWarningSettings streakWarning;
  final MilestoneSettings threeDayMilestone;
  final MilestoneSettings sevenDayMilestone;
  final TwoDayInactivitySettings twoDayInactivity;
  final QuietHoursSettings quietHours;

  const NotificationSettingsData({
    this.streakWarning = const StreakWarningSettings(),
    this.threeDayMilestone = const MilestoneSettings(),
    this.sevenDayMilestone = const MilestoneSettings(),
    this.twoDayInactivity = const TwoDayInactivitySettings(),
    this.quietHours = const QuietHoursSettings(),
  });

  factory NotificationSettingsData.defaults() => const NotificationSettingsData();

  factory NotificationSettingsData.fromJson(Map<String, dynamic>? json) {
    return NotificationSettingsData(
      streakWarning: StreakWarningSettings.fromJson(
        json?['streakWarning'] as Map<String, dynamic>?,
      ),
      threeDayMilestone: MilestoneSettings.fromJson(
        json?['threeDayMilestone'] as Map<String, dynamic>?,
      ),
      sevenDayMilestone: MilestoneSettings.fromJson(
        json?['sevenDayMilestone'] as Map<String, dynamic>?,
      ),
      twoDayInactivity: TwoDayInactivitySettings.fromJson(
        json?['twoDayInactivity'] as Map<String, dynamic>?,
      ),
      quietHours: QuietHoursSettings.fromJson(
        json?['quietHours'] as Map<String, dynamic>?,
      ),
    );
  }

  Map<String, dynamic> toJson() => {
        'streakWarning': streakWarning.toJson(),
        'threeDayMilestone': threeDayMilestone.toJson(),
        'sevenDayMilestone': sevenDayMilestone.toJson(),
        'twoDayInactivity': twoDayInactivity.toJson(),
        'quietHours': quietHours.toJson(),
      };

  NotificationSettingsData copyWith({
    StreakWarningSettings? streakWarning,
    MilestoneSettings? threeDayMilestone,
    MilestoneSettings? sevenDayMilestone,
    TwoDayInactivitySettings? twoDayInactivity,
    QuietHoursSettings? quietHours,
  }) {
    return NotificationSettingsData(
      streakWarning: streakWarning ?? this.streakWarning,
      threeDayMilestone: threeDayMilestone ?? this.threeDayMilestone,
      sevenDayMilestone: sevenDayMilestone ?? this.sevenDayMilestone,
      twoDayInactivity: twoDayInactivity ?? this.twoDayInactivity,
      quietHours: quietHours ?? this.quietHours,
    );
  }
}

class NotificationPreferencesResponse {
  final String timezone;
  final NotificationSettingsData notifications;
  final bool canUseDeveloperTools;
  final int registeredDevicesCount;
  final bool fcmConfigured;
  final String? fcmError;

  const NotificationPreferencesResponse({
    required this.timezone,
    required this.notifications,
    this.canUseDeveloperTools = false,
    this.registeredDevicesCount = 0,
    this.fcmConfigured = false,
    this.fcmError,
  });

  factory NotificationPreferencesResponse.fromJson(Map<String, dynamic> json) {
    final prefs = (json['preferences'] as Map<String, dynamic>?) ?? const {};
    final fcmStatus = (json['fcmStatus'] as Map<String, dynamic>?) ?? const {};
    return NotificationPreferencesResponse(
      timezone: (prefs['timezone'] ?? 'UTC').toString(),
      notifications: NotificationSettingsData.fromJson(
        prefs['notifications'] as Map<String, dynamic>?,
      ),
      canUseDeveloperTools: json['canUseDeveloperTools'] == true,
      registeredDevicesCount:
          (json['registeredDevicesCount'] as num?)?.toInt() ?? 0,
      fcmConfigured: fcmStatus['configured'] == true,
      fcmError: fcmStatus['error'] as String?,
    );
  }
}

class NotificationHistoryItem {
  final String id;
  final String type;
  final String title;
  final String body;
  final String status;
  final String? failureReason;
  final bool isSimulated;
  final DateTime? sentAt;
  final DateTime? createdAt;

  const NotificationHistoryItem({
    required this.id,
    required this.type,
    required this.title,
    required this.body,
    required this.status,
    this.failureReason,
    this.isSimulated = false,
    this.sentAt,
    this.createdAt,
  });

  factory NotificationHistoryItem.fromJson(Map<String, dynamic> json) {
    return NotificationHistoryItem(
      id: (json['id'] ?? '').toString(),
      type: (json['type'] ?? '').toString(),
      title: (json['title'] ?? '').toString(),
      body: (json['body'] ?? '').toString(),
      status: (json['status'] ?? '').toString(),
      failureReason: json['failureReason'] as String?,
      isSimulated: json['isSimulated'] == true,
      sentAt: json['sentAt'] != null
          ? DateTime.tryParse(json['sentAt'].toString())
          : null,
      createdAt: json['createdAt'] != null
          ? DateTime.tryParse(json['createdAt'].toString())
          : null,
    );
  }
}

/// Helper utilities for converting between Flutter [TimeOfDay] and "HH:mm".
class NotificationTimeCodec {
  NotificationTimeCodec._();

  static TimeOfDay parse(String hhmm, {TimeOfDay fallback = const TimeOfDay(hour: 20, minute: 0)}) {
    final parts = hhmm.split(':');
    if (parts.length != 2) return fallback;
    final h = int.tryParse(parts[0]);
    final m = int.tryParse(parts[1]);
    if (h == null || m == null || h < 0 || h > 23 || m < 0 || m > 59) {
      return fallback;
    }
    return TimeOfDay(hour: h, minute: m);
  }

  static String format24h(TimeOfDay time) {
    final h = time.hour.toString().padLeft(2, '0');
    final m = time.minute.toString().padLeft(2, '0');
    return '$h:$m';
  }

  static String formatDisplay(BuildContext context, String hhmm) {
    final tod = parse(hhmm);
    return MaterialLocalizations.of(context).formatTimeOfDay(tod);
  }
}
