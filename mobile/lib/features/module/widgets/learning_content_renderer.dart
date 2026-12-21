import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../models/curriculum_model.dart';
import '../../animations/widgets/aws_animation_player.dart';
import '../../animations/widgets/k8s_animation_player.dart';
import '../../animations/widgets/terraform_animation_player.dart';
import 'code_block_view.dart';
import 'subtopic_animation_card.dart';

/// Full educational content renderer preserving 100% of the Web curriculum structures.
///
/// Supports headings, paragraphs, external links, code snippets, lists, and animation slots.
class LearningContentRenderer extends StatelessWidget {
  final CurriculumSection section;
  final String moduleNumber;
  final VoidCallback? onAnimationFinish;
  final String pathway;

  const LearningContentRenderer({
    super.key,
    required this.section,
    required this.moduleNumber,
    this.onAnimationFinish,
    this.pathway = 'git',
  });

  void _handleCopyLink(BuildContext context, String url) {
    Clipboard.setData(ClipboardData(text: url));
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('Copied link: $url'),
        backgroundColor: AppColors.primary,
        duration: const Duration(seconds: 2),
      ),
    );
  }

  Widget _buildFormattedText(String text, TextStyle style) {
    final regex = RegExp(r'(\*\*[^*]+\*\*|`[^`]+`)');
    final matches = regex.allMatches(text).toList();
    if (matches.isEmpty) {
      return Text(text, style: style);
    }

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
              color: AppColors.primary,
              backgroundColor: AppColors.primarySubtle,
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

  Widget _buildParagraph(String text, {bool formatInline = true}) {
    final style = AppTypography.bodyMedium.copyWith(
      color: AppColors.textMain,
      height: 1.65,
      fontSize: 14.5,
    );
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: formatInline
          ? _buildFormattedText(text, style)
          : Text(text, style: style),
    );
  }

  Widget _buildSubheading(String text) {
    return Padding(
      padding: const EdgeInsets.only(top: 10, bottom: 8),
      child: Text(
        text,
        style: AppTypography.titleMedium.copyWith(
          color: AppColors.textMain,
          fontWeight: FontWeight.w700,
          fontSize: 16.5,
        ),
      ),
    );
  }

  Widget _buildListItems(
    List<String> items, {
    bool formatInline = true,
    bool ordered = false,
  }) {
    final itemStyle = AppTypography.bodySmall.copyWith(
      color: AppColors.textMain,
      height: 1.5,
      fontSize: 13.5,
    );
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Column(
        children: List.generate(items.length, (index) {
          final item = items[index];
          return Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (ordered)
                  SizedBox(
                    width: 22,
                    child: Text(
                      '${index + 1}.',
                      style: itemStyle.copyWith(
                        color: AppColors.primary,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  )
                else
                  Container(
                    margin: const EdgeInsets.only(top: 7),
                    width: 6,
                    height: 6,
                    decoration: const BoxDecoration(
                      color: AppColors.primary,
                      shape: BoxShape.circle,
                    ),
                  ),
                const SizedBox(width: 8),
                Expanded(
                  child: formatInline
                      ? _buildFormattedText(item, itemStyle)
                      : Text(item, style: itemStyle),
                ),
              ],
            ),
          );
        }),
      ),
    );
  }

  Widget _buildTable(CurriculumTable table, {bool formatInline = true}) {
    final tableWidget = Table(
      border: TableBorder(
        horizontalInside: BorderSide(
          color: AppColors.borderDefault.withValues(alpha: 0.6),
          width: 1,
        ),
      ),
      defaultVerticalAlignment: TableCellVerticalAlignment.middle,
      children: [
        // Header row
        TableRow(
          decoration: const BoxDecoration(color: AppColors.surfaceElevated),
          children: table.headers.map((h) {
            return Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              child: Text(
                h,
                style: AppTypography.bodySmall.copyWith(
                  color: AppColors.lightAccent,
                  fontWeight: FontWeight.w700,
                  fontSize: 13,
                ),
              ),
            );
          }).toList(),
        ),
        // Data rows
        ...table.rows.map((row) {
          return TableRow(
            children: row.map((cell) {
              final isCode = RegExp(r'^`[^`]+`$').hasMatch(cell);
              final displayText = isCode
                  ? cell.substring(1, cell.length - 1)
                  : cell;
              final cellStyle = AppTypography.bodySmall.copyWith(
                color: AppColors.textMain,
                fontSize: 13,
              );
              return Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 10,
                ),
                child: isCode
                    ? Text(
                        displayText,
                        style: const TextStyle(
                          fontFamily: 'monospace',
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                          color: AppColors.lightAccent,
                        ),
                      )
                    : (formatInline
                          ? _buildFormattedText(displayText, cellStyle)
                          : Text(displayText, style: cellStyle)),
              );
            }).toList(),
          );
        }),
      ],
    );

    return Container(
      margin: const EdgeInsets.only(top: 8, bottom: 18),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppColors.borderDefault, width: 1),
      ),
      clipBehavior: Clip.antiAlias,
      child: LayoutBuilder(
        builder: (context, constraints) {
          if (table.headers.length <= 2) {
            return tableWidget;
          }
          return SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            physics: const BouncingScrollPhysics(),
            child: ConstrainedBox(
              constraints: BoxConstraints(minWidth: constraints.maxWidth),
              child: IntrinsicWidth(child: tableWidget),
            ),
          );
        },
      ),
    );
  }

  List<Widget> _buildBlocks(List<CurriculumBlock> blocks) {
    final widgets = <Widget>[];
    for (final block in blocks) {
      switch (block.type) {
        case 'paragraph':
          if (block.text != null && block.text!.isNotEmpty) {
            widgets.add(_buildParagraph(block.text!, formatInline: true));
          }
          break;
        case 'subheading':
          if (block.text != null && block.text!.isNotEmpty) {
            widgets.add(_buildSubheading(block.text!));
          }
          break;
        case 'list':
          if (block.items != null && block.items!.isNotEmpty) {
            widgets.add(_buildListItems(block.items!, formatInline: true));
          }
          break;
        case 'orderedList':
          if (block.items != null && block.items!.isNotEmpty) {
            widgets.add(
              _buildListItems(block.items!, formatInline: true, ordered: true),
            );
          }
          break;
        case 'table':
          if (block.headers != null && block.rows != null) {
            widgets.add(
              _buildTable(
                CurriculumTable(headers: block.headers!, rows: block.rows!),
                formatInline: true,
              ),
            );
          }
          break;
        case 'code':
          if (block.code != null) {
            widgets.add(
              CodeBlockView(
                code: block.code!,
                language: block.language ?? 'text',
              ),
            );
          }
          break;
      }
    }
    return widgets;
  }

  String _resolveAnimationKey() {
    final defaultKey = section.subtopicId ?? '$moduleNumber.${section.number}';
    final rawAnimId = section.animationId?.trim();
    if (rawAnimId == null || rawAnimId.isEmpty) {
      return defaultKey;
    }
    // CI/CD uses `${moduleNumber}.${section.number}` on Web while curriculum JSON
    // carries legacy `cicd-*-animation` slugs. Only override with `section.animationId`
    // for non-CI/CD pathways when it is an explicit numeric subtopic key (e.g. "01.1").
    final isNumericSubtopicId = RegExp(r'^\d+\.\d+$').hasMatch(rawAnimId);
    if (pathway.toLowerCase() == 'cicd' || !isNumericSubtopicId) {
      return defaultKey;
    }
    return rawAnimId;
  }

  @override
  Widget build(BuildContext context) {
    final cleanSectionTitle = section.title;
    final resolvedAnimationKey = _resolveAnimationKey();

    return Container(
      margin: const EdgeInsets.symmetric(vertical: 12),
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.primaryBorder, width: 1),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Subtopic Title Heading
          Text(
            cleanSectionTitle,
            style: AppTypography.titleLarge.copyWith(
              color: AppColors.textMain,
              fontWeight: FontWeight.w700,
              fontSize: 19,
              letterSpacing: -0.2,
            ),
          ),
          const SizedBox(height: 16),
          const Divider(color: AppColors.borderDefault, height: 1),
          const SizedBox(height: 16),

          if (section.blocks != null && section.blocks!.isNotEmpty) ...[
            ..._buildBlocks(section.blocks!),
          ] else ...[
            // Primary Paragraphs
            ...section.paragraphs.map(_buildParagraph),

            // Optional External Reference Link
            if (section.link != null) ...[
              InkWell(
                onTap: () => _handleCopyLink(context, section.link!.url),
                borderRadius: BorderRadius.circular(8),
                child: Container(
                  margin: const EdgeInsets.only(bottom: 14),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 10,
                  ),
                  decoration: BoxDecoration(
                    color: AppColors.surfaceElevated,
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(
                      color: AppColors.borderDefault,
                      width: 1,
                    ),
                  ),
                  child: Row(
                    children: [
                      const Icon(
                        Icons.link_rounded,
                        size: 16,
                        color: AppColors.primary,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          section.link!.text,
                          style: AppTypography.bodySmall.copyWith(
                            color: AppColors.primary,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                      const Icon(
                        Icons.copy_rounded,
                        size: 14,
                        color: AppColors.textMuted,
                      ),
                    ],
                  ),
                ),
              ),
            ],

            // Paragraphs after Link
            if (section.afterLinkParagraphs != null)
              ...section.afterLinkParagraphs!.map(_buildParagraph),

            // Code Snippet 1
            if (section.codeSnippet != null)
              CodeBlockView(
                code: section.codeSnippet!.code,
                language: section.codeSnippet!.language,
              ),

            // Paragraphs after Snippet 1
            if (section.postSnippetParagraphs != null)
              ...section.postSnippetParagraphs!.map(_buildParagraph),

            // AWS Web curriculum places middleParagraphs before secondSnippet,
            // and afterThirdParagraphs before thirdSnippet.
            if (pathway.toLowerCase() == 'aws') ...[
              if (section.middleParagraphs != null)
                ...section.middleParagraphs!.map(_buildParagraph),
              if (section.secondSnippet != null)
                CodeBlockView(
                  code: section.secondSnippet!.code,
                  language: section.secondSnippet!.language,
                ),
              if (section.table != null) _buildTable(section.table!),
              if (section.afterThirdParagraphs != null)
                ...section.afterThirdParagraphs!.map(_buildParagraph),
              if (section.thirdSnippet != null)
                CodeBlockView(
                  code: section.thirdSnippet!.code,
                  language: section.thirdSnippet!.language,
                ),
            ] else ...[
              // Code Snippet 2
              if (section.secondSnippet != null)
                CodeBlockView(
                  code: section.secondSnippet!.code,
                  language: section.secondSnippet!.language,
                ),

              // Middle Paragraphs
              if (section.middleParagraphs != null)
                ...section.middleParagraphs!.map(_buildParagraph),

              // Optional Content Table
              if (section.table != null) _buildTable(section.table!),

              // Code Snippet 3
              if (section.thirdSnippet != null)
                CodeBlockView(
                  code: section.thirdSnippet!.code,
                  language: section.thirdSnippet!.language,
                ),

              // Paragraphs after Snippet 3
              if (section.afterThirdParagraphs != null)
                ...section.afterThirdParagraphs!.map(_buildParagraph),
            ],

            // Code Snippet 4
            if (section.fourthSnippet != null)
              CodeBlockView(
                code: section.fourthSnippet!.code,
                language: section.fourthSnippet!.language,
              ),

            // Bullet List Items
            if (section.listItems != null && section.listItems!.isNotEmpty)
              _buildListItems(section.listItems!),

            // Closing Paragraphs
            if (section.closingParagraphs != null)
              ...section.closingParagraphs!.map(_buildParagraph),
          ],

          // Subtopic Animation Slot (for pathways that include interactive animations)
          if (pathway.toLowerCase() == 'aws')
            AwsAnimationPlayer(
              animationId: resolvedAnimationKey,
              fallbackTitle: section.title,
              onFinish: onAnimationFinish,
            )
          else if (pathway.toLowerCase() == 'kubernetes' ||
              pathway.toLowerCase() == 'k8s') ...[
            K8sAnimationPlayer(
              animationId: resolvedAnimationKey,
              fallbackTitle: section.title,
              onFinish: onAnimationFinish,
            ),
            if (moduleNumber == '07' && section.number == 5)
              K8sAnimationPlayer(
                animationId: '07.6',
                onFinish: onAnimationFinish,
              ),
          ] else if (pathway.toLowerCase() == 'terraform') ...[
            TerraformAnimationPlayer(
              animationId: resolvedAnimationKey,
              fallbackTitle: section.title,
              onFinish: onAnimationFinish,
            ),
          ] else
            SubtopicAnimationCard(
              animationKey: resolvedAnimationKey,
              fallbackTitle: section.title,
              onFinish: onAnimationFinish,
              pathway: pathway,
            ),
        ],
      ),
    );
  }
}
