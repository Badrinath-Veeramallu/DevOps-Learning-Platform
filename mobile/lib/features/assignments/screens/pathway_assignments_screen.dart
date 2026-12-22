import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/app_card.dart';
import '../../../core/widgets/app_header_bar.dart';
import '../../../core/widgets/status_badge.dart';
import '../../../models/curriculum_model.dart';
import '../../../providers/auth_provider.dart';
import '../../dashboard/models/learning_path_track.dart';
import '../../pathway/data/curriculum_repository.dart';

/// Dedicated screen listing all subtopics and their practical assignments
/// for a selected learning pathway.
///
/// Reuses [CurriculumRepository] as the single source of truth and navigates
/// directly to the existing [AssignmentOverviewScreen] route for each subtopic.
class PathwayAssignmentsScreen extends StatefulWidget {
  final String pathwayId;
  final List<CurriculumModule>? modules;

  const PathwayAssignmentsScreen({
    super.key,
    required this.pathwayId,
    this.modules,
  });

  @override
  State<PathwayAssignmentsScreen> createState() =>
      _PathwayAssignmentsScreenState();
}

class _PathwayAssignmentsScreenState extends State<PathwayAssignmentsScreen> {
  List<CurriculumModule>? _modules;
  bool _isLoading = true;
  String? _error;

  String get _normalizedPathwayId => widget.pathwayId.toLowerCase();

  String get _pathwayTitle {
    for (final track in LearningPathTrack.defaultTracks) {
      if (track.id == _normalizedPathwayId) {
        return track.title;
      }
    }
    return _normalizedPathwayId.toUpperCase();
  }

  @override
  void initState() {
    super.initState();
    _loadModules();
  }

  @override
  void didUpdateWidget(covariant PathwayAssignmentsScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.pathwayId != widget.pathwayId ||
        oldWidget.modules != widget.modules) {
      _loadModules();
    }
  }

  Future<void> _loadModules() async {
    if (widget.modules != null) {
      setState(() {
        _modules = widget.modules;
        _isLoading = false;
        _error = null;
      });
      return;
    }

    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final loaded = await CurriculumRepository.loadCurriculum(
        pathway: _normalizedPathwayId,
      );
      if (!mounted) return;
      setState(() {
        _modules = loaded;
        _isLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = 'Failed to load assignments for $_pathwayTitle.';
        _isLoading = false;
      });
    }
  }

  void _openAssignment(CurriculumModule module) {
    final pathway = _normalizedPathwayId;
    context.push('/pathways/$pathway/assignments/$pathway-assignment-${module.number}');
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
        top: false,
        child: _buildBody(context),
      ),
    );
  }

  Widget _buildBody(BuildContext context) {
    if (_isLoading) {
      return const Center(
        child: CircularProgressIndicator(color: AppColors.primary),
      );
    }

    if (_error != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(
                Icons.error_outline_rounded,
                size: 40,
                color: AppColors.error,
              ),
              const SizedBox(height: 12),
              Text(
                _error!,
                textAlign: TextAlign.center,
                style: AppTypography.bodyMedium.copyWith(
                  color: AppColors.textMain,
                ),
              ),
              const SizedBox(height: 16),
              ElevatedButton(
                onPressed: _loadModules,
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.primary,
                  foregroundColor: Colors.white,
                ),
                child: const Text('Retry'),
              ),
            ],
          ),
        ),
      );
    }

    final modules = _modules ?? const [];

    return CustomScrollView(
      slivers: [
        SliverPadding(
          padding: const EdgeInsets.fromLTRB(20, 20, 20, 12),
          sliver: SliverToBoxAdapter(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                InkWell(
                  onTap: () => context.pop(),
                  borderRadius: BorderRadius.circular(8),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 4),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(
                          Icons.arrow_back_rounded,
                          size: 18,
                          color: AppColors.primary,
                        ),
                        const SizedBox(width: 6),
                        Text(
                          'Back to Learning Paths',
                          style: AppTypography.bodySmall.copyWith(
                            color: AppColors.primary,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 14),
                const StatusBadge(
                  label: 'Practical Assignments',
                  variant: BadgeVariant.cyan,
                ),
                const SizedBox(height: 10),
                Text(
                  _pathwayTitle,
                  style: AppTypography.displayMedium.copyWith(
                    color: AppColors.textMain,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  'Select a subtopic below to open its practical assignment directly.',
                  style: AppTypography.bodyMedium.copyWith(
                    color: AppColors.textMuted,
                    height: 1.4,
                  ),
                ),
                const SizedBox(height: 8),
              ],
            ),
          ),
        ),
        if (modules.isEmpty)
          SliverFillRemaining(
            hasScrollBody: false,
            child: Center(
              child: Text(
                'No assignments available for this pathway.',
                style: AppTypography.bodyMedium.copyWith(
                  color: AppColors.textMuted,
                ),
              ),
            ),
          )
        else
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(20, 4, 20, 28),
            sliver: SliverList.separated(
              itemCount: modules.length,
              separatorBuilder: (_, _) => const SizedBox(height: 12),
              itemBuilder: (context, index) {
                final module = modules[index];
                final title = module.shortTitle.isNotEmpty
                    ? module.shortTitle
                    : module.title;

                return AppCard(
                  onTap: () => _openAssignment(module),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 16,
                    vertical: 14,
                  ),
                  child: Row(
                    children: [
                      Container(
                        width: 36,
                        height: 36,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: AppColors.primary,
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Text(
                          module.number,
                          style: AppTypography.buttonText.copyWith(
                            color: Colors.white,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              title,
                              style: AppTypography.titleMedium.copyWith(
                                color: AppColors.textMain,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            const SizedBox(height: 3),
                            Text(
                              'Practical Assignment ${module.number}',
                              style: AppTypography.bodySmall.copyWith(
                                color: AppColors.textMuted,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 8),
                      const Icon(
                        Icons.chevron_right_rounded,
                        color: AppColors.primary,
                        size: 22,
                      ),
                    ],
                  ),
                );
              },
            ),
          ),
      ],
    );
  }
}
