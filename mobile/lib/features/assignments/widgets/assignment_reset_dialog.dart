import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';

/// Confirmation dialog for resetting an assignment's progress and virtual environment.
class AssignmentResetDialog extends StatelessWidget {
  final String assignmentTitle;
  final bool isResetting;
  final VoidCallback onConfirm;

  const AssignmentResetDialog({
    super.key,
    required this.assignmentTitle,
    required this.isResetting,
    required this.onConfirm,
  });

  static Future<bool?> show(
    BuildContext context, {
    required String assignmentTitle,
    required Future<bool> Function() onConfirmReset,
  }) {
    return showDialog<bool>(
      context: context,
      barrierDismissible: false,
      builder: (dialogContext) {
        bool resetting = false;
        return StatefulBuilder(
          builder: (ctx, setState) {
            return AssignmentResetDialog(
              assignmentTitle: assignmentTitle,
              isResetting: resetting,
              onConfirm: () async {
                if (resetting) return;
                setState(() => resetting = true);
                final ok = await onConfirmReset();
                if (ctx.mounted) {
                  Navigator.of(ctx).pop(ok);
                }
              },
            );
          },
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      backgroundColor: AppColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: const BorderSide(color: AppColors.primaryBorder),
      ),
      title: Text(
        'Reset This Assignment?',
        style: AppTypography.titleLarge.copyWith(fontWeight: FontWeight.w700),
      ),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          RichText(
            text: TextSpan(
              style: AppTypography.bodyMedium.copyWith(
                color: AppColors.textMain,
                height: 1.5,
              ),
              children: [
                const TextSpan(
                  text:
                      'This will reset your progress, task outputs, and virtual environment state for ',
                ),
                TextSpan(
                  text: assignmentTitle,
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
                const TextSpan(text: ' only.'),
              ],
            ),
          ),
          const SizedBox(height: 10),
          Text(
            'Other assignments, pathway progress, and other users will not be affected.',
            style: AppTypography.bodySmall.copyWith(
              color: AppColors.textSubtle,
              height: 1.45,
            ),
          ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: isResetting ? null : () => Navigator.of(context).pop(false),
          child: const Text('Cancel'),
        ),
        ElevatedButton(
          onPressed: isResetting ? null : onConfirm,
          style: ElevatedButton.styleFrom(
            backgroundColor: AppColors.error,
            foregroundColor: Colors.white,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(8),
            ),
          ),
          child: Text(isResetting ? 'Resetting...' : 'Confirm Reset'),
        ),
      ],
    );
  }
}
