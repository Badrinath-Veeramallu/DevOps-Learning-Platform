/// Models for the unified Learning Points (LP) wallet, transactions,
/// and backend-authoritative Assignment Assistance (Hints 1-3 & Complete Solution).
class LpWalletModel {
  final int balance;
  final int totalEarned;
  final int totalSpent;

  const LpWalletModel({
    this.balance = 0,
    this.totalEarned = 0,
    this.totalSpent = 0,
  });

  factory LpWalletModel.fromJson(Map<String, dynamic> json) {
    return LpWalletModel(
      balance: _parseInt(json['balance']),
      totalEarned: _parseInt(json['totalEarned']),
      totalSpent: _parseInt(json['totalSpent']),
    );
  }

  Map<String, dynamic> toJson() => {
    'balance': balance,
    'totalEarned': totalEarned,
    'totalSpent': totalSpent,
  };
}

class LpEarningGuideItem {
  final String key;
  final String label;
  final int amount;

  const LpEarningGuideItem({
    required this.key,
    required this.label,
    required this.amount,
  });

  factory LpEarningGuideItem.fromJson(Map<String, dynamic> json) {
    return LpEarningGuideItem(
      key: (json['key'] ?? '').toString(),
      label: (json['label'] ?? '').toString(),
      amount: _parseInt(json['amount']),
    );
  }
}

class LpTransactionModel {
  final String id;
  final String type; // 'earned' | 'spent'
  final int amount;
  final int signedAmount;
  final String source;
  final String description;
  final String referenceType;
  final String referenceId;
  final String? pathwayId;
  final String? assignmentId;
  final String? taskId;
  final int balanceAfter;
  final DateTime? createdAt;

  const LpTransactionModel({
    required this.id,
    required this.type,
    required this.amount,
    required this.signedAmount,
    required this.source,
    required this.description,
    required this.referenceType,
    required this.referenceId,
    this.pathwayId,
    this.assignmentId,
    this.taskId,
    this.balanceAfter = 0,
    this.createdAt,
  });

  bool get isSpent => type == 'spent';

  String get formattedAmount => isSpent ? '-$amount LP' : '+$amount LP';

  factory LpTransactionModel.fromJson(Map<String, dynamic> json) {
    final type = (json['type'] ?? 'earned').toString();
    final amount = _parseInt(json['amount']);
    return LpTransactionModel(
      id: (json['id'] ?? json['_id'] ?? '').toString(),
      type: type,
      amount: amount,
      signedAmount: json['signedAmount'] != null
          ? _parseInt(json['signedAmount'])
          : (type == 'spent' ? -amount : amount),
      source: (json['source'] ?? '').toString(),
      description: (json['description'] ?? '').toString(),
      referenceType: (json['referenceType'] ?? '').toString(),
      referenceId: (json['referenceId'] ?? '').toString(),
      pathwayId: json['pathwayId']?.toString(),
      assignmentId: json['assignmentId']?.toString(),
      taskId: json['taskId']?.toString(),
      balanceAfter: _parseInt(json['balanceAfter']),
      createdAt: json['createdAt'] != null
          ? DateTime.tryParse(json['createdAt'].toString())
          : null,
    );
  }
}

class AssistanceStepModel {
  final String taskId;
  final String title;
  final String guidance;
  final String? verify;

  const AssistanceStepModel({
    required this.taskId,
    required this.title,
    required this.guidance,
    this.verify,
  });

  factory AssistanceStepModel.fromJson(Map<String, dynamic> json) {
    return AssistanceStepModel(
      taskId: (json['taskId'] ?? '').toString(),
      title: (json['title'] ?? '').toString(),
      guidance: (json['guidance'] ?? '').toString(),
      verify: json['verify']?.toString(),
    );
  }
}

class SolutionTaskModel {
  final String taskId;
  final String title;
  final List<String> commands;
  final String? content;
  final String? explanation;
  final String? expectedOutput;

  const SolutionTaskModel({
    required this.taskId,
    required this.title,
    this.commands = const [],
    this.content,
    this.explanation,
    this.expectedOutput,
  });

  factory SolutionTaskModel.fromJson(Map<String, dynamic> json) {
    final rawCmds = json['commands'];
    return SolutionTaskModel(
      taskId: (json['taskId'] ?? '').toString(),
      title: (json['title'] ?? '').toString(),
      commands: rawCmds is List
          ? rawCmds.map((e) => e.toString()).where((s) => s.isNotEmpty).toList()
          : const [],
      content: json['content']?.toString(),
      explanation: json['explanation']?.toString(),
      expectedOutput: json['expectedOutput']?.toString(),
    );
  }
}

class AssistanceContentModel {
  final String title;
  final String? text;
  final String? summary;
  final String? overview;
  final List<String> points;
  final List<AssistanceStepModel> steps;
  final List<SolutionTaskModel> tasks;
  final List<String> verificationSteps;
  final List<String> troubleshooting;

  const AssistanceContentModel({
    required this.title,
    this.text,
    this.summary,
    this.overview,
    this.points = const [],
    this.steps = const [],
    this.tasks = const [],
    this.verificationSteps = const [],
    this.troubleshooting = const [],
  });

  String get hintText {
    final t = text?.trim() ?? '';
    if (t.isNotEmpty) return t;
    return summary?.trim() ?? '';
  }

  factory AssistanceContentModel.fromJson(Map<String, dynamic> json) {
    return AssistanceContentModel(
      title: (json['title'] ?? '').toString(),
      text: json['text']?.toString(),
      summary: json['summary']?.toString(),
      overview: json['overview']?.toString(),
      points: _stringList(json['points']),
      steps: json['steps'] is List
          ? (json['steps'] as List)
                .whereType<Map>()
                .map((m) => AssistanceStepModel.fromJson(Map<String, dynamic>.from(m)))
                .toList()
          : const [],
      tasks: json['tasks'] is List
          ? (json['tasks'] as List)
                .whereType<Map>()
                .map((m) => SolutionTaskModel.fromJson(Map<String, dynamic>.from(m)))
                .toList()
          : const [],
      verificationSteps: _stringList(json['verificationSteps']),
      troubleshooting: _stringList(json['troubleshooting']),
    );
  }
}

class AssignmentAssistanceTierModel {
  final String tier; // 'hint_1' | 'hint_2' | 'hint_3' | 'solution'
  final String label;
  final String shortLabel;
  final String description;
  final int price;
  final bool available;
  final bool unlocked;
  final DateTime? unlockedAt;
  final AssistanceContentModel? content;

  const AssignmentAssistanceTierModel({
    required this.tier,
    required this.label,
    required this.shortLabel,
    required this.description,
    required this.price,
    required this.available,
    required this.unlocked,
    this.unlockedAt,
    this.content,
  });

  bool get isSolution => tier == 'solution';

  factory AssignmentAssistanceTierModel.fromJson(Map<String, dynamic> json) {
    return AssignmentAssistanceTierModel(
      tier: (json['tier'] ?? '').toString(),
      label: (json['label'] ?? '').toString(),
      shortLabel: (json['shortLabel'] ?? '').toString(),
      description: (json['description'] ?? '').toString(),
      price: _parseInt(json['price'] ?? json['cost']),
      available: json['available'] == true,
      unlocked: json['unlocked'] == true,
      unlockedAt: json['unlockedAt'] != null
          ? DateTime.tryParse(json['unlockedAt'].toString())
          : null,
      content: json['content'] is Map
          ? AssistanceContentModel.fromJson(
              Map<String, dynamic>.from(json['content'] as Map),
            )
          : null,
    );
  }
}

class AssignmentAssistanceResponse {
  final LpWalletModel wallet;
  final List<AssignmentAssistanceTierModel> tiers;
  final List<LpEarningGuideItem> earningGuide;

  const AssignmentAssistanceResponse({
    required this.wallet,
    required this.tiers,
    this.earningGuide = const [],
  });

  factory AssignmentAssistanceResponse.fromJson(Map<String, dynamic> json) {
    return AssignmentAssistanceResponse(
      wallet: json['wallet'] is Map
          ? LpWalletModel.fromJson(
              Map<String, dynamic>.from(json['wallet'] as Map),
            )
          : const LpWalletModel(),
      tiers: json['assistance'] is List
          ? (json['assistance'] as List)
                .whereType<Map>()
                .map(
                  (m) => AssignmentAssistanceTierModel.fromJson(
                    Map<String, dynamic>.from(m),
                  ),
                )
                .toList()
          : const [],
      earningGuide: json['earningGuide'] is List
          ? (json['earningGuide'] as List)
                .whereType<Map>()
                .map(
                  (m) => LpEarningGuideItem.fromJson(
                    Map<String, dynamic>.from(m),
                  ),
                )
                .toList()
          : const [],
    );
  }
}

int _parseInt(dynamic val) {
  if (val is int) return val;
  if (val is num) return val.toInt();
  if (val is String) return int.tryParse(val) ?? 0;
  return 0;
}

List<String> _stringList(dynamic val) {
  if (val is! List) return const [];
  return val.map((e) => e.toString()).toList();
}
