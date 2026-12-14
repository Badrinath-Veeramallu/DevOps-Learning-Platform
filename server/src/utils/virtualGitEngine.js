/**
 * Deterministic Virtual Git Engine
 *
 * Pure in-memory/state-driven Git simulator.
 * Zero OS shell execution, zero child_process, zero filesystem access.
 */

const { getAssignmentById } = require("../data/gitAssignments");

const MAX_COMMAND_LENGTH = 300;
const FORBIDDEN_PATTERN = /(&&|\|\||[;|`<>]|\$\()/;

/**
 * Tokenize a single shell-like command while preserving quoted strings.
 */
function tokenizeCommand(rawInput) {
  if (typeof rawInput !== "string") {
    return { error: "Command must be a string." };
  }
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { error: "Please enter a command." };
  }
  if (trimmed.length > MAX_COMMAND_LENGTH) {
    return { error: `Command exceeds maximum allowed length of ${MAX_COMMAND_LENGTH} characters.` };
  }
  if (trimmed.includes("\n") || trimmed.includes("\r")) {
    return { error: "Execute one command at a time. Multi-line commands are not allowed." };
  }
  if (FORBIDDEN_PATTERN.test(trimmed)) {
    return {
      error:
        "Execute one command at a time. Command chaining (&&, ||, ;), pipes (|), and redirections are not permitted.",
    };
  }

  const tokens = [];
  let current = "";
  let quoteChar = null;

  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i];
    if (quoteChar) {
      if (ch === quoteChar) {
        quoteChar = null;
      } else {
        current += ch;
      }
    } else if (ch === '"' || ch === "'") {
      quoteChar = ch;
    } else if (/\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = "";
      }
    } else {
      current += ch;
    }
  }

  if (quoteChar) {
    return { error: "Syntax error: unterminated quote in command." };
  }
  if (current.length > 0) {
    tokens.push(current);
  }

  return { tokens, raw: trimmed };
}

function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

function makeShortHash(seed) {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(7, "0").slice(0, 7);
}

/**
 * Evaluate which tasks are completed for an assignment based purely on persisted repoState.
 */
function evaluateAssignmentTasks(assignmentId, state) {
  const assignment = getAssignmentById(assignmentId);
  if (!assignment || !state) {
    return { completedTaskIds: [], currentTaskId: null, isCompleted: false };
  }

  const completed = [];

  if (assignmentId === "git-assignment-01") {
    if (state.cwd === "taskflow") completed.push("task-1");
    if (state.versionChecked) completed.push("task-2");
    if (state.gitConfig && state.gitConfig["user.name"]) completed.push("task-3");
    if (state.gitConfig && state.gitConfig["user.email"]) completed.push("task-4");
    if (
      state.configListed &&
      state.gitConfig &&
      state.gitConfig["user.name"] &&
      state.gitConfig["user.email"]
    ) {
      completed.push("task-5");
    }
  } else if (assignmentId === "git-assignment-02") {
    const hasInitialCommit =
      Array.isArray(state.commits) &&
      state.commits.some((c) => c.message === "Add TaskFlow homepage");
    if (state.initialized) completed.push("task-1");
    if (state.initialized && state.statusChecked) completed.push("task-2");
    if (
      state.initialized &&
      (Object.keys(state.stagedFiles || {}).length >= 3 || hasInitialCommit)
    ) {
      completed.push("task-3");
    }
    if (state.initialized && state.stagedDiffReviewed) completed.push("task-4");
    if (hasInitialCommit) completed.push("task-5");
    if (hasInitialCommit && state.logVerified) completed.push("task-6");
  } else if (assignmentId === "git-assignment-03") {
    const primary = state.primary || {};
    const cloned = state.cloned || null;
    const expectedUrl = "https://github.com/taskflow-team/taskflow.git";
    if (primary.remotes && primary.remotes.origin === expectedUrl) {
      completed.push("task-1");
    }
    if (
      primary.remotes &&
      primary.remotes.origin === expectedUrl &&
      state.remoteChecked
    ) {
      completed.push("task-2");
    }
    if (state.branchChecked && primary.branch === "main") {
      completed.push("task-3");
    }
    if (
      Array.isArray(state.remote?.commits) &&
      state.remote.commits.length > 0 &&
      primary.upstream === "origin/main"
    ) {
      completed.push("task-4");
    }
    if (cloned && cloned.initialized) {
      completed.push("task-5");
    }
    if (cloned && cloned.pulled) {
      completed.push("task-6");
    }
  } else if (assignmentId === "git-assignment-04") {
    const featureCommits = state.branches?.["feature/google-login"] || [];
    const mainCommits = state.branches?.main || [];
    const featureCommitted = featureCommits.some(
      (c) => c.message === "Add Google login support"
    );
    if (state.branches?.["feature/google-login"] && state.branchCheckedOnFeature) {
      completed.push("task-1");
    }
    if (
      state.statusCheckedOnFeature &&
      state.diffCheckedOnFeature &&
      featureCommitted
    ) {
      completed.push("task-2");
    }
    if (state.mergeInProgress || state.mergeCompleted) {
      completed.push("task-3");
    }
    if (
      state.resolvedFiles &&
      typeof state.resolvedFiles["server/routes/auth.js"] === "string" &&
      !hasConflictMarkers(state.resolvedFiles["server/routes/auth.js"]) &&
      !state.conflictFiles?.["server/routes/auth.js"]
    ) {
      completed.push("task-4");
    }
    if (
      state.mergeCompleted &&
      mainCommits.some((c) => c.isMergeCommit)
    ) {
      completed.push("task-5");
    }
  } else if (assignmentId === "git-assignment-05") {
    if (state.logInspected && state.showInspected) {
      completed.push("task-1");
    }
    if (state.diffChecked && state.diffStagedChecked) {
      completed.push("task-2");
    }
    if (state.appRestored && state.envUnstaged && state.workingFiles?.[".env"]) {
      completed.push("task-3");
    }
    if (state.amendedCommit) {
      completed.push("task-4");
    }
    if (state.revertedCommit) {
      completed.push("task-5");
    }
  } else if (assignmentId === "git-assignment-06") {
    const featureBranchReady =
      state.pulledLatestMain && Boolean(state.branches?.["feature/password-reset"]);
    const featureCommitted = (state.branches?.["feature/password-reset"] || []).some(
      (c) => c.message === "Add password reset flow"
    );
    const featurePushed =
      Array.isArray(state.pushedBranches) &&
      state.pushedBranches.includes("feature/password-reset");

    if (featureBranchReady) completed.push("task-1");
    if (featureCommitted && featurePushed) completed.push("task-2");
    if (state.pullRequest && state.pullRequest.validated) completed.push("task-3");
    if (state.readmeValidated) completed.push("task-4");
    if (state.gitignoreValidated) completed.push("task-5");
  } else if (assignmentId === "git-assignment-07") {
    const featureCommitted = (state.branches?.["feature/task-filtering"] || []).some(
      (c) => c.message === "Add task filtering"
    );
    const featurePushed =
      Array.isArray(state.pushedBranches) &&
      state.pushedBranches.includes("feature/task-filtering");

    if (state.statusChecked && state.diffChecked) completed.push("task-1");
    if (featureCommitted) completed.push("task-2");
    if (featurePushed) completed.push("task-3");
    if (state.pullRequest && state.pullRequest.validated) completed.push("task-4");
    if (state.cicdValidated) completed.push("task-5");
  }

  const nextIncomplete = assignment.tasks.find((t) => !completed.includes(t.id));
  const isCompleted = completed.length === assignment.tasks.length;

  return {
    completedTaskIds: completed,
    currentTaskId: nextIncomplete ? nextIncomplete.id : assignment.tasks[assignment.tasks.length - 1].id,
    isCompleted,
  };
}

function hasConflictMarkers(content) {
  if (typeof content !== "string") return true;
  return (
    content.includes("<<<<<<<") ||
    content.includes("=======") ||
    content.includes(">>>>>>>")
  );
}

/**
 * Execute a single virtual command against the assignment's current repoState.
 */
function executeVirtualCommand(assignmentId, prevState, rawCommand) {
  const parsed = tokenizeCommand(rawCommand);
  if (parsed.error) {
    return {
      ok: false,
      output: parsed.error,
      state: prevState,
    };
  }

  const { tokens } = parsed;
  const cmd = tokens[0];
  const state = cloneState(prevState);

  // Strict command allowlist
  if (cmd !== "cd" && cmd !== "git") {
    return {
      ok: false,
      output: `Command not supported in this virtual Git terminal: "${cmd}". Only supported git and cd commands are allowed.`,
      state: prevState,
    };
  }

  if (cmd === "cd") {
    const target = tokens[1];
    if (!target || tokens.length > 2) {
      return { ok: false, output: "usage: cd <directory>", state: prevState };
    }
    if (assignmentId === "git-assignment-01") {
      if (target === "taskflow") {
        state.cwd = "taskflow";
        return { ok: true, output: "Entered directory ~/taskflow", state };
      }
      return {
        ok: false,
        output: `cd: ${target}: No such file or directory`,
        state: prevState,
      };
    }
    if (assignmentId === "git-assignment-03") {
      if (target === "taskflow") {
        if (!state.cloned) {
          return {
            ok: false,
            output: "cd: taskflow: No such file or directory (clone the repository first)",
            state: prevState,
          };
        }
        state.activeRepo = "cloned";
        state.cwd = "taskflow (cloned)";
        return { ok: true, output: "Switched into cloned directory taskflow/", state };
      }
      return {
        ok: false,
        output: `cd: ${target}: No such file or directory`,
        state: prevState,
      };
    }
    return {
      ok: false,
      output: `cd: ${target}: No such file or directory`,
      state: prevState,
    };
  }

  // Must be `git ...`
  const sub = tokens[1];
  if (!sub) {
    return { ok: false, output: "usage: git <command> [<args>]", state: prevState };
  }

  // Dispatch per assignment for clean, deterministic, realistic simulation
  switch (assignmentId) {
    case "git-assignment-01":
      return handleAssignment01Git(state, tokens);
    case "git-assignment-02":
      return handleAssignment02Git(state, tokens);
    case "git-assignment-03":
      return handleAssignment03Git(state, tokens);
    case "git-assignment-04":
      return handleAssignment04Git(state, tokens);
    case "git-assignment-05":
      return handleAssignment05Git(state, tokens);
    case "git-assignment-06":
      return handleAssignment06Git(state, tokens);
    case "git-assignment-07":
      return handleAssignment07Git(state, tokens);
    default:
      return { ok: false, output: "Unknown assignment.", state: prevState };
  }
}

const VALID_GIT_SUBCOMMANDS = new Set([
  "--version",
  "-v",
  "version",
  "config",
  "init",
  "status",
  "add",
  "diff",
  "commit",
  "log",
  "show",
  "remote",
  "branch",
  "switch",
  "push",
  "clone",
  "pull",
  "merge",
  "restore",
  "revert",
]);

function handleAssignment01Git(state, tokens) {
  const sub = tokens[1];
  if ((sub === "--version" || sub === "version") && tokens.length === 2) {
    state.versionChecked = true;
    return { ok: true, output: `git version ${state.gitVersion}`, state };
  }

  if (sub === "config") {
    if (tokens[2] === "--global" && tokens[3] === "--list" && tokens.length === 4) {
      state.configListed = true;
      const entries = Object.entries(state.gitConfig || {}).map(
        ([k, v]) => `${k}=${v}`
      );
      return {
        ok: true,
        output: entries.length > 0 ? entries.join("\n") : "(no global config values set yet)",
        state,
      };
    }

    if (tokens[2] === "--global" && (tokens[3] === "user.name" || tokens[3] === "user.email")) {
      const key = tokens[3];
      const value = tokens[4];
      if (!value || tokens.length !== 5) {
        return {
          ok: false,
          output: `error: missing value for git config --global ${key}`,
          state,
        };
      }
      state.gitConfig = state.gitConfig || {};
      state.gitConfig[key] = value;
      return { ok: true, output: `Configured ${key}=${value}`, state };
    }

    return {
      ok: false,
      output: "error: unsupported git config flags. Use --global user.name, --global user.email, or --global --list.",
      state,
    };
  }

  if (VALID_GIT_SUBCOMMANDS.has(sub)) {
    return {
      ok: false,
      output: `fatal: not a git repository (or any of the parent directories): .git\nNote: 'git ${sub}' is a valid Git command, but this directory is not a repository yet and this task focuses on environment setup (verifying Git and configuring global identity).`,
      state,
    };
  }

  return {
    ok: false,
    output: `git: '${sub}' is not a git command. See 'git --version' or 'git config'.`,
    state,
  };
}

function handleAssignment02Git(state, tokens) {
  const sub = tokens[1];
  if (sub === "init" && tokens.length === 2) {
    const already = state.initialized;
    state.initialized = true;
    return {
      ok: true,
      output: already
        ? "Reinitialized existing Git repository in ~/taskflow/.git/"
        : "Initialized empty Git repository in ~/taskflow/.git/",
      state,
    };
  }

  if (!state.initialized) {
    return {
      ok: false,
      output: "fatal: not a git repository (or any of the parent directories): .git",
      state,
    };
  }

  if (sub === "status" && tokens.length === 2) {
    state.statusChecked = true;
    const staged = Object.keys(state.stagedFiles || {});
    const untracked = Object.keys(state.untrackedFiles || {});
    const lines = [`On branch ${state.branch}`];
    if ((state.commits || []).length === 0) {
      lines.push("\nNo commits yet\n");
    }
    if (staged.length > 0) {
      lines.push("Changes to be committed:");
      staged.forEach((f) => lines.push(`  new file:   ${f}`));
    }
    if (untracked.length > 0) {
      lines.push("\nUntracked files:");
      lines.push('  (use "git add <file>..." to include in what will be committed)');
      lines.push("        README.md");
      lines.push("        index.html");
      lines.push("        src/");
    }
    if (staged.length === 0 && untracked.length === 0) {
      lines.push("nothing to commit, working tree clean");
    }
    return { ok: true, output: lines.join("\n"), state };
  }

  if (sub === "add") {
    const target = tokens[2];
    if (!target) {
      return { ok: false, output: "Nothing specified, nothing added.", state };
    }
    if (target === "." || target === "-A" || target === "--all") {
      Object.assign(state.stagedFiles, state.untrackedFiles);
      state.untrackedFiles = {};
      return {
        ok: true,
        output: "Staged README.md, index.html, and src/App.jsx",
        state,
      };
    }
    if (state.untrackedFiles[target]) {
      state.stagedFiles[target] = state.untrackedFiles[target];
      delete state.untrackedFiles[target];
      return { ok: true, output: `Staged ${target}`, state };
    }
    return {
      ok: false,
      output: `fatal: pathspec '${target}' did not match any files`,
      state,
    };
  }

  if (sub === "diff") {
    if (tokens[2] === "--staged" || tokens[2] === "--cached") {
      state.stagedDiffReviewed = true;
      const stagedEntries = Object.entries(state.stagedFiles || {});
      if (stagedEntries.length === 0) {
        return { ok: true, output: "(no staged changes)", state };
      }
      const diffOut = stagedEntries
        .map(
          ([file, content]) =>
            `diff --git a/${file} b/${file}\nnew file mode 100644\n--- /dev/null\n+++ b/${file}\n@@ -0,0 +1 @@\n+${content.trim().split("\n").join("\n+")}`
        )
        .join("\n\n");
      return { ok: true, output: diffOut, state };
    }
    return {
      ok: false,
      output:
        "No tracked modifications in working tree. Use `git diff --staged` to review staged changes.",
      state,
    };
  }

  if (sub === "commit") {
    if (tokens[2] !== "-m" || !tokens[3]) {
      return {
        ok: false,
        output: 'error: provide a commit message using git commit -m "Add TaskFlow homepage"',
        state,
      };
    }
    const stagedCount = Object.keys(state.stagedFiles || {}).length;
    if (stagedCount === 0) {
      return {
        ok: false,
        output: "nothing to commit (create/copy files and use \"git add\" to track)",
        state,
      };
    }
    const message = tokens[3];
    const hash = "abc1234";
    state.commits.unshift({
      hash,
      author: "Aarav Sharma",
      message,
      files: { ...state.stagedFiles },
    });
    Object.assign(state.trackedFiles, state.stagedFiles);
    state.stagedFiles = {};
    return {
      ok: true,
      output: `[${state.branch} ${hash}] ${message}\n ${stagedCount} files changed`,
      state,
    };
  }

  if (sub === "log") {
    if ((state.commits || []).length === 0) {
      return {
        ok: false,
        output: "fatal: your current branch 'main' does not have any commits yet",
        state,
      };
    }
    state.logVerified = true;
    const out = state.commits.map((c) => `${c.hash} ${c.message}`).join("\n");
    return { ok: true, output: out, state };
  }

  if (VALID_GIT_SUBCOMMANDS.has(sub)) {
    return {
      ok: false,
      output: `'git ${sub}' is a valid Git command, but it does not satisfy the current task requirement in this repository state.`,
      state,
    };
  }
  return { ok: false, output: `git: '${sub}' is not a git command.`, state };
}

function handleAssignment03Git(state, tokens) {
  const sub = tokens[1];
  const repoKey = state.activeRepo === "cloned" ? "cloned" : "primary";
  const repo = state[repoKey];

  if (sub === "remote") {
    if (tokens[2] === "add" && tokens[3] && tokens[4]) {
      const name = tokens[3];
      const url = tokens[4];
      if (repo.remotes[name]) {
        return {
          ok: false,
          output: `error: remote ${name} already exists.`,
          state,
        };
      }
      repo.remotes[name] = url;
      return { ok: true, output: `Configured remote '${name}' -> ${url}`, state };
    }
    if (tokens[2] === "-v") {
      const entries = Object.entries(repo.remotes || {});
      if (entries.length === 0) {
        return { ok: true, output: "(no remotes configured)", state };
      }
      state.remoteChecked = true;
      const lines = entries.flatMap(([name, url]) => [
        `${name}\t${url} (fetch)`,
        `${name}\t${url} (push)`,
      ]);
      return { ok: true, output: lines.join("\n"), state };
    }
    return { ok: false, output: "usage: git remote add <name> <url> | git remote -v", state };
  }

  if (sub === "branch" && tokens[2] === "--show-current") {
    state.branchChecked = true;
    return { ok: true, output: repo.branch, state };
  }

  if (sub === "push") {
    const hasUpstreamFlag = tokens.includes("-u") || tokens.includes("--set-upstream");
    const positional = tokens.slice(2).filter((t) => !t.startsWith("-"));
    const remoteName = positional[0];
    const branchName = positional[1];

    if (!remoteName || !branchName) {
      return { ok: false, output: "usage: git push -u origin main", state };
    }
    if (!repo.remotes[remoteName]) {
      return {
        ok: false,
        output: `fatal: '${remoteName}' does not appear to be a git repository`,
        state,
      };
    }
    if (branchName !== repo.branch) {
      return {
        ok: false,
        output: `error: src refspec ${branchName} does not match any`,
        state,
      };
    }
    state.remote.commits = cloneState(repo.commits);
    if (hasUpstreamFlag) {
      repo.upstream = `${remoteName}/${branchName}`;
    }
    return {
      ok: true,
      output: `To ${repo.remotes[remoteName]}\n * [new branch]      ${branchName} -> ${branchName}\nbranch '${branchName}' set up to track '${remoteName}/${branchName}'.`,
      state,
    };
  }

  if (sub === "clone") {
    const url = tokens[2];
    if (!url) {
      return { ok: false, output: "usage: git clone <repository-url>", state };
    }
    if (url !== state.remote.url) {
      return {
        ok: false,
        output: `fatal: repository '${url}' not found`,
        state,
      };
    }
    if ((state.remote.commits || []).length === 0) {
      return {
        ok: false,
        output: "warning: You appear to have cloned an empty repository. Push your local commits first.",
        state,
      };
    }
    state.cloned = {
      initialized: true,
      branch: "main",
      remotes: { origin: url },
      upstream: "origin/main",
      commits: cloneState(state.remote.commits),
      remoteAheadCommit: cloneState(state.remote.teammateCommit),
      pulled: false,
    };
    return {
      ok: true,
      output: "Cloning into 'taskflow'...\nremote: Enumerating objects: 5, done.\nReceiving objects: 100% (5/5), done.",
      state,
    };
  }

  if (sub === "switch") {
    const branchName = tokens[2];
    if (branchName !== "main") {
      return {
        ok: false,
        output: `fatal: invalid reference: ${branchName}`,
        state,
      };
    }
    repo.branch = "main";
    return { ok: true, output: "Already on 'main'", state };
  }

  if (sub === "pull") {
    if (repoKey !== "cloned") {
      return {
        ok: false,
        output:
          repo.upstream
            ? "Already up to date."
            : "fatal: No configured push/pull destination.",
        state,
      };
    }
    if (repo.branch !== "main") {
      return { ok: false, output: "Switch to main before pulling.", state };
    }
    if (!repo.pulled && repo.remoteAheadCommit) {
      repo.commits.unshift(repo.remoteAheadCommit);
      repo.pulled = true;
      return {
        ok: true,
        output: `From ${repo.remotes.origin}\n   abc1234..${repo.remoteAheadCommit.hash}  main       -> origin/main\nUpdating abc1234..${repo.remoteAheadCommit.hash}\nFast-forward\n src/styles.css | 1 +\n 1 file changed, 1 insertion(+)`,
        state,
      };
    }
    return { ok: true, output: "Already up to date.", state };
  }

  if (VALID_GIT_SUBCOMMANDS.has(sub)) {
    return {
      ok: false,
      output: `'git ${sub}' is a valid Git command, but it does not satisfy the current task requirement in this repository state.`,
      state,
    };
  }
  return { ok: false, output: `git: '${sub}' is not a git command.`, state };
}

function handleAssignment04Git(state, tokens) {
  const sub = tokens[1];

  if (sub === "switch") {
    if (tokens[2] === "-c" && tokens[3]) {
      const newBranch = tokens[3];
      if (state.branches[newBranch]) {
        return {
          ok: false,
          output: `fatal: a branch named '${newBranch}' already exists`,
          state,
        };
      }
      state.branches[newBranch] = cloneState(state.branches[state.branch] || []);
      state.branch = newBranch;
      return { ok: true, output: `Switched to a new branch '${newBranch}'`, state };
    }
    const targetBranch = tokens[2];
    if (!targetBranch || !state.branches[targetBranch]) {
      return {
        ok: false,
        output: `fatal: invalid reference: ${targetBranch || ""}`,
        state,
      };
    }
    state.branch = targetBranch;
    if (targetBranch === "main" && !state.competingApplied) {
      state.branches.main.unshift(state.competingMainCommit);
      state.competingApplied = true;
    }
    return { ok: true, output: `Switched to branch '${targetBranch}'`, state };
  }

  if (sub === "branch" && tokens[2] === "--show-current") {
    if (state.branch === "feature/google-login") {
      state.branchCheckedOnFeature = true;
    }
    return { ok: true, output: state.branch, state };
  }

  if (sub === "status") {
    if (state.branch === "feature/google-login") {
      state.statusCheckedOnFeature = true;
    }
    const lines = [`On branch ${state.branch}`];
    if (state.mergeInProgress) {
      const conflicts = Object.keys(state.conflictFiles || {});
      if (conflicts.length > 0) {
        lines.push("You have unmerged paths.");
        conflicts.forEach((f) => lines.push(`  both modified:   ${f}`));
      } else {
        lines.push("All conflicts fixed but you are still merging.");
        lines.push('  (use "git commit" to conclude merge)');
      }
    } else {
      const modified = Object.keys(state.modifiedFiles || {});
      const staged = Object.keys(state.stagedFiles || {});
      if (staged.length > 0) {
        lines.push("Changes to be committed:");
        staged.forEach((f) => lines.push(`  modified:   ${f}`));
      }
      if (modified.length > 0) {
        lines.push("Changes not staged for commit:");
        modified.forEach((f) => lines.push(`  modified:   ${f}`));
      }
      if (staged.length === 0 && modified.length === 0) {
        lines.push("nothing to commit, working tree clean");
      }
    }
    return { ok: true, output: lines.join("\n"), state };
  }

  if (sub === "diff") {
    if (state.branch === "feature/google-login") {
      state.diffCheckedOnFeature = true;
    }
    const modEntries = Object.entries(state.modifiedFiles || {});
    if (modEntries.length === 0) {
      return { ok: true, output: "(no unstaged changes)", state };
    }
    const out = modEntries
      .map(
        ([file, content]) =>
          `diff --git a/${file} b/${file}\n--- a/${file}\n+++ b/${file}\n+${content.trim().split("\n").join("\n+")}`
      )
      .join("\n");
    return { ok: true, output: out, state };
  }

  if (sub === "add") {
    const target = tokens[2];
    if (!target) {
      return { ok: false, output: "Nothing specified, nothing added.", state };
    }
    if (state.mergeInProgress) {
      if (target === "server/routes/auth.js" || target === ".") {
        const resolved = state.resolvedFiles?.["server/routes/auth.js"];
        if (state.conflictFiles?.["server/routes/auth.js"] || !resolved || hasConflictMarkers(resolved)) {
          return {
            ok: false,
            output:
              "error: server/routes/auth.js still contains conflict markers. Resolve and save the file in the editor first.",
            state,
          };
        }
        state.stagedFiles["server/routes/auth.js"] = resolved;
        return { ok: true, output: "Staged resolved server/routes/auth.js", state };
      }
      return {
        ok: false,
        output: `fatal: pathspec '${target}' did not match any files`,
        state,
      };
    }

    if (target === ".") {
      Object.assign(state.stagedFiles, state.modifiedFiles);
      state.modifiedFiles = {};
      return { ok: true, output: "Staged all modified files", state };
    }
    if (state.modifiedFiles[target]) {
      state.stagedFiles[target] = state.modifiedFiles[target];
      delete state.modifiedFiles[target];
      return { ok: true, output: `Staged ${target}`, state };
    }
    return { ok: false, output: `fatal: pathspec '${target}' did not match any files`, state };
  }

  if (sub === "merge") {
    const sourceBranch = tokens[2];
    if (!sourceBranch || !state.branches[sourceBranch]) {
      return {
        ok: false,
        output: `merge: ${sourceBranch || ""} - not something we can merge`,
        state,
      };
    }
    if (state.branch !== "main") {
      return {
        ok: false,
        output: "Switch to 'main' before merging the feature branch.",
        state,
      };
    }
    const featureCommits = state.branches[sourceBranch] || [];
    if (!featureCommits.some((c) => c.message === "Add Google login support")) {
      return {
        ok: false,
        output: "Already up to date. Commit your feature changes on feature/google-login first.",
        state,
      };
    }
    state.mergeInProgress = true;
    state.mergingBranch = sourceBranch;
    state.conflictFiles = {
      "server/routes/auth.js": [
        "<<<<<<< HEAD",
        'return res.status(401).json({',
        '  message: "Invalid credentials"',
        "});",
        "=======",
        'return res.status(400).json({',
        '  message: "Check your login details"',
        "});",
        ">>>>>>> feature/google-login",
      ].join("\n"),
    };
    return {
      ok: true,
      output:
        "Auto-merging server/routes/auth.js\nCONFLICT (content): Merge conflict in server/routes/auth.js\nAutomatic merge failed; fix conflicts and then commit the result.",
      state,
    };
  }

  if (sub === "commit") {
    if (state.mergeInProgress) {
      if (
        Object.keys(state.conflictFiles || {}).length > 0 ||
        !state.stagedFiles?.["server/routes/auth.js"]
      ) {
        return {
          ok: false,
          output:
            "error: Committing is not possible because you have unmerged files.\nhint: Fix them up in the editor, then run 'git add server/routes/auth.js'.",
          state,
        };
      }
      const message =
        tokens[2] === "-m" && tokens[3]
          ? tokens[3]
          : `Merge branch '${state.mergingBranch}' into main`;
      const hash = makeShortHash(message + Date.now());
      state.branches.main.unshift({
        hash,
        author: "Aarav Sharma",
        message,
        isMergeCommit: true,
        files: { ...state.stagedFiles },
      });
      state.stagedFiles = {};
      state.mergeInProgress = false;
      state.mergeCompleted = true;
      return {
        ok: true,
        output: `[main ${hash}] ${message}`,
        state,
      };
    }

    if (tokens[2] !== "-m" || !tokens[3]) {
      return {
        ok: false,
        output: 'error: provide a commit message with git commit -m "Add Google login support"',
        state,
      };
    }
    if (Object.keys(state.stagedFiles || {}).length === 0) {
      return { ok: false, output: "nothing to commit, working tree clean", state };
    }
    const message = tokens[3];
    const hash = makeShortHash(message + state.branch);
    state.branches[state.branch].unshift({
      hash,
      author: "Aarav Sharma",
      message,
      files: { ...state.stagedFiles },
    });
    state.stagedFiles = {};
    return { ok: true, output: `[${state.branch} ${hash}] ${message}`, state };
  }

  if (VALID_GIT_SUBCOMMANDS.has(sub)) {
    return {
      ok: false,
      output: `'git ${sub}' is a valid Git command, but it does not satisfy the current task requirement in this repository state.`,
      state,
    };
  }
  return { ok: false, output: `git: '${sub}' is not a git command.`, state };
}

function handleAssignment05Git(state, tokens) {
  const sub = tokens[1];

  if (sub === "log") {
    state.logInspected = true;
    const out = (state.commits || []).map((c) => `${c.hash} ${c.message}`).join("\n");
    return { ok: true, output: out, state };
  }

  if (sub === "show") {
    const hash = tokens[2];
    const target = (state.commits || []).find((c) => c.hash === hash);
    if (!target) {
      return { ok: false, output: `fatal: bad object ${hash || ""}`, state };
    }
    state.showInspected = true;
    return {
      ok: true,
      output: `commit ${target.hash}\nAuthor: ${target.author}\nMessage: ${target.message}\n\n${target.diffText || ""}`,
      state,
    };
  }

  if (sub === "diff") {
    if (tokens[2] === "--staged" || tokens[2] === "--cached") {
      state.diffStagedChecked = true;
      const staged = Object.entries(state.stagedFiles || {});
      if (staged.length === 0) {
        return { ok: true, output: "(no staged changes)", state };
      }
      return {
        ok: true,
        output: staged
          .map(
            ([f, content]) =>
              `diff --git a/${f} b/${f}\nnew file mode 100644\n+++ b/${f}\n+${content.trim()}`
          )
          .join("\n"),
        state,
      };
    }
    state.diffChecked = true;
    const mods = Object.entries(state.modifiedFiles || {});
    if (mods.length === 0) {
      return { ok: true, output: "(no unstaged changes)", state };
    }
    return {
      ok: true,
      output: mods
        .map(([f, content]) => `diff --git a/${f} b/${f}\n+++ b/${f}\n+${content.trim()}`)
        .join("\n\n"),
      state,
    };
  }

  if (sub === "restore") {
    if (tokens[2] === "--staged" && tokens[3]) {
      const file = tokens[3];
      if (!state.stagedFiles?.[file]) {
        return {
          ok: false,
          output: `error: pathspec '${file}' is not staged`,
          state,
        };
      }
      // Preserve local changes in workingFiles while removing from stagedFiles
      state.workingFiles[file] = state.stagedFiles[file];
      delete state.stagedFiles[file];
      if (file === ".env") state.envUnstaged = true;
      return {
        ok: true,
        output: `Unstaged '${file}' (local working directory changes preserved).`,
        state,
      };
    }
    const file = tokens[2];
    if (!file || !state.modifiedFiles?.[file]) {
      return {
        ok: false,
        output: `error: pathspec '${file || ""}' did not match any modified file`,
        state,
      };
    }
    delete state.modifiedFiles[file];
    if (file === "src/App.jsx") state.appRestored = true;
    return { ok: true, output: `Restored '${file}' to last committed state.`, state };
  }

  if (sub === "add") {
    const file = tokens[2];
    if (!file || (!state.modifiedFiles?.[file] && file !== ".")) {
      return {
        ok: false,
        output: `fatal: pathspec '${file || ""}' did not match any files`,
        state,
      };
    }
    if (file === ".") {
      Object.assign(state.stagedFiles, state.modifiedFiles);
      state.modifiedFiles = {};
    } else {
      state.stagedFiles[file] = state.modifiedFiles[file];
      delete state.modifiedFiles[file];
    }
    return { ok: true, output: `Staged ${file}`, state };
  }

  if (sub === "commit") {
    if (tokens.includes("--amend")) {
      const mIdx = tokens.indexOf("-m");
      const newMsg = mIdx >= 0 ? tokens[mIdx + 1] : null;
      if (!newMsg) {
        return {
          ok: false,
          output: 'error: provide an amended message using -m "Update TaskFlow project documentation"',
          state,
        };
      }
      if (!state.stagedFiles?.["README.md"] && state.modifiedFiles?.["README.md"]) {
        return {
          ok: false,
          output: "Stage README.md first with `git add README.md` before amending.",
          state,
        };
      }
      const prev = state.commits[state.commits.length - 1];
      const newHash = makeShortHash(newMsg);
      state.commits[state.commits.length - 1] = {
        ...prev,
        hash: newHash,
        message: newMsg,
        amended: true,
      };
      state.stagedFiles = {};
      state.amendedCommit = true;
      return {
        ok: true,
        output: `[${state.branch} ${newHash}] ${newMsg}`,
        state,
      };
    }
    return {
      ok: false,
      output: "Use `git commit --amend -m \"Update TaskFlow project documentation\"` to update the previous commit.",
      state,
    };
  }

  if (sub === "revert") {
    const hash = tokens[2];
    const target = (state.commits || []).find((c) => c.hash === hash);
    if (!target) {
      return { ok: false, output: `fatal: bad revision '${hash || ""}'`, state };
    }
    const revHash = makeShortHash(`revert-${hash}`);
    state.commits.push({
      hash: revHash,
      author: "Aarav Sharma",
      message: `Revert "${target.message}"`,
      revertedHash: hash,
    });
    state.revertedCommit = true;
    return {
      ok: true,
      output: `[${state.branch} ${revHash}] Revert "${target.message}"\n 1 file changed`,
      state,
    };
  }

  if (VALID_GIT_SUBCOMMANDS.has(sub)) {
    return {
      ok: false,
      output: `'git ${sub}' is a valid Git command, but it does not satisfy the current task requirement in this repository state.`,
      state,
    };
  }
  return { ok: false, output: `git: '${sub}' is not a git command.`, state };
}

function handleAssignment06Git(state, tokens) {
  const sub = tokens[1];

  if (sub === "switch") {
    if (tokens[2] === "-c" && tokens[3]) {
      const branch = tokens[3];
      state.branches[branch] = cloneState(state.branches[state.branch] || []);
      state.branch = branch;
      return { ok: true, output: `Switched to a new branch '${branch}'`, state };
    }
    const branch = tokens[2];
    if (!branch || !state.branches[branch]) {
      return { ok: false, output: `fatal: invalid reference: ${branch || ""}`, state };
    }
    state.branch = branch;
    return { ok: true, output: `Switched to branch '${branch}'`, state };
  }

  if (sub === "pull") {
    if (state.branch !== "main") {
      return { ok: false, output: "Switch to main before pulling.", state };
    }
    if (!state.pulledLatestMain && state.remoteMainAheadCommit) {
      state.branches.main.unshift(state.remoteMainAheadCommit);
      state.pulledLatestMain = true;
      return {
        ok: true,
        output: `Updating b1c2d3e..${state.remoteMainAheadCommit.hash}\nFast-forward\n src/config.js | 1 +\n 1 file changed`,
        state,
      };
    }
    return { ok: true, output: "Already up to date.", state };
  }

  if (sub === "add") {
    if (tokens[2] === ".") {
      Object.assign(state.stagedFiles, state.modifiedFiles);
      state.modifiedFiles = {};
      return { ok: true, output: "Staged all modified files.", state };
    }
    return { ok: false, output: "Use `git add .` to stage the feature changes.", state };
  }

  if (sub === "commit") {
    if (tokens[2] !== "-m" || !tokens[3]) {
      return { ok: false, output: 'error: provide commit message with -m "..."', state };
    }
    if (Object.keys(state.stagedFiles || {}).length === 0) {
      return { ok: false, output: "nothing to commit, working tree clean", state };
    }
    const msg = tokens[3];
    const hash = makeShortHash(msg + state.branch);
    state.branches[state.branch].unshift({
      hash,
      author: "Aarav Sharma",
      message: msg,
      files: { ...state.stagedFiles },
    });
    state.stagedFiles = {};
    return { ok: true, output: `[${state.branch} ${hash}] ${msg}`, state };
  }

  if (sub === "push") {
    const positional = tokens.slice(2).filter((t) => !t.startsWith("-"));
    const remoteName = positional[0];
    const branchName = positional[1];
    if (!state.remotes?.[remoteName]) {
      return { ok: false, output: `fatal: '${remoteName || ""}' does not appear to be a git repository`, state };
    }
    if (branchName !== state.branch) {
      return { ok: false, output: `error: src refspec ${branchName || ""} does not match any`, state };
    }
    if ((state.branches[branchName] || []).length === 0 || Object.keys(state.modifiedFiles || {}).length > 0 || Object.keys(state.stagedFiles || {}).length > 0) {
      return { ok: false, output: "Commit all changes before pushing the feature branch.", state };
    }
    if (!state.pushedBranches.includes(branchName)) {
      state.pushedBranches.push(branchName);
    }
    return {
      ok: true,
      output: `To ${state.remotes[remoteName]}\n * [new branch]      ${branchName} -> ${branchName}`,
      state,
    };
  }

  if (VALID_GIT_SUBCOMMANDS.has(sub)) {
    return {
      ok: false,
      output: `'git ${sub}' is a valid Git command, but it does not satisfy the current task requirement in this repository state.`,
      state,
    };
  }
  return { ok: false, output: `git: '${sub}' is not a git command.`, state };
}

function handleAssignment07Git(state, tokens) {
  const sub = tokens[1];

  if (sub === "status") {
    state.statusChecked = true;
    const staged = Object.keys(state.stagedFiles || {});
    const modified = Object.keys(state.modifiedFiles || {});
    const lines = [`On branch ${state.branch}`];
    if (staged.length > 0) {
      lines.push("Changes to be committed:");
      staged.forEach((f) => lines.push(`  modified:   ${f}`));
    }
    if (modified.length > 0) {
      lines.push("Changes not staged for commit:");
      modified.forEach((f) => lines.push(`  modified:   ${f}`));
    }
    if (staged.length === 0 && modified.length === 0) {
      lines.push("nothing to commit, working tree clean");
    }
    return { ok: true, output: lines.join("\n"), state };
  }

  if (sub === "diff") {
    state.diffChecked = true;
    const mods = Object.entries(state.modifiedFiles || {});
    if (mods.length === 0) {
      return { ok: true, output: "(no unstaged changes)", state };
    }
    return {
      ok: true,
      output: mods.map(([f, c]) => `diff --git a/${f} b/${f}\n+++ b/${f}\n+${c.trim()}`).join("\n"),
      state,
    };
  }

  if (sub === "add") {
    if (tokens[2] === ".") {
      Object.assign(state.stagedFiles, state.modifiedFiles);
      state.modifiedFiles = {};
      return { ok: true, output: "Staged src/components/TaskFilter.jsx", state };
    }
    return { ok: false, output: "Use `git add .` to stage your changes.", state };
  }

  if (sub === "commit") {
    if (tokens[2] !== "-m" || !tokens[3]) {
      return { ok: false, output: 'error: provide commit message with -m "Add task filtering"', state };
    }
    if (Object.keys(state.stagedFiles || {}).length === 0) {
      return { ok: false, output: "nothing to commit, working tree clean", state };
    }
    const msg = tokens[3];
    const hash = makeShortHash(msg);
    state.branches[state.branch].unshift({
      hash,
      author: "Aarav Sharma",
      message: msg,
      files: { ...state.stagedFiles },
    });
    state.stagedFiles = {};
    return { ok: true, output: `[${state.branch} ${hash}] ${msg}`, state };
  }

  if (sub === "push") {
    const positional = tokens.slice(2).filter((t) => !t.startsWith("-"));
    const remoteName = positional[0];
    const branchName = positional[1];
    if (!state.remotes?.[remoteName]) {
      return { ok: false, output: `fatal: '${remoteName || ""}' does not appear to be a git repository`, state };
    }
    if (branchName !== state.branch) {
      return { ok: false, output: `error: src refspec ${branchName || ""} does not match any`, state };
    }
    const hasFilterCommit = (state.branches[branchName] || []).some(
      (c) => c.message === "Add task filtering"
    );
    if (!hasFilterCommit) {
      return { ok: false, output: "Stage and commit your task filtering changes before pushing.", state };
    }
    if (!state.pushedBranches.includes(branchName)) {
      state.pushedBranches.push(branchName);
    }
    return {
      ok: true,
      output: `To ${state.remotes[remoteName]}\n * [new branch]      ${branchName} -> ${branchName}`,
      state,
    };
  }

  if (VALID_GIT_SUBCOMMANDS.has(sub)) {
    return {
      ok: false,
      output: `'git ${sub}' is a valid Git command, but it does not satisfy the current task requirement in this repository state.`,
      state,
    };
  }
  return { ok: false, output: `git: '${sub}' is not a git command.`, state };
}

/**
 * Validate and apply simulated editor submissions (Assignments 04 and 06).
 */
function applyEditorSubmission(assignmentId, prevState, filePath, content) {
  const state = cloneState(prevState);
  if (typeof content !== "string" || !content.trim()) {
    return { ok: false, message: "File content cannot be empty.", state: prevState };
  }

  if (assignmentId === "git-assignment-04" && filePath === "server/routes/auth.js") {
    if (!state.mergeInProgress) {
      return {
        ok: false,
        message: "Start the merge on main (`git merge feature/google-login`) before resolving conflicts.",
        state: prevState,
      };
    }
    if (hasConflictMarkers(content)) {
      return {
        ok: false,
        message: "Conflict markers (<<<<<<<, =======, >>>>>>>) still remain in server/routes/auth.js. Remove all markers and preserve the intended authentication logic.",
        state: prevState,
      };
    }
    if (!content.includes("res.status") || !content.includes("json")) {
      return {
        ok: false,
        message: "Preserve the intended authentication response logic in server/routes/auth.js.",
        state: prevState,
      };
    }
    delete state.conflictFiles["server/routes/auth.js"];
    state.resolvedFiles["server/routes/auth.js"] = content;
    return {
      ok: true,
      message: "Saved resolved server/routes/auth.js. Now run `git add server/routes/auth.js` and `git commit` to complete the merge.",
      state,
    };
  }

  if (assignmentId === "git-assignment-06" && filePath === "README.md") {
    const hasHeading = /^#\s+TaskFlow/m.test(content);
    const hasGettingStarted = /^##\s+Getting Started/im.test(content);
    const hasConfiguration = /^##\s+Configuration/im.test(content);
    const meaningfulLength = content.trim().length >= 80;
    if (!hasHeading || !hasGettingStarted || !hasConfiguration || !meaningfulLength) {
      return {
        ok: false,
        message:
          "README.md must include `# TaskFlow`, `## Getting Started`, `## Configuration`, and meaningful setup/configuration content.",
        state: prevState,
      };
    }
    state.readmeContent = content;
    state.readmeValidated = true;
    return { ok: true, message: "README.md saved and validated.", state };
  }

  if (assignmentId === "git-assignment-06" && filePath === ".gitignore") {
    const lines = content
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("#"));
    const requiredPatterns = [
      "node_modules/",
      ".env",
      ".env.*",
      "!.env.example",
      "dist/",
      "build/",
      "*.log",
    ];
    const missing = requiredPatterns.filter((p) => !lines.includes(p));
    if (missing.length > 0) {
      return {
        ok: false,
        message: `.gitignore is missing required patterns: ${missing.join(", ")}`,
        state: prevState,
      };
    }
    state.gitignoreContent = content;
    state.gitignoreValidated = true;
    return { ok: true, message: ".gitignore saved and all seven patterns validated.", state };
  }

  return { ok: false, message: `Editor not configured for file "${filePath}".`, state: prevState };
}

/**
 * Validate simulated GitHub Pull Request submission (Assignments 06 and 07).
 */
function applyPullRequestSubmission(assignmentId, prevState, payload) {
  const state = cloneState(prevState);
  const { sourceBranch, targetBranch, title, description } = payload || {};

  if (assignmentId === "git-assignment-06") {
    if (!state.pushedBranches?.includes("feature/password-reset")) {
      return {
        ok: false,
        message: "Push feature/password-reset to origin before creating a Pull Request.",
        state: prevState,
      };
    }
    if (sourceBranch !== "feature/password-reset" || targetBranch !== "main") {
      return {
        ok: false,
        message: "Source branch must be `feature/password-reset` and target branch must be `main`.",
        state: prevState,
      };
    }
    if ((title || "").trim() !== "Add password reset functionality") {
      return {
        ok: false,
        message: 'Pull Request title must be "Add password reset functionality".',
        state: prevState,
      };
    }
    if (!description || description.trim().length < 20) {
      return {
        ok: false,
        message: "Provide a meaningful description explaining what was added, why it is needed, and how it was tested.",
        state: prevState,
      };
    }
    state.pullRequest = {
      sourceBranch,
      targetBranch,
      title: title.trim(),
      description: description.trim(),
      validated: true,
      createdAt: new Date().toISOString(),
    };
    return { ok: true, message: "Pull Request #42 created on simulated GitHub.", state };
  }

  if (assignmentId === "git-assignment-07") {
    if (!state.pushedBranches?.includes("feature/task-filtering")) {
      return {
        ok: false,
        message: "Push feature/task-filtering to origin before submitting a Pull Request.",
        state: prevState,
      };
    }
    if (sourceBranch !== "feature/task-filtering" || targetBranch !== "main") {
      return {
        ok: false,
        message: "Source branch must be `feature/task-filtering` and target branch must be `main`.",
        state: prevState,
      };
    }
    if ((title || "").trim() !== "Add task filtering") {
      return {
        ok: false,
        message: 'Pull Request title must be "Add task filtering".',
        state: prevState,
      };
    }
    if (!description || description.trim().length < 15) {
      return {
        ok: false,
        message: "Provide a meaningful description explaining the task filtering feature and changes.",
        state: prevState,
      };
    }
    state.pullRequest = {
      sourceBranch,
      targetBranch,
      title: title.trim(),
      description: description.trim(),
      validated: true,
      createdAt: new Date().toISOString(),
    };
    return { ok: true, message: "Pull Request #48 opened and CI workflow triggered.", state };
  }

  return { ok: false, message: "Pull Request activity is not part of this assignment.", state: prevState };
}

/**
 * Validate CI/CD decisions for Assignment 07 Task 5.
 */
function applyCicdDecisions(assignmentId, prevState, decisions) {
  const assignment = getAssignmentById(assignmentId);
  if (assignmentId !== "git-assignment-07" || !assignment) {
    return { ok: false, message: "CI/CD decisions are only for Assignment 07.", state: prevState };
  }
  const task5 = assignment.tasks.find((t) => t.id === "task-5");
  const expected = task5.decisions;
  const incorrect = [];

  for (const d of expected) {
    if (decisions?.[d.id] !== d.correctOption) {
      incorrect.push(d.label);
    }
  }

  if (incorrect.length > 0) {
    return {
      ok: false,
      message: `Review your answers for: ${incorrect.join(", ")}.`,
      incorrectDecisions: incorrect,
      state: prevState,
    };
  }

  const state = cloneState(prevState);
  state.cicdDecisions = decisions;
  state.cicdValidated = true;
  return {
    ok: true,
    message: "All CI/CD workflow decisions validated.",
    state,
  };
}

module.exports = {
  tokenizeCommand,
  executeVirtualCommand,
  evaluateAssignmentTasks,
  applyEditorSubmission,
  applyPullRequestSubmission,
  applyCicdDecisions,
};
