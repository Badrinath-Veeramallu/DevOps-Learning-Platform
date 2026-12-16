import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/status_badge.dart';
import '../../../models/curriculum_model.dart';

/// Practical Assignment card rendered on Git, Linux, and Docker module screens,
/// matching Web's `.module-practice-card`.
class ModulePracticeCard extends StatelessWidget {
  final String pathwayId;
  final CurriculumModule module;
  final bool isUnlocked;
  final VoidCallback onOpenAssignment;

  const ModulePracticeCard({
    super.key,
    required this.pathwayId,
    required this.module,
    required this.isUnlocked,
    required this.onOpenAssignment,
  });

  String get _pathwayLabel {
    switch (pathwayId.toLowerCase()) {
      case 'linux':
        return 'Linux';
      case 'docker':
        return 'Docker';
      case 'kubernetes':
        return 'Kubernetes';
      case 'cicd':
        return 'CI/CD';
      case 'git':
      default:
        return 'Git';
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: isUnlocked ? AppColors.primaryBorder : AppColors.borderDefault,
          width: 1.2,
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
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Align(
            alignment: Alignment.centerLeft,
            child: FittedBox(
              fit: BoxFit.scaleDown,
              child: StatusBadge(
                label: 'Practical Assignment ${module.number}',
                variant: isUnlocked ? BadgeVariant.cyan : BadgeVariant.lime,
              ),
            ),
          ),
          const SizedBox(height: 10),
          Text(
            'Practice: ${module.shortTitle}',
            style: AppTypography.titleMedium.copyWith(
              color: AppColors.textMain,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            isUnlocked
                ? 'Apply what you learned in this subtopic using interactive $_pathwayLabel practical cells.'
                : 'Complete Subtopic ${module.number} (${module.shortTitle}) to unlock Practice Assignment ${module.number}.',
            style: AppTypography.bodySmall.copyWith(
              color: AppColors.textMuted,
              height: 1.45,
            ),
          ),
          const SizedBox(height: 14),
          if (isUnlocked)
            ElevatedButton(
              key: Key('practice_assignment_btn_${module.id}'),
              onPressed: onOpenAssignment,
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(
                  horizontal: 12,
                  vertical: 13,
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
                      'Practice Assignment',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                    SizedBox(width: 6),
                    Icon(Icons.chevron_right_rounded, size: 18),
                  ],
                ),
              ),
            )
          else
            OutlinedButton(
              key: Key('practice_locked_btn_${module.id}'),
              onPressed: null,
              style: OutlinedButton.styleFrom(
                disabledForegroundColor: AppColors.textSubtle,
                side: const BorderSide(color: AppColors.borderDefault),
                padding: const EdgeInsets.symmetric(
                  horizontal: 12,
                  vertical: 13,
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
                    Icon(Icons.lock_outline_rounded, size: 16),
                    SizedBox(width: 6),
                    Text(
                      'Practice Locked',
                      style: TextStyle(fontWeight: FontWeight.w600),
                    ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}
