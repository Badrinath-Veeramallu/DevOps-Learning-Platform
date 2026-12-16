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
import '../../animations/services/animation_loader.dart';
import '../../pathway/data/activity_service.dart';
import '../../pathway/data/kubernetes_curriculum_repository.dart';
import '../../pathway/data/progress_service.dart';
import '../widgets/learning_content_renderer.dart';
import '../widgets/module_header_card.dart';
import '../widgets/module_objectives_card.dart';
import '../widgets/module_practice_card.dart';
import '../widgets/subtopic_nav_bar.dart';
import '../widgets/subtopic_nav_footer.dart';

/// Full feature and UI parity Kubernetes Module Screen matching Web's `KubernetesModulePage.jsx`.
class KubernetesModuleScreen extends StatefulWidget {
  final String moduleId;
  final List<CurriculumModule>? initialModules;
  final Set<String>? initialCompletedIds;
  final int initialSubtopicIndex;

  const KubernetesModuleScreen({
    super.key,
    required this.moduleId,
    this.initialModules,
    this.initialCompletedIds,
    this.initialSubtopicIndex = 0,
  });

  @override
  State<KubernetesModuleScreen> createState() => _KubernetesModuleScreenState();
}

class _KubernetesModuleScreenState extends State<KubernetesModuleScreen> {
  List<CurriculumModule> _modules = const [];
  CurriculumModule? _currentModule;
  int _selectedSubtopicIndex = 0;
  bool _isCompleted = false;
  bool _isLoading = true;
  String? _error;

  final ScrollController _scrollController = ScrollController();

  @override
  void initState() {
    super.initState();
    _selectedSubtopicIndex = widget.initialSubtopicIndex;
    final cached =
        widget.initialModules ?? KubernetesCurriculumRepository.cachedModules;
    if (cached != null && cached.isNotEmpty) {
      _modules = cached;
      _resolveCurrentModule();
      _isLoading = false;
    }
    _loadData();
    ProgressService().addListener(_onProgressChanged);
  }

  @override
  void didUpdateWidget(covariant KubernetesModuleScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.moduleId != widget.moduleId) {
      _resolveCurrentModule();
      _selectedSubtopicIndex = 0;
      _updateCompletionStatus();
      _logLessonViewed();
    }
  }

  @override
  void dispose() {
    ProgressService().removeListener(_onProgressChanged);
    _scrollController.dispose();
    super.dispose();
  }

  void _onProgressChanged() {
    if (mounted) {
      _updateCompletionStatus();
    }
  }

  bool get _isLocked {
    if (_currentModule == null) return false;
    if (_currentModule!.order <= 1) return false;
    if (widget.initialModules != null && widget.initialCompletedIds == null) {
      return false;
    }
    final authProvider = context.read<AuthProvider>();
    final userId = authProvider.user?.id ?? 'guest';
    final completed = ProgressService().getCompletedModulesSync(
      userId,
      pathway: 'kubernetes',
    );
    final effectiveCompleted = completed.isNotEmpty
        ? completed
        : (widget.initialCompletedIds ?? const {});
    return !ProgressService.isModuleUnlocked(
      pathway: 'kubernetes',
      moduleId: _currentModule!.id,
      completedModules: effectiveCompleted,
    );
  }

  void _checkLockAndRedirect() {
    if (_isLoading) return;
    final authProvider = context.read<AuthProvider>();
    final userId = authProvider.user?.id ?? 'guest';
    final isPathwayLocked =
        (widget.initialModules == null) &&
        !ProgressService().isPathwayUnlocked(
          pathway: 'kubernetes',
          userId: userId,
        );

    if ((isPathwayLocked || _isLocked) && mounted) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) {
          final msg = isPathwayLocked
              ? (ProgressService().getPathwayLockReason(
                      pathway: 'kubernetes',
                      userId: userId,
                    ) ??
                    'Kubernetes pathway is locked.')
              : 'Complete the previous module to unlock this module.';
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(msg), duration: const Duration(seconds: 2)),
          );
          try {
            if (context.canPop()) {
              context.pop();
            } else {
              context.go(RouteNames.kubernetesPathway);
            }
          } catch (_) {}
        }
      });
    }
  }

  void _updateCompletionStatus() {
    if (_currentModule == null) return;
    final authProvider = context.read<AuthProvider>();
    final userId = authProvider.user?.id ?? 'guest';
    final isDone = ProgressService().isModuleCompleted(
      userId,
      _currentModule!.id,
      pathway: 'kubernetes',
    );
    setState(() => _isCompleted = isDone);
    _checkLockAndRedirect();
  }

  void _logLessonViewed() {
    if (_currentModule == null) return;
    final authProvider = context.read<AuthProvider>();
    final userId = authProvider.user?.id ?? 'guest';
    ProgressService().recordPathwayActivity(userId, pathway: 'kubernetes');
    ActivityService().logLessonViewed(
      userId: userId,
      stopSlug: _currentModule!.id,
      pathwayId: 'kubernetes',
    );
  }

  Future<void> _loadData() async {
    if (AnimationLoader.cachedModules(pathway: 'kubernetes', isMobile: true) ==
        null) {
      AnimationLoader.loadAnimations(pathway: 'kubernetes', isMobile: true)
          .then((_) {
            if (mounted) setState(() {});
          })
          .catchError((e) {
            debugPrint(
              '[KubernetesModuleScreen] Non-fatal animation preload warning: $e',
            );
          });
    }

    if (widget.initialModules != null) {
      _modules = widget.initialModules!;
      _resolveCurrentModule();
      if (widget.initialCompletedIds != null && _currentModule != null) {
        _isCompleted = widget.initialCompletedIds!.contains(_currentModule!.id);
      }
      setState(() => _isLoading = false);
      _logLessonViewed();
      return;
    }

    try {
      final authProvider = context.read<AuthProvider>();
      final userId = authProvider.user?.id ?? 'guest';

      if (userId != 'guest' &&
          !ProgressService().isPathwayUnlocked(
            pathway: 'kubernetes',
            userId: userId,
          )) {
        await ProgressService().syncDashboardProgress(userId);
      }

      final results = await Future.wait([
        KubernetesCurriculumRepository.loadCurriculum(),
        ProgressService().fetchUserProgress(userId, pathway: 'kubernetes'),
      ]);

      final loadedModules = results[0] as List<CurriculumModule>;
      final completed = results[1] as Set<String>;

      if (mounted) {
        setState(() {
          _modules = loadedModules;
          _resolveCurrentModule();
          if (_currentModule != null) {
            _isCompleted = completed.contains(_currentModule!.id);
          }
          _isLoading = false;
        });
        _checkLockAndRedirect();
        if (ProgressService().isPathwayUnlocked(
              pathway: 'kubernetes',
              userId: userId,
            ) &&
            !_isLocked) {
          _logLessonViewed();
        }
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = 'Failed to load Kubernetes module content: $e';
          _isLoading = false;
        });
      }
    }
  }

  void _resolveCurrentModule() {
    if (_modules.isEmpty) return;
    final found = KubernetesCurriculumRepository.findModule(
      _modules,
      widget.moduleId,
    );
    _currentModule = found ?? _modules.first;
  }

  void _handleBackToPathway() {
    if (context.canPop()) {
      context.pop();
    } else {
      context.go(RouteNames.kubernetesPathway);
    }
  }

  void _handleSelectSubtopic(int index) {
    setState(() => _selectedSubtopicIndex = index);
    if (_scrollController.hasClients) {
      _scrollController.animateTo(
        180,
        duration: const Duration(milliseconds: 250),
        curve: Curves.easeOut,
      );
    }
  }

  void _handlePrevSubtopic() {
    if (_selectedSubtopicIndex > 0) {
      _handleSelectSubtopic(_selectedSubtopicIndex - 1);
    }
  }

  void _handleNextSubtopic() {
    if (_currentModule != null &&
        _selectedSubtopicIndex < _currentModule!.sections.length - 1) {
      _handleSelectSubtopic(_selectedSubtopicIndex + 1);
    }
  }

  Future<void> _handleToggleComplete() async {
    if (_currentModule == null) return;
    final authProvider = context.read<AuthProvider>();
    final userId = authProvider.user?.id ?? 'guest';

    final isNowDone = await ProgressService().toggleModuleCompletion(
      userId,
      _currentModule!.id,
      pathway: 'kubernetes',
      validateSequence: true,
      validatePathwayLock: widget.initialModules == null,
    );

    if (mounted) {
      setState(() => _isCompleted = isNowDone);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            isNowDone
                ? 'Module ${_currentModule!.order} marked as completed!'
                : 'Module ${_currentModule!.order} marked as incomplete.',
          ),
          backgroundColor: isNowDone ? AppColors.success : AppColors.primary,
          duration: const Duration(seconds: 2),
        ),
      );
    }
  }

  void _handleNavigateModule(String targetModuleId) {
    final authProvider = context.read<AuthProvider>();
    final userId = authProvider.user?.id ?? 'guest';
    final completed = ProgressService().getCompletedModulesSync(
      userId,
      pathway: 'kubernetes',
    );
    if (!ProgressService.isModuleUnlocked(
      pathway: 'kubernetes',
      moduleId: targetModuleId,
      completedModules: completed,
    )) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Complete the previous module to unlock this module.'),
          duration: Duration(seconds: 2),
        ),
      );
      return;
    }
    context.push('/pathways/kubernetes/$targetModuleId');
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

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppHeaderBar(user: user, authProvider: authProvider),
      bottomNavigationBar: AppBottomNavBar(
        currentIndex: 1,
        onTabSelected: _handleBottomNavTap,
      ),
      body: SafeArea(
        top: false,
        child: _isLoading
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
                      const SizedBox(height: 12),
                      Text(
                        _error!,
                        textAlign: TextAlign.center,
                        style: AppTypography.bodyMedium.copyWith(
                          color: AppColors.textMuted,
                        ),
                      ),
                      const SizedBox(height: 16),
                      ElevatedButton(
                        onPressed: () {
                          setState(() {
                            _isLoading = true;
                            _error = null;
                          });
                          _loadData();
                        },
                        child: const Text('Retry'),
                      ),
                    ],
                  ),
                ),
              )
            : _currentModule == null
            ? const Center(child: Text('Module not found'))
            : SingleChildScrollView(
                controller: _scrollController,
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 20,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // 1. Back to Pathway Button
                    Align(
                      alignment: Alignment.centerLeft,
                      child: TextButton.icon(
                        onPressed: _handleBackToPathway,
                        icon: const Icon(Icons.arrow_back_rounded, size: 16),
                        label: const Text('Back to Kubernetes Pathway'),
                        style: TextButton.styleFrom(
                          foregroundColor: AppColors.primary,
                          padding: EdgeInsets.zero,
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),

                    // 2. Module Header Card
                    ModuleHeaderCard(
                      module: _currentModule!,
                      isCompleted: _isCompleted,
                      onBackToPathway: _handleBackToPathway,
                      totalStops: _modules.isNotEmpty ? _modules.length : 7,
                    ),
                    const SizedBox(height: 16),

                    // 3. Module Learning Objectives
                    ModuleObjectivesCard(
                      objectives: _currentModule!.objectives,
                    ),
                    const SizedBox(height: 20),

                    // 4. Subtopic Navigation Bar
                    if (_currentModule!.sections.isNotEmpty)
                      SubtopicNavBar(
                        sections: _currentModule!.sections,
                        selectedIndex: _selectedSubtopicIndex,
                        onSelectSubtopic: _handleSelectSubtopic,
                      ),
                    const SizedBox(height: 16),

                    // 5. Active Subtopic Educational Content Renderer
                    if (_currentModule!.sections.isNotEmpty)
                      LearningContentRenderer(
                        section:
                            _currentModule!.sections[_selectedSubtopicIndex],
                        moduleNumber: _currentModule!.number,
                        pathway: 'kubernetes',
                      ),
                    const SizedBox(height: 24),

                    // 6. Navigation Footer (Prev/Next subtopic, Toggle complete, Next module navigation, Quiz CTA)
                    Builder(
                      builder: (context) {
                        final currentIdx = _modules.indexOf(_currentModule!);
                        final prevMod = currentIdx > 0
                            ? _modules[currentIdx - 1]
                            : null;
                        final nextMod = currentIdx < _modules.length - 1
                            ? _modules[currentIdx + 1]
                            : null;
                        final isNextLocked = nextMod != null && !_isCompleted;

                        return SubtopicNavFooter(
                          currentSubtopicIndex: _selectedSubtopicIndex,
                          totalSubtopics: _currentModule!.sections.length,
                          currentModule: _currentModule!,
                          prevModule: prevMod,
                          nextModule: nextMod,
                          isCompleted: _isCompleted,
                          isNextLocked: isNextLocked,
                          onPrevSubtopic: _handlePrevSubtopic,
                          onNextSubtopic: _handleNextSubtopic,
                          onToggleComplete: _handleToggleComplete,
                          onNavigateModule: _handleNavigateModule,
                          onReturnToPathway: _handleBackToPathway,
                          onTakeQuiz: () =>
                              context.push('/pathways/kubernetes/quiz'),
                          practiceCard: ModulePracticeCard(
                            pathwayId: 'kubernetes',
                            module: module,
                            isUnlocked: true,
                            onOpenAssignment: () => context.push(
                              '/pathways/kubernetes/assignments/kubernetes-assignment-${module.number}',
                            ),
                          ),
                        );
                      },
                    ),
                  ],
                ),
              ),
      ),
    );
  }
}
