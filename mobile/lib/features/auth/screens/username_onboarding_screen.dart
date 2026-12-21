import 'dart:async';

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../../core/api/api_exceptions.dart';
import '../../../core/router/route_names.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/app_button.dart';
import '../../../core/widgets/app_card.dart';
import '../../../core/widgets/app_text_field.dart';
import '../../../core/widgets/cyber_background.dart';
import '../../../providers/auth_provider.dart';

/// Mandatory one-time username claim screen for users without a handle yet.
///
/// Mirrors Web's `UsernameOnboardingGate.jsx`.
class UsernameOnboardingScreen extends StatefulWidget {
  const UsernameOnboardingScreen({super.key});

  @override
  State<UsernameOnboardingScreen> createState() =>
      _UsernameOnboardingScreenState();
}

class _UsernameOnboardingScreenState extends State<UsernameOnboardingScreen> {
  final _formKey = GlobalKey<FormState>();
  final _usernameController = TextEditingController();
  Timer? _debounce;
  bool _checking = false;
  bool? _available;
  String _statusMessage = '';
  String? _submitError;
  bool _submitting = false;

  static final RegExp _usernameRegex = RegExp(r'^[a-z0-9_]{3,24}$');

  @override
  void dispose() {
    _debounce?.cancel();
    _usernameController.dispose();
    super.dispose();
  }

  void _onChanged(String raw) {
    _debounce?.cancel();
    final clean = raw.trim().toLowerCase();
    setState(() => _submitError = null);

    if (clean.isEmpty) {
      setState(() {
        _checking = false;
        _available = null;
        _statusMessage = '';
      });
      return;
    }

    if (!_usernameRegex.hasMatch(clean)) {
      setState(() {
        _checking = false;
        _available = false;
        _statusMessage =
            'Use 3–24 lowercase letters, numbers, or underscores only.';
      });
      return;
    }

    setState(() {
      _checking = true;
      _available = null;
      _statusMessage = 'Checking availability...';
    });

    _debounce = Timer(const Duration(milliseconds: 350), () async {
      try {
        final res = await context
            .read<AuthProvider>()
            .checkUsernameAvailability(clean);
        if (!mounted ||
            _usernameController.text.trim().toLowerCase() != clean) {
          return;
        }
        setState(() {
          _checking = false;
          _available = res.available;
          _statusMessage = res.message.isNotEmpty
              ? res.message
              : (res.available
                    ? '@$clean is available'
                    : '@$clean is already taken');
        });
      } catch (_) {
        if (!mounted) return;
        setState(() {
          _checking = false;
          _available = null;
          _statusMessage = 'Could not verify username right now.';
        });
      }
    });
  }

  Future<void> _submit() async {
    setState(() => _submitError = null);
    if (!_formKey.currentState!.validate()) return;

    final clean = _usernameController.text.trim().toLowerCase();
    if (_available == false) {
      setState(() => _submitError = _statusMessage);
      return;
    }

    setState(() => _submitting = true);
    try {
      await context.read<AuthProvider>().setUsername(clean);
      if (mounted) {
        context.go(RouteNames.dashboard);
      }
    } on ApiException catch (e) {
      if (mounted) {
        setState(() => _submitError = e.message);
      }
    } catch (_) {
      if (mounted) {
        setState(() => _submitError = 'Failed to save username. Try again.');
      }
    } finally {
      if (mounted) {
        setState(() => _submitting = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthProvider>().user;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Choose Username'),
        automaticallyImplyLeading: false,
        actions: [
          TextButton(
            onPressed: () => context.read<AuthProvider>().logout(),
            child: const Text('Sign Out'),
          ),
        ],
      ),
      body: CyberBackground(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(20),
            child: AppCard(
              padding: const EdgeInsets.all(24),
              child: Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Center(
                      child: Container(
                        width: 56,
                        height: 56,
                        decoration: BoxDecoration(
                          color: AppColors.primarySubtle,
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: AppColors.primaryBorder),
                        ),
                        child: const Icon(
                          Icons.alternate_email_rounded,
                          color: AppColors.primary,
                          size: 28,
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),
                    Text(
                      'Claim Your Arena Handle',
                      style: AppTypography.displayMedium,
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 8),
                    Text(
                      'Hi ${user?.name ?? 'Engineer'}! Pick a unique username so friends can find you, view your rank, and challenge you in DevOps Arena. Usernames cannot be changed later.',
                      style: AppTypography.bodyMedium.copyWith(
                        color: AppColors.textMuted,
                      ),
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 20),
                    if (_submitError != null) ...[
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: AppColors.errorBg,
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: AppColors.errorBorder),
                        ),
                        child: Text(
                          _submitError!,
                          style: AppTypography.bodySmall.copyWith(
                            color: AppColors.errorText,
                          ),
                        ),
                      ),
                      const SizedBox(height: 16),
                    ],
                    AppTextField(
                      label: 'Username',
                      hint: 'devops_ninja',
                      controller: _usernameController,
                      onChanged: _onChanged,
                      prefixIcon: const Icon(
                        Icons.alternate_email_rounded,
                        size: 20,
                      ),
                      suffixIcon: _checking
                          ? const Padding(
                              padding: EdgeInsets.all(12),
                              child: SizedBox(
                                width: 16,
                                height: 16,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                ),
                              ),
                            )
                          : _available == true
                          ? const Icon(
                              Icons.check_circle_rounded,
                              color: AppColors.success,
                            )
                          : _available == false
                          ? const Icon(
                              Icons.cancel_rounded,
                              color: AppColors.error,
                            )
                          : null,
                      validator: (val) {
                        final clean = (val ?? '').trim().toLowerCase();
                        if (!_usernameRegex.hasMatch(clean)) {
                          return 'Use 3–24 lowercase letters, numbers, or underscores';
                        }
                        return null;
                      },
                    ),
                    if (_statusMessage.isNotEmpty) ...[
                      const SizedBox(height: 8),
                      Text(
                        _statusMessage,
                        style: AppTypography.bodySmall.copyWith(
                          color: _available == true
                              ? AppColors.success
                              : _available == false
                              ? AppColors.error
                              : AppColors.textMuted,
                        ),
                      ),
                    ],
                    const SizedBox(height: 20),
                    AppButton(
                      text: _submitting ? 'Claiming...' : 'Continue to App',
                      isLoading: _submitting,
                      onPressed: _submitting ? null : _submit,
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
