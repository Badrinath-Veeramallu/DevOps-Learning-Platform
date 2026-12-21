import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/api/api_exceptions.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../models/learning_points_model.dart';
import '../../../providers/auth_provider.dart';

/// Shared Assignment Assistance Panel for Flutter Mobile.
/// Uses the exact same backend pricing, atomic unlock, and permanent unlock
/// storage as the React Web app.
class AssignmentAssistancePanel extends StatefulWidget {
  final String pathwayId;
  final String assignmentId;
  final int refreshSignal;

  const AssignmentAssistancePanel({
    super.key,
    required this.pathwayId,
    required this.assignmentId,
    this.refreshSignal = 0,
  });

  @override
  State<AssignmentAssistancePanel> createState() =>
      _AssignmentAssistancePanelState();
}

class _AssignmentAssistancePanelState extends State<AssignmentAssistancePanel> {
  LpWalletModel? _wallet;
  List<AssignmentAssistanceTierModel> _tiers = const [];
  List<LpEarningGuideItem> _earningGuide = const [];
  bool _loading = true;
  bool _hasLoaded = false;
  String? _error;
  String? _unlockingTier;
  String? _expandedTier;

  @override
  void initState() {
    super.initState();
    _loadAssistance();
  }

  @override
  void didUpdateWidget(covariant AssignmentAssistancePanel oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.assignmentId != widget.assignmentId ||
        oldWidget.pathwayId != widget.pathwayId ||
        oldWidget.refreshSignal != widget.refreshSignal) {
      _loadAssistance();
    }
  }

  String _friendlyAssistanceError(Object error) {
    if (error is ApiException) {
      final status = error.statusCode;
      if (status == 401) {
        return 'Your session has expired. Please sign in again to load assignment assistance.';
      }
      if (status == 403) {
        return 'You do not have permission to access assistance for this assignment.';
      }
      if (status == 404 || error.code == 'INVALID_ASSIGNMENT_ROUTE') {
        return 'Assignment assistance is currently unavailable for this assignment. Please try again.';
      }
      if (status != null && status >= 500 && status != 503) {
        return 'The server encountered an issue while loading assistance. Please try again.';
      }
      final msg = error.message.trim();
      final containsRawPath =
          msg.contains('/api/') ||
          msg.contains('GET /') ||
          msg.contains('POST /') ||
          msg.contains('Assignment endpoint');
      if (!containsRawPath && msg.isNotEmpty) {
        return msg;
      }
    }
    return 'Unable to load assignment assistance right now. Please try again.';
  }

  Future<void> _loadAssistance() async {
    setState(() {
      _loading = true;
      _hasLoaded = false;
      _error = null;
    });
    try {
      final authProvider = context.read<AuthProvider>();
      final raw = await authProvider.apiClient.getAssignmentAssistance(
        pathwayId: widget.pathwayId,
        assignmentId: widget.assignmentId,
      );
      final parsed = AssignmentAssistanceResponse.fromJson(raw);
      authProvider.updateWallet(parsed.wallet);
      if (!mounted) return;
      setState(() {
        _wallet = parsed.wallet;
        _tiers = parsed.tiers;
        _earningGuide = parsed.earningGuide;
        _hasLoaded = true;
        _loading = false;
      });
    } catch (e) {
      if (kDebugMode) {
        debugPrint(
          '[AssignmentAssistancePanel] Failed loading ${widget.pathwayId}/${widget.assignmentId}: $e',
        );
      }
      if (!mounted) return;
      setState(() {
        _wallet = null;
        _tiers = const [];
        _hasLoaded = false;
        _error = _friendlyAssistanceError(e);
        _loading = false;
      });
    }
  }

  Future<void> _handleTierTap(AssignmentAssistanceTierModel tier) async {
    if (!_hasLoaded || _wallet == null) {
      return;
    }
    final wallet = _wallet!;
    if (tier.unlocked) {
      setState(() {
        _expandedTier = _expandedTier == tier.tier ? null : tier.tier;
      });
      return;
    }

    if (wallet.balance < tier.price) {
      await _showInsufficientBalanceDialog(tier, wallet.balance);
      return;
    }

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Confirm Learning Points Spend'),
        content: Text(
          'Unlock ${tier.label} for ${tier.price} LP?\n\n'
          'Current balance: ${wallet.balance} LP → After unlock: ${wallet.balance - tier.price} LP.\n\n'
          'This unlock is permanent across Web and Mobile and will not auto-complete any task.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: AppColors.primary),
            onPressed: () => Navigator.of(ctx).pop(true),
            child: Text('Spend ${tier.price} LP'),
          ),
        ],
      ),
    );

    if (confirmed != true || !mounted) return;

    setState(() {
      _unlockingTier = tier.tier;
      _error = null;
    });

    try {
      final authProvider = context.read<AuthProvider>();
      final res = await authProvider.apiClient.unlockAssignmentAssistance(
        pathwayId: widget.pathwayId,
        assignmentId: widget.assignmentId,
        tier: tier.tier,
      );
      final parsed = AssignmentAssistanceResponse.fromJson(res);
      authProvider.updateWallet(parsed.wallet);
      if (!mounted) return;
      setState(() {
        _wallet = parsed.wallet;
        if (parsed.tiers.isNotEmpty) _tiers = parsed.tiers;
        _expandedTier = tier.tier;
        _unlockingTier = null;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            (res['message'] ?? '${tier.label} unlocked!').toString(),
          ),
          backgroundColor: AppColors.success,
        ),
      );
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _unlockingTier = null);
      if (e.statusCode == 400 &&
          (e.code == 'INSUFFICIENT_BALANCE' ||
              e.message.toLowerCase().contains('only have'))) {
        await _showInsufficientBalanceDialog(
          tier,
          _wallet?.balance ?? 0,
          message: e.message,
        );
      } else {
        setState(() => _error = _friendlyAssistanceError(e));
      }
    } catch (e) {
      if (kDebugMode) {
        debugPrint(
          '[AssignmentAssistancePanel] Failed loading ${widget.pathwayId}/${widget.assignmentId}: $e',
        );
      }
      if (!mounted) return;
      setState(() {
        _unlockingTier = null;
        _error = _friendlyAssistanceError(e);
      });
    }
  }

  Future<void> _showInsufficientBalanceDialog(
    AssignmentAssistanceTierModel tier,
    int available, {
    String? message,
  }) async {
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Not Enough Learning Points'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              message ??
                  'You need ${tier.price} LP to unlock ${tier.label}, but you currently have $available LP.',
            ),
            const SizedBox(height: 12),
            const Text(
              'How to earn more LP:',
              style: TextStyle(fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 6),
            if (_earningGuide.isNotEmpty)
              for (final item in _earningGuide.where(
                (g) => g.key != 'registration_bonus',
              ))
                Padding(
                  padding: const EdgeInsets.only(bottom: 3),
                  child: Text('• ${item.label}: +${item.amount} LP'),
                )
            else ...const [
              Text('• Complete a practical assignment task: +10 LP'),
              Text('• Pass a module quiz: +20 LP'),
              Text('• Complete a module within 24 hours: +5 LP'),
              Text('• Win an Arena Quick Battle: +10 LP'),
            ],
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('OK'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.primaryBorder),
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
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Need Help With This Assignment?',
                      style: AppTypography.titleMedium.copyWith(
                        color: AppColors.primary,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      'Unlock any hint or Complete Solution independently. Synced across Web and Mobile.',
                      style: AppTypography.bodySmall.copyWith(
                        color: AppColors.textMuted,
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 6,
                ),
                decoration: BoxDecoration(
                  color: AppColors.primary,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    const Text(
                      'AVAILABLE',
                      style: TextStyle(
                        fontSize: 8.5,
                        color: Color(0xFFF5ECEF),
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    Text(
                      _loading
                          ? '... LP'
                          : (_wallet != null ? '${_wallet!.balance} LP' : '-- LP'),
                      style: const TextStyle(
                        fontSize: 13.5,
                        color: Colors.white,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          if (_error != null)
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(12),
              margin: const EdgeInsets.only(bottom: 10),
              decoration: BoxDecoration(
                color: AppColors.errorBg,
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: AppColors.errorBorder),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    _error!,
                    style: AppTypography.bodySmall.copyWith(color: AppColors.error),
                  ),
                  const SizedBox(height: 8),
                  Align(
                    alignment: Alignment.centerRight,
                    child: OutlinedButton.icon(
                      onPressed: _loading ? null : _loadAssistance,
                      icon: const Icon(Icons.refresh, size: 16),
                      label: const Text('Retry'),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: AppColors.error,
                        side: const BorderSide(color: AppColors.errorBorder),
                        padding: const EdgeInsets.symmetric(
                          horizontal: 12,
                          vertical: 6,
                        ),
                        minimumSize: Size.zero,
                        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          if (_loading)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 16),
              child: Center(
                child: CircularProgressIndicator(
                  strokeWidth: 2.2,
                  color: AppColors.primary,
                ),
              ),
            )
          else
            for (final tier in _tiers) _buildTierCard(tier),
          const SizedBox(height: 6),
          Text(
            'Unlocking hints or the Complete Solution never marks tasks as completed.',
            style: AppTypography.bodySmall.copyWith(
              color: AppColors.accent,
              fontStyle: FontStyle.italic,
              fontSize: 11.5,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildTierCard(AssignmentAssistanceTierModel tier) {
    final isExpanded = _expandedTier == tier.tier && tier.unlocked;
    final isBusy = _unlockingTier == tier.tier;

    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: tier.unlocked ? const Color(0xFFF9FEFB) : AppColors.surfaceAlt,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(
          color: tier.unlocked
              ? AppColors.successBorder
              : AppColors.primaryBorder,
          width: tier.isSolution ? 1.4 : 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Wrap(
                      spacing: 6,
                      runSpacing: 4,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        Text(
                          tier.label,
                          style: AppTypography.bodyMedium.copyWith(
                            fontWeight: FontWeight.w700,
                            color: AppColors.primary,
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 6,
                            vertical: 2,
                          ),
                          decoration: BoxDecoration(
                            color: tier.unlocked
                                ? AppColors.successBg
                                : AppColors.primarySubtle,
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            tier.unlocked ? 'UNLOCKED' : 'LOCKED',
                            style: TextStyle(
                              fontSize: 9.5,
                              fontWeight: FontWeight.w800,
                              color: tier.unlocked
                                  ? AppColors.successText
                                  : AppColors.secondary,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 2),
                    Text(
                      tier.description,
                      style: AppTypography.bodySmall.copyWith(
                        color: AppColors.textMuted,
                        fontSize: 11.5,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              FilledButton(
                onPressed: (!tier.available || isBusy)
                    ? null
                    : () => _handleTierTap(tier),
                style: FilledButton.styleFrom(
                  backgroundColor: tier.unlocked
                      ? AppColors.success
                      : AppColors.primary,
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 7,
                  ),
                  minimumSize: Size.zero,
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(8),
                  ),
                ),
                child: Text(
                  !tier.available
                      ? 'N/A'
                      : isBusy
                      ? '...'
                      : tier.unlocked
                      ? (isExpanded ? 'Hide' : 'View')
                      : '${tier.price} LP',
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ),
          if (isExpanded && tier.content != null) ...[
            Divider(height: tier.isSolution ? 18 : 12),
            _buildContent(tier),
          ],
        ],
      ),
    );
  }

  Widget _buildContent(AssignmentAssistanceTierModel tier) {
    final content = tier.content!;
    if (tier.tier == 'hint_1' ||
        tier.tier == 'hint_2' ||
        tier.tier == 'hint_3') {
      return Text(
        content.hintText,
        style: AppTypography.bodySmall.copyWith(
          color: AppColors.primary,
          height: 1.4,
        ),
      );
    }

    // Complete Solution
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          width: double.infinity,
          padding: const EdgeInsets.all(8),
          margin: const EdgeInsets.only(bottom: 8),
          decoration: BoxDecoration(
            color: AppColors.warningBg,
            borderRadius: BorderRadius.circular(8),
            border: Border.all(color: AppColors.warningBorder),
          ),
          child: Text(
            'Viewing the Complete Solution does not complete any task. Run and validate each task to earn +10 LP per task.',
            style: AppTypography.bodySmall.copyWith(
              color: AppColors.warningText,
              fontWeight: FontWeight.w600,
              fontSize: 11.5,
            ),
          ),
        ),
        if (content.overview != null)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Text(
              content.overview!,
              style: AppTypography.bodySmall.copyWith(
                fontWeight: FontWeight.w600,
                color: AppColors.primary,
              ),
            ),
          ),
        for (final t in content.tasks)
          Container(
            width: double.infinity,
            margin: const EdgeInsets.only(bottom: 8),
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: AppColors.primaryBorder),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  t.title,
                  style: const TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w700,
                    color: AppColors.primary,
                  ),
                ),
                if (t.commands.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: const Color(0xFF171521),
                      borderRadius: BorderRadius.circular(6),
                    ),
                    child: SelectableText(
                      t.commands.join('\n'),
                      style: const TextStyle(
                        fontFamily: 'monospace',
                        fontSize: 11.5,
                        color: Color(0xFF86EFAC),
                        height: 1.4,
                      ),
                    ),
                  ),
                ],
                if (t.content != null && t.content!.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: const Color(0xFF171521),
                      borderRadius: BorderRadius.circular(6),
                    ),
                    child: SelectableText(
                      t.content!,
                      style: const TextStyle(
                        fontFamily: 'monospace',
                        fontSize: 11.5,
                        color: Color(0xFFE2E8F0),
                        height: 1.4,
                      ),
                    ),
                  ),
                ],
                if (t.explanation != null && t.explanation!.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  Text(
                    'Why: ${t.explanation}',
                    style: AppTypography.bodySmall.copyWith(fontSize: 11.5),
                  ),
                ],
                if (t.expectedOutput != null &&
                    t.expectedOutput!.isNotEmpty) ...[
                  const SizedBox(height: 4),
                  Text(
                    'Expected: ${t.expectedOutput}',
                    style: AppTypography.bodySmall.copyWith(
                      fontFamily: 'monospace',
                      fontSize: 11,
                      color: AppColors.textMuted,
                    ),
                  ),
                ],
              ],
            ),
          ),
        if (content.verificationSteps.isNotEmpty) ...[
          const SizedBox(height: 4),
          const Text(
            'Verification Steps',
            style: TextStyle(
              fontSize: 12.5,
              fontWeight: FontWeight.w700,
              color: AppColors.primary,
            ),
          ),
          for (final s in content.verificationSteps)
            Text('• $s', style: AppTypography.bodySmall.copyWith(fontSize: 11.5)),
        ],
        if (content.troubleshooting.isNotEmpty) ...[
          const SizedBox(height: 6),
          const Text(
            'Troubleshooting',
            style: TextStyle(
              fontSize: 12.5,
              fontWeight: FontWeight.w700,
              color: AppColors.primary,
            ),
          ),
          for (final s in content.troubleshooting)
            Text('• $s', style: AppTypography.bodySmall.copyWith(fontSize: 11.5)),
        ],
      ],
    );
  }
}
