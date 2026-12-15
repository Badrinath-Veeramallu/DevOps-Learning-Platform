import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../../core/api/api_client.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/app_button.dart';
import '../../../core/widgets/app_card.dart';
import '../../../core/widgets/app_header_bar.dart';
import '../../../core/widgets/status_badge.dart';
import '../../../models/assignment_model.dart';
import '../../../providers/auth_provider.dart';
import '../controllers/assignment_session_controller.dart';
import '../widgets/inline_formatted_text.dart';
import 'assignment_task_screen.dart';

/// Mobile Assignment Overview Screen.
///
/// Displays the complete assignment situation (number & title, difficulty,
/// subtopic, real-world scenario, mission, requirements/criteria, and task
/// checklist) before starting the practical exercises. Never places a terminal
/// on this screen.
class AssignmentOverviewScreen extends StatefulWidget {
  final String pathwayId;
  final String assignmentId;
  final ApiClient? apiClient;
  final AssignmentSessionController? controller;

  const AssignmentOverviewScreen({
    super.key,
    required this.pathwayId,
    required this.assignmentId,
    this.apiClient,
    this.controller,
  });

  @override
  State<AssignmentOverviewScreen> createState() =>
      _AssignmentOverviewScreenState();
}

class _AssignmentOverviewScreenState extends State<AssignmentOverviewScreen> {
  late AssignmentSessionController _controller;
  late bool _ownsController;

  @override
  void initState() {
    super.initState();
    _initController();
  }

  void _initController() {
    if (widget.controller != null) {
      _controller = widget.controller!;
      _ownsController = false;
    } else {
      final api = widget.apiClient ?? context.read<AuthProvider>().apiClient;
      _controller = AssignmentSessionController(
        apiClient: api,
        pathwayId: widget.pathwayId,
        assignmentId: widget.assignmentId,
      );
      _ownsController = true;
      _controller.loadAssignment();
    }
  }

  @override
  void didUpdateWidget(covariant AssignmentOverviewScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.pathwayId != widget.pathwayId ||
        oldWidget.assignmentId != widget.assignmentId) {
      if (_ownsController) {
        _controller.dispose();
      }
      _initController();
    }
  }

  @override
  void dispose() {
    if (_ownsController) {
      _controller.dispose();
    }
    super.dispose();
  }

  String get _pathwayRoute => '/pathways/${widget.pathwayId.toLowerCase()}';

  void _openTaskScreen(int taskIndex) {
    _controller.setActiveTaskIndex(taskIndex);
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => AssignmentTaskScreen(controller: _controller),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final authProvider = context.watch<AuthProvider>();

    return AnimatedBuilder(
      animation: _controller,
      builder: (context, _) {
        return Scaffold(
          backgroundColor: AppColors.background,
          appBar: AppHeaderBar(
            user: authProvider.user,
            authProvider: authProvider,
          ),
          body: SafeArea(child: _buildBody(context)),
        );
      },
    );
  }

  Widget _buildBody(BuildContext context) {
    if (_controller.isLoading) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const CircularProgressIndicator(color: AppColors.primary),
            const SizedBox(height: 16),
            Text(
              'Loading ${_controller.pathwayLabel} assignment...',
              style: AppTypography.bodyMedium,
            ),
          ],
        ),
      );
    }

    if (_controller.isLocked) {
      return _buildLockedState(context);
    }

    final assignment = _controller.assignment;
    if (_controller.errorMessage != null || assignment == null) {
      return _buildErrorState(context);
    }

    final progress = _controller.progress;
    final completedSet = _controller.completedTaskIds;
    final totalTasks = assignment.tasks.length;
    final completedCount = completedSet.length;
    final hasStarted =
        completedCount > 0 || (progress?.terminalHistory.isNotEmpty ?? false);

    final String primaryCtaText = _controller.isAssignmentCompleted
        ? 'Review Tasks'
        : hasStarted
        ? 'Continue Assignment'
        : 'Start Assignment';

    final int startIndex = _controller.isAssignmentCompleted
        ? 0
        : hasStarted
        ? _controller.recommendedResumeIndex
        : 0;

    return Column(
      children: [
        Expanded(
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Top Back Navigation
                Align(
                  alignment: Alignment.centerLeft,
                  child: TextButton.icon(
                    onPressed: () {
                      if (context.canPop()) {
                        context.pop();
                      } else {
                        context.go(_pathwayRoute);
                      }
                    },
                    icon: const Icon(Icons.arrow_back_rounded, size: 16),
                    label: Text(
                      'Back to ${_controller.pathwayLabel}',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontWeight: FontWeight.w600),
                    ),
                    style: TextButton.styleFrom(
                      foregroundColor: AppColors.primary,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 6,
                        vertical: 4,
                      ),
                    ),
                  ),
                ),

                const SizedBox(height: 10),

                // Meta Chips: Assignment #, Difficulty, Subtopic
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    StatusBadge(
                      label: 'Assignment ${assignment.number}',
                      variant: BadgeVariant.cyan,
                    ),
                    StatusBadge(
                      label: assignment.level,
                      variant: BadgeVariant.lime,
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.surfaceAlt,
                        borderRadius: BorderRadius.circular(999),
                        border: Border.all(color: AppColors.borderDefault),
                      ),
                      child: Text(
                        '${_controller.pathwayLabel} Subtopic ${assignment.subtopicNumber} · ${assignment.subtopicTitle}',
                        style: AppTypography.bodySmall.copyWith(
                          color: AppColors.textMuted,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                ),

                const SizedBox(height: 12),

                // Title
                Text(
                  assignment.title,
                  style: AppTypography.displayMedium.copyWith(
                    fontSize: 22,
                    fontWeight: FontWeight.w700,
                    height: 1.25,
                  ),
                ),

                const SizedBox(height: 12),

                // Completion-Based Progress Indicator (no scores/points)
                _buildProgressSummary(
                  completedCount: completedCount,
                  totalTasks: totalTasks,
                  status: _controller.assignmentStatus,
                ),

                // Assignment Completed Banner
                if (_controller.isAssignmentCompleted) ...[
                  const SizedBox(height: 16),
                  _buildCompletionBanner(context, assignment, totalTasks),
                ],

                const SizedBox(height: 18),

                // Real-World Scenario
                AppCard(
                  backgroundColor: AppColors.surface,
                  borderColor: AppColors.primaryBorder,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Container(
                            padding: const EdgeInsets.all(6),
                            decoration: BoxDecoration(
                              color: AppColors.primarySubtle,
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: const Icon(
                              Icons.work_outline_rounded,
                              size: 18,
                              color: AppColors.primary,
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Text(
                              'Real-World Scenario',
                              style: AppTypography.titleMedium.copyWith(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),
                      for (final para in assignment.scenario.split('\n\n')) ...[
                        InlineFormattedText(
                          text: para,
                          style: AppTypography.bodyMedium.copyWith(
                            color: AppColors.textMain,
                            height: 1.55,
                          ),
                        ),
                        const SizedBox(height: 10),
                      ],
                    ],
                  ),
                ),

                const SizedBox(height: 14),

                // Learner's Mission & Objectives
                AppCard(
                  backgroundColor: AppColors.surfaceElevated,
                  borderColor: AppColors.borderDefault,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Container(
                            padding: const EdgeInsets.all(6),
                            decoration: BoxDecoration(
                              color: AppColors.primarySubtle,
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: const Icon(
                              Icons.flag_outlined,
                              size: 18,
                              color: AppColors.primary,
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Text(
                              'Your Mission',
                              style: AppTypography.titleMedium.copyWith(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      InlineFormattedText(
                        text: assignment.objective,
                        style: AppTypography.bodyMedium.copyWith(
                          color: AppColors.textMain,
                          height: 1.55,
                        ),
                      ),
                      const SizedBox(height: 12),
                      Container(
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: AppColors.primarySubtle,
                          borderRadius: BorderRadius.circular(8),
                          border: Border.all(color: AppColors.primaryBorder),
                        ),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Icon(
                              Icons.hub_outlined,
                              size: 16,
                              color: AppColors.primary,
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                _controller.environmentNote,
                                style: AppTypography.bodySmall.copyWith(
                                  color: AppColors.primary,
                                  fontWeight: FontWeight.w600,
                                  height: 1.4,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),

                // Requirements & Learning Objectives / Completion Criteria
                if (assignment.completionCriteria.isNotEmpty) ...[
                  const SizedBox(height: 14),
                  AppCard(
                    backgroundColor: AppColors.surface,
                    borderColor: AppColors.borderDefault,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.all(6),
                              decoration: BoxDecoration(
                                color: AppColors.primarySubtle,
                                borderRadius: BorderRadius.circular(8),
                              ),
                              child: const Icon(
                                Icons.checklist_rounded,
                                size: 18,
                                color: AppColors.primary,
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Text(
                                'Requirements & Objectives',
                                style: AppTypography.titleMedium.copyWith(
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        for (final criterion in assignment.completionCriteria)
                          Padding(
                            padding: const EdgeInsets.only(bottom: 8),
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Padding(
                                  padding: EdgeInsets.only(top: 3),
                                  child: Icon(
                                    Icons.check_circle_outline_rounded,
                                    size: 16,
                                    color: AppColors.secondary,
                                  ),
                                ),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: InlineFormattedText(
                                    text: criterion,
                                    style: AppTypography.bodyMedium.copyWith(
                                      color: AppColors.textMain,
                                      height: 1.45,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        if (assignment.completionNote != null &&
                            assignment.completionNote!.isNotEmpty) ...[
                          const SizedBox(height: 6),
                          Text(
                            assignment.completionNote!,
                            style: AppTypography.bodySmall.copyWith(
                              color: AppColors.textSubtle,
                              fontStyle: FontStyle.italic,
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ],

                const SizedBox(height: 16),

                // Practical Tasks Overview List (Tap any task to open its dedicated screen)
                Text(
                  'Practical Tasks ($totalTasks)',
                  style: AppTypography.titleMedium.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  'Tap Start Assignment below or select any task to open its workspace.',
                  style: AppTypography.bodySmall.copyWith(
                    color: AppColors.textSubtle,
                  ),
                ),
                const SizedBox(height: 10),
                for (int i = 0; i < assignment.tasks.length; i++)
                  _buildTaskPreviewItem(
                    index: i,
                    task: assignment.tasks[i],
                    isCompleted: completedSet.contains(assignment.tasks[i].id),
                  ),
              ],
            ),
          ),
        ),

        // Bottom Primary Start / Continue Action Bar
        Container(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 14),
          decoration: const BoxDecoration(
            color: AppColors.surface,
            border: Border(top: BorderSide(color: AppColors.borderDefault)),
          ),
          child: SizedBox(
            height: 48,
            child: ElevatedButton(
              onPressed: () => _openTaskScreen(startIndex),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                foregroundColor: Colors.white,
                elevation: 0,
                padding: const EdgeInsets.symmetric(horizontal: 16),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(10),
                ),
              ),
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(
                      Icons.play_arrow_rounded,
                      color: Colors.white,
                      size: 20,
                    ),
                    const SizedBox(width: 8),
                    Text(
                      primaryCtaText,
                      style: AppTypography.buttonText.copyWith(
                        color: Colors.white,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildProgressSummary({
    required int completedCount,
    required int totalTasks,
    required String status,
  }) {
    final String statusLabel = status == 'completed'
        ? 'Completed'
        : status == 'in_progress' || completedCount > 0
        ? 'In Progress'
        : 'Not Started';

    final Color badgeBg = status == 'completed'
        ? AppColors.successBg
        : statusLabel == 'In Progress'
        ? AppColors.warningBg
        : AppColors.surfaceAlt;
    final Color badgeBorder = status == 'completed'
        ? AppColors.successBorder
        : statusLabel == 'In Progress'
        ? AppColors.warningBorder
        : AppColors.borderDefault;
    final Color badgeText = status == 'completed'
        ? AppColors.successText
        : statusLabel == 'In Progress'
        ? AppColors.warningText
        : AppColors.textMuted;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: AppColors.surfaceAlt,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppColors.borderDefault),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Expanded(
            child: Text(
              '$completedCount of $totalTasks tasks completed',
              style: AppTypography.bodyMedium.copyWith(
                fontWeight: FontWeight.w600,
                color: AppColors.textMain,
              ),
            ),
          ),
          const SizedBox(width: 8),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(
              color: badgeBg,
              borderRadius: BorderRadius.circular(999),
              border: Border.all(color: badgeBorder),
            ),
            child: Text(
              statusLabel,
              style: AppTypography.badgeText.copyWith(color: badgeText),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCompletionBanner(
    BuildContext context,
    AssignmentModel assignment,
    int totalTasks,
  ) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.successBg,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.successBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(
                Icons.check_circle_rounded,
                color: AppColors.success,
                size: 20,
              ),
              const SizedBox(width: 8),
              Text(
                'Assignment Completed',
                style: AppTypography.titleMedium.copyWith(
                  color: AppColors.successText,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            'All $totalTasks tasks in ${assignment.shortTitle} passed backend validation.',
            style: AppTypography.bodyMedium.copyWith(
              color: AppColors.successText,
            ),
          ),
          const SizedBox(height: 10),
          OutlinedButton.icon(
            onPressed: () =>
                context.go('$_pathwayRoute/${assignment.subtopicId}'),
            icon: const Icon(Icons.arrow_back_rounded, size: 15),
            label: Text('Return to Subtopic ${assignment.subtopicNumber}'),
            style: OutlinedButton.styleFrom(
              foregroundColor: AppColors.successText,
              side: const BorderSide(color: AppColors.successBorder),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildTaskPreviewItem({
    required int index,
    required AssignmentTaskModel task,
    required bool isCompleted,
  }) {
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      child: Material(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(10),
        child: InkWell(
          onTap: () => _openTaskScreen(index),
          borderRadius: BorderRadius.circular(10),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(10),
              border: Border.all(
                color: isCompleted
                    ? AppColors.successBorder
                    : AppColors.borderDefault,
              ),
            ),
            child: Row(
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 4,
                  ),
                  decoration: BoxDecoration(
                    color: isCompleted
                        ? AppColors.successBg
                        : AppColors.primarySubtle,
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Text(
                    'Cell ${task.cellNumber}',
                    style: TextStyle(
                      fontFamily: 'monospace',
                      fontSize: 11.5,
                      fontWeight: FontWeight.w700,
                      color: isCompleted
                          ? AppColors.successText
                          : AppColors.primary,
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    task.title,
                    style: AppTypography.bodyMedium.copyWith(
                      color: AppColors.textMain,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Icon(
                  isCompleted
                      ? Icons.check_circle_rounded
                      : Icons.chevron_right_rounded,
                  size: 20,
                  color: isCompleted ? AppColors.success : AppColors.textSubtle,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildLockedState(BuildContext context) {
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: AppCard(
          borderColor: AppColors.borderDefault,
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                padding: const EdgeInsets.all(14),
                decoration: const BoxDecoration(
                  color: AppColors.primarySubtle,
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.lock_outline_rounded,
                  size: 32,
                  color: AppColors.primary,
                ),
              ),
              const SizedBox(height: 14),
              const StatusBadge(
                label: 'Assignment Locked',
                variant: BadgeVariant.warning,
              ),
              const SizedBox(height: 12),
              Text(
                'Complete Prerequisite Subtopic First',
                textAlign: TextAlign.center,
                style: AppTypography.titleLarge.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                _controller.lockedMessage ??
                    'Complete the prerequisite subtopic to unlock this assignment.',
                textAlign: TextAlign.center,
                style: AppTypography.bodyMedium.copyWith(height: 1.5),
              ),
              const SizedBox(height: 20),
              if (_controller.lockedSubtopicId != null) ...[
                AppButton(
                  text: 'Go to ${_controller.pathwayLabel} Subtopic',
                  onPressed: () => context.go(
                    '$_pathwayRoute/${_controller.lockedSubtopicId}',
                  ),
                ),
                const SizedBox(height: 10),
              ],
              AppButton(
                text: 'Return to ${_controller.pathwayLabel} Pathway',
                variant: ButtonVariant.secondary,
                onPressed: () => context.go(_pathwayRoute),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildErrorState(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: AppCard(
          borderColor: AppColors.errorBorder,
          padding: const EdgeInsets.all(20),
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
                'Unable to Load Assignment',
                style: AppTypography.titleLarge.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                _controller.errorMessage ?? 'Assignment not found.',
                textAlign: TextAlign.center,
                style: AppTypography.bodyMedium,
              ),
              const SizedBox(height: 18),
              AppButton(
                text: 'Retry',
                onPressed: _controller.loadAssignment,
              ),
              const SizedBox(height: 10),
              AppButton(
                text: 'Back to ${_controller.pathwayLabel} Pathway',
                variant: ButtonVariant.secondary,
                onPressed: () => context.go(_pathwayRoute),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
