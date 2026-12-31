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
import '../../../providers/auth_provider.dart';

enum InviteAuthInitialStep { choice, email }

enum _InviteStep { choice, email, otp, password, passwordLogin }

/// Optional controller allowing parent screens to delegate AppBar back actions
/// cleanly between auth sub-steps before popping the route.
class InviteAuthFlowController {
  bool Function()? _onBackPressed;

  bool handleBack() => _onBackPressed?.call() ?? false;
}

/// Native Flutter Invite-Only Authentication Flow matching Web InviteAuthFlow.
///
/// Steps:
/// 0. Method selection (`choice`): Continue with Email OTP or Sign In with Password
/// 1. Email check -> request 6-digit OTP (only approved testers / admins)
/// 2. OTP verification -> 5-min expiry, 60s resend cooldown, max 5 attempts
/// 3. Username + Strong Password setup (for new testers / passwordless users)
/// 4. Returning-user password sign-in (`passwordLogin`)
class InviteAuthFlow extends StatefulWidget {
  final InviteAuthInitialStep initialStep;
  final InviteAuthFlowController? controller;

  const InviteAuthFlow({
    super.key,
    this.initialStep = InviteAuthInitialStep.choice,
    this.controller,
  });

  @override
  State<InviteAuthFlow> createState() => _InviteAuthFlowState();
}

class _InviteAuthFlowState extends State<InviteAuthFlow> {
  static final RegExp _emailRegex = RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$');
  static final RegExp _usernameRegex = RegExp(r'^[a-z0-9_]{3,24}$');

  static final List<({String label, bool Function(String) test})>
  _passwordRules = [
    (label: 'Minimum 8 characters', test: (v) => v.length >= 8),
    (
      label: 'At least one uppercase letter',
      test: (v) => RegExp(r'[A-Z]').hasMatch(v),
    ),
    (
      label: 'At least one lowercase letter',
      test: (v) => RegExp(r'[a-z]').hasMatch(v),
    ),
    (label: 'At least one number', test: (v) => RegExp(r'[0-9]').hasMatch(v)),
    (
      label: 'At least one special character',
      test: (v) => RegExp(
        r'[@#$!%&*^()_+=\-{}\[\]|\\:;"'
        "'"
        r'<>,.?/~`]',
      ).hasMatch(v),
    ),
  ];

  final _passwordLoginFormKey = GlobalKey<FormState>();
  final _emailController = TextEditingController();
  final _otpController = TextEditingController();
  final _nameController = TextEditingController();
  final _usernameController = TextEditingController();
  final _passwordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();
  final _loginPasswordController = TextEditingController();

  late _InviteStep _step;
  String _setupToken = '';
  bool _isExistingUser = false;
  bool _hasExistingUsername = false;

  bool _checkingUsername = false;
  bool? _usernameAvailable;
  String _usernameStatusMessage = '';
  Timer? _usernameDebounce;

  bool _obscurePassword = true;
  bool _obscureConfirmPassword = true;
  bool _obscureLoginPassword = true;

  int _cooldown = 0;
  Timer? _cooldownTimer;

  String? _error;
  String? _infoMessage;

  @override
  void initState() {
    super.initState();
    _step = widget.initialStep == InviteAuthInitialStep.choice
        ? _InviteStep.choice
        : _InviteStep.email;
    widget.controller?._onBackPressed = _handleBackNavigation;
  }

  @override
  void didUpdateWidget(covariant InviteAuthFlow oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.controller != widget.controller) {
      if (oldWidget.controller?._onBackPressed == _handleBackNavigation) {
        oldWidget.controller?._onBackPressed = null;
      }
      widget.controller?._onBackPressed = _handleBackNavigation;
    }
  }

  bool _handleBackNavigation() {
    if (_step == _InviteStep.otp) {
      setState(() {
        _otpController.clear();
        _error = null;
        _infoMessage = null;
        _step = _InviteStep.email;
      });
      return true;
    }
    if ((_step == _InviteStep.email || _step == _InviteStep.passwordLogin) &&
        widget.initialStep == InviteAuthInitialStep.choice) {
      setState(() {
        _error = null;
        _infoMessage = null;
        _step = _InviteStep.choice;
      });
      return true;
    }
    return false;
  }

  @override
  void dispose() {
    if (widget.controller?._onBackPressed == _handleBackNavigation) {
      widget.controller?._onBackPressed = null;
    }
    _cooldownTimer?.cancel();
    _usernameDebounce?.cancel();
    _emailController.dispose();
    _otpController.dispose();
    _nameController.dispose();
    _usernameController.dispose();
    _passwordController.dispose();
    _confirmPasswordController.dispose();
    _loginPasswordController.dispose();
    super.dispose();
  }

  void _startCooldown(int seconds) {
    _cooldownTimer?.cancel();
    if (seconds <= 0) {
      setState(() => _cooldown = 0);
      return;
    }
    setState(() => _cooldown = seconds);
    _cooldownTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      if (_cooldown <= 1) {
        timer.cancel();
        setState(() => _cooldown = 0);
      } else {
        setState(() => _cooldown -= 1);
      }
    });
  }

  void _onUsernameChanged(String raw) {
    final sanitized = raw.toLowerCase().replaceAll(RegExp(r'[^a-z0-9_]'), '');
    if (sanitized != raw) {
      _usernameController.value = TextEditingValue(
        text: sanitized,
        selection: TextSelection.collapsed(offset: sanitized.length),
      );
    }
    _usernameDebounce?.cancel();
    setState(() => _error = null);

    if (sanitized.isEmpty) {
      setState(() {
        _checkingUsername = false;
        _usernameAvailable = null;
        _usernameStatusMessage = '';
      });
      return;
    }
    if (!_usernameRegex.hasMatch(sanitized)) {
      setState(() {
        _checkingUsername = false;
        _usernameAvailable = false;
        _usernameStatusMessage =
            'Use 3-24 lowercase letters, numbers, or underscores';
      });
      return;
    }

    setState(() {
      _checkingUsername = true;
      _usernameAvailable = null;
      _usernameStatusMessage = 'Checking availability...';
    });

    _usernameDebounce = Timer(const Duration(milliseconds: 350), () async {
      try {
        final res = await context
            .read<AuthProvider>()
            .checkUsernameAvailability(sanitized);
        if (!mounted || _usernameController.text != sanitized) return;
        setState(() {
          _checkingUsername = false;
          _usernameAvailable = res.available;
          _usernameStatusMessage = res.message.isNotEmpty
              ? res.message
              : (res.available
                    ? 'Username is available'
                    : 'Username is already taken');
        });
      } catch (e) {
        if (!mounted) return;
        setState(() {
          _checkingUsername = false;
          _usernameAvailable = false;
          _usernameStatusMessage = e is ApiException
              ? e.message
              : 'Unable to verify username availability';
        });
      }
    });
  }

  void _navigatePostAuth(AuthProvider authProvider) {
    if (!mounted) return;
    final target = authProvider.user?.hasUsername == false
        ? RouteNames.usernameSetup
        : RouteNames.dashboard;
    context.go(target);
  }

  Future<void> _handleRequestOtp() async {
    setState(() {
      _error = null;
      _infoMessage = null;
    });
    final cleanEmail = _emailController.text.trim().toLowerCase();
    if (!_emailRegex.hasMatch(cleanEmail)) {
      setState(() => _error = 'Please enter a valid email address.');
      return;
    }

    final authProvider = context.read<AuthProvider>();
    try {
      final res = await authProvider.requestInviteOtp(cleanEmail);
      _emailController.text = cleanEmail;
      _startCooldown(res.resendCooldownSeconds);
      if (mounted) {
        setState(() {
          _infoMessage = 'A 6-digit verification code has been sent to your email (valid for 5 minutes).';
          _step = _InviteStep.otp;
        });
      }
    } on ApiException catch (e) {
      if (e.retryAfter != null && e.retryAfter! > 0) {
        _startCooldown(e.retryAfter!);
      }
      if (mounted) {
        setState(() => _error = e.message);
      }
    } catch (_) {
      if (mounted) {
        setState(() => _error = 'Unable to send verification code.');
      }
    }
  }

  Future<void> _handleResendOtp() async {
    if (_cooldown > 0) return;
    setState(() {
      _error = null;
      _infoMessage = null;
    });

    final authProvider = context.read<AuthProvider>();
    try {
      final res = await authProvider.requestInviteOtp(
        _emailController.text.trim().toLowerCase(),
      );
      _startCooldown(res.resendCooldownSeconds);
      if (mounted) {
        setState(() {
          _infoMessage = 'A new 6-digit verification code has been sent.';
        });
      }
    } on ApiException catch (e) {
      if (e.retryAfter != null && e.retryAfter! > 0) {
        _startCooldown(e.retryAfter!);
      }
      if (mounted) {
        setState(() => _error = e.message);
      }
    } catch (_) {
      if (mounted) {
        setState(() => _error = 'Unable to resend verification code.');
      }
    }
  }

  Future<void> _handleVerifyOtp() async {
    setState(() {
      _error = null;
      _infoMessage = null;
    });
    final cleanOtp = _otpController.text.trim();
    if (!RegExp(r'^\d{6}$').hasMatch(cleanOtp)) {
      setState(() => _error = 'Please enter the 6-digit verification code.');
      return;
    }

    final authProvider = context.read<AuthProvider>();
    try {
      final res = await authProvider.verifyInviteOtp(
        email: _emailController.text.trim().toLowerCase(),
        otp: cleanOtp,
      );
      if (!res.requiresPasswordSetup) {
        _navigatePostAuth(authProvider);
        return;
      }
      if (mounted) {
        final existingName = res.name?.trim() ?? '';
        final existingUsername = res.username?.trim().toLowerCase() ?? '';
        setState(() {
          _setupToken = res.setupToken ?? '';
          _isExistingUser = res.isExistingUser;
          if (existingName.isNotEmpty) {
            _nameController.text = existingName;
          }
          if (existingUsername.isNotEmpty) {
            _usernameController.text = existingUsername;
            _hasExistingUsername = true;
          } else {
            _usernameController.clear();
            _hasExistingUsername = false;
          }
          _infoMessage = res.message.isNotEmpty
              ? res.message
              : 'Email verified. Please complete your account setup.';
          _step = _InviteStep.password;
        });
      }
    } on ApiException catch (e) {
      if (mounted) {
        setState(() => _error = e.message);
      }
    } catch (_) {
      if (mounted) {
        setState(() => _error = 'Invalid or expired verification code.');
      }
    }
  }

  Future<void> _handleCompleteSetup() async {
    setState(() => _error = null);
    if (!_isExistingUser && _nameController.text.trim().length < 2) {
      setState(
        () => _error = 'Please enter your full name (at least 2 characters).',
      );
      return;
    }
    final cleanUsername = _usernameController.text.trim().toLowerCase();
    if (cleanUsername.isEmpty || !_usernameRegex.hasMatch(cleanUsername)) {
      setState(
        () => _error = 'Username must be 3-24 characters using lowercase letters, numbers, or underscores.',
      );
      return;
    }
    if (!_hasExistingUsername && _usernameAvailable == false) {
      setState(
        () => _error = _usernameStatusMessage.isNotEmpty
            ? _usernameStatusMessage
            : 'This username is already taken.',
      );
      return;
    }
    final pw = _passwordController.text;
    final allValid = _passwordRules.every((r) => r.test(pw));
    if (!allValid) {
      setState(
        () => _error =
            'Password must satisfy all 5 security requirements listed below.',
      );
      return;
    }
    if (pw != _confirmPasswordController.text) {
      setState(() => _error = 'Passwords do not match.');
      return;
    }

    final authProvider = context.read<AuthProvider>();
    try {
      await authProvider.completeInviteAuth(
        setupToken: _setupToken,
        password: pw,
        username: cleanUsername,
        name: _isExistingUser ? null : _nameController.text.trim(),
      );
      _navigatePostAuth(authProvider);
    } on ApiException catch (e) {
      if (mounted) {
        setState(() => _error = e.message);
      }
    } catch (_) {
      if (mounted) {
        setState(() => _error = 'Unable to complete account setup.');
      }
    }
  }

  Future<void> _handlePasswordLogin() async {
    setState(() => _error = null);
    if (_passwordLoginFormKey.currentState != null &&
        !_passwordLoginFormKey.currentState!.validate()) {
      return;
    }

    final cleanEmail = _emailController.text.trim().toLowerCase();
    if (!_emailRegex.hasMatch(cleanEmail)) {
      setState(() => _error = 'Please enter a valid email address.');
      return;
    }
    if (_loginPasswordController.text.isEmpty) {
      setState(() => _error = 'Password is required');
      return;
    }

    final authProvider = context.read<AuthProvider>();
    try {
      await authProvider.login(
        email: cleanEmail,
        password: _loginPasswordController.text,
      );
      _navigatePostAuth(authProvider);
    } on ApiException catch (e) {
      if (!mounted) return;
      if (!e.isEmailVerified && e.email != null) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(e.message),
            backgroundColor: AppColors.warning,
          ),
        );
        context.push(
          '${RouteNames.verifyOtp}?email=${Uri.encodeComponent(e.email!)}',
        );
        return;
      }
      setState(() => _error = e.message);
    } catch (_) {
      if (mounted) {
        setState(() => _error = 'Invalid credentials or access restricted.');
      }
    }
  }

  String _stepTitle() {
    switch (_step) {
      case _InviteStep.choice:
        return 'Choose Sign-In Method';
      case _InviteStep.email:
        return 'Tester Sign In';
      case _InviteStep.otp:
        return 'Verify Your Email';
      case _InviteStep.password:
        return _isExistingUser
            ? 'Complete Your Profile'
            : 'Create Your Account';
      case _InviteStep.passwordLogin:
        return 'Password Sign In';
    }
  }

  String _stepSubtitle() {
    switch (_step) {
      case _InviteStep.choice:
        return 'Select how you want to authenticate with your invited LearnOps account.';
      case _InviteStep.email:
        return 'Enter your invited email address to receive a one-time verification code.';
      case _InviteStep.otp:
        return 'Enter the 6-digit code sent to ${_emailController.text.trim().toLowerCase()}';
      case _InviteStep.password:
        return _isExistingUser
            ? 'Your email is verified. Confirm your username and create a local password.'
            : 'Choose your Arena username and create a strong password to enter LearnOps.';
      case _InviteStep.passwordLogin:
        return 'Sign in with your invited tester or administrator password.';
    }
  }

  void _selectStep(_InviteStep target) {
    setState(() {
      _error = null;
      _infoMessage = null;
      _step = target;
    });
  }

  @override
  Widget build(BuildContext context) {
    final authProvider = context.watch<AuthProvider>();
    final isLoading = authProvider.isLoading;
    final pw = _passwordController.text;
    final allPwMet = _passwordRules.every((r) => r.test(pw));
    final canPopRoute =
        _step == _InviteStep.choice ||
        _step == _InviteStep.password ||
        (_step == _InviteStep.email &&
            widget.initialStep == InviteAuthInitialStep.email);

    return PopScope(
      canPop: canPopRoute,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) {
          _handleBackNavigation();
        }
      },
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Center(
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
              decoration: BoxDecoration(
                color: AppColors.primarySubtle,
                borderRadius: BorderRadius.circular(999),
                border: Border.all(color: AppColors.primaryBorder),
              ),
              child: Text(
                'Invite-Only Beta Access',
                style: AppTypography.badgeText.copyWith(
                  color: AppColors.primary,
                ),
              ),
            ),
          ),
          const SizedBox(height: 12),
          Text(
            _stepTitle(),
            style: AppTypography.displayMedium,
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 6),
          Text(
            _stepSubtitle(),
            style: AppTypography.bodyMedium.copyWith(
              color: AppColors.textMuted,
            ),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 22),
          AppCard(
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (_error != null) ...[
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: AppColors.errorBg,
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(color: AppColors.errorBorder),
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Icon(
                          Icons.error_outline_rounded,
                          color: AppColors.error,
                          size: 20,
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            _error!,
                            style: AppTypography.bodySmall.copyWith(
                              color: AppColors.errorText,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),
                ],
                if (_infoMessage != null && _error == null) ...[
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: AppColors.successBg,
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(color: AppColors.successBorder),
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Icon(
                          Icons.check_circle_outline_rounded,
                          color: AppColors.success,
                          size: 20,
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            _infoMessage!,
                            style: AppTypography.bodySmall.copyWith(
                              color: AppColors.successText,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),
                ],

                if (_step == _InviteStep.choice) ...[
                  AppButton(
                    text: 'Continue with Email OTP',
                    variant: ButtonVariant.primary,
                    horizontalPadding: 16,
                    icon: const Icon(Icons.mark_email_read_outlined, size: 20),
                    onPressed: isLoading
                        ? null
                        : () => _selectStep(_InviteStep.email),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'Verify your invited email with a one-time code to register or sign in.',
                    style: AppTypography.bodySmall.copyWith(
                      color: AppColors.textMuted,
                    ),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 18),
                  const Divider(color: AppColors.borderSubtle, height: 1),
                  const SizedBox(height: 18),
                  AppButton(
                    text: 'Sign In with Password',
                    variant: ButtonVariant.secondary,
                    horizontalPadding: 16,
                    icon: const Icon(Icons.lock_outline_rounded, size: 20),
                    onPressed: isLoading
                        ? null
                        : () => _selectStep(_InviteStep.passwordLogin),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'Use your email and password if your account setup is already complete.',
                    style: AppTypography.bodySmall.copyWith(
                      color: AppColors.textMuted,
                    ),
                    textAlign: TextAlign.center,
                  ),
                ],

                if (_step == _InviteStep.email) ...[
                  AppTextField(
                    label: 'Invited Email Address',
                    hint: 'tester@company.com',
                    controller: _emailController,
                    keyboardType: TextInputType.emailAddress,
                    textInputAction: TextInputAction.done,
                    enabled: !isLoading,
                    prefixIcon: const Icon(Icons.email_outlined, size: 20),
                    onChanged: (_) {
                      if (_error != null) setState(() => _error = null);
                    },
                    onFieldSubmitted: (_) => _handleRequestOtp(),
                  ),
                  const SizedBox(height: 20),
                  AppButton(
                    text: isLoading
                        ? 'Sending Code...'
                        : 'Send Verification Code',
                    variant: ButtonVariant.primary,
                    isLoading: isLoading,
                    onPressed: isLoading ? null : _handleRequestOtp,
                  ),
                  if (widget.initialStep == InviteAuthInitialStep.choice) ...[
                    const SizedBox(height: 12),
                    Center(
                      child: TextButton(
                        onPressed: isLoading
                            ? null
                            : () => _selectStep(_InviteStep.choice),
                        child: Text(
                          'Back to sign-in options',
                          style: AppTypography.bodySmall.copyWith(
                            color: AppColors.primary,
                            decoration: TextDecoration.underline,
                          ),
                        ),
                      ),
                    ),
                  ],
                ],

                if (_step == _InviteStep.otp) ...[
                  AppTextField(
                    label: '6-Digit Verification Code',
                    hint: '123456',
                    controller: _otpController,
                    keyboardType: TextInputType.number,
                    textInputAction: TextInputAction.done,
                    enabled: !isLoading,
                    prefixIcon: const Icon(Icons.pin_outlined, size: 20),
                    onChanged: (raw) {
                      final digitsOnly = raw
                          .replaceAll(RegExp(r'\D'), '')
                          .substring(
                            0,
                            raw
                                .replaceAll(RegExp(r'\D'), '')
                                .length
                                .clamp(0, 6),
                          );
                      if (digitsOnly != raw) {
                        _otpController.value = TextEditingValue(
                          text: digitsOnly,
                          selection: TextSelection.collapsed(
                            offset: digitsOnly.length,
                          ),
                        );
                      }
                      if (_error != null) setState(() => _error = null);
                    },
                    onFieldSubmitted: (_) => _handleVerifyOtp(),
                  ),
                  const SizedBox(height: 20),
                  AppButton(
                    text: isLoading ? 'Verifying...' : 'Verify Code',
                    variant: ButtonVariant.primary,
                    isLoading: isLoading,
                    onPressed: isLoading ? null : _handleVerifyOtp,
                  ),
                  const SizedBox(height: 12),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      TextButton(
                        onPressed: isLoading
                            ? null
                            : () => setState(() {
                                _otpController.clear();
                                _error = null;
                                _infoMessage = null;
                                _step = _InviteStep.email;
                              }),
                        child: Text(
                          'Change email',
                          style: AppTypography.bodySmall.copyWith(
                            color: AppColors.textMuted,
                            decoration: TextDecoration.underline,
                          ),
                        ),
                      ),
                      TextButton(
                        onPressed: (_cooldown > 0 || isLoading)
                            ? null
                            : _handleResendOtp,
                        child: Text(
                          _cooldown > 0
                              ? 'Resend code in ${_cooldown}s'
                              : 'Resend code',
                          style: AppTypography.bodySmall.copyWith(
                            color: _cooldown > 0
                                ? AppColors.textSubtle
                                : AppColors.primary,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ],
                  ),
                ],

                if (_step == _InviteStep.password) ...[
                  if (!_isExistingUser) ...[
                    AppTextField(
                      label: 'Full Name',
                      hint: 'Alex Morgan',
                      controller: _nameController,
                      keyboardType: TextInputType.name,
                      textInputAction: TextInputAction.next,
                      enabled: !isLoading,
                      prefixIcon: const Icon(
                        Icons.person_outline_rounded,
                        size: 20,
                      ),
                      onChanged: (_) {
                        if (_error != null) setState(() => _error = null);
                      },
                    ),
                    const SizedBox(height: 16),
                  ],
                  AppTextField(
                    label: 'Username',
                    hint: 'e.g. devops_alex',
                    controller: _usernameController,
                    keyboardType: TextInputType.text,
                    textInputAction: TextInputAction.next,
                    enabled: !isLoading && !_hasExistingUsername,
                    prefixIcon: const Icon(
                      Icons.alternate_email_rounded,
                      size: 20,
                    ),
                    suffixIcon: _hasExistingUsername
                        ? const Icon(
                            Icons.lock_outline_rounded,
                            size: 18,
                            color: AppColors.textSubtle,
                          )
                        : _checkingUsername
                        ? const Padding(
                            padding: EdgeInsets.all(12),
                            child: SizedBox(
                              width: 16,
                              height: 16,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            ),
                          )
                        : _usernameAvailable == true
                        ? const Icon(
                            Icons.check_circle_rounded,
                            color: AppColors.success,
                            size: 20,
                          )
                        : _usernameAvailable == false
                        ? const Icon(
                            Icons.cancel_rounded,
                            color: AppColors.error,
                            size: 20,
                          )
                        : null,
                    onChanged: _hasExistingUsername ? null : _onUsernameChanged,
                  ),
                  if (_hasExistingUsername) ...[
                    const SizedBox(height: 6),
                    Text(
                      'Preserving your existing LearnOps username',
                      style: AppTypography.bodySmall.copyWith(
                        color: AppColors.success,
                      ),
                    ),
                  ] else if (_usernameStatusMessage.isNotEmpty) ...[
                    const SizedBox(height: 6),
                    Text(
                      _usernameStatusMessage,
                      style: AppTypography.bodySmall.copyWith(
                        color: _checkingUsername
                            ? AppColors.textMuted
                            : _usernameAvailable == true
                            ? AppColors.success
                            : AppColors.error,
                      ),
                    ),
                  ],
                  const SizedBox(height: 16),
                  AppTextField(
                    label: 'Create Password',
                    hint: 'Create a strong password',
                    controller: _passwordController,
                    obscureText: _obscurePassword,
                    textInputAction: TextInputAction.next,
                    enabled: !isLoading,
                    prefixIcon: const Icon(
                      Icons.lock_outline_rounded,
                      size: 20,
                    ),
                    suffixIcon: IconButton(
                      icon: Icon(
                        _obscurePassword
                            ? Icons.visibility_outlined
                            : Icons.visibility_off_outlined,
                        size: 20,
                        color: AppColors.textMuted,
                      ),
                      onPressed: () =>
                          setState(() => _obscurePassword = !_obscurePassword),
                    ),
                    onChanged: (_) => setState(() => _error = null),
                  ),
                  const SizedBox(height: 10),
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: allPwMet
                          ? AppColors.successBg
                          : AppColors.surfaceAlt,
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(
                        color: allPwMet
                            ? AppColors.successBorder
                            : AppColors.borderDefault,
                      ),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: _passwordRules.map((rule) {
                        final passed = rule.test(pw);
                        return Padding(
                          padding: const EdgeInsets.symmetric(vertical: 2),
                          child: Row(
                            children: [
                              Icon(
                                passed
                                    ? Icons.check_circle_rounded
                                    : Icons.radio_button_unchecked_rounded,
                                size: 14,
                                color: passed
                                    ? AppColors.success
                                    : AppColors.textSubtle,
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  rule.label,
                                  style: AppTypography.bodySmall.copyWith(
                                    color: passed
                                        ? AppColors.successText
                                        : AppColors.textMuted,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        );
                      }).toList(),
                    ),
                  ),
                  const SizedBox(height: 16),
                  AppTextField(
                    label: 'Confirm Password',
                    hint: 'Re-enter your password',
                    controller: _confirmPasswordController,
                    obscureText: _obscureConfirmPassword,
                    textInputAction: TextInputAction.done,
                    enabled: !isLoading,
                    prefixIcon: const Icon(Icons.lock_reset_rounded, size: 20),
                    suffixIcon: IconButton(
                      icon: Icon(
                        _obscureConfirmPassword
                            ? Icons.visibility_outlined
                            : Icons.visibility_off_outlined,
                        size: 20,
                        color: AppColors.textMuted,
                      ),
                      onPressed: () => setState(
                        () =>
                            _obscureConfirmPassword = !_obscureConfirmPassword,
                      ),
                    ),
                    onChanged: (_) {
                      if (_error != null) setState(() => _error = null);
                    },
                    onFieldSubmitted: (_) => _handleCompleteSetup(),
                  ),
                  const SizedBox(height: 20),
                  AppButton(
                    text: isLoading
                        ? 'Completing Setup...'
                        : 'Complete Setup & Enter',
                    variant: ButtonVariant.primary,
                    isLoading: isLoading,
                    onPressed: isLoading ? null : _handleCompleteSetup,
                  ),
                ],

                if (_step == _InviteStep.passwordLogin) ...[
                  Form(
                    key: _passwordLoginFormKey,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        AppTextField(
                          label: 'Email Address',
                          hint: 'tester@company.com',
                          controller: _emailController,
                          keyboardType: TextInputType.emailAddress,
                          textInputAction: TextInputAction.next,
                          enabled: !isLoading,
                          prefixIcon: const Icon(
                            Icons.email_outlined,
                            size: 20,
                          ),
                          validator: (value) {
                            if (value == null || value.trim().isEmpty) {
                              return 'Email address is required';
                            }
                            if (!_emailRegex.hasMatch(value.trim())) {
                              return 'Please enter a valid email address';
                            }
                            return null;
                          },
                          onChanged: (_) {
                            if (_error != null) setState(() => _error = null);
                          },
                        ),
                        const SizedBox(height: 16),
                        AppTextField(
                          label: 'Password',
                          hint: '••••••••',
                          controller: _loginPasswordController,
                          obscureText: _obscureLoginPassword,
                          textInputAction: TextInputAction.done,
                          enabled: !isLoading,
                          prefixIcon: const Icon(
                            Icons.lock_outline_rounded,
                            size: 20,
                          ),
                          suffixIcon: IconButton(
                            icon: Icon(
                              _obscureLoginPassword
                                  ? Icons.visibility_outlined
                                  : Icons.visibility_off_outlined,
                              size: 20,
                              color: AppColors.textMuted,
                            ),
                            onPressed: () => setState(
                              () => _obscureLoginPassword =
                                  !_obscureLoginPassword,
                            ),
                          ),
                          validator: (value) {
                            if (value == null || value.isEmpty) {
                              return 'Password is required';
                            }
                            return null;
                          },
                          onChanged: (_) {
                            if (_error != null) setState(() => _error = null);
                          },
                          onFieldSubmitted: (_) => _handlePasswordLogin(),
                        ),
                        const SizedBox(height: 20),
                        AppButton(
                          text: isLoading ? 'Signing In...' : 'Sign In',
                          variant: ButtonVariant.primary,
                          isLoading: isLoading,
                          onPressed: isLoading ? null : _handlePasswordLogin,
                        ),
                        const SizedBox(height: 12),
                        Center(
                          child: TextButton(
                            onPressed: isLoading
                                ? null
                                : () => _selectStep(
                                    widget.initialStep ==
                                            InviteAuthInitialStep.choice
                                        ? _InviteStep.choice
                                        : _InviteStep.email,
                                  ),
                            child: Text(
                              widget.initialStep == InviteAuthInitialStep.choice
                                  ? 'Back to sign-in options'
                                  : 'Use Email OTP instead',
                              style: AppTypography.bodySmall.copyWith(
                                color: AppColors.primary,
                                decoration: TextDecoration.underline,
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}
