import 'package:flutter/foundation.dart';

import '../../../core/api/api_client.dart';
import '../../../core/api/api_exceptions.dart';
import '../../../models/assignment_model.dart';

/// Shared state controller for a single practical assignment session.
///
/// Manages loading, cell-wise execution, persistent shared virtual environment
/// state (`repoState`), per-task outputs, editors, quizzes, hints, solutions,
/// and assignment resets across `git`, `linux`, and `docker` pathways.
class AssignmentSessionController extends ChangeNotifier {
  final ApiClient apiClient;
  final String pathwayId;
  final String assignmentId;

  AssignmentSessionController({
    required this.apiClient,
    required this.pathwayId,
    required this.assignmentId,
  });

  bool _isLoading = true;
  String? _errorMessage;

  AssignmentModel? _assignment;
  AssignmentProgressModel? _progress;
  int _activeTaskIndex = 0;

  // Per-cell terminal input & UI state keyed by taskId
  final Map<String, String> _cellInputs = {};
  String? _runningTaskId;
  final Map<String, int> _hiddenOutputsBefore = {};

  // Editor & script buffers keyed by filePath
  final Map<String, String> _editorBuffers = {};
  final Map<String, AssignmentCellFeedback?> _editorFeedback = {};
  String? _savingTaskId;
  String _vimCmdInput = '';

  // Linux Assignment 04 networking quiz
  final Map<String, int> _netAnswers = {};
  AssignmentCellFeedback? _netFeedback;
  bool _submittingNet = false;

  // Git Assignment 06/07 Pull Request
  String _prSource = '';
  String _prTarget = 'main';
  String _prTitle = '';
  String _prDescription = '';
  AssignmentCellFeedback? _prFeedback;
  bool _submittingPr = false;

  // Git Assignment 07 CI/CD decisions
  final Map<String, int> _decisions = {};
  AssignmentCellFeedback? _decisionFeedback;
  bool _submittingDecisions = false;

  // Docker knowledge selection & confirm state keyed by taskId
  final Map<String, int> _knowledgeSelections = {};
  final Map<String, AssignmentCellFeedback?> _knowledgeFeedback = {};
  String? _submittingKnowledgeTaskId;

  final Map<String, bool> _confirmChecks = {};
  final Map<String, AssignmentCellFeedback?> _confirmFeedback = {};
  String? _submittingConfirmTaskId;

  // Hints & on-demand solution reveal keyed by taskId
  final Map<String, int> _hintsShown = {};
  final Map<String, List<String>> _revealedCommands = {};
  final Map<String, Map<String, dynamic>?> _revealedPr = {};
  final Map<String, int?> _revealedCorrectOption = {};
  String? _loadingSolutionTaskId;

  bool _isResetting = false;
  int _resetVersion = 0;

  // Getters
  bool get isLoading => _isLoading;
  String? get errorMessage => _errorMessage;
  AssignmentModel? get assignment => _assignment;
  AssignmentProgressModel? get progress => _progress;
  int get activeTaskIndex => _activeTaskIndex;

  AssignmentTaskModel? get activeTask {
    final tasks = _assignment?.tasks ?? const [];
    if (tasks.isEmpty) return null;
    final idx = _activeTaskIndex.clamp(0, tasks.length - 1);
    return tasks[idx];
  }

  String get pathwayLabel {
    switch (pathwayId.toLowerCase()) {
      case 'linux':
        return 'Linux';
      case 'docker':
        return 'Docker';
      case 'kubernetes':
        return 'Kubernetes';
      case 'cicd':
        return 'CI/CD';
      case 'aws':
        return 'AWS';
      case 'terraform':
        return 'Terraform';
      case 'git':
      default:
        return 'Git';
    }
  }

  String get cwdDisplay {
    final cwd = _progress?.repoState['cwd']?.toString();
    if (cwd != null && cwd.isNotEmpty) return cwd;
    switch (pathwayId.toLowerCase()) {
      case 'linux':
        return '/home/student';
      case 'docker':
        return '~';
      case 'kubernetes':
        return 'novacart';
      case 'cicd':
        return 'shopsphere';
      case 'aws':
        return 'cloudnova';
      case 'terraform':
        return 'nexora';
      case 'git':
      default:
        return 'taskflow';
    }
  }

  String get promptPrefix {
    switch (pathwayId.toLowerCase()) {
      case 'linux':
        return 'student@cloudnova:$cwdDisplay\$';
      case 'docker':
      case 'kubernetes':
      case 'cicd':
      case 'aws':
      case 'terraform':
      case 'git':
      default:
        return '$cwdDisplay \$';
    }
  }

  String get terminalTitle =>
      '$pathwayLabel Terminal — ${_assignment?.shortTitle ?? ''}';

  String get environmentNote {
    switch (pathwayId.toLowerCase()) {
      case 'linux':
        return 'Current directory: $cwdDisplay. All cells share the same isolated virtual Linux environment.';
      case 'docker':
        return 'Current directory: $cwdDisplay. All cells share the same isolated virtual Docker environment.';
      case 'kubernetes':
        return 'Working directory: $cwdDisplay. All cells share the same virtual Kubernetes cluster.';
      case 'cicd':
        return 'Working directory: $cwdDisplay. All cells share the same virtual ShopSphere CI/CD environment.';
      case 'aws':
        return 'Working directory: $cwdDisplay. All cells share the same virtual CloudNova AWS environment.';
      case 'terraform':
        return 'Working directory: $cwdDisplay. All cells share the same virtual Nexora Terraform environment.';
      case 'git':
      default:
        return 'Working directory: $cwdDisplay. All cells share the same virtual Git repository.';
    }
  }

  int get totalTasks => _assignment?.tasks.length ?? 0;
  Set<String> get completedTaskIds => _progress?.completedTaskSet ?? const {};
  int get completedCount => completedTaskIds.length;
  bool get isAssignmentCompleted => _progress?.isCompleted ?? false;
  String get assignmentStatus => _progress?.status ?? 'not_started';

  String? get runningTaskId => _runningTaskId;
  String? get savingTaskId => _savingTaskId;
  String get vimCmdInput => _vimCmdInput;
  AssignmentCellFeedback? get netFeedback => _netFeedback;
  bool get submittingNet => _submittingNet;
  String get prSource => _prSource;
  String get prTarget => _prTarget;
  String get prTitle => _prTitle;
  String get prDescription => _prDescription;
  AssignmentCellFeedback? get prFeedback => _prFeedback;
  bool get submittingPr => _submittingPr;
  AssignmentCellFeedback? get decisionFeedback => _decisionFeedback;
  bool get submittingDecisions => _submittingDecisions;
  String? get submittingKnowledgeTaskId => _submittingKnowledgeTaskId;
  String? get submittingConfirmTaskId => _submittingConfirmTaskId;
  String? get loadingSolutionTaskId => _loadingSolutionTaskId;
  bool get isResetting => _isResetting;
  int get resetVersion => _resetVersion;

  String cellInputFor(String taskId) => _cellInputs[taskId] ?? '';
  String editorBufferFor(String filePath) => _editorBuffers[filePath] ?? '';
  AssignmentCellFeedback? editorFeedbackFor(String taskId) =>
      _editorFeedback[taskId];
  int? netAnswerFor(String questionId) => _netAnswers[questionId];
  int? decisionFor(String decisionId) => _decisions[decisionId];
  int? knowledgeSelectionFor(String taskId) => _knowledgeSelections[taskId];
  AssignmentCellFeedback? knowledgeFeedbackFor(String taskId) =>
      _knowledgeFeedback[taskId];
  bool confirmCheckFor(String taskId) => _confirmChecks[taskId] ?? false;
  AssignmentCellFeedback? confirmFeedbackFor(String taskId) =>
      _confirmFeedback[taskId];
  int hintsShownFor(String taskId) => _hintsShown[taskId] ?? 0;
  List<String>? revealedCommandsFor(String taskId) => _revealedCommands[taskId];
  Map<String, dynamic>? revealedPrFor(String taskId) => _revealedPr[taskId];
  int? revealedCorrectOptionFor(String taskId) =>
      _revealedCorrectOption[taskId];
  bool hasRevealedSolution(String taskId) =>
      _revealedCommands.containsKey(taskId) ||
      _revealedPr.containsKey(taskId) ||
      _revealedCorrectOption.containsKey(taskId);

  List<TerminalHistoryEntry> visibleOutputsFor(String taskId) {
    final all = _progress?.historyForTask(taskId) ?? const [];
    final hideBefore = _hiddenOutputsBefore[taskId] ?? 0;
    if (hideBefore <= 0) return all;
    if (hideBefore >= all.length) return const [];
    return all.sublist(hideBefore);
  }

  String cellStatusFor(AssignmentTaskModel task) {
    if (completedTaskIds.contains(task.id)) return 'Completed';
    final taskEntries = _progress?.historyForTask(task.id) ?? const [];
    if (_runningTaskId == task.id ||
        taskEntries.isNotEmpty ||
        _editorFeedback[task.id] != null ||
        _knowledgeFeedback[task.id] != null ||
        _confirmFeedback[task.id] != null ||
        (task.type == 'networking_quiz' && _netFeedback != null) ||
        (task.type == 'pull_request' && _prFeedback != null) ||
        (task.type == 'cicd_decisions' && _decisionFeedback != null)) {
      return 'In Progress';
    }
    return 'Not Started';
  }

  int get recommendedResumeIndex {
    final tasks = _assignment?.tasks ?? const [];
    if (tasks.isEmpty) return 0;
    final currentId = _progress?.currentTaskId;
    if (currentId != null) {
      final idx = tasks.indexWhere((t) => t.id == currentId);
      if (idx >= 0) return idx;
    }
    final firstIncomplete = tasks.indexWhere(
      (t) => !completedTaskIds.contains(t.id),
    );
    return firstIncomplete >= 0 ? firstIncomplete : 0;
  }

  Future<void> loadAssignment() async {
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();

    try {
      final raw = await apiClient.getAssignment(
        pathwayId: pathwayId,
        assignmentId: assignmentId,
      );
      final parsed = AssignmentDetailResponse.fromJson(raw);
      _assignment = parsed.assignment;
      _progress = parsed.progress;

      final currentIdx = parsed.assignment.tasks.indexWhere(
        (t) => t.id == parsed.progress.currentTaskId,
      );
      _activeTaskIndex = currentIdx >= 0 ? currentIdx : 0;
      _hydrateFromServer(parsed.assignment, parsed.progress);
    } on ApiException catch (e) {
      _errorMessage = e.message;
    } catch (e) {
      _errorMessage = 'Failed to load assignment: $e';
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  void _hydrateFromServer(
    AssignmentModel? asgn,
    AssignmentProgressModel? prog,
  ) {
    final state = prog?.repoState ?? const <String, dynamic>{};
    final normPathway = pathwayId.toLowerCase();

    if (normPathway == 'linux') {
      if (asgn?.id == 'linux-assignment-05') {
        final files = state['files'];
        if (files is Map && files['app.conf'] != null) {
          _editorBuffers.putIfAbsent(
            'app.conf',
            () => files['app.conf'].toString(),
          );
          if ((_editorBuffers['app.conf'] ?? '').isEmpty) {
            _editorBuffers['app.conf'] = files['app.conf'].toString();
          }
        }
      } else if (asgn?.id == 'linux-assignment-06') {
        final scripts = state['scripts'];
        if (scripts is Map) {
          for (final entry in scripts.entries) {
            final key = entry.key.toString();
            final val = entry.value;
            final content = val is Map ? (val['content'] ?? '').toString() : '';
            _editorBuffers.putIfAbsent(key, () => content);
          }
        }
      } else if (asgn?.id == 'linux-assignment-04') {
        final answers = state['networkingAnswers'];
        if (answers is Map) {
          for (final entry in answers.entries) {
            final idx = int.tryParse(entry.value.toString());
            if (idx != null) _netAnswers[entry.key.toString()] = idx;
          }
        }
      }
    } else if (normPathway == 'git') {
      if (asgn?.id == 'git-assignment-04') {
        final resolved = state['resolvedFiles'];
        final conflict = state['conflictFiles'];
        String? content;
        if (resolved is Map && resolved['server/routes/auth.js'] != null) {
          content = resolved['server/routes/auth.js'].toString();
        } else if (conflict is Map &&
            conflict['server/routes/auth.js'] != null) {
          content = conflict['server/routes/auth.js'].toString();
        }
        content ??= '<<<<<<< HEAD\nreturn res.status(401).json({\n  message: "Invalid credentials"\n});\n=======\nreturn res.status(400).json({\n  message: "Check your login details"\n});\n>>>>>>> feature/google-login';
        _editorBuffers['server/routes/auth.js'] = content;
      } else if (asgn?.id == 'git-assignment-06') {
        _editorBuffers['README.md'] =
            state['readmeContent']?.toString() ?? '# TaskFlow\n';
        _editorBuffers['.gitignore'] =
            state['gitignoreContent']?.toString() ?? '';
        _hydratePullRequest(state['pullRequest']);
      } else if (asgn?.id == 'git-assignment-07') {
        _hydratePullRequest(state['pullRequest']);
        final decs = state['cicdDecisions'];
        if (decs is Map) {
          for (final entry in decs.entries) {
            final idx = int.tryParse(entry.value.toString());
            if (idx != null) _decisions[entry.key.toString()] = idx;
          }
        }
      }
    } else if (normPathway == 'docker' || normPathway == 'terraform') {
      final files = state['files'];
      if (files is Map) {
        for (final entry in files.entries) {
          final key = entry.key.toString();
          _editorBuffers.putIfAbsent(key, () => entry.value?.toString() ?? '');
        }
      }
    }
  }

  void _hydratePullRequest(dynamic pr) {
    if (pr is Map) {
      _prSource = pr['sourceBranch']?.toString() ?? '';
      final tgt = pr['targetBranch']?.toString();
      _prTarget = (tgt != null && tgt.isNotEmpty) ? tgt : 'main';
      _prTitle = pr['title']?.toString() ?? '';
      _prDescription = pr['description']?.toString() ?? '';
    }
  }

  void setActiveTaskIndex(int index) {
    if (totalTasks == 0) return;
    final clamped = index.clamp(0, totalTasks - 1);
    if (_activeTaskIndex != clamped) {
      _activeTaskIndex = clamped;
      notifyListeners();
    }
  }

  void setActiveTaskById(String taskId) {
    final tasks = _assignment?.tasks ?? const [];
    final idx = tasks.indexWhere((t) => t.id == taskId);
    if (idx >= 0) {
      setActiveTaskIndex(idx);
    }
  }

  void setCellInput(String taskId, String value) {
    _cellInputs[taskId] = value;
  }

  void setEditorBuffer(String filePath, String value) {
    _editorBuffers[filePath] = value;
  }

  void setVimCmdInput(String value) {
    _vimCmdInput = value;
  }

  void setNetAnswer(String questionId, int optionIndex) {
    _netAnswers[questionId] = optionIndex;
    notifyListeners();
  }

  void setPrSource(String val) => _prSource = val;
  void setPrTarget(String val) => _prTarget = val;
  void setPrTitle(String val) => _prTitle = val;
  void setPrDescription(String val) => _prDescription = val;

  void setDecision(String decisionId, int optionIndex) {
    _decisions[decisionId] = optionIndex;
    notifyListeners();
  }

  void setKnowledgeSelection(String taskId, int optionIndex) {
    _knowledgeSelections[taskId] = optionIndex;
    notifyListeners();
  }

  void setConfirmCheck(String taskId, bool checked) {
    _confirmChecks[taskId] = checked;
    notifyListeners();
  }

  void clearCellOutput(String taskId) {
    final totalForTask = _progress?.historyForTask(taskId).length ?? 0;
    _hiddenOutputsBefore[taskId] = totalForTask;
    notifyListeners();
  }

  void showNextHint(String taskId, int maxHints) {
    final current = _hintsShown[taskId] ?? 0;
    if (current < maxHints) {
      _hintsShown[taskId] = current + 1;
      notifyListeners();
    }
  }

  Future<void> runTerminalCommand(String taskId, [String? explicitCmd]) async {
    final cmd = (explicitCmd ?? _cellInputs[taskId] ?? '').trim();
    if (cmd.isEmpty || _runningTaskId != null) return;

    _runningTaskId = taskId;
    _errorMessage = null;
    notifyListeners();

    try {
      final res = await apiClient.runAssignmentCommand(
        pathwayId: pathwayId,
        assignmentId: assignmentId,
        command: cmd,
        taskId: taskId,
      );
      if (res['progress'] is Map) {
        _progress = AssignmentProgressModel.fromJson(
          Map<String, dynamic>.from(res['progress'] as Map),
        );
        _hydrateFromServer(_assignment, _progress);
      }
      _cellInputs[taskId] = '';
    } on ApiException catch (e) {
      _errorMessage = e.message;
    } catch (e) {
      _errorMessage = 'Failed to execute command: $e';
    } finally {
      _runningTaskId = null;
      notifyListeners();
    }
  }

  Future<void> submitEditor(AssignmentTaskModel task) async {
    if (_savingTaskId != null) return;
    final targetFile = task.targetFile;
    if (targetFile == null || targetFile.isEmpty) return;

    if (pathwayId.toLowerCase() == 'linux' &&
        task.editorMode == 'vim' &&
        _vimCmdInput.trim() != ':wq' &&
        _vimCmdInput.trim() != ':x') {
      _editorFeedback[task.id] = const AssignmentCellFeedback(
        ok: false,
        message: 'Type :wq in the Vim command bar to write and quit.',
      );
      notifyListeners();
      return;
    }

    _savingTaskId = task.id;
    _editorFeedback[task.id] = null;
    notifyListeners();

    try {
      final res = await apiClient.submitAssignmentEditor(
        pathwayId: pathwayId,
        assignmentId: assignmentId,
        filePath: targetFile,
        content: _editorBuffers[targetFile] ?? '',
        editorMode: task.editorMode,
        secondaryFile: task.secondaryFile,
        secondaryContent: task.secondaryFile != null
            ? (_editorBuffers[task.secondaryFile!] ?? '')
            : null,
      );
      if (res['progress'] is Map) {
        _progress = AssignmentProgressModel.fromJson(
          Map<String, dynamic>.from(res['progress'] as Map),
        );
        _hydrateFromServer(_assignment, _progress);
      }
      _editorFeedback[task.id] = AssignmentCellFeedback(
        ok: true,
        message: (res['message'] ?? 'File validated and saved.').toString(),
      );
      if (task.editorMode == 'vim') {
        _vimCmdInput = '';
      }
    } on ApiException catch (e) {
      _editorFeedback[task.id] = AssignmentCellFeedback(
        ok: false,
        message: e.message,
      );
    } catch (e) {
      _editorFeedback[task.id] = AssignmentCellFeedback(
        ok: false,
        message: 'Validation failed: $e',
      );
    } finally {
      _savingTaskId = null;
      notifyListeners();
    }
  }

  Future<void> submitScript(AssignmentTaskModel task) async {
    if (_savingTaskId != null) return;
    final targetFile = task.targetFile;
    if (targetFile == null || targetFile.isEmpty) return;

    _savingTaskId = task.id;
    _editorFeedback[task.id] = null;
    notifyListeners();

    try {
      final res = await apiClient.submitLinuxScript(
        assignmentId: assignmentId,
        filePath: targetFile,
        content: _editorBuffers[targetFile] ?? '',
      );
      if (res['progress'] is Map) {
        _progress = AssignmentProgressModel.fromJson(
          Map<String, dynamic>.from(res['progress'] as Map),
        );
        _hydrateFromServer(_assignment, _progress);
      }
      _editorFeedback[task.id] = AssignmentCellFeedback(
        ok: true,
        message: (res['message'] ?? 'Script validated.').toString(),
        output: res['output']?.toString(),
      );
    } on ApiException catch (e) {
      _editorFeedback[task.id] = AssignmentCellFeedback(
        ok: false,
        message: e.message,
      );
    } catch (e) {
      _editorFeedback[task.id] = AssignmentCellFeedback(
        ok: false,
        message: 'Script validation failed: $e',
      );
    } finally {
      _savingTaskId = null;
      notifyListeners();
    }
  }

  Future<void> submitNetworkingQuiz() async {
    if (_submittingNet) return;
    _submittingNet = true;
    _netFeedback = null;
    notifyListeners();

    try {
      final res = await apiClient.submitLinuxNetworking(
        assignmentId: assignmentId,
        answers: _netAnswers,
      );
      if (res['progress'] is Map) {
        _progress = AssignmentProgressModel.fromJson(
          Map<String, dynamic>.from(res['progress'] as Map),
        );
        _hydrateFromServer(_assignment, _progress);
      }
      _netFeedback = AssignmentCellFeedback(
        ok: true,
        message: (res['message'] ?? 'All networking checks passed.').toString(),
      );
    } on ApiException catch (e) {
      _netFeedback = AssignmentCellFeedback(ok: false, message: e.message);
    } catch (e) {
      _netFeedback = const AssignmentCellFeedback(
        ok: false,
        message: 'Please review your answers and try again.',
      );
    } finally {
      _submittingNet = false;
      notifyListeners();
    }
  }

  Future<void> submitPullRequest() async {
    if (_submittingPr) return;
    _submittingPr = true;
    _prFeedback = null;
    notifyListeners();

    try {
      final res = await apiClient.submitGitPullRequest(
        assignmentId: assignmentId,
        sourceBranch: _prSource.trim(),
        targetBranch: _prTarget.trim(),
        title: _prTitle.trim(),
        description: _prDescription.trim(),
      );
      if (res['progress'] is Map) {
        _progress = AssignmentProgressModel.fromJson(
          Map<String, dynamic>.from(res['progress'] as Map),
        );
        _hydrateFromServer(_assignment, _progress);
      }
      _prFeedback = AssignmentCellFeedback(
        ok: true,
        message: (res['message'] ?? 'Pull Request created and validated.')
            .toString(),
      );
    } on ApiException catch (e) {
      _prFeedback = AssignmentCellFeedback(ok: false, message: e.message);
    } catch (e) {
      _prFeedback = const AssignmentCellFeedback(
        ok: false,
        message: 'Pull request validation failed.',
      );
    } finally {
      _submittingPr = false;
      notifyListeners();
    }
  }

  Future<void> submitCicdDecisions() async {
    if (_submittingDecisions) return;
    _submittingDecisions = true;
    _decisionFeedback = null;
    notifyListeners();

    try {
      final res = await apiClient.submitGitCicdDecisions(
        assignmentId: assignmentId,
        decisions: _decisions,
      );
      if (res['progress'] is Map) {
        _progress = AssignmentProgressModel.fromJson(
          Map<String, dynamic>.from(res['progress'] as Map),
        );
        _hydrateFromServer(_assignment, _progress);
      }
      _decisionFeedback = AssignmentCellFeedback(
        ok: true,
        message: (res['message'] ?? 'All CI/CD workflow decisions validated.')
            .toString(),
      );
    } on ApiException catch (e) {
      _decisionFeedback = AssignmentCellFeedback(ok: false, message: e.message);
    } catch (e) {
      _decisionFeedback = const AssignmentCellFeedback(
        ok: false,
        message: 'Review your selections and try again.',
      );
    } finally {
      _submittingDecisions = false;
      notifyListeners();
    }
  }

  Future<void> submitKnowledge(String taskId) async {
    if (_submittingKnowledgeTaskId != null) return;
    final selected = _knowledgeSelections[taskId];
    if (selected == null) {
      _knowledgeFeedback[taskId] = const AssignmentCellFeedback(
        ok: false,
        message: 'Please select an option before submitting.',
      );
      notifyListeners();
      return;
    }

    _submittingKnowledgeTaskId = taskId;
    _knowledgeFeedback[taskId] = null;
    notifyListeners();

    try {
      final res = pathwayId == 'docker'
          ? await apiClient.submitDockerKnowledge(
              assignmentId: assignmentId,
              taskId: taskId,
              selectedOption: selected,
            )
          : await apiClient.submitAssignmentKnowledge(
              pathwayId: pathwayId,
              assignmentId: assignmentId,
              taskId: taskId,
              selectedOption: selected,
            );
      if (res['progress'] is Map) {
        _progress = AssignmentProgressModel.fromJson(
          Map<String, dynamic>.from(res['progress'] as Map),
        );
        _hydrateFromServer(_assignment, _progress);
      }
      _knowledgeFeedback[taskId] = AssignmentCellFeedback(
        ok: true,
        message: (res['message'] ?? 'Answer validated and task completed.')
            .toString(),
      );
    } on ApiException catch (e) {
      _knowledgeFeedback[taskId] = AssignmentCellFeedback(
        ok: false,
        message: e.message,
      );
    } catch (e) {
      _knowledgeFeedback[taskId] = const AssignmentCellFeedback(
        ok: false,
        message: 'Incorrect answer. Please try again.',
      );
    } finally {
      _submittingKnowledgeTaskId = null;
      notifyListeners();
    }
  }

  Future<void> submitConfirm(String taskId) async {
    if (_submittingConfirmTaskId != null) return;
    _submittingConfirmTaskId = taskId;
    _confirmFeedback[taskId] = null;
    notifyListeners();

    try {
      final res = await apiClient.submitDockerConfirm(
        assignmentId: assignmentId,
        taskId: taskId,
        confirmed: _confirmChecks[taskId] ?? false,
      );
      if (res['progress'] is Map) {
        _progress = AssignmentProgressModel.fromJson(
          Map<String, dynamic>.from(res['progress'] as Map),
        );
        _hydrateFromServer(_assignment, _progress);
      }
      _confirmFeedback[taskId] = AssignmentCellFeedback(
        ok: true,
        message: (res['message'] ?? 'Confirmation recorded.').toString(),
      );
    } on ApiException catch (e) {
      _confirmFeedback[taskId] = AssignmentCellFeedback(
        ok: false,
        message: e.message,
      );
    } catch (e) {
      _confirmFeedback[taskId] = const AssignmentCellFeedback(
        ok: false,
        message: 'Please confirm to continue.',
      );
    } finally {
      _submittingConfirmTaskId = null;
      notifyListeners();
    }
  }

  Future<void> revealSolution(String taskId) async {
    if (_loadingSolutionTaskId != null) return;
    _loadingSolutionTaskId = taskId;
    notifyListeners();

    try {
      final res = await apiClient.revealAssignmentSolution(
        pathwayId: pathwayId,
        assignmentId: assignmentId,
        taskId: taskId,
      );
      if (res['commands'] is List) {
        _revealedCommands[taskId] = (res['commands'] as List)
            .map((e) => e.toString())
            .toList();
      }
      if (res['expectedPR'] is Map) {
        _revealedPr[taskId] = Map<String, dynamic>.from(
          res['expectedPR'] as Map,
        );
      }
      if (res['correctOption'] is int) {
        _revealedCorrectOption[taskId] = res['correctOption'] as int;
      }
    } catch (_) {
      // Ignore transient solution fetch errors silently
    } finally {
      _loadingSolutionTaskId = null;
      notifyListeners();
    }
  }

  Future<bool> resetAssignment() async {
    if (_isResetting) return false;
    _isResetting = true;
    notifyListeners();

    try {
      final res = await apiClient.resetAssignment(
        pathwayId: pathwayId,
        assignmentId: assignmentId,
      );
      _cellInputs.clear();
      _hiddenOutputsBefore.clear();
      _editorBuffers.clear();
      _editorFeedback.clear();
      _vimCmdInput = '';
      _netAnswers.clear();
      _netFeedback = null;
      _prSource = '';
      _prTarget = 'main';
      _prTitle = '';
      _prDescription = '';
      _prFeedback = null;
      _decisions.clear();
      _decisionFeedback = null;
      _knowledgeSelections.clear();
      _knowledgeFeedback.clear();
      _confirmChecks.clear();
      _confirmFeedback.clear();
      _hintsShown.clear();
      _revealedCommands.clear();
      _revealedPr.clear();
      _revealedCorrectOption.clear();

      if (res['progress'] is Map) {
        _progress = AssignmentProgressModel.fromJson(
          Map<String, dynamic>.from(res['progress'] as Map),
        );
      }
      _activeTaskIndex = 0;
      _resetVersion++;
      _hydrateFromServer(_assignment, _progress);
      return true;
    } on ApiException catch (e) {
      _errorMessage = e.message;
      return false;
    } catch (e) {
      _errorMessage = 'Failed to reset assignment: $e';
      return false;
    } finally {
      _isResetting = false;
      notifyListeners();
    }
  }
}
