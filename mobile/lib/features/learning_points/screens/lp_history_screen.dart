import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../models/learning_points_model.dart';
import '../../../providers/auth_provider.dart';
import '../widgets/lp_wallet_card.dart';

/// Learning Points History screen displaying every verified earned reward
/// and hint/solution spend synced with the shared backend.
class LpHistoryScreen extends StatefulWidget {
  const LpHistoryScreen({super.key});

  @override
  State<LpHistoryScreen> createState() => _LpHistoryScreenState();
}

class _LpHistoryScreenState extends State<LpHistoryScreen> {
  String _filter = 'all'; // 'all' | 'earned' | 'spent'
  int _page = 1;
  int _totalPages = 1;
  bool _loading = true;
  String? _error;
  LpWalletModel _wallet = const LpWalletModel();
  List<LpTransactionModel> _transactions = const [];

  @override
  void initState() {
    super.initState();
    _loadHistory();
  }

  Future<void> _loadHistory({int page = 1, String? filter}) async {
    final activeFilter = filter ?? _filter;
    setState(() {
      _loading = true;
      _error = null;
      _filter = activeFilter;
      _page = page;
    });

    try {
      final authProvider = context.read<AuthProvider>();
      final res = await authProvider.apiClient.getLpHistory(
        page: page,
        limit: 20,
        type: activeFilter,
      );
      if (!mounted) return;

      final wallet = res['wallet'] is Map
          ? LpWalletModel.fromJson(
              Map<String, dynamic>.from(res['wallet'] as Map),
            )
          : _wallet;
      final txs = res['transactions'] is List
          ? (res['transactions'] as List)
                .whereType<Map>()
                .map(
                  (m) => LpTransactionModel.fromJson(
                    Map<String, dynamic>.from(m),
                  ),
                )
                .toList()
          : <LpTransactionModel>[];
      final pagination = res['pagination'] is Map
          ? Map<String, dynamic>.from(res['pagination'] as Map)
          : const <String, dynamic>{};

      authProvider.updateWallet(wallet);

      setState(() {
        _wallet = wallet;
        _transactions = txs;
        _totalPages = (pagination['totalPages'] as num?)?.toInt() ?? 1;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  String _formatDateTime(DateTime? dt) {
    if (dt == null) return '';
    final local = dt.toLocal();
    const months = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    final h = local.hour.toString().padLeft(2, '0');
    final m = local.minute.toString().padLeft(2, '0');
    return '${months[local.month - 1]} ${local.day}, ${local.year} · $h:$m';
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.surface,
        foregroundColor: AppColors.primary,
        elevation: 0,
        title: const Text(
          'Learning Points History',
          style: TextStyle(fontWeight: FontWeight.w700),
        ),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Container(color: AppColors.primaryBorder, height: 1),
        ),
      ),
      body: RefreshIndicator(
        onRefresh: () => _loadHistory(page: 1),
        color: AppColors.primary,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            LpWalletCard(wallet: _wallet, isLoading: _loading && _transactions.isEmpty),
            const SizedBox(height: 16),
            // Filter chips
            Wrap(
              spacing: 8,
              children: ['all', 'earned', 'spent'].map((f) {
                final selected = _filter == f;
                final label = f[0].toUpperCase() + f.substring(1);
                return ChoiceChip(
                  label: Text(label),
                  selected: selected,
                  selectedColor: AppColors.primary,
                  labelStyle: TextStyle(
                    color: selected ? Colors.white : AppColors.primary,
                    fontWeight: FontWeight.w700,
                    fontSize: 12.5,
                  ),
                  backgroundColor: AppColors.surfaceAlt,
                  side: BorderSide(
                    color: selected ? AppColors.primary : AppColors.primaryBorder,
                  ),
                  onSelected: (_) => _loadHistory(page: 1, filter: f),
                );
              }).toList(),
            ),
            const SizedBox(height: 12),
            if (_error != null)
              Container(
                padding: const EdgeInsets.all(12),
                margin: const EdgeInsets.only(bottom: 12),
                decoration: BoxDecoration(
                  color: AppColors.errorBg,
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: AppColors.errorBorder),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      _error!,
                      style: AppTypography.bodySmall.copyWith(color: AppColors.error),
                    ),
                    TextButton(
                      onPressed: () => _loadHistory(page: _page),
                      child: const Text('Retry'),
                    ),
                  ],
                ),
              ),
            if (_loading)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 40),
                child: Center(
                  child: CircularProgressIndicator(color: AppColors.primary),
                ),
              )
            else if (_transactions.isEmpty)
              Container(
                padding: const EdgeInsets.all(24),
                decoration: BoxDecoration(
                  color: AppColors.surfaceAlt,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AppColors.primaryBorder),
                ),
                child: Text(
                  'No Learning Points transactions found for this filter yet.',
                  textAlign: TextAlign.center,
                  style: AppTypography.bodyMedium.copyWith(color: AppColors.textMuted),
                ),
              )
            else ...[
              for (final tx in _transactions) _buildTransactionRow(tx),
              if (_totalPages > 1) ...[
                const SizedBox(height: 12),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    OutlinedButton(
                      onPressed: _page > 1
                          ? () => _loadHistory(page: _page - 1)
                          : null,
                      child: const Text('Previous'),
                    ),
                    Text(
                      'Page $_page of $_totalPages',
                      style: AppTypography.bodySmall.copyWith(
                        color: AppColors.textMuted,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    OutlinedButton(
                      onPressed: _page < _totalPages
                          ? () => _loadHistory(page: _page + 1)
                          : null,
                      child: const Text('Next'),
                    ),
                  ],
                ),
              ],
            ],
            const SizedBox(height: 24),
          ],
        ),
      ),
    );
  }

  Widget _buildTransactionRow(LpTransactionModel tx) {
    final isSpent = tx.isSpent;
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.primaryBorder),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 36,
            height: 36,
            decoration: BoxDecoration(
              color: isSpent ? AppColors.primarySubtle : AppColors.successBg,
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(
              isSpent ? Icons.lock_open_rounded : Icons.add_circle_outline_rounded,
              color: isSpent ? AppColors.secondary : AppColors.success,
              size: 18,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  tx.description,
                  style: AppTypography.bodyMedium.copyWith(
                    fontWeight: FontWeight.w700,
                    color: AppColors.textMain,
                  ),
                ),
                const SizedBox(height: 4),
                Wrap(
                  spacing: 6,
                  runSpacing: 4,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 6,
                        vertical: 2,
                      ),
                      decoration: BoxDecoration(
                        color: isSpent
                            ? AppColors.primarySubtle
                            : AppColors.successBg,
                        borderRadius: BorderRadius.circular(6),
                      ),
                      child: Text(
                        isSpent ? 'SPENT' : 'EARNED',
                        style: TextStyle(
                          fontSize: 9.5,
                          fontWeight: FontWeight.w800,
                          color: isSpent
                              ? AppColors.secondary
                              : AppColors.successText,
                        ),
                      ),
                    ),
                    Text(
                      tx.referenceId +
                          (tx.pathwayId != null
                              ? ' · ${tx.pathwayId!.toUpperCase()}'
                              : ''),
                      style: AppTypography.bodySmall.copyWith(
                        color: AppColors.textSubtle,
                        fontSize: 11.5,
                      ),
                    ),
                  ],
                ),
                if (tx.createdAt != null) ...[
                  const SizedBox(height: 4),
                  Text(
                    _formatDateTime(tx.createdAt),
                    style: AppTypography.bodySmall.copyWith(
                      color: AppColors.textSubtle,
                      fontSize: 11,
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(width: 8),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
            decoration: BoxDecoration(
              color: isSpent ? const Color(0xFFFEE2E2) : AppColors.successBg,
              borderRadius: BorderRadius.circular(999),
              border: Border.all(
                color: isSpent ? const Color(0xFFFECACA) : AppColors.successBorder,
              ),
            ),
            child: Text(
              tx.formattedAmount,
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w800,
                color: isSpent ? const Color(0xFF991B1B) : AppColors.successText,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
