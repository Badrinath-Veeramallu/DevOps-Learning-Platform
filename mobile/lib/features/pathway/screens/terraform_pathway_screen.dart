import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../../core/router/route_names.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/app_bottom_nav_bar.dart';
import '../../../core/widgets/app_header_bar.dart';
import '../../../models/curriculum_model.dart';
import '../../../providers/auth_provider.dart';
import '../data/progress_service.dart';
import '../data/terraform_curriculum_repository.dart';
import '../widgets/pathway_fasttrack_banner.dart';
import '../widgets/pathway_header_card.dart';
import '../widgets/terraform_pathway_map.dart';

/// Full feature and UI parity Terraform Pathway Screen matching Web's `TerraformPathwayPage.jsx`.
class TerraformPathwayScreen extends StatefulWidget {
  final List<CurriculumModule>? initialModules;
  final Set<String>? initialCompletedIds;

  const TerraformPathwayScreen({
    super.key,
    this.initialModules,
    this.initialCompletedIds,
  });

  static String resolveLockMessage({
    String? lockReason,
    bool isGitDone = false,
    bool isLinuxDone = false,
    bool isDockerDone = false,
    bool isCicdDone = false,
    bool isAwsDone = false,
    bool isKubernetesDone = false,
  }) {
    final earlierMissing =
        !isGitDone || !isLinuxDone || !isDockerDone || !isCicdDone;
    if (earlierMissing && lockReason != null) {
      return lockReason;
    }
    if (!isAwsDone && !isKubernetesDone) {
      return 'Complete all 9 AWS modules and all 7 Kubernetes modules to unlock the Terraform pathway.';
    }
    if (!isAwsDone) {
      return 'Complete all 9 AWS modules to unlock the Terraform pathway.';
    }
    if (!isKubernetesDone) {
      return 'Complete all 7 Kubernetes modules to unlock the Terraform pathway.';
    }
    return lockReason ??
        'Complete all 9 AWS modules and all 7 Kubernetes modules to unlock the Terraform pathway.';
  }

  @override
  State<TerraformPathwayScreen> createState() => _TerraformPathwayScreenState();
}

class _TerraformPathwayScreenState extends State<TerraformPathwayScreen> {
  List<CurriculumModule> _modules = const [];
  Set<String> _completedIds = const {};
  bool _isLoading = true;
  bool _isSyncingStatus = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    final cached =
        widget.initialModules ?? TerraformCurriculumRepository.cachedModules;
    if (cached != null && cached.isNotEmpty) {
      _modules = cached;
      _completedIds = widget.initialCompletedIds ?? const {};
      _isLoading = false;
    }
    _loadData();
    ProgressService().addListener(_onProgressChanged);
  }

  @override
  void dispose() {
    ProgressService().removeListener(_onProgressChanged);
    super.dispose();
  }

  void _onProgressChanged() {
    final authProvider = context.read<AuthProvider>();
    final userId = authProvider.user?.id ?? 'guest';
    ProgressService().getCompletedModules(userId, pathway: 'terraform').then((
      completed,
    ) {
      if (mounted) {
        setState(() => _completedIds = completed);
      }
    });
  }

  Future<void> _loadData() async {
    if (widget.initialModules != null) {
      setState(() {
        _modules = widget.initialModules!;
        _completedIds = widget.initialCompletedIds ?? const {};
        _isLoading = false;
        _isSyncingStatus = false;
      });
      return;
    }

    final cached = TerraformCurriculumRepository.cachedModules;
    if (_modules.isEmpty && cached != null && cached.isNotEmpty) {
      setState(() {
        _modules = cached;
        _isLoading = false;
      });
    }

    try {
      final authProvider = context.read<AuthProvider>();
      final userId = authProvider.user?.id ?? 'guest';

      if (userId != 'guest' &&
          !ProgressService().isPathwayUnlocked(
            pathway: 'terraform',
            userId: userId,
          )) {
        await ProgressService().syncDashboardProgress(userId);
      }

      final localCompleted = await ProgressService().getCompletedModules(
        userId,
        pathway: 'terraform',
      );
      if (mounted && localCompleted.isNotEmpty && _completedIds.isEmpty) {
        setState(() => _completedIds = localCompleted);
      }

      final modules = await TerraformCurriculumRepository.loadCurriculum();
      final completed =
          widget.initialCompletedIds ??
          await ProgressService().fetchUserProgress(
            userId,
            pathway: 'terraform',
          );

      if (mounted) {
        setState(() {
          _modules = modules;
          _completedIds = completed;
          _isLoading = false;
          _isSyncingStatus = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _isSyncingStatus = false;
          if (_modules.isEmpty) {
            _error = 'Failed to load Terraform curriculum: $e';
          }
          _isLoading = false;
        });
      }
    }
  }

  void _handleSelectModule(String moduleId) {
    if (!ProgressService.isModuleUnlocked(
      pathway: 'terraform',
      moduleId: moduleId,
      completedModules: _completedIds,
    )) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Complete the previous module to unlock this module.'),
          duration: Duration(seconds: 2),
        ),
      );
      return;
    }
    context.push('/pathways/terraform/$moduleId');
  }

  void _handleBackToDashboard() {
    if (context.canPop()) {
      context.pop();
    } else {
      context.go(RouteNames.dashboard);
    }
  }

  void _handleBottomNavTap(int index) {
    switch (index) {
      case 0:
        context.go(RouteNames.dashboard);
        break;
      case 1:
        context.go(RouteNames.learningPaths);
        break;
      case 2:
        context.push(RouteNames.profile);
        break;
    }
  }

  @override
  Widget build(BuildContext context) {
    final authProvider = context.watch<AuthProvider>();
    final user = authProvider.user;
    final userId = user?.id ?? 'guest';

    final isUnlocked =
        (widget.initialModules != null) ||
        ProgressService().isPathwayUnlocked(
          pathway: 'terraform',
          userId: userId,
        );

    if (!isUnlocked && _isSyncingStatus && userId != 'guest') {
      return Scaffold(
        backgroundColor: AppColors.background,
        appBar: AppHeaderBar(user: user, authProvider: authProvider),
        bottomNavigationBar: AppBottomNavBar(
          currentIndex: 1,
          onTabSelected: _handleBottomNavTap,
        ),
        body: const Center(
          child: CircularProgressIndicator(color: AppColors.primary),
        ),
      );
    }

    if (!isUnlocked) {
      final lockReason = ProgressService().getPathwayLockReason(
        pathway: 'terraform',
        userId: userId,
      );
      final isGitDone = ProgressService().isPathwayCompleted(
        pathway: 'git',
        userId: userId,
      );
      final isLinuxDone = ProgressService().isPathwayCompleted(
        pathway: 'linux',
        userId: userId,
      );
      final isDockerDone = ProgressService().isPathwayCompleted(
        pathway: 'docker',
        userId: userId,
      );
      final isKubernetesDone = ProgressService().isPathwayCompleted(
        pathway: 'kubernetes',
        userId: userId,
      );
      final isCicdDone = ProgressService().isPathwayCompleted(
        pathway: 'cicd',
        userId: userId,
      );
      final isAwsDone = ProgressService().isPathwayCompleted(
        pathway: 'aws',
        userId: userId,
      );
      final lockMessage = TerraformPathwayScreen.resolveLockMessage(
        lockReason: lockReason,
        isGitDone: isGitDone,
        isLinuxDone: isLinuxDone,
        isDockerDone: isDockerDone,
        isCicdDone: isCicdDone,
        isAwsDone: isAwsDone,
        isKubernetesDone: isKubernetesDone,
      );

      final targetRoute = !isGitDone
          ? RouteNames.gitPathway
          : (!isLinuxDone
                ? RouteNames.linuxPathway
                : (!isDockerDone
                      ? RouteNames.dockerPathway
                      : (!isKubernetesDone
                            ? RouteNames.kubernetesPathway
                            : (!isCicdDone
                                  ? RouteNames.cicdPathway
                                  : RouteNames.awsPathway))));
      final targetLabel = !isGitDone
          ? 'Go to Git Pathway'
          : (!isLinuxDone
                ? 'Go to Linux Pathway'
                : (!isDockerDone
                      ? 'Go to Docker Pathway'
                      : (!isKubernetesDone
                            ? 'Go to Kubernetes Pathway'
                            : (!isCicdDone
                                  ? 'Go to CI/CD Pathway'
                                  : 'Go to AWS Pathway'))));

      return Scaffold(
        backgroundColor: AppColors.background,
        appBar: AppHeaderBar(user: user, authProvider: authProvider),
        bottomNavigationBar: AppBottomNavBar(
          currentIndex: 1,
          onTabSelected: _handleBottomNavTap,
        ),
        body: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(24.0),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    width: 72,
                    height: 72,
                    decoration: const BoxDecoration(
                      color: Color(0xFFFEF3C7),
                      shape: BoxShape.circle,
                      boxShadow: [
                        BoxShadow(
                          color: Color(0x26B45309),
                          blurRadius: 16,
                          offset: Offset(0, 4),
                        ),
                      ],
                    ),
                    child: const Icon(
                      Icons.lock_outline_rounded,
                      size: 36,
                      color: Color(0xFFB45309),
                    ),
                  ),
                  const SizedBox(height: 16),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: const Color(0xFFF1F5F9),
                      borderRadius: BorderRadius.circular(999),
                      border: Border.all(color: const Color(0xFFCBD5E1)),
                    ),
                    child: Text(
                      'Pathway Locked',
                      style: AppTypography.badgeText.copyWith(
                        color: const Color(0xFF64748B),
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Text(
                    'Terraform — Infrastructure as Code Pathway',
                    textAlign: TextAlign.center,
                    style: AppTypography.displayMedium.copyWith(
                      fontSize: 22,
                      fontWeight: FontWeight.w700,
                      color: AppColors.textMain,
                    ),
                  ),
                  const SizedBox(height: 8),
                  ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 400),
                    child: Text(
                      lockMessage,
                      textAlign: TextAlign.center,
                      style: AppTypography.bodyMedium.copyWith(
                        color: AppColors.textMuted,
                        height: 1.5,
                      ),
                    ),
                  ),
                  const SizedBox(height: 24),
                  Wrap(
                    spacing: 12,
                    runSpacing: 10,
                    alignment: WrapAlignment.center,
                    children: [
                      ElevatedButton.icon(
                        onPressed: () => context.push(targetRoute),
                        icon: const Icon(Icons.arrow_forward_rounded, size: 16),
                        label: Text(targetLabel),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primary,
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(
                            horizontal: 20,
                            vertical: 12,
                          ),
                        ),
                      ),
                      OutlinedButton(
                        onPressed: _handleBackToDashboard,
                        style: OutlinedButton.styleFrom(
                          foregroundColor: AppColors.textMain,
                          side: const BorderSide(
                            color: AppColors.borderDefault,
                          ),
                          padding: const EdgeInsets.symmetric(
                            horizontal: 20,
                            vertical: 12,
                          ),
                        ),
                        child: const Text('Back to Dashboard'),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      );
    }

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppHeaderBar(user: user, authProvider: authProvider),
      bottomNavigationBar: AppBottomNavBar(
        currentIndex: 1,
        onTabSelected: _handleBottomNavTap,
      ),
      body: SafeArea(
        top: false,
        child: _isLoading && _modules.isEmpty
            ? const Center(
                child: CircularProgressIndicator(color: AppColors.primary),
              )
            : _error != null
            ? Center(
                child: Padding(
                  padding: const EdgeInsets.all(24.0),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(
                        Icons.error_outline_rounded,
                        size: 48,
                        color: AppColors.error,
                      ),
                      const SizedBox(height: 16),
                      Text(
                        _error!,
                        textAlign: TextAlign.center,
                        style: AppTypography.bodyMedium.copyWith(
                          color: AppColors.textMuted,
                        ),
                      ),
                      const SizedBox(height: 16),
                      ElevatedButton(
                        onPressed: _loadData,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primary,
                          foregroundColor: Colors.white,
                        ),
                        child: const Text('Try Again'),
                      ),
                    ],
                  ),
                ),
              )
            : SingleChildScrollView(
                padding: const EdgeInsets.symmetric(
                  horizontal: 20,
                  vertical: 24,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // Pathway Hero Header Card
                    PathwayHeaderCard(
                      completedCount: _modules
                          .where((m) => _completedIds.contains(m.id))
                          .length,
                      totalCount: _modules.length,
                      modules: _modules,
                      completedIds: _completedIds,
                      onBack: _handleBackToDashboard,
                      title: 'Terraform — Infrastructure as Code Pathway',
                      description: 'Master Infrastructure as Code with Terraform: declarative HCL configurations, providers, variables, outputs, state management, reusable modules, workspaces, and real-world AWS provisioning.',
                      badgeText: 'Advanced Pathway',
                      allDoneText: '🎉 You have completed all stops in this pathway! Excellent work.',
                    ),
                    if (_modules
                            .where((m) => _completedIds.contains(m.id))
                            .length <
                        _modules.length)
                      PathwayFastTrackBanner(
                        pathwayTitle: 'Terraform',
                        onAttemptQuiz: () => context.push(
                          '/pathways/terraform/quiz?fastTrack=true',
                        ),
                      ),
                    const SizedBox(height: 36),

                    // Section Header
                    Center(
                      child: Column(
                        children: [
                          Text(
                            'Learning Journey',
                            style: AppTypography.displayMedium.copyWith(
                              fontSize: 22,
                              fontWeight: FontWeight.w700,
                              color: AppColors.textMain,
                            ),
                          ),
                          const SizedBox(height: 6),
                          ConstrainedBox(
                            constraints: const BoxConstraints(maxWidth: 520),
                            child: Text(
                              'Click any stop along the path to open its complete educational module, HCL configurations, commands, and practical AWS S3 deployment project.',
                              textAlign: TextAlign.center,
                              style: AppTypography.bodySmall.copyWith(
                                color: AppColors.textMuted,
                                height: 1.45,
                                fontSize: 13,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 28),

                    // Winding Pathway Roadmap
                    TerraformPathwayMap(
                      modules: _modules,
                      completedModuleIds: _completedIds,
                      onSelectModule: _handleSelectModule,
                      onFinishTap: () =>
                          context.push('/pathways/terraform/quiz'),
                      finishText: 'Terraform Pathway Mastered!',
                    ),
                    const SizedBox(height: 48),
                  ],
                ),
              ),
      ),
    );
  }
}
