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
import '../../../providers/auth_provider.dart';
import '../services/push_notification_service.dart';

/// Developer-only Notification Testing Mode screen.
///
/// Clearly separates:
/// 1. Direct Delivery Tests (immediately triggers FCM push to developer's device)
/// 2. Isolated Eligibility/Scheduler Simulation (uses isolated `developerTestState`,
///    never modifying real user streaks, progress, or assignments).
class DeveloperNotificationTestScreen extends StatefulWidget {
  final ApiClient? apiClient;
  final Future<String> Function()? timezoneLoader;

  const DeveloperNotificationTestScreen({
    super.key,
    this.apiClient,
    this.timezoneLoader,
  });

  @override
  State<DeveloperNotificationTestScreen> createState() =>
      _DeveloperNotificationTestScreenState();
}

class _DeveloperNotificationTestScreenState
    extends State<DeveloperNotificationTestScreen> {
  bool _isLoading = true;
  bool _isBusy = false;
  String? _statusMessage;
  bool _isError = false;

  int _registeredDevicesCount = 0;
  bool _fcmConfigured = false;
  String? _fcmError;

  // Isolated simulation inputs
  bool _simActiveStreak = true;
  bool _simTodayCompleted = false;
  int _simStreakDays = 2;
  int _simInactiveDays = 0;
  bool _simDeliverPush = true;

  Map<String, dynamic>? _lastSimulationResult;

  ApiClient get _api =>
      widget.apiClient ?? context.read<AuthProvider>().apiClient;

  @override
  void initState() {
    super.initState();
    _loadState();
  }

  Future<void> _loadState() async {
    setState(() {
      _isLoading = true;
      _statusMessage = null;
      _isError = false;
    });
    try {
      final res = await _api.getDeveloperNotificationState();
      final fcm = (res['fcmStatus'] as Map<String, dynamic>?) ?? const {};
      final sim = res['developerTestState'] as Map<String, dynamic>?;
      if (!mounted) return;
      setState(() {
        _registeredDevicesCount =
            (res['registeredDevicesCount'] as num?)?.toInt() ?? 0;
        _fcmConfigured = fcm['configured'] == true;
        _fcmError = fcm['error'] as String?;
        if (sim != null) {
          _simActiveStreak = sim['activeStreak'] == true;
          _simTodayCompleted = sim['todayCompleted'] == true;
          _simStreakDays = (sim['streakDays'] as num?)?.toInt() ?? 0;
          _simInactiveDays = (sim['inactiveDays'] as num?)?.toInt() ?? 0;
        }
        _isLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _isLoading = false;
        _isError = true;
        _statusMessage = 'Developer testing access unavailable: $e';
      });
    }
  }

  Future<void> _sendDirectTest(String type, String label) async {
    setState(() {
      _isBusy = true;
      _statusMessage = null;
      _isError = false;
    });
    try {
      final res = await _api.sendDeveloperTestNotification(type);
      final delivered = res['delivered'] == true;
      final delivery = (res['delivery'] as Map<String, dynamic>?) ?? const {};
      if (!mounted) return;
      setState(() {
        _isBusy = false;
        _isError = !delivered;
        _statusMessage = delivered
            ? '$label sent via FCM to ${delivery['successCount'] ?? 1} device(s).'
            : '$label recorded, but FCM delivery did not complete: ${delivery['error'] ?? delivery['reason'] ?? 'No active devices'}';
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _isBusy = false;
        _isError = true;
        _statusMessage = 'Direct test failed: $e';
      });
    }
  }

  Future<void> _runSimulation() async {
    setState(() {
      _isBusy = true;
      _statusMessage = null;
      _isError = false;
    });
    try {
      final tz = widget.timezoneLoader != null
          ? await widget.timezoneLoader!()
          : await PushNotificationService().getLocalTimeZoneIdentifier();
      final res = await _api.simulateDeveloperNotificationScenario(
        activeStreak: _simActiveStreak,
        todayCompleted: _simTodayCompleted,
        inactiveDays: _simInactiveDays,
        streakDays: _simStreakDays,
        timezone: tz,
        deliverPush: _simDeliverPush,
      );
      if (!mounted) return;
      setState(() {
        _isBusy = false;
        _lastSimulationResult = res;
        _statusMessage =
            'Isolated scenario evaluated (${(res['eligibleTypes'] as List?)?.length ?? 0} eligible). Real progress untouched.';
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _isBusy = false;
        _isError = true;
        _statusMessage = 'Simulation failed: $e';
      });
    }
  }

  Future<void> _clearState() async {
    setState(() {
      _isBusy = true;
      _statusMessage = null;
      _isError = false;
    });
    try {
      await _api.clearDeveloperNotificationState();
      if (!mounted) return;
      setState(() {
        _isBusy = false;
        _lastSimulationResult = null;
        _simActiveStreak = true;
        _simTodayCompleted = false;
        _simStreakDays = 2;
        _simInactiveDays = 0;
        _statusMessage = 'Developer test state and simulated logs cleared.';
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _isBusy = false;
        _isError = true;
        _statusMessage = 'Failed to clear test state: $e';
      });
    }
  }

  void _applyPreset({
    required bool activeStreak,
    required bool todayCompleted,
    required int streakDays,
    required int inactiveDays,
  }) {
    setState(() {
      _simActiveStreak = activeStreak;
      _simTodayCompleted = todayCompleted;
      _simStreakDays = streakDays;
      _simInactiveDays = inactiveDays;
    });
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
                            context.go(RouteNames.notificationSettings);
                          }
                        },
                        icon: const Icon(
                          Icons.arrow_back_ios_new_rounded,
                          size: 14,
                        ),
                        label: const Text('Back to Notification Preferences'),
                        style: TextButton.styleFrom(
                          foregroundColor: AppColors.primary,
                          padding: EdgeInsets.zero,
                        ),
                      ),
                    ),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            'Developer Notification Testing',
                            style: AppTypography.displayMedium.copyWith(
                              fontSize: 22,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                        const StatusBadge(
                          label: 'Dev Only',
                          variant: BadgeVariant.warning,
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'Registered Devices: $_registeredDevicesCount  •  FCM Backend: ${_fcmConfigured ? 'Configured' : 'Not Configured'}',
                      style: AppTypography.bodySmall.copyWith(
                        color: AppColors.textMuted,
                      ),
                    ),
                    if (_fcmError != null) ...[
                      const SizedBox(height: 6),
                      Text(
                        _fcmError!,
                        style: AppTypography.bodySmall.copyWith(
                          color: AppColors.warningText,
                        ),
                      ),
                    ],
                    const SizedBox(height: 14),

                    if (_statusMessage != null) ...[
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: _isError
                              ? AppColors.errorBg
                              : AppColors.successBg,
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(
                            color: _isError
                                ? AppColors.errorBorder
                                : AppColors.successBorder,
                          ),
                        ),
                        child: Text(
                          _statusMessage!,
                          style: AppTypography.bodySmall.copyWith(
                            color: _isError
                                ? AppColors.errorText
                                : AppColors.successText,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                      const SizedBox(height: 14),
                    ],

                    // Section 1: Direct Delivery Tests
                    AppCard(
                      borderColor: AppColors.primaryBorder,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Text(
                            '1. Direct Delivery Tests (Immediate FCM)',
                            style: AppTypography.titleMedium.copyWith(
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'Bypasses schedule wait times and dispatches the real FCM payload immediately to your registered device(s).',
                            style: AppTypography.bodySmall.copyWith(
                              color: AppColors.textMuted,
                            ),
                          ),
                          const SizedBox(height: 12),
                          AppButton(
                            text: 'Test Streak-At-Risk Notification Now',
                            onPressed: _isBusy
                                ? null
                                : () => _sendDirectTest(
                                    'streak_warning',
                                    'Streak-At-Risk Notification',
                                  ),
                          ),
                          const SizedBox(height: 8),
                          AppButton(
                            text: 'Test 3-Day Achievement Now',
                            variant: ButtonVariant.secondary,
                            onPressed: _isBusy
                                ? null
                                : () => _sendDirectTest(
                                    'three_day_milestone',
                                    '3-Day Achievement Notification',
                                  ),
                          ),
                          const SizedBox(height: 8),
                          AppButton(
                            text: 'Test 7-Day Achievement Now',
                            variant: ButtonVariant.secondary,
                            onPressed: _isBusy
                                ? null
                                : () => _sendDirectTest(
                                    'seven_day_milestone',
                                    '7-Day Achievement Notification',
                                  ),
                          ),
                          const SizedBox(height: 8),
                          AppButton(
                            text: 'Test 2-Day Inactivity Notification Now',
                            variant: ButtonVariant.secondary,
                            onPressed: _isBusy
                                ? null
                                : () => _sendDirectTest(
                                    'two_day_inactivity',
                                    '2-Day Inactivity Notification',
                                  ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 16),

                    // Section 2: Isolated Scheduler & Eligibility Simulation
                    AppCard(
                      borderColor: AppColors.primaryBorder,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Text(
                            '2. Isolated Scenario Simulator',
                            style: AppTypography.titleMedium.copyWith(
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'Tests eligibility, suppression, and preference rules in isolated state without touching real user progress.',
                            style: AppTypography.bodySmall.copyWith(
                              color: AppColors.textMuted,
                            ),
                          ),
                          const SizedBox(height: 10),
                          Wrap(
                            spacing: 8,
                            runSpacing: 8,
                            children: [
                              ActionChip(
                                label: const Text('Active Streak (Incomplete)'),
                                onPressed: () => _applyPreset(
                                  activeStreak: true,
                                  todayCompleted: false,
                                  streakDays: 2,
                                  inactiveDays: 0,
                                ),
                              ),
                              ActionChip(
                                label: const Text('Today Completed'),
                                onPressed: () => _applyPreset(
                                  activeStreak: true,
                                  todayCompleted: true,
                                  streakDays: 2,
                                  inactiveDays: 0,
                                ),
                              ),
                              ActionChip(
                                label: const Text('3-Day Streak'),
                                onPressed: () => _applyPreset(
                                  activeStreak: true,
                                  todayCompleted: true,
                                  streakDays: 3,
                                  inactiveDays: 0,
                                ),
                              ),
                              ActionChip(
                                label: const Text('7-Day Streak'),
                                onPressed: () => _applyPreset(
                                  activeStreak: true,
                                  todayCompleted: true,
                                  streakDays: 7,
                                  inactiveDays: 0,
                                ),
                              ),
                              ActionChip(
                                label: const Text('2 Inactive Days'),
                                onPressed: () => _applyPreset(
                                  activeStreak: false,
                                  todayCompleted: false,
                                  streakDays: 0,
                                  inactiveDays: 2,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 8),
                          Material(
                            type: MaterialType.transparency,
                            child: Column(
                              children: [
                                SwitchListTile.adaptive(
                                  contentPadding: EdgeInsets.zero,
                                  title: const Text('Active Streak'),
                                  value: _simActiveStreak,
                                  onChanged: (v) =>
                                      setState(() => _simActiveStreak = v),
                                ),
                                SwitchListTile.adaptive(
                                  contentPadding: EdgeInsets.zero,
                                  title: const Text("Today's Activity Completed"),
                                  value: _simTodayCompleted,
                                  onChanged: (v) =>
                                      setState(() => _simTodayCompleted = v),
                                ),
                                SwitchListTile.adaptive(
                                  contentPadding: EdgeInsets.zero,
                                  title: const Text('Deliver Push for Eligible Alerts'),
                                  value: _simDeliverPush,
                                  onChanged: (v) =>
                                      setState(() => _simDeliverPush = v),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(height: 6),
                          Row(
                            children: [
                              Expanded(
                                child: Text('Streak Days: $_simStreakDays'),
                              ),
                              DropdownButton<int>(
                                value: _simStreakDays,
                                items: const [0, 1, 2, 3, 7]
                                    .map(
                                      (d) => DropdownMenuItem(
                                        value: d,
                                        child: Text('$d days'),
                                      ),
                                    )
                                    .toList(),
                                onChanged: (v) {
                                  if (v != null) {
                                    setState(() => _simStreakDays = v);
                                  }
                                },
                              ),
                            ],
                          ),
                          Row(
                            children: [
                              Expanded(
                                child: Text('Inactive Days: $_simInactiveDays'),
                              ),
                              DropdownButton<int>(
                                value: _simInactiveDays,
                                items: const [0, 1, 2, 3]
                                    .map(
                                      (d) => DropdownMenuItem(
                                        value: d,
                                        child: Text('$d days'),
                                      ),
                                    )
                                    .toList(),
                                onChanged: (v) {
                                  if (v != null) {
                                    setState(() => _simInactiveDays = v);
                                  }
                                },
                              ),
                            ],
                          ),
                          const SizedBox(height: 12),
                          AppButton(
                            text: 'Run Isolated Simulation',
                            isLoading: _isBusy,
                            onPressed: _isBusy ? null : _runSimulation,
                          ),
                          const SizedBox(height: 8),
                          AppButton(
                            text: 'Clear Developer Test State',
                            variant: ButtonVariant.ghost,
                            onPressed: _isBusy ? null : _clearState,
                          ),
                          if (_lastSimulationResult != null) ...[
                            const SizedBox(height: 12),
                            Container(
                              padding: const EdgeInsets.all(10),
                              decoration: BoxDecoration(
                                color: AppColors.surfaceAlt,
                                borderRadius: BorderRadius.circular(8),
                                border: Border.all(
                                  color: AppColors.borderDefault,
                                ),
                              ),
                              child: Text(
                                'Eligible: ${_lastSimulationResult!['eligibleTypes']}\n'
                                'Quiet Hours Active: ${_lastSimulationResult!['quietHoursActive']}\n'
                                'Suppressed: ${_lastSimulationResult!['suppressed']}',
                                style: AppTypography.bodySmall,
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ],
                ),
              ),
      ),
    );
  }
}
