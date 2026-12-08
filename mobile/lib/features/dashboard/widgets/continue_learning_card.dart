import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/app_button.dart';
import '../../../core/widgets/app_card.dart';
import '../models/learning_path_track.dart';
import 'level_badge.dart';

/// "Continue Learning" active track card directly mirroring Web's `.continue-learning-card`.
class ContinueLearningCard extends StatelessWidget {
  final LearningPathTrack track;
  final bool isLocked;
  final String? lockReason;
  final VoidCallback onContinue;
  final bool isNotStarted;
  final bool isAllCompleted;
  final int? completedCount;
  final int? totalCount;
  final int? percentage;
  final String? nextLessonLabel;

  const ContinueLearningCard({
    super.key,
    required this.track,
    this.isLocked = false,
    this.lockReason,
    required this.onContinue,
    this.isNotStarted = false,
    this.isAllCompleted = false,
    this.completedCount,
    this.totalCount,
    this.percentage,
    this.nextLessonLabel,
  });

  @override
  Widget build(BuildContext context) {
    final hasPathway = track.hasPathway;
    final hasMetrics =
        completedCount != null && totalCount != null && totalCount! > 0;
    final clampedProgress = hasMetrics
        ? (completedCount! / totalCount!).clamp(0.0, 1.0)
        : 0.0;

    return AppCard(
      borderColor: isLocked ? AppColors.borderDefault : null,
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: 10,
            runSpacing: 8,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              LevelBadge(level: track.level),
              if (isLocked)
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 3.5,
                  ),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF1F5F9),
                    borderRadius: BorderRadius.circular(999),
                    border: Border.all(color: const Color(0xFFCBD5E1)),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(
                        Icons.lock_outline,
                        size: 12,
                        color: Color(0xFF64748B),
                      ),
                      const SizedBox(width: 4),
                      Text(
                        'Locked',
                        style: AppTypography.badgeText.copyWith(
                          color: const Color(0xFF64748B),
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                )
              else if (isAllCompleted)
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 3.5,
                  ),
                  decoration: BoxDecoration(
                    color: const Color(0xFFECFDF5),
                    borderRadius: BorderRadius.circular(6),
                    border: Border.all(color: const Color(0xFFA7F3D0)),
                  ),
                  child: Text(
                    'All Core Pathways Completed',
                    style: AppTypography.bodySmall.copyWith(
                      color: const Color(0xFF047857),
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                )
              else if (isNotStarted)
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 3.5,
                  ),
                  decoration: BoxDecoration(
                    color: AppColors.surfaceElevated,
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Text(
                    'Start Learning · 0% completed',
                    style: AppTypography.bodySmall.copyWith(
                      color: AppColors.primary,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                )
              else
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 3.5,
                  ),
                  decoration: BoxDecoration(
                    color: AppColors.surfaceElevated,
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Text(
                    hasPathway
                        ? 'Interactive Pathway Active'
                        : 'Module in progress',
                    style: AppTypography.bodySmall.copyWith(
                      color: hasPathway
                          ? AppColors.primary
                          : AppColors.textMuted,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 14),
          Text(
            isAllCompleted ? 'All Core Pathways Completed!' : track.title,
            style: AppTypography.titleLarge.copyWith(
              color: AppColors.textMain,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            isAllCompleted
                ? 'You have completed every module across Git, Linux, Docker, CI/CD, AWS Essentials, and Kubernetes. Revisit any pathway to review concepts or animations.'
                : track.description,
            style: AppTypography.bodyMedium.copyWith(
              color: AppColors.textMuted,
              height: 1.5,
            ),
          ),
          if (!isLocked && (hasMetrics || nextLessonLabel != null)) ...[
            const SizedBox(height: 14),
            if (hasMetrics) ...[
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Text(
                      isAllCompleted
                          ? '6 of 6 Core Pathways Mastered'
                          : '$completedCount of $totalCount Modules Completed',
                      style: AppTypography.bodySmall.copyWith(
                        color: AppColors.textMain,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Text(
                    '${percentage ?? (clampedProgress * 100).round()}%',
                    style: AppTypography.bodySmall.copyWith(
                      color: AppColors.primary,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              ClipRRect(
                borderRadius: BorderRadius.circular(999),
                child: LinearProgressIndicator(
                  value: isAllCompleted ? 1.0 : clampedProgress,
                  minHeight: 6,
                  backgroundColor: AppColors.borderDefault,
                  valueColor: AlwaysStoppedAnimation<Color>(
                    isAllCompleted ? AppColors.success : AppColors.primary,
                  ),
                ),
              ),
            ],
            if (nextLessonLabel != null && !isAllCompleted) ...[
              const SizedBox(height: 8),
              Text(
                nextLessonLabel!,
                style: AppTypography.bodySmall.copyWith(
                  color: AppColors.textMuted,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ],
          ],
          if (isLocked && lockReason != null) ...[
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              decoration: BoxDecoration(
                color: const Color(0xFFFEF3C7),
                borderRadius: BorderRadius.circular(6),
                border: Border.all(color: const Color(0xFFFDE68A)),
              ),
              child: Row(
                children: [
                  const Icon(
                    Icons.lock_clock_outlined,
                    size: 14,
                    color: Color(0xFF92400E),
                  ),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      lockReason!,
                      style: AppTypography.bodySmall.copyWith(
                        color: const Color(0xFF92400E),
                        fontSize: 12,
                        height: 1.3,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 20),
          if (isLocked)
            AppButton(
              text: 'Locked',
              icon: const Icon(Icons.lock_outline, size: 18),
              variant: ButtonVariant.ghost,
              onPressed: onContinue,
            )
          else
            AppButton(
              text: isAllCompleted
                  ? 'Review ${track.title} Pathway'
                  : isNotStarted
                  ? 'Start Learning'
                  : (hasPathway ? 'Open Pathway' : 'Continue'),
              icon: const Icon(Icons.arrow_forward_rounded, size: 18),
              variant: ButtonVariant.primary,
              onPressed: onContinue,
            ),
        ],
      ),
    );
  }
}
