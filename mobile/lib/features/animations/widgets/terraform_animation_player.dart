import 'package:flutter/material.dart';

import '../../module/widgets/subtopic_animation_card.dart';

/// Reusable native Terraform Animation Player widget accepting an animation/subtopic ID
/// (e.g. `TerraformAnimationPlayer(animationId: '01.1')`).
///
/// Automatically loads `terraform_animations.mobile.json` on compact/mobile viewports
/// and `terraform_animations.json` on tablet/desktop viewports, rendering all frames,
/// actors, edges, terminal commands/output, captions, and controls natively.
class TerraformAnimationPlayer extends StatelessWidget {
  final String animationId;
  final String? fallbackTitle;
  final VoidCallback? onFinish;

  const TerraformAnimationPlayer({
    super.key,
    required this.animationId,
    this.fallbackTitle,
    this.onFinish,
  });

  @override
  Widget build(BuildContext context) {
    return SubtopicAnimationCard(
      animationKey: animationId,
      fallbackTitle: fallbackTitle ?? '',
      pathway: 'terraform',
      onFinish: onFinish,
    );
  }
}
