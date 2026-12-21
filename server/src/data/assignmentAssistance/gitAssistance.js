module.exports = {
  "git-assignment-01": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Before tracking code, Git needs to know who you are. Is your shell currently inside the project folder?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Git stores global author identity settings using its configuration subcommand and the user.name and user.email keys."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Verify that Git is installed, set both global identity keys with quotes around multi-word values, and list the global config to confirm."
    },
    "solution": {
      "title": "Complete Solution — Prepare Your Development Environment",
      "overview": "Navigate into the TaskFlow project directory, verify Git 2.45.1 is installed, configure global user.name and user.email for Aarav Sharma, and list the global configuration to confirm both entries.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Navigate to the project",
          "commands": [
            "cd taskflow"
          ],
          "explanation": "Changes the current working directory from ~ into ~/taskflow so subsequent work takes place inside the TaskFlow project folder.",
          "expectedOutput": "Entered directory ~/taskflow"
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Verify Git installation",
          "commands": [
            "git --version"
          ],
          "explanation": "Queries the Git CLI for its installed version string, confirming Git is available in the environment.",
          "expectedOutput": "git version 2.45.1"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Configure Git username",
          "commands": [
            "git config --global user.name \"Aarav Sharma\""
          ],
          "explanation": "Stores the global author display name in Git configuration. Quotes keep the first and last name together as a single token.",
          "expectedOutput": "Configured user.name=Aarav Sharma"
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Configure Git email",
          "commands": [
            "git config --global user.email \"aarav@example.com\""
          ],
          "explanation": "Stores the global author email address paired with every future commit.",
          "expectedOutput": "Configured user.email=aarav@example.com"
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Verify Git configuration",
          "commands": [
            "git config --global --list"
          ],
          "explanation": "Displays all key=value entries persisted in the global Git configuration scope so you can confirm both name and email.",
          "expectedOutput": "user.name=Aarav Sharma\nuser.email=aarav@example.com"
        }
      ],
      "verificationSteps": [
        "Prompt/cwd shows you entered ~/taskflow.",
        "Version output prints git version 2.45.1.",
        "Global config listing prints both user.name=Aarav Sharma and user.email=aarav@example.com."
      ],
      "troubleshooting": [
        "Unquoted multi-word name: omitting quotes around \"Aarav Sharma\" causes extra arguments and a missing/invalid value error.",
        "Running unsupported Git commands (like git status): TaskFlow is not initialized as a repository yet; this assignment only covers setup and global config.",
        "Unterminated quote or chained commands: execute one single-line command at a time without && or ;.",
        "Missing --global flag: omitting --global fails in this simulator because only --global user.name, --global user.email, and --global --list are supported."
      ]
    }
  },
  "git-assignment-02": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "A plain folder does not track history on its own. How do you turn a directory into a Git repository?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Git separates working changes from the next snapshot using a staging area before recording a commit."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Check repository status after initializing, inspect what is staged before committing, and verify the new commit appears in the log."
    },
    "solution": {
      "title": "Complete Solution — Track and Commit TaskFlow Changes",
      "overview": "Initialize Git inside taskflow, inspect untracked files, stage all three project files, review the staged diff, commit them with \"Add TaskFlow homepage\", and verify the latest commit in history.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Initialize repository",
          "commands": [
            "git init"
          ],
          "explanation": "Creates the .git directory in ~/taskflow so Git can begin tracking changes on the main branch.",
          "expectedOutput": "Initialized empty Git repository in ~/taskflow/.git/"
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Inspect repository status",
          "commands": [
            "git status"
          ],
          "explanation": "Reports the active branch, notes there are no commits yet, and lists untracked files README.md, index.html, and src/.",
          "expectedOutput": "On branch main\n\nNo commits yet\n\nUntracked files:\n  (use \"git add <file>...\" to include in what will be committed)\n        README.md\n        index.html\n        src/"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Stage project changes",
          "commands": [
            "git add ."
          ],
          "explanation": "Stages all untracked files in the current directory (README.md, index.html, and src/App.jsx) into the index.",
          "expectedOutput": "Staged README.md, index.html, and src/App.jsx"
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Review staged changes",
          "commands": [
            "git diff --staged"
          ],
          "explanation": "Displays the exact line-by-line diff of changes queued in the staging area. Plain git diff would miss newly added files.",
          "expectedOutput": "diff --git a/README.md b/README.md\nnew file mode 100644\n--- /dev/null\n+++ b/README.md\n@@ -0,0 +1 @@\n+# TaskFlow\n+\n+A task management application.\n..."
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Create first commit",
          "commands": [
            "git commit -m \"Add TaskFlow homepage\""
          ],
          "explanation": "Creates the initial commit on main with the exact message required by the assignment evaluator.",
          "expectedOutput": "[main abc1234] Add TaskFlow homepage\n 3 files changed"
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Verify commit",
          "commands": [
            "git log -1 --oneline"
          ],
          "explanation": "Shows the most recent commit in concise hash-and-subject format to confirm it was recorded.",
          "expectedOutput": "abc1234 Add TaskFlow homepage"
        }
      ],
      "verificationSteps": [
        "Repository is initialized (~/taskflow/.git/).",
        "All three files are committed under \"Add TaskFlow homepage\".",
        "git log -1 --oneline displays abc1234 Add TaskFlow homepage."
      ],
      "troubleshooting": [
        "\"fatal: not a git repository\": you must run git init before any other Git command in this assignment.",
        "Plain git diff reports no modifications: use --staged (or --cached) to inspect newly staged files before committing.",
        "\"nothing to commit\": stage files with git add . before running git commit.",
        "Task 5 stays incomplete after committing: check exact capitalization and spelling of the message \"Add TaskFlow homepage\"."
      ]
    }
  },
  "git-assignment-03": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Local commits only exist on your machine until you link them to a remote repository. Which URL connects them?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Git uses named remotes—commonly origin—to push local branches and pull updates from teammates."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Confirm your current branch name and remote URL before pushing, and remember that cloning creates a separate local copy while pulling updates an existing one."
    },
    "solution": {
      "title": "Complete Solution — Connect TaskFlow to GitHub",
      "overview": "Add the origin remote URL, verify it verbosely, confirm the active branch is main, push with upstream tracking, clone the repository, enter the cloned copy, switch to main, and pull the teammate's commit.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Connect TaskFlow to GitHub",
          "commands": [
            "git remote add origin https://github.com/taskflow-team/taskflow.git"
          ],
          "explanation": "Registers the hosted GitHub repository under the conventional remote name origin.",
          "expectedOutput": "Configured remote 'origin' -> https://github.com/taskflow-team/taskflow.git"
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Verify remote connection",
          "commands": [
            "git remote -v"
          ],
          "explanation": "Prints both fetch and push URLs for every configured remote so you can catch typos immediately.",
          "expectedOutput": "origin\thttps://github.com/taskflow-team/taskflow.git (fetch)\norigin\thttps://github.com/taskflow-team/taskflow.git (push)"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Check current branch",
          "commands": [
            "git branch --show-current"
          ],
          "explanation": "Outputs just the active branch name to confirm you are pushing main.",
          "expectedOutput": "main"
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Push TaskFlow to GitHub",
          "commands": [
            "git push -u origin main"
          ],
          "explanation": "Uploads the local main commit to origin and configures upstream tracking (-u) to origin/main.",
          "expectedOutput": "To https://github.com/taskflow-team/taskflow.git\n * [new branch]      main -> main\nbranch 'main' set up to track 'origin/main'."
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Clone teammate's TaskFlow repository",
          "commands": [
            "git clone https://github.com/taskflow-team/taskflow.git"
          ],
          "explanation": "Creates a fresh local copy of the published repository with origin pre-configured and a teammate commit waiting on the remote.",
          "expectedOutput": "Cloning into 'taskflow'...\nremote: Enumerating objects: 5, done.\nReceiving objects: 100% (5/5), done."
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Retrieve latest team changes",
          "commands": [
            "cd taskflow",
            "git switch main",
            "git pull"
          ],
          "explanation": "Enters the cloned directory (switching context from primary to cloned), confirms main is checked out, and fast-forward pulls Priya Nair's stylesheet commit f8e9d1c.",
          "expectedOutput": "Switched into cloned directory taskflow/\nAlready on 'main'\nFrom https://github.com/taskflow-team/taskflow.git\n   abc1234..f8e9d1c  main       -> origin/main\nUpdating abc1234..f8e9d1c\nFast-forward\n src/styles.css | 1 +\n 1 file changed, 1 insertion(+)"
        }
      ],
      "verificationSteps": [
        "origin points to https://github.com/taskflow-team/taskflow.git for both fetch and push.",
        "Primary main branch tracks origin/main and has been pushed.",
        "Repository is cloned and the cloned copy has pulled teammate commit f8e9d1c (src/styles.css)."
      ],
      "troubleshooting": [
        "\"warning: You appear to have cloned an empty repository\": complete git push -u origin main before running git clone.",
        "\"cd: taskflow: No such file or directory\": you must clone the repository in Task 5 before changing into the cloned directory.",
        "git pull returns \"Already up to date\": ensure you ran cd taskflow to switch context into the cloned repository first.",
        "\"error: remote origin already exists\": origin was already added; run git remote -v to inspect it."
      ]
    }
  },
  "git-assignment-04": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Developing new features directly on main can destabilize shared code. How do you isolate your work?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Switching to a dedicated branch lets you commit independently, and merging brings those changes back into main."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "When two branches edit the same lines, Git pauses the merge so you can choose the final content and record a merge commit."
    },
    "solution": {
      "title": "Complete Solution — Build and Merge a TaskFlow Feature",
      "overview": "Create and switch to feature/google-login, inspect and commit the Google Login changes, switch to main and attempt the merge, resolve the conflict markers in server/routes/auth.js in the editor, and stage plus commit to finalize the merge.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Create feature branch",
          "commands": [
            "git switch -c feature/google-login",
            "git branch --show-current"
          ],
          "explanation": "Creates feature/google-login from main, checks it out in one step, and verifies it is the active branch.",
          "expectedOutput": "Switched to a new branch 'feature/google-login'\nfeature/google-login"
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Inspect and commit feature",
          "commands": [
            "git status",
            "git diff",
            "git add .",
            "git commit -m \"Add Google login support\""
          ],
          "explanation": "Checks status and diff while on feature/google-login, stages the modified server/routes/auth.js file, and commits it with the required message.",
          "expectedOutput": "On branch feature/google-login\nChanges not staged for commit:\n  modified:   server/routes/auth.js\n...\n[feature/google-login <hash>] Add Google login support"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Merge feature into main",
          "commands": [
            "git switch main",
            "git merge feature/google-login"
          ],
          "explanation": "Switching to main applies the teammate's competing auth commit (9d8e7f6). Merging feature/google-login then triggers a content conflict in server/routes/auth.js.",
          "expectedOutput": "Switched to branch 'main'\nAuto-merging server/routes/auth.js\nCONFLICT (content): Merge conflict in server/routes/auth.js\nAutomatic merge failed; fix conflicts and then commit the result."
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Resolve merge conflict",
          "commands": [],
          "content": "return res.status(401).json({\n  message: \"Invalid credentials\"\n});",
          "explanation": "In the simulated editor for server/routes/auth.js, remove all three conflict marker lines (<<<<<<< HEAD, =======, >>>>>>> feature/google-login) and preserve valid authentication response logic containing res.status and json. Keeping the hardened 401 Invalid credentials response from main preserves security behavior.",
          "expectedOutput": "Saved resolved server/routes/auth.js. Now run `git add server/routes/auth.js` and `git commit` to complete the merge."
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Complete merge",
          "commands": [
            "git add server/routes/auth.js",
            "git commit"
          ],
          "explanation": "Stages the conflict-free auth route file and completes the merge commit using Git's default merge message (Merge branch 'feature/google-login' into main).",
          "expectedOutput": "Staged resolved server/routes/auth.js\n[main <hash>] Merge branch 'feature/google-login' into main"
        }
      ],
      "verificationSteps": [
        "feature/google-login holds the commit \"Add Google login support\".",
        "server/routes/auth.js contains no conflict markers and preserves valid res.status(...).json(...) logic.",
        "main contains a merge commit concluding the integration."
      ],
      "troubleshooting": [
        "Task 1 not complete: make sure you run git branch --show-current while on feature/google-login.",
        "Task 2 not complete: git status and git diff must both be executed while on feature/google-login, and the commit message must be \"Add Google login support\".",
        "\"error: server/routes/auth.js still contains conflict markers\": ensure you deleted all <<<<<<<, =======, and >>>>>>> lines and clicked Save in the editor before staging.",
        "\"error: Committing is not possible because you have unmerged files\": stage server/routes/auth.js after saving it in the editor before running git commit."
      ]
    }
  },
  "git-assignment-05": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Before undoing a mistake in Git, you need to see what changed and when. Where does Git record past snapshots?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Git distinguishes between discarding unstaged edits, amending the latest commit, and creating a safe reverse commit."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Inspect the commit log and diff first, then choose a non-destructive revert when a commit is already part of shared history."
    },
    "solution": {
      "title": "Complete Solution — Investigate and Recover from Git Mistakes",
      "overview": "Inspect history and faulty commit a1b2c3d, check both unstaged and staged diffs, restore src/App.jsx, unstage .env safely, stage README.md and amend the previous commit, and revert a1b2c3d.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Investigate commit history",
          "commands": [
            "git log --oneline",
            "git show a1b2c3d"
          ],
          "explanation": "Prints compact commit history to identify hashes, then inspects commit a1b2c3d to confirm it introduced the login validation bypass bug.",
          "expectedOutput": "0f1e2d3 Initial TaskFlow setup\na1b2c3d Add incorrect login validation\n7c8d9e0 WIP docs update\n---\ncommit a1b2c3d\nAuthor: Developer\nMessage: Add incorrect login validation\n\ndiff --git a/src/auth.js b/src/auth.js\n..."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Inspect unwanted changes",
          "commands": [
            "git diff",
            "git diff --staged"
          ],
          "explanation": "Reveals unstaged debug code in src/App.jsx and README.md updates via git diff, and exposes the accidentally staged .env secrets file via git diff --staged.",
          "expectedOutput": "diff --git a/src/App.jsx b/src/App.jsx\n+++ b/src/App.jsx\n+// accidental debug code\n...\ndiff --git a/.env b/.env\nnew file mode 100644\n+++ b/.env\n+PORT=5000\nJWT_SECRET=local-dev-secret"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Undo unwanted changes",
          "commands": [
            "git restore src/App.jsx",
            "git restore --staged .env"
          ],
          "explanation": "Discards the accidental debug edit in src/App.jsx while using --staged on .env to unstage it without losing the local file.",
          "expectedOutput": "Restored 'src/App.jsx' to last committed state.\nUnstaged '.env' (local working directory changes preserved)."
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Correct previous commit",
          "commands": [
            "git add README.md",
            "git commit --amend -m \"Update TaskFlow project documentation\""
          ],
          "explanation": "Stages the finished README.md and replaces the previous WIP docs commit in place with the required commit message.",
          "expectedOutput": "Staged README.md\n[main <hash>] Update TaskFlow project documentation"
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Safely reverse incorrect commit",
          "commands": [
            "git revert a1b2c3d"
          ],
          "explanation": "Creates a new inverse commit that undoes the buggy login validation in a1b2c3d while preserving full commit history.",
          "expectedOutput": "[main <hash>] Revert \"Add incorrect login validation\"\n 1 file changed"
        }
      ],
      "verificationSteps": [
        "src/App.jsx debug modification is discarded.",
        ".env is unstaged and still present in workingFiles.",
        "Previous commit is amended to \"Update TaskFlow project documentation\".",
        "New revert commit exists for a1b2c3d."
      ],
      "troubleshooting": [
        "\"Stage README.md first\": make sure git add README.md runs before git commit --amend.",
        "\"error: pathspec '.env' is not staged\": .env has already been unstaged; do not run git restore .env without --staged or you would risk losing local config in a real repo.",
        "\"fatal: bad revision\": double-check the exact commit hash a1b2c3d from git log --oneline.",
        "Forgetting git diff --staged: both unstaged and staged diffs must be checked to finish Task 2."
      ]
    }
  },
  "git-assignment-06": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Team workflows rely on reviewing changes before they land in main. What mechanism proposes a branch for review?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Pushing a feature branch lets you open a pull request, while README.md and .gitignore document and protect the repo."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Keep temporary or secret files out of version control with .gitignore patterns, and clearly describe your branch changes in the pull request."
    },
    "solution": {
      "title": "Complete Solution — Prepare TaskFlow for Team Collaboration",
      "overview": "Update main and create feature/password-reset, commit and push the feature, open Pull Request #42 on simulated GitHub, document TaskFlow in README.md, and configure all seven required .gitignore patterns.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Prepare feature branch",
          "commands": [
            "git switch main",
            "git pull",
            "git switch -c feature/password-reset"
          ],
          "explanation": "Moves off feature/old-cleanup onto main, pulls teammate commit c4d5e6f (src/config.js), and creates feature/password-reset from the latest main.",
          "expectedOutput": "Switched to branch 'main'\nUpdating b1c2d3e..c4d5e6f\nFast-forward\n src/config.js | 1 +\n 1 file changed\nSwitched to a new branch 'feature/password-reset'"
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Commit and publish feature",
          "commands": [
            "git add .",
            "git commit -m \"Add password reset flow\"",
            "git push -u origin feature/password-reset"
          ],
          "explanation": "Stages src/pages/ResetPassword.jsx, commits with the exact required message, and publishes feature/password-reset to origin with tracking enabled.",
          "expectedOutput": "Staged all modified files.\n[feature/password-reset <hash>] Add password reset flow\nTo https://github.com/taskflow-team/taskflow.git\n * [new branch]      feature/password-reset -> feature/password-reset"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Create pull request via simulated GitHub",
          "commands": [],
          "content": "Source branch: feature/password-reset\nTarget branch: main\nTitle: Add password reset functionality\nDescription: Added the password reset flow (ResetPassword page) so users can securely recover account access. Tested form rendering and branch build locally.",
          "explanation": "Matches the exact required branches and title, and supplies a clear description well over the 20-character minimum explaining what, why, and how it was tested.",
          "expectedOutput": "Pull Request #42 created on simulated GitHub."
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Document TaskFlow README",
          "commands": [],
          "content": "# TaskFlow\n\nTaskFlow is a collaborative task management application for engineering teams.\n\n## Getting Started\n\n1. Clone the repository and install dependencies with `npm install`.\n2. Copy `.env.example` to `.env`.\n3. Run the development server with `npm run dev`.\n\n## Configuration\n\nStore local environment settings such as `PORT` and `JWT_SECRET` inside `.env`. Never commit real secrets; keep `.env.example` updated as a template.",
          "explanation": "Includes the three required Markdown headings (# TaskFlow, ## Getting Started, ## Configuration) and meaningful onboarding instructions exceeding the 80-character minimum.",
          "expectedOutput": "README.md saved and validated."
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Protect repository with .gitignore",
          "commands": [],
          "content": "node_modules/\n.env\n.env.*\n!.env.example\ndist/\nbuild/\n*.log",
          "explanation": "Excludes dependencies, secrets (all .env variants), compiled outputs, and log files while using the negation rule !.env.example so the template stays version-controlled.",
          "expectedOutput": ".gitignore saved and all seven patterns validated."
        }
      ],
      "verificationSteps": [
        "main was updated via git pull before creating feature/password-reset.",
        "feature/password-reset was committed with \"Add password reset flow\" and pushed to origin.",
        "Pull Request #42 is validated with exact title and branches.",
        "README.md includes # TaskFlow, ## Getting Started, and ## Configuration.",
        ".gitignore contains all seven required patterns including !.env.example."
      ],
      "troubleshooting": [
        "\"Push feature/password-reset to origin before creating a Pull Request\": complete Task 2 push before submitting the PR form.",
        "README validation fails: verify exact heading levels (# TaskFlow, ## Getting Started, ## Configuration) and make sure total length is at least 80 characters.",
        ".gitignore missing patterns: put each pattern on its own line with trailing slashes on node_modules/, dist/, and build/, and include the negation !.env.example.",
        "PR rejected for description: write at least 20 characters explaining what changed, why it is needed, and how it was tested."
      ]
    }
  },
  "git-assignment-07": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Shipping code safely starts with verifying what is modified locally before anything reaches the pipeline. What changed in your working tree?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Once changes are committed and pushed to a feature branch, a pull request triggers automated checks."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Review your local diff, open the pull request for review, and trace how CI builds and tests run before deployment."
    },
    "solution": {
      "title": "Complete Solution — Take TaskFlow from Development to Deployment",
      "overview": "Inspect, stage, commit, and push feature/task-filtering, submit Pull Request #48 to trigger CI, and select the correct DevOps answers for all four CI/CD workflow decisions.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Inspect local changes",
          "commands": [
            "git status",
            "git diff"
          ],
          "explanation": "Confirms you are on feature/task-filtering and displays the new TaskFilter component modifications before staging.",
          "expectedOutput": "On branch feature/task-filtering\nChanges not staged for commit:\n  modified:   src/components/TaskFilter.jsx\n---\ndiff --git a/src/components/TaskFilter.jsx b/src/components/TaskFilter.jsx\n..."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Stage and commit",
          "commands": [
            "git add .",
            "git commit -m \"Add task filtering\""
          ],
          "explanation": "Stages src/components/TaskFilter.jsx and creates the commit with the exact message expected by the validator.",
          "expectedOutput": "Staged src/components/TaskFilter.jsx\n[feature/task-filtering <hash>] Add task filtering"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Push feature branch",
          "commands": [
            "git push -u origin feature/task-filtering"
          ],
          "explanation": "Publishes feature/task-filtering to origin so the team can review it and CI can run automated checks.",
          "expectedOutput": "To https://github.com/taskflow-team/taskflow.git\n * [new branch]      feature/task-filtering -> feature/task-filtering"
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Submit changes for review via simulated GitHub PR",
          "commands": [],
          "content": "Source branch: feature/task-filtering\nTarget branch: main\nTitle: Add task filtering\nDescription: Added the TaskFilter dropdown component so users can filter tasks by status (all or completed).",
          "explanation": "Opens Pull Request #48 from feature/task-filtering into main with the exact title and a description exceeding 15 characters.",
          "expectedOutput": "Pull Request #48 opened and CI workflow triggered."
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Understand CI/CD pipeline",
          "commands": [],
          "content": "decisionA (option 1): Investigate the failure first and do not merge the pull request until checks pass\ndecisionB (option 2): The changes can be merged into main\ndecisionC (option 1): No, the changes do not automatically become live without a deployment workflow\ndecisionD (option 2): Continuous Delivery",
          "explanation": "CI protects main when tests fail (A), green approved PRs are ready to merge (B), git push only deploys if a deployment workflow exists (C), and keeping validated releases ready with manual production approval defines Continuous Delivery (D).",
          "expectedOutput": "All CI/CD workflow decisions validated."
        }
      ],
      "verificationSteps": [
        "Both git status and git diff ran on feature/task-filtering.",
        "Commit \"Add task filtering\" is pushed to origin.",
        "Pull Request #48 is validated with source feature/task-filtering, target main, and title \"Add task filtering\".",
        "All four CI/CD decisions (A=1, B=2, C=1, D=2) pass validation."
      ],
      "troubleshooting": [
        "\"Stage and commit your task filtering changes before pushing\": the commit message must match \"Add task filtering\" exactly.",
        "PR submission rejected: push feature/task-filtering first and provide a description of at least 15 characters.",
        "Decision D confusion: Continuous Delivery uses manual approval before production; Continuous Deployment releases automatically without manual approval."
      ]
    }
  }
};
