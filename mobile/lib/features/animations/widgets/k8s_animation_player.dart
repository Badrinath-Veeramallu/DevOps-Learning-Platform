import 'package:flutter/material.dart';

import '../../module/widgets/subtopic_animation_card.dart';

/// Reusable native Kubernetes Animation Player widget accepting an animation/subtopic ID
/// (e.g. `K8sAnimationPlayer(animationId: '01.1')`).
///
/// Automatically loads `kubernetes_animations.mobile.json` on compact/mobile viewports,
/// renders all frames, actors, edges, terminal commands/output, captions, and controls,
/// and hides gracefully if the requested animation ID is not found.
class K8sAnimationPlayer extends StatelessWidget {
  final String animationId;
  final String? fallbackTitle;
  final VoidCallback? onFinish;

  const K8sAnimationPlayer({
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
      pathway: 'kubernetes',
      onFinish: onFinish,
    );
  }
}

