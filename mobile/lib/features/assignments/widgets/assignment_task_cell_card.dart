import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../models/assignment_model.dart';
import '../controllers/assignment_session_controller.dart';
import 'inline_formatted_text.dart';

/// Interactive single-task execution cell rendered below the task description
/// on mobile, supporting terminal commands, code editors, bash scripts,
/// networking quizzes, GitHub PR forms, CI/CD decisions, knowledge checks,
/// and external confirmations.
class AssignmentTaskCellCard extends StatefulWidget {
  final AssignmentSessionController controller;
  final AssignmentTaskModel task;

  const AssignmentTaskCellCard({
    super.key,
    required this.controller,
    required this.task,
  });

  @override
  State<AssignmentTaskCellCard> createState() => _AssignmentTaskCellCardState();
}

class _AssignmentTaskCellCardState extends State<AssignmentTaskCellCard> {
  late TextEditingController _commandController;
  late TextEditingController _primaryEditorController;
  late TextEditingController _secondaryEditorController;
  late TextEditingController _vimController;
  late TextEditingController _prSourceController;
  late TextEditingController _prTargetController;
  late TextEditingController _prTitleController;
  late TextEditingController _prDescController;
  late int _lastResetVersion;

  @override
  void initState() {
    super.initState();
    _lastResetVersion = widget.controller.resetVersion;
    _initTextControllers();
  }

  void _initTextControllers() {
    final c = widget.controller;
    final t = widget.task;
    _commandController = TextEditingController(text: c.cellInputFor(t.id));
    _primaryEditorController = TextEditingController(
      text: t.targetFile != null ? c.editorBufferFor(t.targetFile!) : '',
    );
    _secondaryEditorController = TextEditingController(
      text: t.secondaryFile != null ? c.editorBufferFor(t.secondaryFile!) : '',
    );
    _vimController = TextEditingController(text: c.vimCmdInput);
    _prSourceController = TextEditingController(text: c.prSource);
    _prTargetController = TextEditingController(text: c.prTarget);
    _prTitleController = TextEditingController(text: c.prTitle);
    _prDescController = TextEditingController(text: c.prDescription);
  }

  @override
  void didUpdateWidget(covariant AssignmentTaskCellCard oldWidget) {
    super.didUpdateWidget(oldWidget);
    final c = widget.controller;
    final t = widget.task;
    if (oldWidget.task.id != t.id || _lastResetVersion != c.resetVersion) {
      _lastResetVersion = c.resetVersion;
      _syncController(_commandController, c.cellInputFor(t.id));
      _syncController(
        _primaryEditorController,
        t.targetFile != null ? c.editorBufferFor(t.targetFile!) : '',
      );
      _syncController(
        _secondaryEditorController,
        t.secondaryFile != null ? c.editorBufferFor(t.secondaryFile!) : '',
      );
      _syncController(_vimController, c.vimCmdInput);
      _syncController(_prSourceController, c.prSource);
      _syncController(_prTargetController, c.prTarget);
      _syncController(_prTitleController, c.prTitle);
      _syncController(_prDescController, c.prDescription);
    } else {
      // Sync cleared terminal command input after execution or reset
      final expectedCmd = c.cellInputFor(t.id);
      if (expectedCmd.isEmpty &&
          _commandController.text.isNotEmpty &&
          c.runningTaskId == null) {
        _syncController(_commandController, '');
      }
      if (t.targetFile != null) {
        final expectedBuf = c.editorBufferFor(t.targetFile!);
        if (expectedBuf != _primaryEditorController.text &&
            c.savingTaskId == null &&
            expectedBuf.isNotEmpty) {
          // Only update from server hydration if user cleared/reset
          if (_primaryEditorController.text.isEmpty) {
            _syncController(_primaryEditorController, expectedBuf);
          }
        }
      }
      if (t.secondaryFile != null) {
        final expectedSecondaryBuf = c.editorBufferFor(t.secondaryFile!);
        if (expectedSecondaryBuf != _secondaryEditorController.text &&
            c.savingTaskId == null &&
            expectedSecondaryBuf.isNotEmpty) {
          if (_secondaryEditorController.text.isEmpty) {
            _syncController(_secondaryEditorController, expectedSecondaryBuf);
          }
        }
      }
      if (c.vimCmdInput.isEmpty && _vimController.text.isNotEmpty) {
        _syncController(_vimController, '');
      }
    }
  }

  void _syncController(TextEditingController ctrl, String value) {
    ctrl.value = TextEditingValue(
      text: value,
      selection: TextSelection.collapsed(offset: value.length),
    );
  }

  @override
  void dispose() {
    _commandController.dispose();
    _primaryEditorController.dispose();
    _secondaryEditorController.dispose();
    _vimController.dispose();
    _prSourceController.dispose();
    _prTargetController.dispose();
    _prTitleController.dispose();
    _prDescController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = widget.controller;
    final task = widget.task;
    final cellStatus = c.cellStatusFor(task);
    final isCompleted = c.completedTaskIds.contains(task.id);

    final Color borderAccent = isCompleted
        ? const Color(0xFF22C55E)
        : const Color(0xFFC2808E);

    return Container(
      decoration: BoxDecoration(
        color: const Color(0xFF14111A),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: const Color(0xFF2D2638), width: 1.2),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF14111A).withValues(alpha: 0.22),
            blurRadius: 16,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Dark Terminal Window Top Bar
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: const BoxDecoration(
              color: Color(0xFF1E1929),
              borderRadius: BorderRadius.vertical(top: Radius.circular(13)),
              border: Border(
                bottom: BorderSide(color: Color(0xFF322A40), width: 1),
              ),
            ),
            child: Row(
              children: [
                _dot(const Color(0xFFEF4444)),
                const SizedBox(width: 5),
                _dot(const Color(0xFFF59E0B)),
                const SizedBox(width: 5),
                _dot(const Color(0xFF22C55E)),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    c.terminalTitle,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontFamily: 'monospace',
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: Color(0xFFF8FAFC),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Flexible(
                  flex: 0,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 7,
                      vertical: 3,
                    ),
                    decoration: BoxDecoration(
                      color: const Color(0xFF86EFAC).withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(5),
                      border: Border.all(
                        color: const Color(0xFF86EFAC).withValues(alpha: 0.28),
                      ),
                    ),
                    child: Text(
                      c.cwdDisplay,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontFamily: 'monospace',
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                        color: Color(0xFF86EFAC),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),

          // Inner Cell Body
          Container(
            margin: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: const Color(0xFF1B1724),
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: const Color(0xFF302840)),
            ),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(9),
              child: IntrinsicHeight(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Container(width: 4, color: borderAccent),
                    Expanded(
                      child: Padding(
                        padding: const EdgeInsets.all(12),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            // Cell Header (Cell Number + Execution Status)
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Flexible(
                                  child: Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 8,
                                      vertical: 4,
                                    ),
                                    decoration: BoxDecoration(
                                      color: const Color(0xFF3B1F24),
                                      borderRadius: BorderRadius.circular(5),
                                    ),
                                    child: Text(
                                      'Cell ${task.cellNumber}',
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        fontFamily: 'monospace',
                                        fontSize: 11.5,
                                        fontWeight: FontWeight.w700,
                                        color: Color(0xFFF3D6DC),
                                      ),
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 6),
                                Flexible(
                                  child: _buildCellStatusBadge(cellStatus),
                                ),
                              ],
                            ),

                            const SizedBox(height: 12),

                            // Task Type Body
                            _buildTaskTypeBody(context, c, task, isCompleted),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _dot(Color color) {
    return Container(
      width: 9,
      height: 9,
      decoration: BoxDecoration(color: color, shape: BoxShape.circle),
    );
  }

  Widget _buildCellStatusBadge(String status) {
    late Color bg;
    late Color text;
    Color? border;

    if (status == 'Completed') {
      bg = const Color(0xFF052E16);
      text = const Color(0xFF86EFAC);
      border = const Color(0xFF166534);
    } else if (status == 'In Progress') {
      bg = const Color(0xFF422006);
      text = const Color(0xFFFCD34D);
      border = const Color(0xFF92400E);
    } else {
      bg = const Color(0xFF2B2438);
      text = const Color(0xFFCBD5E1);
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
        border: border != null ? Border.all(color: border) : null,
      ),
      child: Text(
        status,
        style: TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.w700,
          color: text,
        ),
      ),
    );
  }

  Widget _buildTaskTypeBody(
    BuildContext context,
    AssignmentSessionController c,
    AssignmentTaskModel task,
    bool isCompleted,
  ) {
    switch (task.type) {
      case 'terminal':
        return _buildTerminalCell(c, task, isCompleted);
      case 'editor':
        return _buildEditorCell(c, task, isCompleted);
      case 'script':
        return _buildScriptCell(c, task, isCompleted);
      case 'networking_quiz':
        return _buildNetworkingQuizCell(c, task, isCompleted);
      case 'pull_request':
        return _buildPullRequestCell(c, task, isCompleted);
      case 'cicd_decisions':
        return _buildCicdDecisionsCell(c, task, isCompleted);
      case 'knowledge':
        return _buildKnowledgeCell(c, task, isCompleted);
      case 'confirm':
        return _buildConfirmCell(context, c, task, isCompleted);
      default:
        return _buildTerminalCell(c, task, isCompleted);
    }
  }

  // ---------------------------------------------------------------------------
  // 1. TERMINAL CELL
  // ---------------------------------------------------------------------------
  Widget _buildTerminalCell(
    AssignmentSessionController c,
    AssignmentTaskModel task,
    bool isCompleted,
  ) {
    final isRunning = c.runningTaskId == task.id;
    final visibleOutputs = c.visibleOutputsFor(task.id);
    final placeholder = switch (c.pathwayId.toLowerCase()) {
      'linux' => 'Type your Linux command...',
      'git' => 'Type your Git command...',
      'terraform' => 'Enter Terraform or AWS CLI command...',
      _ => 'Enter command here...',
    };

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Prompt Line
        Text(
          c.promptPrefix,
          style: const TextStyle(
            fontFamily: 'monospace',
            fontSize: 12,
            fontWeight: FontWeight.w700,
            color: Color(0xFF86EFAC),
          ),
        ),
        const SizedBox(height: 6),

        // Command Input + Execute Button Row
        Row(
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            Expanded(
              child: TextField(
                key: Key('terminal_input_${task.id}'),
                controller: _commandController,
                enabled: !isRunning,
                autocorrect: false,
                enableSuggestions: false,
                textInputAction: TextInputAction.send,
                style: const TextStyle(
                  fontFamily: 'monospace',
                  fontSize: 13.5,
                  color: Color(0xFFF8FAFC),
                ),
                decoration: InputDecoration(
                  hintText: placeholder,
                  hintStyle: const TextStyle(
                    fontFamily: 'monospace',
                    fontSize: 12.5,
                    color: Color(0xFF64748B),
                  ),
                  filled: true,
                  fillColor: const Color(0xFF100D16),
                  isDense: true,
                  contentPadding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 12,
                  ),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(8),
                    borderSide: const BorderSide(color: Color(0xFF39304A)),
                  ),
                  enabledBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(8),
                    borderSide: const BorderSide(color: Color(0xFF39304A)),
                  ),
                  focusedBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(8),
                    borderSide: const BorderSide(
                      color: Color(0xFFC2808E),
                      width: 1.5,
                    ),
                  ),
                ),
                onChanged: (val) {
                  c.setCellInput(task.id, val);
                  setState(() {});
                },
                onSubmitted: (val) {
                  if (val.trim().isNotEmpty && !isRunning) {
                    c.runTerminalCommand(task.id, val);
                  }
                },
              ),
            ),
            const SizedBox(width: 8),
            SizedBox(
              height: 44,
              child: ElevatedButton(
                key: Key('execute_btn_${task.id}'),
                onPressed: isRunning || _commandController.text.trim().isEmpty
                    ? null
                    : () => c.runTerminalCommand(
                        task.id,
                        _commandController.text,
                      ),
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF82535D),
                  foregroundColor: Colors.white,
                  disabledBackgroundColor: const Color(0xFF2D253B),
                  disabledForegroundColor: const Color(0xFF7A7289),
                  padding: const EdgeInsets.symmetric(horizontal: 14),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(8),
                  ),
                ),
                child: Text(
                  isRunning ? 'Running...' : 'Execute',
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ),
          ],
        ),

        const SizedBox(height: 12),

        // Output Section Directly Underneath
        _buildOutputBlock(
          outputs: visibleOutputs,
          isCompleted: isCompleted,
          promptPrefix: c.promptPrefix,
          onClear: () => c.clearCellOutput(task.id),
        ),
      ],
    );
  }

  Widget _buildOutputBlock({
    required List<TerminalHistoryEntry> outputs,
    required bool isCompleted,
    required String promptPrefix,
    required VoidCallback onClear,
  }) {
    return Container(
      decoration: BoxDecoration(
        color: const Color(0xFF0E0B14),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: const Color(0xFF2B2338)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Output Toolbar
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
            decoration: const BoxDecoration(
              color: Color(0xFF171321),
              borderRadius: BorderRadius.vertical(top: Radius.circular(7)),
              border: Border(bottom: BorderSide(color: Color(0xFF2B2338))),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text(
                  'Output',
                  style: TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFF94A3B8),
                    letterSpacing: 0.4,
                  ),
                ),
                if (outputs.isNotEmpty)
                  GestureDetector(
                    onTap: onClear,
                    child: const Text(
                      'Clear Output',
                      style: TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w600,
                        color: Color(0xFFF3D6DC),
                      ),
                    ),
                  ),
              ],
            ),
          ),

          // Output Content
          Padding(
            padding: const EdgeInsets.all(10),
            child: outputs.isEmpty
                ? Text(
                    isCompleted
                        ? '✓ Task completed.'
                        : 'Output appears here after executing this cell.',
                    style: const TextStyle(
                      fontFamily: 'monospace',
                      fontSize: 12,
                      color: Color(0xFF64748B),
                    ),
                  )
                : Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      for (int i = 0; i < outputs.length; i++) ...[
                        if (i > 0) const SizedBox(height: 8),
                        RichText(
                          text: TextSpan(
                            style: const TextStyle(
                              fontFamily: 'monospace',
                              fontSize: 12,
                            ),
                            children: [
                              TextSpan(
                                text: '$promptPrefix ',
                                style: const TextStyle(
                                  color: Color(0xFF86EFAC),
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              TextSpan(
                                text: outputs[i].command,
                                style: const TextStyle(
                                  color: Color(0xFFF8FAFC),
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ],
                          ),
                        ),
                        if (outputs[i].output.isNotEmpty) ...[
                          const SizedBox(height: 4),
                          Container(
                            width: double.infinity,
                            padding: const EdgeInsets.all(8),
                            decoration: BoxDecoration(
                              color: outputs[i].isError
                                  ? const Color(0xFF2B1117)
                                  : const Color(0xFF15121D),
                              borderRadius: BorderRadius.circular(6),
                              border: Border.all(
                                color: outputs[i].isError
                                    ? const Color(0xFF7F1D1D)
                                    : const Color(0xFF262033),
                              ),
                            ),
                            child: SingleChildScrollView(
                              scrollDirection: Axis.horizontal,
                              child: SelectableText(
                                outputs[i].output,
                                style: TextStyle(
                                  fontFamily: 'monospace',
                                  fontSize: 12,
                                  height: 1.4,
                                  color: outputs[i].isError
                                      ? const Color(0xFFFCA5A5)
                                      : const Color(0xFFE2E8F0),
                                ),
                              ),
                            ),
                          ),
                        ],
                      ],
                      if (isCompleted) ...[
                        const SizedBox(height: 10),
                        const Text(
                          '✓ Task completed',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            color: Color(0xFF86EFAC),
                          ),
                        ),
                      ],
                    ],
                  ),
          ),
        ],
      ),
    );
  }

  // ---------------------------------------------------------------------------
  // 2. EDITOR CELL (Git / Linux Nano & Vim / Docker Dual-file)
  // ---------------------------------------------------------------------------
  Widget _buildEditorCell(
    AssignmentSessionController c,
    AssignmentTaskModel task,
    bool isCompleted,
  ) {
    final isSaving = c.savingTaskId == task.id;
    final feedback = c.editorFeedbackFor(task.id);
    final isLinux = c.pathwayId.toLowerCase() == 'linux';
    final isGit = c.pathwayId.toLowerCase() == 'git';

    final String headerLabel = isLinux
        ? 'Simulated ${task.editorMode == 'vim' ? 'Vim' : 'Nano'} Editor — ${task.targetFile}'
        : 'File: ${task.targetFile}';

    final String buttonLabel = isSaving
        ? (isLinux ? 'Saving...' : 'Validating...')
        : isLinux
        ? (task.editorMode == 'vim'
              ? 'Execute Vim Command'
              : 'Save & Exit (Ctrl+O, Ctrl+X)')
        : isGit
        ? 'Execute & Validate ${task.targetFile}'
        : 'Execute & Validate';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          headerLabel,
          style: const TextStyle(
            fontFamily: 'monospace',
            fontSize: 12,
            fontWeight: FontWeight.w700,
            color: Color(0xFFF3D6DC),
          ),
        ),
        const SizedBox(height: 8),
        _darkMultilineField(
          controller: _primaryEditorController,
          hint: 'Write contents for ${task.targetFile ?? 'file'}...',
          minLines: 6,
          maxLines: 10,
          onChanged: (val) {
            if (task.targetFile != null) {
              c.setEditorBuffer(task.targetFile!, val);
            }
          },
        ),
        if (task.secondaryFile != null) ...[
          const SizedBox(height: 12),
          Text(
            'File: ${task.secondaryFile}',
            style: const TextStyle(
              fontFamily: 'monospace',
              fontSize: 12,
              fontWeight: FontWeight.w700,
              color: Color(0xFFF3D6DC),
            ),
          ),
          const SizedBox(height: 8),
          _darkMultilineField(
            controller: _secondaryEditorController,
            hint: 'Write contents for ${task.secondaryFile}...',
            minLines: 5,
            maxLines: 8,
            onChanged: (val) => c.setEditorBuffer(task.secondaryFile!, val),
          ),
        ],
        if (task.editorMode == 'vim') ...[
          const SizedBox(height: 10),
          const Text(
            'Vim Command Bar (e.g. :wq)',
            style: TextStyle(fontSize: 12, color: Color(0xFFCBD5E1)),
          ),
          const SizedBox(height: 6),
          _darkSingleLineField(
            controller: _vimController,
            hint: 'Type :wq to write and quit',
            onChanged: c.setVimCmdInput,
          ),
        ],
        const SizedBox(height: 12),
        _executeButton(
          label: buttonLabel,
          onPressed: isSaving ? null : () => c.submitEditor(task),
        ),
        if (feedback != null || isCompleted)
          _feedbackBanner(
            ok: feedback?.ok ?? true,
            message: feedback?.message ?? '✓ File validated and task completed',
          ),
      ],
    );
  }

  // ---------------------------------------------------------------------------
  // 3. BASH SCRIPT CELL (Linux Assignment 06)
  // ---------------------------------------------------------------------------
  Widget _buildScriptCell(
    AssignmentSessionController c,
    AssignmentTaskModel task,
    bool isCompleted,
  ) {
    final isSaving = c.savingTaskId == task.id;
    final feedback = c.editorFeedbackFor(task.id);
    final scripts = c.progress?.repoState['scripts'];
    final persistedScript = (scripts is Map && task.targetFile != null)
        ? scripts[task.targetFile]
        : null;
    final scriptOutput =
        feedback?.output ??
        (persistedScript is Map ? persistedScript['output']?.toString() : null);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'Bash Script Editor — ${task.targetFile}',
          style: const TextStyle(
            fontFamily: 'monospace',
            fontSize: 12,
            fontWeight: FontWeight.w700,
            color: Color(0xFFF3D6DC),
          ),
        ),
        const SizedBox(height: 8),
        _darkMultilineField(
          controller: _primaryEditorController,
          hint: '#!/bin/bash',
          minLines: 6,
          maxLines: 10,
          onChanged: (val) {
            if (task.targetFile != null) {
              c.setEditorBuffer(task.targetFile!, val);
            }
          },
        ),
        const SizedBox(height: 12),
        _executeButton(
          label: isSaving ? 'Executing...' : 'Execute ${task.targetFile}',
          onPressed: isSaving ? null : () => c.submitScript(task),
        ),
        if (feedback != null || persistedScript != null || isCompleted)
          _feedbackBanner(
            ok: feedback?.ok ?? true,
            message: feedback?.message ?? '✓ Script validated',
            output: scriptOutput,
          ),
      ],
    );
  }

  // ---------------------------------------------------------------------------
  // 4. NETWORKING QUIZ CELL (Linux Assignment 04)
  // ---------------------------------------------------------------------------
  Widget _buildNetworkingQuizCell(
    AssignmentSessionController c,
    AssignmentTaskModel task,
    bool isCompleted,
  ) {
    final feedback = c.netFeedback;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final q in task.questions) ...[
          Container(
            margin: const EdgeInsets.only(bottom: 12),
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: const Color(0xFF120F1A),
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: const Color(0xFF2D253B)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                InlineFormattedText(
                  text: q.prompt,
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFFF8FAFC),
                    height: 1.4,
                  ),
                  codeColor: const Color(0xFFF8D4DC),
                  codeBackgroundColor: const Color(0x22FFFFFF),
                ),
                const SizedBox(height: 8),
                for (int i = 0; i < q.options.length; i++)
                  _darkRadioOption(
                    label: q.options[i],
                    selected: c.netAnswerFor(q.id) == i,
                    onTap: () => c.setNetAnswer(q.id, i),
                  ),
              ],
            ),
          ),
        ],
        _executeButton(
          label: c.submittingNet ? 'Validating...' : 'Execute Validation',
          onPressed: c.submittingNet ? null : c.submitNetworkingQuiz,
        ),
        if (feedback != null || isCompleted)
          _feedbackBanner(
            ok: feedback?.ok ?? true,
            message: feedback?.message ?? '✓ All networking checks passed',
          ),
      ],
    );
  }

  // ---------------------------------------------------------------------------
  // 5. PULL REQUEST CELL (Git Assignments 06 & 07)
  // ---------------------------------------------------------------------------
  Widget _buildPullRequestCell(
    AssignmentSessionController c,
    AssignmentTaskModel task,
    bool isCompleted,
  ) {
    final feedback = c.prFeedback;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Text(
          'Source Branch',
          style: TextStyle(fontSize: 12, color: Color(0xFFCBD5E1)),
        ),
        const SizedBox(height: 4),
        _darkSingleLineField(
          controller: _prSourceController,
          hint: 'Enter source branch',
          onChanged: c.setPrSource,
        ),
        const SizedBox(height: 10),
        const Text(
          'Target Branch',
          style: TextStyle(fontSize: 12, color: Color(0xFFCBD5E1)),
        ),
        const SizedBox(height: 4),
        _darkSingleLineField(
          controller: _prTargetController,
          hint: 'Enter target branch',
          onChanged: c.setPrTarget,
        ),
        const SizedBox(height: 10),
        const Text(
          'Pull Request Title',
          style: TextStyle(fontSize: 12, color: Color(0xFFCBD5E1)),
        ),
        const SizedBox(height: 4),
        _darkSingleLineField(
          controller: _prTitleController,
          hint: 'Enter pull request title',
          onChanged: c.setPrTitle,
        ),
        const SizedBox(height: 10),
        const Text(
          'Description',
          style: TextStyle(fontSize: 12, color: Color(0xFFCBD5E1)),
        ),
        const SizedBox(height: 4),
        _darkMultilineField(
          controller: _prDescController,
          hint: 'Explain what was added, why it is needed, and how it was tested...',
          minLines: 3,
          maxLines: 5,
          onChanged: c.setPrDescription,
        ),
        const SizedBox(height: 12),
        _executeButton(
          label: c.submittingPr ? 'Creating PR...' : 'Create Pull Request',
          onPressed: c.submittingPr ? null : c.submitPullRequest,
        ),
        if (feedback != null || isCompleted)
          _feedbackBanner(
            ok: feedback?.ok ?? true,
            message:
                feedback?.message ?? '✓ Pull Request created and validated',
          ),
      ],
    );
  }

  // ---------------------------------------------------------------------------
  // 6. CI/CD DECISIONS CELL (Git Assignment 07)
  // ---------------------------------------------------------------------------
  Widget _buildCicdDecisionsCell(
    AssignmentSessionController c,
    AssignmentTaskModel task,
    bool isCompleted,
  ) {
    final feedback = c.decisionFeedback;
    const pipelineSteps = [
      '1. Pull request opened — feature/task-filtering → main',
      '2. CI workflow runs — Install dependencies ✓ · Run tests ✓ · Build frontend and backend ✓',
      '3. Code review and approval — Teammate review',
      '4. Merge into main',
      '5. Deployment workflow — Staging / Manual production approval',
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          margin: const EdgeInsets.only(bottom: 12),
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(
            color: const Color(0xFF100D17),
            borderRadius: BorderRadius.circular(8),
            border: Border.all(color: const Color(0xFF2D253B)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Simulated Pipeline Flow',
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  color: Color(0xFFF3D6DC),
                ),
              ),
              const SizedBox(height: 6),
              for (final step in pipelineSteps)
                Padding(
                  padding: const EdgeInsets.only(bottom: 4),
                  child: Text(
                    step,
                    style: const TextStyle(
                      fontSize: 12,
                      color: Color(0xFFCBD5E1),
                      height: 1.4,
                    ),
                  ),
                ),
            ],
          ),
        ),
        for (final d in task.decisions) ...[
          Container(
            margin: const EdgeInsets.only(bottom: 12),
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: const Color(0xFF120F1A),
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: const Color(0xFF2D253B)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  d.label,
                  style: const TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFFF8D4DC),
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  d.prompt,
                  style: const TextStyle(
                    fontSize: 13,
                    color: Color(0xFFF8FAFC),
                    height: 1.4,
                  ),
                ),
                const SizedBox(height: 8),
                for (int i = 0; i < d.options.length; i++)
                  _darkRadioOption(
                    label: d.options[i],
                    selected: c.decisionFor(d.id) == i,
                    onTap: () => c.setDecision(d.id, i),
                  ),
              ],
            ),
          ),
        ],
        _executeButton(
          label: c.submittingDecisions
              ? 'Validating...'
              : 'Validate CI/CD Decisions',
          onPressed: c.submittingDecisions ? null : c.submitCicdDecisions,
        ),
        if (feedback != null || isCompleted)
          _feedbackBanner(
            ok: feedback?.ok ?? true,
            message:
                feedback?.message ?? '✓ All CI/CD workflow decisions validated',
          ),
      ],
    );
  }

  // ---------------------------------------------------------------------------
  // 7. DOCKER KNOWLEDGE CELL
  // ---------------------------------------------------------------------------
  Widget _buildKnowledgeCell(
    AssignmentSessionController c,
    AssignmentTaskModel task,
    bool isCompleted,
  ) {
    final isSubmitting = c.submittingKnowledgeTaskId == task.id;
    final feedback = c.knowledgeFeedbackFor(task.id);
    final selected = c.knowledgeSelectionFor(task.id);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (int i = 0; i < task.options.length; i++)
          _darkRadioOption(
            label: task.options[i],
            selected: selected == i,
            onTap: () {
              c.setKnowledgeSelection(task.id, i);
              setState(() {});
            },
          ),
        const SizedBox(height: 8),
        _executeButton(
          label: isSubmitting ? 'Checking...' : 'Execute Check',
          onPressed: isSubmitting ? null : () => c.submitKnowledge(task.id),
        ),
        if (feedback != null || isCompleted)
          _feedbackBanner(
            ok: feedback?.ok ?? true,
            message:
                feedback?.message ?? '✓ Answer validated and task completed',
          ),
      ],
    );
  }

  // ---------------------------------------------------------------------------
  // 8. DOCKER CONFIRM CELL
  // ---------------------------------------------------------------------------
  Widget _buildConfirmCell(
    BuildContext context,
    AssignmentSessionController c,
    AssignmentTaskModel task,
    bool isCompleted,
  ) {
    final isSubmitting = c.submittingConfirmTaskId == task.id;
    final feedback = c.confirmFeedbackFor(task.id);
    final checked = c.confirmCheckFor(task.id);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (task.externalUrl != null && task.externalUrl!.isNotEmpty) ...[
          InkWell(
            onTap: () {
              Clipboard.setData(ClipboardData(text: task.externalUrl!));
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                  content: Text('Copied link: ${task.externalUrl}'),
                  duration: const Duration(seconds: 2),
                ),
              );
            },
            borderRadius: BorderRadius.circular(8),
            child: Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: const Color(0xFF100D17),
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: const Color(0xFF39304A)),
              ),
              child: Row(
                children: [
                  const Icon(
                    Icons.link_rounded,
                    size: 16,
                    color: Color(0xFF93C5FD),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      task.externalUrl!,
                      style: const TextStyle(
                        fontSize: 12.5,
                        color: Color(0xFF93C5FD),
                        decoration: TextDecoration.underline,
                      ),
                    ),
                  ),
                  const SizedBox(width: 6),
                  const Text(
                    'Copy',
                    style: TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w600,
                      color: Color(0xFFCBD5E1),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 10),
        ],
        InkWell(
          onTap: () {
            c.setConfirmCheck(task.id, !checked);
            setState(() {});
          },
          borderRadius: BorderRadius.circular(8),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
            decoration: BoxDecoration(
              color: const Color(0xFF120F1A),
              borderRadius: BorderRadius.circular(8),
              border: Border.all(
                color: checked
                    ? const Color(0xFF82535D)
                    : const Color(0xFF2D253B),
              ),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Checkbox(
                  value: checked,
                  onChanged: (val) {
                    c.setConfirmCheck(task.id, val == true);
                    setState(() {});
                  },
                  activeColor: const Color(0xFF82535D),
                  side: const BorderSide(color: Color(0xFF94A3B8)),
                ),
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.only(top: 10),
                    child: InlineFormattedText(
                      text: task.confirmLabel ?? 'I confirm.',
                      style: const TextStyle(
                        fontSize: 13,
                        color: Color(0xFFF8FAFC),
                        height: 1.4,
                      ),
                      codeColor: const Color(0xFFF8D4DC),
                      codeBackgroundColor: const Color(0x22FFFFFF),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        _executeButton(
          label: isSubmitting ? 'Saving...' : 'Confirm',
          onPressed: isSubmitting ? null : () => c.submitConfirm(task.id),
        ),
        if (feedback != null || isCompleted)
          _feedbackBanner(
            ok: feedback?.ok ?? true,
            message: feedback?.message ?? '✓ Confirmation recorded',
          ),
      ],
    );
  }

  // ---------------------------------------------------------------------------
  // SHARED DARK FORM HELPERS
  // ---------------------------------------------------------------------------
  Widget _darkSingleLineField({
    required TextEditingController controller,
    required String hint,
    required ValueChanged<String> onChanged,
  }) {
    return TextField(
      controller: controller,
      autocorrect: false,
      enableSuggestions: false,
      style: const TextStyle(
        fontFamily: 'monospace',
        fontSize: 13,
        color: Color(0xFFF8FAFC),
      ),
      decoration: InputDecoration(
        hintText: hint,
        hintStyle: const TextStyle(fontSize: 12.5, color: Color(0xFF64748B)),
        filled: true,
        fillColor: const Color(0xFF100D16),
        isDense: true,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 12,
          vertical: 12,
        ),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(8),
          borderSide: const BorderSide(color: Color(0xFF39304A)),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(8),
          borderSide: const BorderSide(color: Color(0xFF39304A)),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(8),
          borderSide: const BorderSide(color: Color(0xFFC2808E), width: 1.5),
        ),
      ),
      onChanged: onChanged,
    );
  }

  Widget _darkMultilineField({
    required TextEditingController controller,
    required String hint,
    required int minLines,
    required int maxLines,
    required ValueChanged<String> onChanged,
  }) {
    return TextField(
      controller: controller,
      minLines: minLines,
      maxLines: maxLines,
      keyboardType: TextInputType.multiline,
      autocorrect: false,
      enableSuggestions: false,
      style: const TextStyle(
        fontFamily: 'monospace',
        fontSize: 12.5,
        height: 1.45,
        color: Color(0xFFF8FAFC),
      ),
      decoration: InputDecoration(
        hintText: hint,
        hintStyle: const TextStyle(fontSize: 12, color: Color(0xFF64748B)),
        filled: true,
        fillColor: const Color(0xFF0E0B14),
        contentPadding: const EdgeInsets.all(12),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(8),
          borderSide: const BorderSide(color: Color(0xFF39304A)),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(8),
          borderSide: const BorderSide(color: Color(0xFF39304A)),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(8),
          borderSide: const BorderSide(color: Color(0xFFC2808E), width: 1.5),
        ),
      ),
      onChanged: onChanged,
    );
  }

  Widget _darkRadioOption({
    required String label,
    required bool selected,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(8),
      child: Container(
        margin: const EdgeInsets.only(bottom: 7),
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
        decoration: BoxDecoration(
          color: selected ? const Color(0xFF2B1C25) : const Color(0xFF171320),
          borderRadius: BorderRadius.circular(8),
          border: Border.all(
            color: selected ? const Color(0xFFC2808E) : const Color(0xFF2D253B),
            width: selected ? 1.4 : 1,
          ),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(
              selected
                  ? Icons.radio_button_checked_rounded
                  : Icons.radio_button_off_rounded,
              size: 18,
              color: selected
                  ? const Color(0xFFF3D6DC)
                  : const Color(0xFF64748B),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                label,
                style: TextStyle(
                  fontSize: 13,
                  height: 1.4,
                  color: selected
                      ? const Color(0xFFF8FAFC)
                      : const Color(0xFFCBD5E1),
                  fontWeight: selected ? FontWeight.w600 : FontWeight.w400,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _executeButton({
    required String label,
    required VoidCallback? onPressed,
  }) {
    return SizedBox(
      height: 44,
      child: ElevatedButton(
        onPressed: onPressed,
        style: ElevatedButton.styleFrom(
          backgroundColor: const Color(0xFF82535D),
          foregroundColor: Colors.white,
          disabledBackgroundColor: const Color(0xFF2D253B),
          disabledForegroundColor: const Color(0xFF7A7289),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
        ),
        child: Text(
          label,
          style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700),
        ),
      ),
    );
  }

  Widget _feedbackBanner({
    required bool ok,
    required String message,
    String? output,
  }) {
    return Container(
      margin: const EdgeInsets.only(top: 10),
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: ok ? const Color(0xFF052E16) : const Color(0xFF2B1117),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(
          color: ok ? const Color(0xFF166534) : const Color(0xFF7F1D1D),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            message,
            style: TextStyle(
              fontSize: 12.5,
              fontWeight: FontWeight.w600,
              color: ok ? const Color(0xFF86EFAC) : const Color(0xFFFCA5A5),
            ),
          ),
          if (output != null && output.isNotEmpty) ...[
            const SizedBox(height: 6),
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: const Color(0xFF0E0B14),
                borderRadius: BorderRadius.circular(6),
              ),
              child: SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: SelectableText(
                  output,
                  style: const TextStyle(
                    fontFamily: 'monospace',
                    fontSize: 12,
                    color: Color(0xFFE2E8F0),
                  ),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
