import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../models/assignment_model.dart';
import '../controllers/assignment_session_controller.dart';
import '../widgets/assignment_reset_dialog.dart';
import '../widgets/assignment_task_cell_card.dart';
import '../widgets/inline_formatted_text.dart';

/// Dedicated mobile screen for a single practical task inside an assignment.
///
/// Uses a clean single-column mobile layout:
///   Task description -> Interactive execution cell -> Execution output ->
///   Previous / Next task navigation
///
/// Shares the exact same [AssignmentSessionController] and backend virtual
/// environment across all tasks in the assignment so state and outputs persist.
class AssignmentTaskScreen extends StatefulWidget {
  final AssignmentSessionController controller;

  const AssignmentTaskScreen({super.key, required this.controller});

  @override
  State<AssignmentTaskScreen> createState() => _AssignmentTaskScreenState();
}

class _AssignmentTaskScreenState extends State<AssignmentTaskScreen> {
  final ScrollController _scrollController = ScrollController();

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  void _navigateToTask(int index) {
    widget.controller.setActiveTaskIndex(index);
    if (_scrollController.hasClients) {
      _scrollController.jumpTo(0);
    }
  }

  Future<void> _handleReset() async {
    final title = widget.controller.assignment?.title ?? 'this assignment';
    final confirmed = await AssignmentResetDialog.show(
      context,
      assignmentTitle: title,
      onConfirmReset: widget.controller.resetAssignment,
    );
    if (confirmed == true && mounted) {
      if (_scrollController.hasClients) {
        _scrollController.jumpTo(0);
      }
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Assignment reset to initial environment state.'),
          duration: Duration(seconds: 2),
        ),
      );
    }
  }

  void _openTaskSwitcherSheet() {
    final c = widget.controller;
    final tasks = c.assignment?.tasks ?? const [];
    final completed = c.completedTaskIds;

    showModalBottomSheet<void>(
      context: context,
      backgroundColor: AppColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(18)),
      ),
      builder: (sheetCtx) {
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 16),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      'Jump to Task',
                      style: AppTypography.titleMedium.copyWith(
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    Text(
                      '${c.completedCount} of ${c.totalTasks} completed',
                      style: AppTypography.bodySmall.copyWith(
                        color: AppColors.textSubtle,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Flexible(
                  child: ListView.separated(
                    shrinkWrap: true,
                    itemCount: tasks.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 6),
                    itemBuilder: (_, idx) {
                      final t = tasks[idx];
                      final isDone = completed.contains(t.id);
                      final isCurrent = idx == c.activeTaskIndex;
                      return ListTile(
                        dense: true,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(10),
                          side: BorderSide(
                            color: isCurrent
                                ? AppColors.primary
                                : AppColors.borderDefault,
                            width: isCurrent ? 1.4 : 1,
                          ),
                        ),
                        tileColor: isCurrent
                            ? AppColors.primarySubtle
                            : AppColors.surfaceAlt,
                        leading: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 7,
                            vertical: 3,
                          ),
                          decoration: BoxDecoration(
                            color: isDone
                                ? AppColors.successBg
                                : AppColors.surface,
                            borderRadius: BorderRadius.circular(6),
                            border: Border.all(
                              color: isDone
                                  ? AppColors.successBorder
                                  : AppColors.borderDefault,
                            ),
                          ),
                          child: Text(
                            t.cellNumber,
                            style: TextStyle(
                              fontFamily: 'monospace',
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              color: isDone
                                  ? AppColors.successText
                                  : AppColors.primary,
                            ),
                          ),
                        ),
                        title: Text(
                          t.title,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: AppTypography.bodyMedium.copyWith(
                            color: AppColors.textMain,
                            fontWeight: isCurrent
                                ? FontWeight.w700
                                : FontWeight.w500,
                          ),
                        ),
                        trailing: Icon(
                          isDone
                              ? Icons.check_circle_rounded
                              : Icons.radio_button_unchecked_rounded,
                          size: 18,
                          color: isDone
                              ? AppColors.success
                              : AppColors.textSubtle,
                        ),
                        onTap: () {
                          Navigator.of(sheetCtx).pop();
                          _navigateToTask(idx);
                        },
                      );
                    },
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: widget.controller,
      builder: (context, _) {
        final c = widget.controller;
        final assignment = c.assignment;
        final task = c.activeTask;

        if (assignment == null || task == null) {
          return Scaffold(
            backgroundColor: AppColors.background,
            appBar: AppBar(title: const Text('Assignment Task')),
            body: const Center(child: CircularProgressIndicator()),
          );
        }

        final total = assignment.tasks.length;
        final index = c.activeTaskIndex.clamp(0, total - 1);
        final isCompleted = c.completedTaskIds.contains(task.id);
        final progressValue = total > 0 ? c.completedCount / total : 0.0;

        return Scaffold(
          key: ValueKey('task_screen_${task.id}'),
          backgroundColor: AppColors.background,
          appBar: AppBar(
            backgroundColor: AppColors.background,
            elevation: 0,
            scrolledUnderElevation: 0,
            leading: IconButton(
              tooltip: 'Back to Overview',
              icon: const Icon(Icons.arrow_back_rounded),
              onPressed: () => Navigator.of(context).pop(),
            ),
            titleSpacing: 0,
            title: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  assignment.shortTitle,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: AppTypography.titleMedium.copyWith(
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                Text(
                  '${c.completedCount} of $total tasks completed',
                  style: AppTypography.bodySmall.copyWith(
                    color: AppColors.textSubtle,
                    fontSize: 11.5,
                  ),
                ),
              ],
            ),
            actions: [
              InkWell(
                onTap: _openTaskSwitcherSheet,
                borderRadius: BorderRadius.circular(999),
                child: Container(
                  margin: const EdgeInsets.symmetric(vertical: 10),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 4,
                  ),
                  decoration: BoxDecoration(
                    color: AppColors.primarySubtle,
                    borderRadius: BorderRadius.circular(999),
                    border: Border.all(color: AppColors.primaryBorder),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        'Task ${index + 1} of $total',
                        style: AppTypography.badgeText.copyWith(
                          color: AppColors.primary,
                          fontSize: 11.5,
                        ),
                      ),
                      const SizedBox(width: 2),
                      const Icon(
                        Icons.expand_more_rounded,
                        size: 15,
                        color: AppColors.primary,
                      ),
                    ],
                  ),
                ),
              ),
              IconButton(
                tooltip: 'Reset Assignment',
                onPressed: c.isResetting ? null : _handleReset,
                icon: const Icon(
                  Icons.refresh_rounded,
                  color: AppColors.error,
                ),
              ),
            ],
            bottom: PreferredSize(
              preferredSize: const Size.fromHeight(4),
              child: LinearProgressIndicator(
                value: progressValue,
                minHeight: 3,
                backgroundColor: AppColors.borderSubtle,
                valueColor: AlwaysStoppedAnimation<Color>(
                  c.isAssignmentCompleted
                      ? AppColors.success
                      : AppColors.primary,
                ),
              ),
            ),
          ),
          body: SafeArea(
            child: Column(
              children: [
                Expanded(
                  child: SingleChildScrollView(
                    controller: _scrollController,
                    padding: const EdgeInsets.fromLTRB(16, 14, 16, 20),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        if (c.errorMessage != null) ...[
                          Container(
                            margin: const EdgeInsets.only(bottom: 12),
                            padding: const EdgeInsets.all(10),
                            decoration: BoxDecoration(
                              color: AppColors.errorBg,
                              borderRadius: BorderRadius.circular(8),
                              border: Border.all(color: AppColors.errorBorder),
                            ),
                            child: Text(
                              c.errorMessage!,
                              style: AppTypography.bodySmall.copyWith(
                                color: AppColors.errorText,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                        ],

                        if (c.isAssignmentCompleted) ...[
                          _buildCompletedBanner(context, assignment, total),
                          const SizedBox(height: 12),
                        ],

                        // A. Task Description Section
                        _buildTaskDescriptionSection(
                          c,
                          task,
                          isCompleted: isCompleted,
                        ),

                        const SizedBox(height: 14),

                        // B. Interactive Execution Cell + Output Directly Underneath
                        AssignmentTaskCellCard(controller: c, task: task),
                      ],
                    ),
                  ),
                ),

                // C. Bottom Previous / Next Navigation Bar
                _buildBottomNavigation(index: index, total: total),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildCompletedBanner(
    BuildContext context,
    AssignmentModel assignment,
    int total,
  ) {
    final pathwayRoute = '/pathways/${widget.controller.pathwayId.toLowerCase()}';
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppColors.successBg,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppColors.successBorder),
      ),
      child: Row(
        children: [
          const Icon(
            Icons.check_circle_rounded,
            color: AppColors.success,
            size: 20,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              'Assignment Completed! All $total tasks passed validation.',
              style: AppTypography.bodySmall.copyWith(
                color: AppColors.successText,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
          TextButton(
            onPressed: () =>
                context.go('$pathwayRoute/${assignment.subtopicId}'),
            style: TextButton.styleFrom(
              foregroundColor: AppColors.successText,
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
            ),
            child: const Text(
              'Subtopic',
              style: TextStyle(fontWeight: FontWeight.w700),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildTaskDescriptionSection(
    AssignmentSessionController c,
    AssignmentTaskModel task, {
    required bool isCompleted,
  }) {
    final status = c.cellStatusFor(task);
    final hintsCount = task.hints.length;
    final hintsShown = c.hintsShownFor(task.id);
    final revealedCmds = c.revealedCommandsFor(task.id);
    final revealedPr = c.revealedPrFor(task.id);
    final revealedOpt = c.revealedCorrectOptionFor(task.id);

    final Color statusBg = isCompleted
        ? AppColors.successBg
        : status == 'In Progress'
        ? AppColors.warningBg
        : AppColors.surfaceAlt;
    final Color statusBorder = isCompleted
        ? AppColors.successBorder
        : status == 'In Progress'
        ? AppColors.warningBorder
        : AppColors.borderDefault;
    final Color statusText = isCompleted
        ? AppColors.successText
        : status == 'In Progress'
        ? AppColors.warningText
        : AppColors.textMuted;

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: isCompleted ? AppColors.successBorder : AppColors.primaryBorder,
        ),
        boxShadow: const [
          BoxShadow(
            color: AppColors.cardShadow,
            blurRadius: 10,
            offset: Offset(0, 3),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Cell number & status badge
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Flexible(
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: AppColors.primarySubtle,
                    borderRadius: BorderRadius.circular(6),
                    border: Border.all(color: AppColors.primaryBorder),
                  ),
                  child: Text(
                    'Cell ${task.cellNumber}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontFamily: 'monospace',
                      fontSize: 11.5,
                      fontWeight: FontWeight.w700,
                      color: AppColors.primary,
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 6),
              Flexible(
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                  decoration: BoxDecoration(
                    color: statusBg,
                    borderRadius: BorderRadius.circular(999),
                    border: Border.all(color: statusBorder),
                  ),
                  child: Text(
                    status,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: AppTypography.badgeText.copyWith(color: statusText),
                  ),
                ),
              ),
            ],
          ),

          const SizedBox(height: 10),

          // Task title
          Text(
            task.title,
            style: AppTypography.titleLarge.copyWith(
              fontSize: 17.5,
              fontWeight: FontWeight.w700,
              height: 1.3,
            ),
          ),

          if (task.problem != null && task.problem!.isNotEmpty) ...[
            const SizedBox(height: 8),
            InlineFormattedText(
              text: task.problem!,
              style: AppTypography.bodyMedium.copyWith(
                color: AppColors.textMuted,
                height: 1.5,
              ),
            ),
          ],

          if (task.instruction != null && task.instruction!.isNotEmpty) ...[
            const SizedBox(height: 8),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: AppColors.surfaceAlt,
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: AppColors.borderDefault),
              ),
              child: InlineFormattedText(
                text: '**Task:** ${task.instruction!}',
                style: AppTypography.bodyMedium.copyWith(
                  color: AppColors.textMain,
                  height: 1.5,
                ),
              ),
            ),
          ],

          // Progressive Hints & On-Demand Solution
          if (hintsCount > 0 ||
              task.type == 'terminal' ||
              task.type == 'pull_request' ||
              task.type == 'knowledge') ...[
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 6,
              children: [
                if (hintsCount > 0)
                  OutlinedButton.icon(
                    onPressed: hintsShown >= hintsCount
                        ? null
                        : () => c.showNextHint(task.id, hintsCount),
                    icon: const Icon(Icons.lightbulb_outline_rounded, size: 15),
                    label: Text(
                      hintsShown == 0
                          ? 'Hint'
                          : hintsShown < hintsCount
                          ? 'Next Hint ($hintsShown/$hintsCount)'
                          : 'Hints ($hintsShown/$hintsCount)',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    style: OutlinedButton.styleFrom(
                      foregroundColor: AppColors.warningText,
                      side: const BorderSide(color: AppColors.warningBorder),
                      backgroundColor: AppColors.warningBg,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 6,
                      ),
                      minimumSize: Size.zero,
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(8),
                      ),
                    ),
                  ),
                if (!c.hasRevealedSolution(task.id) &&
                    (task.type == 'terminal' ||
                        task.type == 'pull_request' ||
                        task.type == 'knowledge'))
                  OutlinedButton.icon(
                    onPressed: c.loadingSolutionTaskId == task.id
                        ? null
                        : () => c.revealSolution(task.id),
                    icon: const Icon(Icons.visibility_outlined, size: 15),
                    label: Text(
                      c.loadingSolutionTaskId == task.id
                          ? 'Loading...'
                          : 'Show Solution',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    style: OutlinedButton.styleFrom(
                      foregroundColor: AppColors.primary,
                      side: const BorderSide(color: AppColors.primaryBorder),
                      backgroundColor: AppColors.primarySubtle,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 6,
                      ),
                      minimumSize: Size.zero,
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(8),
                      ),
                    ),
                  ),
              ],
            ),
          ],

          // Shown Hints Box
          if (hintsShown > 0) ...[
            const SizedBox(height: 10),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: AppColors.warningBg,
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: AppColors.warningBorder),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  for (int i = 0; i < hintsShown && i < hintsCount; i++)
                    Padding(
                      padding: EdgeInsets.only(
                        bottom: i < hintsShown - 1 ? 4 : 0,
                      ),
                      child: InlineFormattedText(
                        text: '${i + 1}. ${task.hints[i]}',
                        style: AppTypography.bodySmall.copyWith(
                          color: AppColors.warningText,
                          fontSize: 12.5,
                          height: 1.4,
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ],

          // Revealed Solution Box
          if (revealedCmds != null && revealedCmds.isNotEmpty) ...[
            const SizedBox(height: 10),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: const Color(0xFF0F172A),
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: const Color(0xFF475569)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Solution Commands:',
                    style: TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w700,
                      color: Color(0xFFCBD5E1),
                    ),
                  ),
                  const SizedBox(height: 4),
                  SelectableText(
                    revealedCmds.join('\n'),
                    style: const TextStyle(
                      fontFamily: 'monospace',
                      fontSize: 12.5,
                      color: Color(0xFF86EFAC),
                      height: 1.45,
                    ),
                  ),
                ],
              ),
            ),
          ],

          if (revealedPr != null) ...[
            const SizedBox(height: 10),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: const Color(0xFF0F172A),
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: const Color(0xFF475569)),
              ),
              child: Text(
                'Expected PR: ${revealedPr['sourceBranch']} -> ${revealedPr['targetBranch']}\nTitle: ${revealedPr['title']}',
                style: const TextStyle(
                  fontFamily: 'monospace',
                  fontSize: 12,
                  color: Color(0xFF86EFAC),
                ),
              ),
            ),
          ],

          if (revealedOpt != null &&
              revealedOpt >= 0 &&
              revealedOpt < task.options.length) ...[
            const SizedBox(height: 10),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: AppColors.successBg,
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: AppColors.successBorder),
              ),
              child: Text(
                'Solution: ${task.options[revealedOpt]}',
                style: AppTypography.bodySmall.copyWith(
                  color: AppColors.successText,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildBottomNavigation({required int index, required int total}) {
    final hasPrev = index > 0;
    final hasNext = index < total - 1;

    return Container(
      padding: const EdgeInsets.fromLTRB(10, 10, 10, 12),
      decoration: const BoxDecoration(
        color: AppColors.surface,
        border: Border(top: BorderSide(color: AppColors.borderDefault)),
      ),
      child: Row(
        children: [
          Expanded(
            child: OutlinedButton(
              key: const Key('prev_task_button'),
              onPressed: hasPrev ? () => _navigateToTask(index - 1) : null,
              style: OutlinedButton.styleFrom(
                foregroundColor: AppColors.primary,
                disabledForegroundColor: AppColors.textSubtle.withValues(
                  alpha: 0.45,
                ),
                side: BorderSide(
                  color: hasPrev
                      ? AppColors.primaryBorder
                      : AppColors.borderDefault,
                ),
                padding: const EdgeInsets.symmetric(
                  horizontal: 8,
                  vertical: 12,
                ),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(10),
                ),
              ),
              child: const FittedBox(
                fit: BoxFit.scaleDown,
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.arrow_back_rounded, size: 15),
                    SizedBox(width: 4),
                    Text(
                      'Previous Task',
                      style: TextStyle(
                        fontSize: 12.5,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 8),
            child: Text(
              'Task ${index + 1} of $total',
              style: AppTypography.bodySmall.copyWith(
                color: AppColors.textMuted,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
          Expanded(
            child: hasNext
                ? ElevatedButton(
                    key: const Key('next_task_button'),
                    onPressed: () => _navigateToTask(index + 1),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.primary,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 12,
                      ),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10),
                      ),
                    ),
                    child: const FittedBox(
                      fit: BoxFit.scaleDown,
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            'Next Task',
                            style: TextStyle(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          SizedBox(width: 4),
                          Icon(Icons.arrow_forward_rounded, size: 15),
                        ],
                      ),
                    ),
                  )
                : ElevatedButton(
                    key: const Key('finish_overview_button'),
                    onPressed: () => Navigator.of(context).pop(),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: widget.controller.isAssignmentCompleted
                          ? AppColors.success
                          : AppColors.primary,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 12,
                      ),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10),
                      ),
                    ),
                    child: const FittedBox(
                      fit: BoxFit.scaleDown,
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(Icons.assignment_turned_in_outlined, size: 15),
                          SizedBox(width: 4),
                          Text(
                            'Overview',
                            style: TextStyle(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
          ),
        ],
      ),
    );
  }
}
