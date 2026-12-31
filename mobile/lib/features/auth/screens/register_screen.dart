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
import '../widgets/invite_auth_flow.dart';

/// Minimal, focused Registration Screen.
///
/// Contains only:
/// - Full Name, Email, Password, and Confirm Password fields
/// - Submit button ("Create Account")
/// - Link to Sign In
class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key});

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _usernameController = TextEditingController();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();

  bool _obscurePassword = true;
  bool _obscureConfirmPassword = true;
  String? _localError;
  Timer? _usernameDebounce;
  bool _checkingUsername = false;
  bool? _usernameAvailable;
  String _usernameStatusMessage = '';

  static final RegExp _usernameRegex = RegExp(r'^[a-z0-9_]{3,24}$');

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final authProvider = context.read<AuthProvider>();
      if (!authProvider.authModeLoaded) {
        authProvider.refreshAuthMode();
      }
    });
  }

  @override
  void dispose() {
    _usernameDebounce?.cancel();
    _nameController.dispose();
    _usernameController.dispose();
    _emailController.dispose();
    _passwordController.dispose();
    _confirmPasswordController.dispose();
    super.dispose();
  }

  void _onUsernameChanged(String raw) {
    _usernameDebounce?.cancel();
    final clean = raw.trim().toLowerCase();
    if (clean.isEmpty) {
      setState(() {
        _checkingUsername = false;
        _usernameAvailable = null;
        _usernameStatusMessage = '';
      });
      return;
    }
    if (!_usernameRegex.hasMatch(clean)) {
      setState(() {
        _checkingUsername = false;
        _usernameAvailable = false;
        _usernameStatusMessage =
            'Use 3–24 lowercase letters, numbers, or underscores.';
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
            .checkUsernameAvailability(clean);
        if (!mounted ||
            _usernameController.text.trim().toLowerCase() != clean) {
          return;
        }
        setState(() {
          _checkingUsername = false;
          _usernameAvailable = res.available;
          _usernameStatusMessage = res.message.isNotEmpty
              ? res.message
              : (res.available
                    ? '@$clean is available'
                    : '@$clean is already taken');
        });
      } catch (_) {
        if (!mounted) return;
        setState(() {
          _checkingUsername = false;
          _usernameAvailable = null;
          _usernameStatusMessage = '';
        });
      }
    });
  }

  Future<void> _handleRegister() async {
    setState(() => _localError = null);

    if (!_formKey.currentState!.validate()) {
      return;
    }

    final cleanUsername = _usernameController.text.trim().toLowerCase();
    if (cleanUsername.isNotEmpty && _usernameAvailable == false) {
      setState(() {
        _localError = _usernameStatusMessage.isNotEmpty
            ? _usernameStatusMessage
            : 'Please choose an available username.';
      });
      return;
    }

    final authProvider = context.read<AuthProvider>();

    try {
      final email = _emailController.text.trim();
      final response = await authProvider.register(
        name: _nameController.text.trim(),
        email: email,
        password: _passwordController.text,
        username: cleanUsername.isNotEmpty ? cleanUsername : null,
      );

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              response['message'] as String? ??
                  'Verification code sent to your email.',
            ),
            backgroundColor: AppColors.secondary,
          ),
        );

        // Navigate to OTP verification screen passing the registered email
        context.push(
          '${RouteNames.verifyOtp}?email=${Uri.encodeComponent(email)}',
        );
      }
    } on ApiException catch (e) {
      if (mounted) {
        setState(() {
          _localError = e.message;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _localError = 'An unexpected error occurred during registration.';
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final authProvider = context.watch<AuthProvider>();
    final isLoading = authProvider.isLoading;
    final errorMessage = _localError ?? authProvider.errorMessage;

    if (authProvider.isInviteOnly) {
      return Scaffold(
        appBar: AppBar(
          title: const Text('Invite Access'),
          leading: IconButton(
            icon: const Icon(Icons.arrow_back_rounded),
            onPressed: () {
              if (context.canPop()) {
                context.pop();
              } else {
                context.go(RouteNames.welcome);
              }
            },
          ),
        ),
        body: CyberBackground(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (!authProvider.authModeReachable &&
                      authProvider.authModeError != null) ...[
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 10,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.warningBg,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: AppColors.warningBorder),
                      ),
                      child: Row(
                        children: [
                          const Icon(
                            Icons.wifi_off_rounded,
                            color: AppColors.warning,
                            size: 18,
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Text(
                              authProvider.authModeError!,
                              style: AppTypography.bodySmall.copyWith(
                                color: AppColors.warningText,
                              ),
                            ),
                          ),
                          TextButton(
                            onPressed: () => authProvider.refreshAuthMode(),
                            child: const Text('Retry'),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 16),
                  ],
                  const InviteAuthFlow(
                    initialStep: InviteAuthInitialStep.email,
                  ),
                ],
              ),
            ),
          ),
        ),
      );
    }

    return Scaffold(
      appBar: AppBar(
        title: const Text('Create Account'),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_rounded),
          onPressed: () {
            if (context.canPop()) {
              context.pop();
            } else {
              context.go(RouteNames.welcome);
            }
          },
        ),
      ),
      body: CyberBackground(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 20),
            child: Form(
              key: _formKey,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  // Minimal Title
                  const Text(
                    'Create Account',
                    style: AppTypography.displayMedium,
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 24),

                  // Registration Card
                  AppCard(
                    padding: const EdgeInsets.all(20),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        // Error Banner if present
                        if (errorMessage != null) ...[
                          Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: AppColors.errorBg,
                              borderRadius: BorderRadius.circular(8),
                              border: Border.all(
                                color: AppColors.errorBorder,
                                width: 1,
                              ),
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
                                    errorMessage,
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

                        // Name Field
                        AppTextField(
                          label: 'Full Name',
                          hint: 'Alex Mercer',
                          controller: _nameController,
                          keyboardType: TextInputType.name,
                          textInputAction: TextInputAction.next,
                          prefixIcon: const Icon(
                            Icons.person_outline_rounded,
                            size: 20,
                          ),
                          validator: (value) {
                            if (value == null || value.trim().isEmpty) {
                              return 'Full name is required';
                            }
                            if (value.trim().length < 2) {
                              return 'Name must be at least 2 characters long';
                            }
                            return null;
                          },
                        ),
                        const SizedBox(height: 16),

                        // Username Field (Optional during signup; required before Arena)
                        AppTextField(
                          label: 'Username (optional)',
                          hint: 'alex_mercer',
                          controller: _usernameController,
                          keyboardType: TextInputType.text,
                          textInputAction: TextInputAction.next,
                          onChanged: _onUsernameChanged,
                          prefixIcon: const Icon(
                            Icons.alternate_email_rounded,
                            size: 20,
                          ),
                          suffixIcon: _checkingUsername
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
                          validator: (value) {
                            final clean = (value ?? '').trim().toLowerCase();
                            if (clean.isEmpty) return null;
                            if (!_usernameRegex.hasMatch(clean)) {
                              return '3–24 lowercase letters, numbers, or underscores';
                            }
                            return null;
                          },
                        ),
                        if (_usernameStatusMessage.isNotEmpty) ...[
                          const SizedBox(height: 6),
                          Text(
                            _usernameStatusMessage,
                            style: AppTypography.bodySmall.copyWith(
                              color: _usernameAvailable == true
                                  ? AppColors.success
                                  : _usernameAvailable == false
                                  ? AppColors.error
                                  : AppColors.textMuted,
                            ),
                          ),
                        ],
                        const SizedBox(height: 16),

                        // Email Field
                        AppTextField(
                          label: 'Email Address',
                          hint: 'developer@example.com',
                          controller: _emailController,
                          keyboardType: TextInputType.emailAddress,
                          textInputAction: TextInputAction.next,
                          prefixIcon: const Icon(
                            Icons.email_outlined,
                            size: 20,
                          ),
                          validator: (value) {
                            if (value == null || value.trim().isEmpty) {
                              return 'Email address is required';
                            }
                            final emailRegex = RegExp(
                              r'^[^\s@]+@[^\s@]+\.[^\s@]+$',
                            );
                            if (!emailRegex.hasMatch(value.trim())) {
                              return 'Please enter a valid email address';
                            }
                            return null;
                          },
                        ),
                        const SizedBox(height: 16),

                        // Password Field
                        AppTextField(
                          label: 'Password (min. 8 characters)',
                          hint: '••••••••',
                          controller: _passwordController,
                          obscureText: _obscurePassword,
                          textInputAction: TextInputAction.next,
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
                            onPressed: () => setState(
                              () => _obscurePassword = !_obscurePassword,
                            ),
                          ),
                          validator: (value) {
                            if (value == null || value.isEmpty) {
                              return 'Password is required';
                            }
                            if (value.length < 8) {
                              return 'Password must be at least 8 characters long';
                            }
                            return null;
                          },
                        ),
                        const SizedBox(height: 16),

                        // Confirm Password Field
                        AppTextField(
                          label: 'Confirm Password',
                          hint: '••••••••',
                          controller: _confirmPasswordController,
                          obscureText: _obscureConfirmPassword,
                          textInputAction: TextInputAction.done,
                          prefixIcon: const Icon(
                            Icons.lock_reset_rounded,
                            size: 20,
                          ),
                          suffixIcon: IconButton(
                            icon: Icon(
                              _obscureConfirmPassword
                                  ? Icons.visibility_outlined
                                  : Icons.visibility_off_outlined,
                              size: 20,
                              color: AppColors.textMuted,
                            ),
                            onPressed: () => setState(
                              () => _obscureConfirmPassword =
                                  !_obscureConfirmPassword,
                            ),
                          ),
                          onFieldSubmitted: (_) => _handleRegister(),
                          validator: (value) {
                            if (value != _passwordController.text) {
                              return 'Passwords do not match';
                            }
                            return null;
                          },
                        ),
                        const SizedBox(height: 24),

                        // Submit Button
                        AppButton(
                          text: 'Create Account',
                          variant: ButtonVariant.primary,
                          isLoading: isLoading,
                          onPressed: isLoading ? null : _handleRegister,
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 24),

                  // Link to Sign In
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text(
                        'Already have an account? ',
                        style: AppTypography.bodyMedium.copyWith(
                          color: AppColors.textMuted,
                        ),
                      ),
                      GestureDetector(
                        onTap: () {
                          authProvider.clearError();
                          context.push(RouteNames.login);
                        },
                        child: Text(
                          'Sign In',
                          style: AppTypography.bodyMedium.copyWith(
                            color: AppColors.primary,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
