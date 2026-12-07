import 'package:flutter/material.dart';

import '../../module/widgets/subtopic_animation_card.dart';

/// Reusable native AWS Animation Player widget accepting an animation/subtopic ID
/// (e.g. `AwsAnimationPlayer(animationId: '01.1')`).
///
/// Automatically loads `aws_animations.mobile.json` on compact/mobile viewports,
/// renders all frames, actors, edges, terminal commands/output, captions, and controls,
/// and hides gracefully if the requested animation ID is not found.
class AwsAnimationPlayer extends StatelessWidget {
  final String animationId;
  final String? fallbackTitle;
  final VoidCallback? onFinish;

  const AwsAnimationPlayer({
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
      pathway: 'aws',
      onFinish: onFinish,
    );
  }
}
