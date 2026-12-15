import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';

/// Renders inline `` `code` `` and `**bold**` spans cleanly inside prose text.
class InlineFormattedText extends StatelessWidget {
  final String text;
  final TextStyle style;
  final Color? codeColor;
  final Color? codeBackgroundColor;

  const InlineFormattedText({
    super.key,
    required this.text,
    required this.style,
    this.codeColor,
    this.codeBackgroundColor,
  });

  @override
  Widget build(BuildContext context) {
    final regex = RegExp(r'(\*\*[^*]+\*\*|`[^`]+`)');
    final matches = regex.allMatches(text).toList();
    if (matches.isEmpty) {
      return Text(text, style: style);
    }

    final effectiveCodeColor = codeColor ?? AppColors.primary;
    final effectiveCodeBg = codeBackgroundColor ?? AppColors.primarySubtle;

    final spans = <InlineSpan>[];
    int lastEnd = 0;

    for (final match in matches) {
      if (match.start > lastEnd) {
        spans.add(TextSpan(text: text.substring(lastEnd, match.start)));
      }
      final token = match.group(0)!;
      if (token.startsWith('**') && token.endsWith('**')) {
        spans.add(
          TextSpan(
            text: token.substring(2, token.length - 2),
            style: style.copyWith(fontWeight: FontWeight.w700),
          ),
        );
      } else if (token.startsWith('`') && token.endsWith('`')) {
        spans.add(
          TextSpan(
            text: ' ${token.substring(1, token.length - 1)} ',
            style: style.copyWith(
              fontFamily: 'monospace',
              fontSize: (style.fontSize ?? 14) - 0.5,
              fontWeight: FontWeight.w600,
              color: effectiveCodeColor,
              backgroundColor: effectiveCodeBg,
            ),
          ),
        );
      }
      lastEnd = match.end;
    }

    if (lastEnd < text.length) {
      spans.add(TextSpan(text: text.substring(lastEnd)));
    }

    return Text.rich(TextSpan(style: style, children: spans));
  }
}
