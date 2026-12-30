import 'package:flutter/material.dart';

import 'animated_learnops_icon.dart';

enum LearnOpsLogoVariant { horizontal, icon, wordmark }

/// Reusable LearnOps brand logo widget backed by the official PNG and native
/// vector icon assets so rendering is crisp and reliable across all devices.
class LearnOpsLogo extends StatelessWidget {
  final LearnOpsLogoVariant variant;
  final double height;

  const LearnOpsLogo.horizontal({super.key, this.height = 36})
      : variant = LearnOpsLogoVariant.horizontal;

  const LearnOpsLogo.icon({super.key, this.height = 88})
      : variant = LearnOpsLogoVariant.icon;

  const LearnOpsLogo.wordmark({super.key, this.height = 42})
      : variant = LearnOpsLogoVariant.wordmark;

  @override
  Widget build(BuildContext context) {
    if (variant == LearnOpsLogoVariant.icon) {
      return Semantics(
        label: 'LearnOps',
        image: true,
        child: AnimatedLearnOpsIcon(size: height),
      );
    }

    final assetPath = variant == LearnOpsLogoVariant.horizontal
        ? 'assets/images/learnops-horizontal-light.png'
        : 'assets/images/learnops-wordmark.png';

    return Semantics(
      label: 'LearnOps',
      image: true,
      child: Image.asset(
        assetPath,
        height: height,
        fit: BoxFit.contain,
        filterQuality: FilterQuality.high,
      ),
    );
  }
}
