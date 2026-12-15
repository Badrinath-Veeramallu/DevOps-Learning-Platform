/// Data models for practical assignments across Git, Linux, and Docker pathways.
///
/// Matches the sanitized assignment and progress JSON structures returned by
/// `/api/assignments/:pathway/:assignmentId` and its execution endpoints.
class AssignmentQuizQuestion {
  final String id;
  final String prompt;
  final List<String> options;

  const AssignmentQuizQuestion({
    required this.id,
    required this.prompt,
    required this.options,
  });

  factory AssignmentQuizQuestion.fromJson(Map<String, dynamic> json) {
    return AssignmentQuizQuestion(
      id: (json['id'] ?? '').toString(),
      prompt: (json['prompt'] ?? '').toString(),
      options: (json['options'] as List? ?? const [])
          .map((e) => e.toString())
          .toList(),
    );
  }
}

class AssignmentDecision {
  final String id;
  final String label;
  final String prompt;
  final List<String> options;

  const AssignmentDecision({
    required this.id,
    required this.label,
    required this.prompt,
    required this.options,
  });

  factory AssignmentDecision.fromJson(Map<String, dynamic> json) {
    return AssignmentDecision(
      id: (json['id'] ?? '').toString(),
      label: (json['label'] ?? '').toString(),
      prompt: (json['prompt'] ?? '').toString(),
      options: (json['options'] as List? ?? const [])
          .map((e) => e.toString())
          .toList(),
    );
  }
}

class AssignmentTaskModel {
  final String id;
  final int order;
  final String title;
  final String type;
  final String? problem;
  final String? instruction;
  final List<String> hints;
  final String? editorMode;
  final String? targetFile;
  final String? secondaryFile;
  final String? externalUrl;
  final String? confirmLabel;
  final List<String> options;
  final List<AssignmentQuizQuestion> questions;
  final List<AssignmentDecision> decisions;

  const AssignmentTaskModel({
    required this.id,
    required this.order,
    required this.title,
    required this.type,
    this.problem,
    this.instruction,
    this.hints = const [],
    this.editorMode,
    this.targetFile,
    this.secondaryFile,
    this.externalUrl,
    this.confirmLabel,
    this.options = const [],
    this.questions = const [],
    this.decisions = const [],
  });

  String get cellNumber => order.toString().padLeft(2, '0');

  factory AssignmentTaskModel.fromJson(Map<String, dynamic> json) {
    return AssignmentTaskModel(
      id: (json['id'] ?? '').toString(),
      order: json['order'] is int
          ? json['order'] as int
          : int.tryParse(json['order']?.toString() ?? '1') ?? 1,
      title: (json['title'] ?? '').toString(),
      type: (json['type'] ?? 'terminal').toString(),
      problem: json['problem']?.toString(),
      instruction: json['instruction']?.toString(),
      hints: (json['hints'] as List? ?? const [])
          .map((e) => e.toString())
          .toList(),
      editorMode: json['editorMode']?.toString(),
      targetFile: json['targetFile']?.toString(),
      secondaryFile: json['secondaryFile']?.toString(),
      externalUrl: json['externalUrl']?.toString(),
      confirmLabel: json['confirmLabel']?.toString(),
      options: (json['options'] as List? ?? const [])
          .map((e) => e.toString())
          .toList(),
      questions: (json['questions'] as List? ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(AssignmentQuizQuestion.fromJson)
          .toList(),
      decisions: (json['decisions'] as List? ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(AssignmentDecision.fromJson)
          .toList(),
    );
  }
}

class AssignmentModel {
  final String id;
  final String number;
  final String title;
  final String shortTitle;
  final String level;
  final String subtopicNumber;
  final String subtopicId;
  final String subtopicTitle;
  final String scenario;
  final String objective;
  final List<AssignmentTaskModel> tasks;
  final List<String> completionCriteria;
  final String? completionNote;

  const AssignmentModel({
    required this.id,
    required this.number,
    required this.title,
    required this.shortTitle,
    required this.level,
    required this.subtopicNumber,
    required this.subtopicId,
    required this.subtopicTitle,
    required this.scenario,
    required this.objective,
    required this.tasks,
    this.completionCriteria = const [],
    this.completionNote,
  });

  factory AssignmentModel.fromJson(Map<String, dynamic> json) {
    return AssignmentModel(
      id: (json['id'] ?? '').toString(),
      number: (json['number'] ?? '01').toString(),
      title: (json['title'] ?? '').toString(),
      shortTitle: (json['shortTitle'] ?? json['title'] ?? '').toString(),
      level: (json['level'] ?? 'Beginner').toString(),
      subtopicNumber: (json['subtopicNumber'] ?? '01').toString(),
      subtopicId: (json['subtopicId'] ?? '').toString(),
      subtopicTitle: (json['subtopicTitle'] ?? '').toString(),
      scenario: (json['scenario'] ?? '').toString(),
      objective: (json['objective'] ?? '').toString(),
      tasks: (json['tasks'] as List? ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(AssignmentTaskModel.fromJson)
          .toList(),
      completionCriteria: (json['completionCriteria'] as List? ?? const [])
          .map((e) => e.toString())
          .toList(),
      completionNote: json['completionNote']?.toString(),
    );
  }
}

class TerminalHistoryEntry {
  final String command;
  final String output;
  final bool isError;
  final String? taskId;
  final String cwd;
  final DateTime? timestamp;

  const TerminalHistoryEntry({
    required this.command,
    required this.output,
    required this.isError,
    this.taskId,
    required this.cwd,
    this.timestamp,
  });

  factory TerminalHistoryEntry.fromJson(Map<String, dynamic> json) {
    return TerminalHistoryEntry(
      command: (json['command'] ?? '').toString(),
      output: (json['output'] ?? '').toString(),
      isError: json['isError'] == true,
      taskId: json['taskId']?.toString(),
      cwd: (json['cwd'] ?? '~').toString(),
      timestamp: json['timestamp'] != null
          ? DateTime.tryParse(json['timestamp'].toString())
          : null,
    );
  }
}

class AssignmentProgressModel {
  final String status;
  final List<String> completedTaskIds;
  final String currentTaskId;
  final Map<String, dynamic> repoState;
  final List<TerminalHistoryEntry> terminalHistory;
  final DateTime? completedAt;

  const AssignmentProgressModel({
    required this.status,
    required this.completedTaskIds,
    required this.currentTaskId,
    required this.repoState,
    required this.terminalHistory,
    this.completedAt,
  });

  Set<String> get completedTaskSet => completedTaskIds.toSet();

  bool get isCompleted => status == 'completed';

  List<TerminalHistoryEntry> historyForTask(String taskId) {
    return terminalHistory.where((entry) => entry.taskId == taskId).toList();
  }

  factory AssignmentProgressModel.fromJson(Map<String, dynamic> json) {
    final rawRepoState = json['repoState'];
    return AssignmentProgressModel(
      status: (json['status'] ?? 'not_started').toString(),
      completedTaskIds: (json['completedTaskIds'] as List? ?? const [])
          .map((e) => e.toString())
          .toList(),
      currentTaskId: (json['currentTaskId'] ?? 'task-1').toString(),
      repoState: rawRepoState is Map<String, dynamic>
          ? rawRepoState
          : rawRepoState is Map
          ? Map<String, dynamic>.from(rawRepoState)
          : <String, dynamic>{},
      terminalHistory: (json['terminalHistory'] as List? ?? const [])
          .whereType<Map>()
          .map((e) => TerminalHistoryEntry.fromJson(Map<String, dynamic>.from(e)))
          .toList(),
      completedAt: json['completedAt'] != null
          ? DateTime.tryParse(json['completedAt'].toString())
          : null,
    );
  }
}

class AssignmentDetailResponse {
  final AssignmentModel assignment;
  final AssignmentProgressModel progress;

  const AssignmentDetailResponse({
    required this.assignment,
    required this.progress,
  });

  factory AssignmentDetailResponse.fromJson(Map<String, dynamic> json) {
    return AssignmentDetailResponse(
      assignment: AssignmentModel.fromJson(
        Map<String, dynamic>.from(json['assignment'] as Map),
      ),
      progress: AssignmentProgressModel.fromJson(
        Map<String, dynamic>.from(json['progress'] as Map),
      ),
    );
  }
}

class AssignmentCellFeedback {
  final bool ok;
  final String message;
  final String? output;

  const AssignmentCellFeedback({
    required this.ok,
    required this.message,
    this.output,
  });
}
