import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../../core/api/api_client.dart';
import '../../../core/router/route_names.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/app_button.dart';
import '../../../core/widgets/app_card.dart';
import '../../../core/widgets/app_header_bar.dart';
import '../../../core/widgets/status_badge.dart';
import '../../../models/notification_models.dart';
import '../../../providers/auth_provider.dart';
import '../services/push_notification_service.dart';

/// Settings -> Notification Preferences screen (Flutter mobile only).
class NotificationPreferencesScreen extends StatefulWidget {
  final ApiClient? apiClient;
  final Future<AuthorizationStatus> Function()? permissionStatusLoader;
  final Future<AuthorizationStatus> Function()? permissionRequester;
  final Future<String> Function()? timezoneLoader;

  const NotificationPreferencesScreen({
    super.key,
    this.apiClient,
    this.permissionStatusLoader,
    this.permissionRequester,
    this.timezoneLoader,
  });

  @override
  State<NotificationPreferencesScreen> createState() =>
      _NotificationPreferencesScreenState();
}

class _NotificationPreferencesScreenState
    extends State<NotificationPreferencesScreen> {
  bool _isLoading = true;
  bool _isSaving = false;
  bool _isResetting = false;
  String? _errorMessage;
  String? _successMessage;

  NotificationSettingsData _settings = NotificationSettingsData.defaults();
  String _timezone = 'UTC';
  bool _canUseDeveloperTools = false;
  int _registeredDevicesCount = 0;
  AuthorizationStatus _permissionStatus = AuthorizationStatus.notDetermined;

  ApiClient get _api =>
      widget.apiClient ?? context.read<AuthProvider>().apiClient;

  @override
  void initState() {
    super.initState();
    _loadAll();
  }

  Future<void> _loadAll() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final tz = widget.timezoneLoader != null
          ? await widget.timezoneLoader!()
          : await PushNotificationService().getLocalTimeZoneIdentifier();

      final permFuture = widget.permissionStatusLoader != null
          ? widget.permissionStatusLoader!()
          : PushNotificationService().getPermissionStatus();

      final prefsJsonFuture = _api.getNotificationPreferences(timezone: tz);

      final results = await Future.wait([permFuture, prefsJsonFuture]);
      final permStatus = results[0] as AuthorizationStatus;
      final parsed = NotificationPreferencesResponse.fromJson(
        results[1] as Map<String, dynamic>,
      );

      if (!mounted) return;
      setState(() {
        _permissionStatus = permStatus;
        _timezone = tz.isNotEmpty ? tz : parsed.timezone;
        _settings = parsed.notifications;
        _canUseDeveloperTools = parsed.canUseDeveloperTools;
        _registeredDevicesCount = parsed.registeredDevicesCount;
        _isLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _isLoading = false;
        _errorMessage = 'Failed to load notification preferences: $e';
      });
    }
  }

  Future<void> _refreshPermissionStatus() async {
    final perm = widget.permissionStatusLoader != null
        ? await widget.permissionStatusLoader!()
        : await PushNotificationService().getPermissionStatus();
    if (mounted) {
      setState(() => _permissionStatus = perm);
    }
  }

  Future<void> _requestPermission() async {
    final perm = widget.permissionRequester != null
        ? await widget.permissionRequester!()
        : await PushNotificationService().requestPermissionExplicitly();
    if (!mounted) return;
    setState(() => _permissionStatus = perm);
    if (perm == AuthorizationStatus.authorized ||
        perm == AuthorizationStatus.provisional) {
      await _loadAll();
    }
  }

  Future<void> _pickTime({
    required String currentHhmm,
    required ValueChanged<String> onSelected,
  }) async {
    final initial = NotificationTimeCodec.parse(currentHhmm);
    final picked = await showTimePicker(
      context: context,
      initialTime: initial,
    );
    if (picked != null && mounted) {
      onSelected(NotificationTimeCodec.format24h(picked));
    }
  }

  Future<void> _savePreferences() async {
    setState(() {
      _isSaving = true;
      _errorMessage = null;
      _successMessage = null;
    });

    try {
      final raw = await _api.updateNotificationPreferences(
        timezone: _timezone,
        notifications: _settings.toJson(),
      );
      final prefsMap = raw['preferences'] as Map<String, dynamic>?;
      if (prefsMap != null) {
        _settings = NotificationSettingsData.fromJson(
          prefsMap['notifications'] as Map<String, dynamic>?,
        );
        _timezone = (prefsMap['timezone'] ?? _timezone).toString();
      }
      if (!mounted) return;
      setState(() {
        _isSaving = false;
        _successMessage = 'Notification preferences saved and synced.';
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _isSaving = false;
        _errorMessage = 'Failed to save preferences: $e';
      });
    }
  }

  Future<void> _confirmAndReset() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AppColors.surface,
        title: const Text('Reset to Defaults?'),
        content: const Text(
          'This will restore default settings:\n'
          '• Streak warning: ON (8:00 PM)\n'
          '• 3-day achievement: ON\n'
          '• 7-day achievement: ON\n'
          '• Two-day inactivity: ON (10:00 AM)\n'
          '• Quiet hours: ON (10:00 PM – 8:00 AM)',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.primary,
              foregroundColor: Colors.white,
            ),
            child: const Text('Reset Defaults'),
          ),
        ],
      ),
    );

    if (confirmed != true || !mounted) return;

    setState(() {
      _isResetting = true;
      _errorMessage = null;
      _successMessage = null;
    });

    try {
      final raw = await _api.resetNotificationPreferences(timezone: _timezone);
      final prefsMap = raw['preferences'] as Map<String, dynamic>?;
      if (!mounted) return;
      setState(() {
        _settings = prefsMap != null
            ? NotificationSettingsData.fromJson(
                prefsMap['notifications'] as Map<String, dynamic>?,
              )
            : NotificationSettingsData.defaults();
        _isResetting = false;
        _successMessage = 'Notification preferences reset to defaults.';
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _isResetting = false;
        _errorMessage = 'Failed to reset preferences: $e';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final authProvider = context.watch<AuthProvider>();

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppHeaderBar(
        user: authProvider.user,
        authProvider: authProvider,
      ),
      body: SafeArea(
        child: _isLoading
            ? const Center(
                child: CircularProgressIndicator(color: AppColors.primary),
              )
            : SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Align(
                      alignment: Alignment.centerLeft,
                      child: TextButton.icon(
                        onPressed: () {
                          if (context.canPop()) {
                            context.pop();
                          } else {
                            context.go(RouteNames.profile);
                          }
                        },
                        icon: const Icon(
                          Icons.arrow_back_ios_new_rounded,
                          size: 14,
                        ),
                        label: const Text('Back to Settings'),
                        style: TextButton.styleFrom(
                          foregroundColor: AppColors.primary,
                          padding: EdgeInsets.zero,
                        ),
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      'Notification Preferences',
                      style: AppTypography.displayMedium.copyWith(
                        fontSize: 24,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Customize streak alerts, milestones, and quiet hours. Synced across your devices ($_timezone).',
                      style: AppTypography.bodySmall.copyWith(
                        color: AppColors.textMuted,
                        height: 1.4,
                      ),
                    ),
                    const SizedBox(height: 16),

                    if (_successMessage != null) ...[
                      _buildBanner(
                        message: _successMessage!,
                        isError: false,
                      ),
                      const SizedBox(height: 12),
                    ],
                    if (_errorMessage != null) ...[
                      _buildBanner(
                        message: _errorMessage!,
                        isError: true,
                      ),
                      const SizedBox(height: 12),
                    ],

                    _buildPermissionCard(),
                    const SizedBox(height: 14),

                    // 1. Streak At-Risk
                    _buildSectionCard(
                      title: 'Streak At-Risk Warning',
                      subtitle:
                          'Reminds you if you have an active streak and have not completed today\'s qualifying learning.',
                      child: Column(
                        children: [
                          SwitchListTile.adaptive(
                            contentPadding: EdgeInsets.zero,
                            title: const Text(
                              'Enable Streak At-Risk Alert',
                              style: TextStyle(fontWeight: FontWeight.w600),
                            ),
                            value: _settings.streakWarning.enabled,
                            activeTrackColor: AppColors.primary,
                            onChanged: (val) => setState(() {
                              _settings = _settings.copyWith(
                                streakWarning: _settings.streakWarning.copyWith(
                                  enabled: val,
                                ),
                              );
                            }),
                          ),
                          if (_settings.streakWarning.enabled)
                            _buildTimeTile(
                              key: const Key('streak_warning_time_picker'),
                              label: 'Preferred Warning Time',
                              hhmm: _settings.streakWarning.time,
                              onTap: () => _pickTime(
                                currentHhmm: _settings.streakWarning.time,
                                onSelected: (t) => setState(() {
                                  _settings = _settings.copyWith(
                                    streakWarning: _settings.streakWarning
                                        .copyWith(time: t),
                                  );
                                }),
                              ),
                            ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 14),

                    // 2. Streak Milestones
                    _buildSectionCard(
                      title: 'Streak Achievements',
                      subtitle:
                          'Sent once immediately when you reach consecutive active learning milestones.',
                      child: Column(
                        children: [
                          SwitchListTile.adaptive(
                            contentPadding: EdgeInsets.zero,
                            title: const Text(
                              '3-Day Streak Achievement',
                              style: TextStyle(fontWeight: FontWeight.w600),
                            ),
                            subtitle: const Text(
                              'Celebrate reaching 3 consecutive active days.',
                            ),
                            value: _settings.threeDayMilestone.enabled,
                            activeTrackColor: AppColors.primary,
                            onChanged: (val) => setState(() {
                              _settings = _settings.copyWith(
                                threeDayMilestone: _settings.threeDayMilestone
                                    .copyWith(enabled: val),
                              );
                            }),
                          ),
                          const Divider(color: AppColors.borderDefault),
                          SwitchListTile.adaptive(
                            contentPadding: EdgeInsets.zero,
                            title: const Text(
                              '7-Day Streak Achievement',
                              style: TextStyle(fontWeight: FontWeight.w600),
                            ),
                            subtitle: const Text(
                              'Celebrate reaching 7 consecutive active days.',
                            ),
                            value: _settings.sevenDayMilestone.enabled,
                            activeTrackColor: AppColors.primary,
                            onChanged: (val) => setState(() {
                              _settings = _settings.copyWith(
                                sevenDayMilestone: _settings.sevenDayMilestone
                                    .copyWith(enabled: val),
                              );
                            }),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 14),

                    // 3. Two-Day Inactivity
                    _buildSectionCard(
                      title: 'Two-Day Inactivity Reminder',
                      subtitle:
                          'Sends one reminder after two complete calendar days without qualifying learning activity.',
                      child: Column(
                        children: [
                          SwitchListTile.adaptive(
                            contentPadding: EdgeInsets.zero,
                            title: const Text(
                              'Enable Inactivity Reminder',
                              style: TextStyle(fontWeight: FontWeight.w600),
                            ),
                            value: _settings.twoDayInactivity.enabled,
                            activeTrackColor: AppColors.primary,
                            onChanged: (val) => setState(() {
                              _settings = _settings.copyWith(
                                twoDayInactivity: _settings.twoDayInactivity
                                    .copyWith(enabled: val),
                              );
                            }),
                          ),
                          if (_settings.twoDayInactivity.enabled)
                            _buildTimeTile(
                              key: const Key('inactivity_time_picker'),
                              label: 'Preferred Reminder Time',
                              hhmm: _settings.twoDayInactivity.time,
                              onTap: () => _pickTime(
                                currentHhmm: _settings.twoDayInactivity.time,
                                onSelected: (t) => setState(() {
                                  _settings = _settings.copyWith(
                                    twoDayInactivity: _settings
                                        .twoDayInactivity
                                        .copyWith(time: t),
                                  );
                                }),
                              ),
                            ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 14),

                    // 4. Quiet Hours
                    _buildSectionCard(
                      title: 'Quiet Hours',
                      subtitle:
                          'Eligible notifications during quiet hours are deferred until quiet hours end.',
                      child: Column(
                        children: [
                          SwitchListTile.adaptive(
                            contentPadding: EdgeInsets.zero,
                            title: const Text(
                              'Enable Quiet Hours',
                              style: TextStyle(fontWeight: FontWeight.w600),
                            ),
                            value: _settings.quietHours.enabled,
                            activeTrackColor: AppColors.primary,
                            onChanged: (val) => setState(() {
                              _settings = _settings.copyWith(
                                quietHours: _settings.quietHours.copyWith(
                                  enabled: val,
                                ),
                              );
                            }),
                          ),
                          if (_settings.quietHours.enabled) ...[
                            _buildTimeTile(
                              key: const Key('quiet_hours_start_picker'),
                              label: 'Quiet Hours Start',
                              hhmm: _settings.quietHours.start,
                              onTap: () => _pickTime(
                                currentHhmm: _settings.quietHours.start,
                                onSelected: (t) => setState(() {
                                  _settings = _settings.copyWith(
                                    quietHours: _settings.quietHours.copyWith(
                                      start: t,
                                    ),
                                  );
                                }),
                              ),
                            ),
                            _buildTimeTile(
                              key: const Key('quiet_hours_end_picker'),
                              label: 'Quiet Hours End',
                              hhmm: _settings.quietHours.end,
                              onTap: () => _pickTime(
                                currentHhmm: _settings.quietHours.end,
                                onSelected: (t) => setState(() {
                                  _settings = _settings.copyWith(
                                    quietHours: _settings.quietHours.copyWith(
                                      end: t,
                                    ),
                                  );
                                }),
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                    const SizedBox(height: 20),

                    AppButton(
                      text: 'Save Preferences',
                      isLoading: _isSaving,
                      onPressed: (_isSaving || _isResetting)
                          ? null
                          : _savePreferences,
                    ),
                    const SizedBox(height: 10),
                    AppButton(
                      text: 'Reset to Defaults',
                      variant: ButtonVariant.secondary,
                      isLoading: _isResetting,
                      onPressed: (_isSaving || _isResetting)
                          ? null
                          : _confirmAndReset,
                    ),

                    if (_canUseDeveloperTools) ...[
                      const SizedBox(height: 24),
                      AppCard(
                        borderColor: AppColors.warningBorder,
                        backgroundColor: AppColors.warningBg,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Row(
                              children: [
                                const Icon(
                                  Icons.science_outlined,
                                  color: AppColors.warningText,
                                  size: 20,
                                ),
                                const SizedBox(width: 8),
                                Text(
                                  'Developer Notification Testing',
                                  style: AppTypography.titleMedium.copyWith(
                                    color: AppColors.warningText,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 6),
                            Text(
                              'Authorized developer tools to test immediate FCM delivery and isolated scenario simulations.',
                              style: AppTypography.bodySmall.copyWith(
                                color: AppColors.warningText,
                              ),
                            ),
                            const SizedBox(height: 12),
                            AppButton(
                              text: 'Open Developer Testing Mode',
                              variant: ButtonVariant.secondary,
                              onPressed: () => context.push(
                                RouteNames.developerNotificationTest,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ],
                ),
              ),
      ),
    );
  }

  Widget _buildPermissionCard() {
    final isGranted =
        _permissionStatus == AuthorizationStatus.authorized ||
        _permissionStatus == AuthorizationStatus.provisional;
    final isDenied = _permissionStatus == AuthorizationStatus.denied;

    return AppCard(
      borderColor: isGranted
          ? AppColors.successBorder
          : isDenied
              ? AppColors.errorBorder
              : AppColors.primaryBorder,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                isGranted
                    ? Icons.notifications_active_rounded
                    : isDenied
                        ? Icons.notifications_off_rounded
                        : Icons.notifications_none_rounded,
                color: isGranted
                    ? AppColors.success
                    : isDenied
                        ? AppColors.error
                        : AppColors.primary,
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  isGranted
                      ? 'Device Notifications Enabled'
                      : isDenied
                          ? 'Notification Permission Denied'
                          : 'Notification Permission Needed',
                  style: AppTypography.titleMedium.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              StatusBadge(
                label: isGranted
                    ? 'Active ($_registeredDevicesCount)'
                    : isDenied
                        ? 'Denied'
                        : 'Pending',
                variant: isGranted
                    ? BadgeVariant.cyan
                    : isDenied
                        ? BadgeVariant.error
                        : BadgeVariant.warning,
              ),
            ],
          ),
          const SizedBox(height: 8),
          if (isGranted)
            Text(
              'Push notifications can be delivered to this device even when the app is closed.',
              style: AppTypography.bodySmall.copyWith(
                color: AppColors.textMuted,
              ),
            )
          else if (isDenied) ...[
            Text(
              'Notifications are currently blocked at the OS level. To enable them, open Device Settings > Apps > DevOps Learning Platform > Notifications and allow alerts.',
              style: AppTypography.bodySmall.copyWith(
                color: AppColors.errorText,
                height: 1.4,
              ),
            ),
            const SizedBox(height: 10),
            TextButton.icon(
              onPressed: _refreshPermissionStatus,
              icon: const Icon(Icons.refresh_rounded, size: 16),
              label: const Text('Re-check Permission'),
            ),
          ] else ...[
            Text(
              'Allow notification permission so your streak alerts and milestone achievements arrive on time.',
              style: AppTypography.bodySmall.copyWith(
                color: AppColors.textMuted,
              ),
            ),
            const SizedBox(height: 10),
            ElevatedButton.icon(
              onPressed: _requestPermission,
              icon: const Icon(Icons.notifications_outlined, size: 16),
              label: const Text('Allow Notifications'),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                foregroundColor: Colors.white,
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildSectionCard({
    required String title,
    required String subtitle,
    required Widget child,
  }) {
    return AppCard(
      borderColor: AppColors.primaryBorder,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: AppTypography.titleMedium.copyWith(
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            subtitle,
            style: AppTypography.bodySmall.copyWith(
              color: AppColors.textMuted,
              height: 1.4,
            ),
          ),
          const SizedBox(height: 8),
          Material(type: MaterialType.transparency, child: child),
        ],
      ),
    );
  }

  Widget _buildTimeTile({
    Key? key,
    required String label,
    required String hhmm,
    required VoidCallback onTap,
  }) {
    return InkWell(
      key: key,
      onTap: onTap,
      borderRadius: BorderRadius.circular(10),
      child: Container(
        margin: const EdgeInsets.only(top: 6),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        decoration: BoxDecoration(
          color: AppColors.surfaceAlt,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: AppColors.borderDefault),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(
              label,
              style: AppTypography.bodyMedium.copyWith(
                color: AppColors.textMain,
                fontWeight: FontWeight.w500,
              ),
            ),
            Row(
              children: [
                Text(
                  NotificationTimeCodec.formatDisplay(context, hhmm),
                  style: AppTypography.bodyMedium.copyWith(
                    color: AppColors.primary,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(width: 6),
                const Icon(
                  Icons.access_time_rounded,
                  size: 16,
                  color: AppColors.primary,
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildBanner({required String message, required bool isError}) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: isError ? AppColors.errorBg : AppColors.successBg,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(
          color: isError ? AppColors.errorBorder : AppColors.successBorder,
        ),
      ),
      child: Row(
        children: [
          Icon(
            isError ? Icons.error_outline : Icons.check_circle_outline,
            color: isError ? AppColors.error : AppColors.success,
            size: 18,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              message,
              style: AppTypography.bodySmall.copyWith(
                color: isError ? AppColors.errorText : AppColors.successText,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
