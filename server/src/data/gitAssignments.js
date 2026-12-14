/**
 * DevOps Learning Platform — 7 Practical Git Assignments
 * Authoritative content preserved verbatim (completion-based validation, no scoring).
 * Learner-facing task prompts describe the problem and goal without revealing answers.
 */

const GIT_ASSIGNMENTS = [
  {
    id: "git-assignment-01",
    number: "01",
    title: "ASSIGNMENT 01 — Prepare Your Development Environment",
    shortTitle: "Prepare Your Development Environment",
    level: "Beginner",
    subtopicNumber: "01",
    subtopicId: "git-01",
    subtopicTitle: "Introduction to Git & Setup",
    scenario:
      "You have joined a software development company as a junior developer.\n\nYour team is working on a task management application called TaskFlow.\n\nBefore you start working on the application, you need to prepare your development environment.\n\nYour first responsibility is to make sure Git is installed and configured correctly.",
    objective: "Prepare your development environment so that Git is ready to use.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Navigate to the project",
        type: "terminal",
        problem: "You are currently in your home directory (~). The TaskFlow project folder is located here.",
        instruction: "Enter the `taskflow` project directory.",
        hints: [
          "Think about the shell command used to change your current working directory.",
          "You need to navigate into the `taskflow` directory from `~`.",
          "Use the `cd` command followed by the project directory name.",
        ],
        commands: ["cd taskflow"],
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Verify Git installation",
        type: "terminal",
        problem: "Before configuring Git, confirm that Git is installed and available in your terminal.",
        instruction: "Check whether Git is installed and display the installed version.",
        hints: [
          "Most CLI tools provide a version flag to verify installation.",
          "Run `git` with the version flag to print the installed Git version.",
          "Pass `--version` to the `git` command.",
        ],
        commands: ["git --version"],
        exampleOutput: "git version 2.45.1",
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Configure Git username",
        type: "terminal",
        problem: "Every Git commit records an author name. Set your global Git username to `Aarav Sharma`.",
        instruction: "Configure your Git global `user.name` using the identity `Aarav Sharma`.",
        hints: [
          "Git settings are managed with the `git config` command.",
          "Use the `--global` scope to set `user.name`.",
          'Wrap multi-word names in quotes when setting `user.name` with `git config --global`.',
        ],
        commands: ['git config --global user.name "Aarav Sharma"'],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Configure Git email",
        type: "terminal",
        problem: "Commits also require an author email address. Set your global Git email to `aarav@example.com`.",
        instruction: "Set your global Git `user.email` to `aarav@example.com`.",
        hints: [
          "Use the same `git config` command used for your username.",
          "Target the `user.email` key at the `--global` level.",
          'Set `user.email` to `"aarav@example.com"` using `git config --global`.',
        ],
        commands: ['git config --global user.email "aarav@example.com"'],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Verify Git configuration",
        type: "terminal",
        problem: "You have configured your Git username and email. Before continuing, verify that both configuration values have been saved correctly.",
        instruction: "Use the appropriate Git command to display your global configuration.",
        hints: [
          "The `git config` command can also list saved settings.",
          "Combine the global scope flag with the list flag.",
          "Run `git config` with `--global` and `--list`.",
        ],
        commands: ["git config --global --list"],
        exampleOutput: "user.name=Aarav Sharma\nuser.email=aarav@example.com",
      },
    ],
    completionCriteria: [
      "Project directory successfully entered.",
      "Git installation verified.",
      "Git username configured.",
      "Git email configured.",
      "Git configuration successfully verified.",
    ],
    completionNote:
      "The assignment is completed only when all five tasks are successfully validated.",
  },
  {
    id: "git-assignment-02",
    number: "02",
    title: "ASSIGNMENT 02 — Track and Commit TaskFlow Changes",
    shortTitle: "Track and Commit TaskFlow Changes",
    level: "Beginner",
    subtopicNumber: "02",
    subtopicId: "git-02",
    subtopicTitle: "Git Basics & Tracking Changes",
    scenario:
      "You have prepared your development environment and are now ready to start working on TaskFlow.\n\nYou have created the application homepage and updated the README file.\n\nBefore continuing development, your team expects you to initialize Git, inspect the project, stage the changes, review them, and create your first commit.",
    objective:
      "Initialize Git, inspect untracked files, stage the changes, review the staged diff, create your first commit, and verify the commit history.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Initialize repository",
        type: "terminal",
        problem: "The `taskflow` directory is not yet tracked by Git.",
        instruction: "Initialize a new empty Git repository in the current project directory.",
        hints: [
          "Start by turning this directory into a Git repository.",
          "Which Git subcommand initializes a `.git` repository?",
          "Run `git` with the `init` subcommand.",
        ],
        commands: ["git init"],
        exampleOutput: "Initialized empty Git repository",
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Inspect repository status",
        type: "terminal",
        problem: "Check which files exist in the working directory and whether any are tracked or staged.",
        instruction: "Inspect the current repository status to view untracked files.",
        hints: [
          "You need a read-only command that summarizes the working tree and staging area.",
          "Use the `status` subcommand.",
          "Run `git status`.",
        ],
        commands: ["git status"],
        exampleOutputLabel: "Example output should show untracked files such as:",
        exampleOutput: "README.md\nindex.html\nsrc/",
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Stage project changes",
        type: "terminal",
        problem: "All untracked TaskFlow files (`README.md`, `index.html`, and `src/`) need to be prepared for your first commit.",
        instruction: "Stage all project changes in the working directory.",
        hints: [
          "Files must be added to the staging area before committing.",
          "Use `git add` with a target that includes everything in the current directory.",
          "Use `.` as the pathspec with `git add`.",
        ],
        commands: ["git add ."],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Review staged changes",
        type: "terminal",
        problem: "Before committing, inspect the exact contents currently in the staging area.",
        instruction: "Review the diff of your staged changes.",
        hints: [
          "Untracked files that were just staged do not appear in a plain `git diff`.",
          "Pass a flag to `git diff` that targets the staging area.",
          "Use `--staged` with `git diff`.",
        ],
        commands: ["git diff --staged"],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Create first commit",
        type: "terminal",
        problem: "Your staged changes are ready to be recorded in Git history.",
        instruction: 'Create the first commit with the message `"Add TaskFlow homepage"`.',
        hints: [
          "Use the `git commit` command with an inline message flag.",
          "Pass `-m` followed by the required commit message in quotes.",
          'The required commit message is `"Add TaskFlow homepage"`.',
        ],
        commands: ['git commit -m "Add TaskFlow homepage"'],
        exampleOutput: "[main abc1234] Add TaskFlow homepage\n3 files changed",
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Verify commit",
        type: "terminal",
        problem: "Confirm that your new commit appears at the top of the repository history.",
        instruction: "Display the latest commit in a compact one-line format.",
        hints: [
          "Use `git log` to inspect commit history.",
          "Limit the output to 1 commit and use a compact one-line flag.",
          "Combine `-1` and `--oneline` with `git log`.",
        ],
        commands: ["git log -1 --oneline"],
        exampleOutput: "abc1234 Add TaskFlow homepage",
      },
    ],
    completionCriteria: [
      "Repository initialized — Git repository exists.",
      "Repository inspected — Status command succeeds.",
      "Files staged — Expected files are in the staging area.",
      "Changes reviewed — Staged diff is displayed.",
      "Commit created — Commit exists with the correct message.",
      "Commit verified — Latest commit appears in history.",
    ],
  },
  {
    id: "git-assignment-03",
    number: "03",
    title: "ASSIGNMENT 03 — Connect TaskFlow to GitHub",
    shortTitle: "Connect TaskFlow to GitHub",
    level: "Beginner",
    subtopicNumber: "03",
    subtopicId: "git-03",
    subtopicTitle: "GitHub & Remote Repositories",
    scenario:
      "TaskFlow now has its first commit.\n\nYour team lead wants the project published on GitHub so other developers can access it.\n\nYour responsibility is to connect the local repository to GitHub, publish the project, clone a teammate's repository, and retrieve the latest team changes.",
    objective:
      "Connect the local TaskFlow repository to GitHub, publish the main branch, clone the repository, and pull the latest teammate updates.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Connect TaskFlow to GitHub",
        type: "terminal",
        problem: "Your local repository is not yet linked to the remote GitHub repository at `https://github.com/taskflow-team/taskflow.git`.",
        instruction: "Add a remote named `origin` pointing to `https://github.com/taskflow-team/taskflow.git`.",
        hints: [
          "Use `git remote add` to register a remote repository.",
          "Name the remote `origin` and pass the repository URL.",
          "Target URL: `https://github.com/taskflow-team/taskflow.git`.",
        ],
        commands: [
          "git remote add origin https://github.com/taskflow-team/taskflow.git",
        ],
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Verify remote connection",
        type: "terminal",
        problem: "Confirm that both the fetch and push URLs are configured properly.",
        instruction: "List your configured remotes in verbose mode.",
        hints: [
          "Use `git remote` with a verbose flag.",
          "Pass `-v` to `git remote`.",
          "Run `git remote -v`.",
        ],
        commands: ["git remote -v"],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Check current branch",
        type: "terminal",
        problem: "Verify which branch you are currently on before pushing to GitHub.",
        instruction: "Display only the name of the current branch.",
        hints: [
          "Use `git branch` with a flag that prints only the active branch name.",
          "The flag is `--show-current`.",
          "Run `git branch --show-current`.",
        ],
        commands: ["git branch --show-current"],
        exampleOutput: "main",
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Push TaskFlow to GitHub",
        type: "terminal",
        problem: "Publish the local `main` branch to `origin` and configure upstream tracking.",
        instruction: "Push `main` to `origin` while setting upstream tracking.",
        hints: [
          "Use `git push` with the upstream tracking flag.",
          "Pass `-u`, the remote name `origin`, and branch `main`.",
          "Run `git push -u origin main`.",
        ],
        commands: ["git push -u origin main"],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Clone teammate's TaskFlow repository",
        type: "terminal",
        problem: "Simulate cloning the shared TaskFlow repository (`https://github.com/taskflow-team/taskflow.git`) into a fresh local copy.",
        instruction: "Clone the TaskFlow repository URL.",
        hints: [
          "Use `git clone` followed by the repository URL.",
          "Use `https://github.com/taskflow-team/taskflow.git`.",
          "Run `git clone https://github.com/taskflow-team/taskflow.git`.",
        ],
        commands: [
          "git clone https://github.com/taskflow-team/taskflow.git",
        ],
        exampleOutput: "Cloning into 'taskflow'...",
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Retrieve latest team changes",
        type: "terminal",
        problem: "Enter the newly cloned `taskflow` directory, ensure you are on `main`, and pull the latest teammate commit from `origin`.",
        instruction: "Execute three sequential commands: enter `taskflow`, switch to `main`, and pull remote updates.",
        hints: [
          "First enter the cloned `taskflow` folder with `cd`.",
          "Next ensure you are on `main` using `git switch`.",
          "Finally retrieve and integrate updates with `git pull`.",
        ],
        commands: ["cd taskflow", "git switch main", "git pull"],
      },
    ],
    completionCriteria: [
      "Remote connection — Correct origin URL configured.",
      "Remote verification — Fetch and push URLs match.",
      "Branch verification — Current branch is main.",
      "Publishing — Local commits are available on the remote.",
      "Cloning — Local TaskFlow copy is created.",
      "Synchronization — Latest remote changes are integrated.",
    ],
  },
  {
    id: "git-assignment-04",
    number: "04",
    title: "ASSIGNMENT 04 — Build and Merge a TaskFlow Feature",
    shortTitle: "Build and Merge a TaskFlow Feature",
    level: "Intermediate",
    subtopicNumber: "04",
    subtopicId: "git-04",
    subtopicTitle: "Branching, Merging & Conflict Resolution",
    scenario:
      "Your team wants to introduce Google Login into TaskFlow.\n\nYou have been assigned the feature.\n\nYou must develop the feature in a separate branch, commit your changes, and merge it into the main branch.\n\nHowever, another developer has modified the authentication system on the main branch. This causes a merge conflict that you must resolve.",
    objective:
      "Create a feature branch, commit the Google Login changes, merge into main, resolve the merge conflict in server/routes/auth.js, and complete the merge commit.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Create feature branch",
        type: "terminal",
        problem: "Isolate your Google Login feature work on a new branch named `feature/google-login`, then confirm the active branch.",
        instruction: "Create and switch to `feature/google-login`, then display the current branch name.",
        hints: [
          "Use `git switch -c <branch>` to create and switch in one step.",
          "Branch name: `feature/google-login`.",
          "Then verify with `git branch --show-current`.",
        ],
        commands: [
          "git switch -c feature/google-login",
          "git branch --show-current",
        ],
        exampleOutput: "feature/google-login",
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Inspect and commit feature",
        type: "terminal",
        problem: 'Inspect your working tree and diff on `feature/google-login`, stage all changes, and commit with `"Add Google login support"`.',
        instruction: "Run status, inspect diff, stage all changes, and commit with the required message.",
        hints: [
          "Start by checking `git status` and `git diff`.",
          "Stage the modified file with `git add .`.",
          'Commit using `-m "Add Google login support"`.',
        ],
        commands: [
          "git status",
          "git diff",
          "git add .",
          'git commit -m "Add Google login support"',
        ],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Merge feature into main",
        type: "terminal",
        problem: "Switch back to `main` and attempt to merge `feature/google-login`. A teammate's change on `main` will trigger a merge conflict.",
        instruction: "Switch to `main` and merge `feature/google-login`.",
        hints: [
          "Use `git switch main` first.",
          "Then run `git merge` targeting `feature/google-login`.",
          "Expect a merge conflict in `server/routes/auth.js`.",
        ],
        commands: ["git switch main", "git merge feature/google-login"],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Resolve merge conflict",
        type: "editor",
        targetFile: "server/routes/auth.js",
        problem: "The merge produced conflict markers in `server/routes/auth.js`.",
        instruction:
          "Use the simulated file editor to resolve the conflict in `server/routes/auth.js`. Understand the conflicting changes, preserve the intended authentication behaviour, remove all conflict markers, and save the resolved file.",
        hints: [
          "Look for `<<<<<<< HEAD`, `=======`, and `>>>>>>> feature/google-login`.",
          "Keep valid authentication response logic (`res.status(...).json(...)`).",
          "Delete all three conflict marker lines before saving.",
        ],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Complete merge",
        type: "terminal",
        problem: "Now that `server/routes/auth.js` is resolved, stage the file and record the merge commit.",
        instruction: "Stage `server/routes/auth.js` and complete the merge commit.",
        hints: [
          "Stage the resolved file using `git add server/routes/auth.js`.",
          "Complete the merge by running `git commit`.",
          "Run `git add server/routes/auth.js` then `git commit`.",
        ],
        commands: ["git add server/routes/auth.js", "git commit"],
      },
    ],
    completionCriteria: [
      "Feature branch successfully created and checked out.",
      "Feature changes staged and committed.",
      "Correct merge attempted.",
      "Conflict markers removed and intended logic preserved.",
      "Resolved file staged.",
      "Merge commit successfully created.",
    ],
  },
  {
    id: "git-assignment-05",
    number: "05",
    title: "ASSIGNMENT 05 — Investigate and Recover from Git Mistakes",
    shortTitle: "Investigate and Recover from Git Mistakes",
    level: "Intermediate",
    subtopicNumber: "05",
    subtopicId: "git-05",
    subtopicTitle: "Git History & Undoing Mistakes",
    scenario:
      "While working on TaskFlow, you discover that some recent changes are incorrect.\n\nYou also notice that unnecessary files have been staged.\n\nYour responsibility is to investigate the repository history, identify the unwanted changes, and recover safely without losing important work.",
    objective:
      "Inspect repository history and diffs, restore unwanted changes, unstage .env safely, amend the documentation commit, and revert the faulty commit.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Investigate commit history",
        type: "terminal",
        problem: "Inspect the repository commit history in compact form, then inspect the faulty commit `a1b2c3d`.",
        instruction: "View the one-line commit log and inspect commit `a1b2c3d`.",
        hints: [
          "Use `git log --oneline` to list commits compactly.",
          "Use `git show` with the commit hash `a1b2c3d`.",
          "Run `git log --oneline` followed by `git show a1b2c3d`.",
        ],
        commands: ["git log --oneline", "git show a1b2c3d"],
        exampleOutput:
          "Author: Developer\nMessage: Add incorrect login validation",
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Inspect unwanted changes",
        type: "terminal",
        problem: "Check both unstaged modifications (`src/App.jsx`) and staged changes (`.env`).",
        instruction: "Inspect unstaged diffs and staged diffs.",
        hints: [
          "Use `git diff` to see unstaged changes.",
          "Use `git diff` with `--staged` to inspect staged changes.",
          "Run both `git diff` and `git diff --staged`.",
        ],
        commands: ["git diff", "git diff --staged"],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Undo unwanted changes",
        type: "terminal",
        problem: "Discard the accidental debug modification in `src/App.jsx`, and unstage `.env` without deleting your local `.env` file.",
        instruction: "Restore `src/App.jsx` and unstage `.env` safely.",
        hints: [
          "Use `git restore <file>` to discard unstaged working-directory changes.",
          "Add `--staged` to `git restore` to unstage `.env` while keeping local changes.",
          "Run `git restore src/App.jsx` then `git restore --staged .env`.",
        ],
        commands: ["git restore src/App.jsx", "git restore --staged .env"],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Correct previous commit",
        type: "terminal",
        problem: 'Stage `README.md` and update the previous commit in-place with message `"Update TaskFlow project documentation"`.',
        instruction: "Stage `README.md` and amend the previous commit.",
        hints: [
          "Stage `README.md` with `git add README.md`.",
          "Use `git commit --amend -m \"...\"` to replace the previous commit.",
          'Message: `"Update TaskFlow project documentation"`.',
        ],
        commands: [
          "git add README.md",
          'git commit --amend -m "Update TaskFlow project documentation"',
        ],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Safely reverse incorrect commit",
        type: "terminal",
        problem: "Safely undo the faulty commit `a1b2c3d` by creating a new inverse commit in history.",
        instruction: "Revert commit `a1b2c3d`.",
        hints: [
          "Unlike `reset`, `git revert` preserves history by creating a new commit.",
          "Pass commit hash `a1b2c3d` to `git revert`.",
          "Run `git revert a1b2c3d`.",
        ],
        commands: ["git revert a1b2c3d"],
      },
    ],
    completionCriteria: [
      "Commit history successfully inspected.",
      "Selected commit successfully investigated.",
      "Unwanted changes inspected.",
      "Unwanted file modification restored.",
      ".env successfully unstaged while preserving its local changes.",
      "Previous commit successfully corrected.",
      "Incorrect commit safely reversed.",
    ],
  },
  {
    id: "git-assignment-06",
    number: "06",
    title: "ASSIGNMENT 06 — Prepare TaskFlow for Team Collaboration",
    shortTitle: "Prepare TaskFlow for Team Collaboration",
    level: "Intermediate",
    subtopicNumber: "06",
    subtopicId: "git-06",
    subtopicTitle: "Team Collaboration & Repository Management",
    scenario:
      "TaskFlow is growing, and more developers are joining the team.\n\nYour responsibility is to prepare the repository for team collaboration.\n\nYou need to publish a feature branch, create a pull request, document the project, and prevent unnecessary or sensitive files from being included in the repository.",
    objective:
      "Update main, create and publish a feature branch, open a Pull Request via simulated GitHub, write TaskFlow README documentation, and configure .gitignore.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Prepare feature branch",
        type: "terminal",
        problem: "Switch to `main`, pull the latest remote changes, and create a new branch `feature/password-reset`.",
        instruction: "Update `main` and create `feature/password-reset`.",
        hints: [
          "First switch to `main` and run `git pull`.",
          "Then create and switch to `feature/password-reset`.",
          "Use `git switch -c feature/password-reset`.",
        ],
        commands: [
          "git switch main",
          "git pull",
          "git switch -c feature/password-reset",
        ],
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Commit and publish feature",
        type: "terminal",
        problem: 'Stage your password reset changes, commit with `"Add password reset flow"`, and push `feature/password-reset` to `origin`.',
        instruction: "Stage, commit, and push `feature/password-reset`.",
        hints: [
          "Stage with `git add .`.",
          'Commit with `git commit -m "Add password reset flow"`.',
          "Push with `git push -u origin feature/password-reset`.",
        ],
        commands: [
          "git add .",
          'git commit -m "Add password reset flow"',
          "git push -u origin feature/password-reset",
        ],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Create pull request via simulated GitHub",
        type: "pull_request",
        problem: "Your feature branch is pushed. Open a Pull Request for team review.",
        instruction:
          'Use the simulated GitHub interface to create a Pull Request from `feature/password-reset` into `main` titled `"Add password reset functionality"` with a meaningful description.',
        hints: [
          "Source branch is `feature/password-reset` and target branch is `main`.",
          'Title must be `"Add password reset functionality"`.',
          "Include what was added, why it is needed, and how it was tested in the description.",
        ],
        expectedPR: {
          sourceBranch: "feature/password-reset",
          targetBranch: "main",
          title: "Add password reset functionality",
        },
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Document TaskFlow README",
        type: "editor",
        targetFile: "README.md",
        problem: "New teammates need clear setup documentation in `README.md`.",
        instruction:
          "Document TaskFlow in `README.md` including `# TaskFlow`, `## Getting Started` (setup steps), and `## Configuration` sections.",
        hints: [
          "Start with `# TaskFlow` and a short application summary.",
          "Include `## Getting Started` with numbered setup steps.",
          "Include `## Configuration` explaining local environment settings.",
        ],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Protect repository with .gitignore",
        type: "editor",
        targetFile: ".gitignore",
        problem: "Prevent dependencies, secrets, build outputs, and logs from being tracked, while keeping `.env.example` tracked.",
        instruction:
          "Configure `.gitignore` with all seven required patterns (including `node_modules/`, `.env`, `.env.*`, `!.env.example`, `dist/`, `build/`, and `*.log`).",
        hints: [
          "Ignore `node_modules/`, `dist/`, `build/`, and `*.log`.",
          "Ignore `.env` and `.env.*`.",
          "Add an exception pattern `!.env.example` so the template remains tracked.",
        ],
      },
    ],
    completionCriteria: [
      "Feature branch preparation — Latest main changes retrieved and feature branch created.",
      "Feature publishing — Feature committed and pushed.",
      "Pull request — Correct source and target branches with a meaningful description.",
      "README — Required sections and meaningful content.",
      ".gitignore — All required patterns and the .env.example exception are present.",
    ],
  },
  {
    id: "git-assignment-07",
    number: "07",
    title: "ASSIGNMENT 07 — Take TaskFlow from Development to Deployment",
    shortTitle: "Take TaskFlow from Development to Deployment",
    level: "Intermediate",
    subtopicNumber: "07",
    subtopicId: "git-07",
    subtopicTitle: "Git in a Real DevOps Workflow",
    scenario:
      "Your team is preparing a new TaskFlow feature for release.\n\nYou have been assigned the Task Filtering feature, which allows users to filter tasks based on their status.\n\nYour responsibility is to follow the DevOps workflow: inspect and commit changes, push the feature branch, submit a pull request, understand automated checks, and understand how deployment happens.",
    objective:
      "Inspect and commit Task Filtering changes, push the feature branch, submit a Pull Request, and demonstrate CI/CD workflow decisions.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Inspect local changes",
        type: "terminal",
        problem: "You are on `feature/task-filtering` with modified task-filtering files.",
        instruction: "Inspect the repository status and view the unstaged diff.",
        hints: [
          "Check which files are modified with `git status`.",
          "Inspect the code changes using `git diff`.",
          "Run `git status` then `git diff`.",
        ],
        commands: ["git status", "git diff"],
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Stage and commit",
        type: "terminal",
        problem: 'Your changes are reviewed and ready to commit with `"Add task filtering"`.',
        instruction: "Stage all modified files and create the commit.",
        hints: [
          "Stage changes with `git add .`.",
          'Commit with `-m "Add task filtering"`.',
          'Run `git add .` then `git commit -m "Add task filtering"`.',
        ],
        commands: ["git add .", 'git commit -m "Add task filtering"'],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Push feature branch",
        type: "terminal",
        problem: "Publish `feature/task-filtering` to `origin` so the team and CI pipeline can access it.",
        instruction: "Push `feature/task-filtering` to `origin` with upstream tracking.",
        hints: [
          "Use `git push -u` with remote `origin`.",
          "Specify the branch `feature/task-filtering`.",
          "Run `git push -u origin feature/task-filtering`.",
        ],
        commands: ["git push -u origin feature/task-filtering"],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Submit changes for review via simulated GitHub PR",
        type: "pull_request",
        problem: "Open a Pull Request on simulated GitHub to trigger automated CI checks.",
        instruction:
          'Create a Pull Request from `feature/task-filtering` into `main` titled `"Add task filtering"` with a clear description.',
        hints: [
          "Source branch is `feature/task-filtering` and target branch is `main`.",
          'Title must be `"Add task filtering"`.',
          "Explain the task filtering feature and changes in the description.",
        ],
        expectedPR: {
          sourceBranch: "feature/task-filtering",
          targetBranch: "main",
          title: "Add task filtering",
        },
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Understand CI/CD pipeline",
        type: "cicd_decisions",
        problem: "Review the simulated CI/CD pipeline stages and decide the proper DevOps response for each scenario.",
        instruction:
          "Review the simulated CI/CD pipeline and answer all four workflow decisions.",
        hints: [
          "Never merge a pull request when automated CI tests fail.",
          "Code only deploys automatically if a CD deployment workflow is configured.",
          "Keeping validated releases ready and requiring manual approval for production is Continuous Delivery.",
        ],
        decisions: [
          {
            id: "decisionA",
            label: "Decision A — Tests fail",
            prompt:
              "Automated CI tests fail on the pull request. What should happen next?",
            options: [
              "Merge the pull request anyway and fix tests in production",
              "Investigate the failure first and do not merge the pull request until checks pass",
              "Delete the feature branch immediately without inspecting logs",
              "Disable automated testing in the CI workflow",
            ],
            correctOption: 1,
          },
          {
            id: "decisionB",
            label: "Decision B — Checks pass and PR is approved",
            prompt:
              "All CI checks pass and a teammate approves the pull request. What is the next step?",
            options: [
              "Keep the code unmerged indefinitely",
              "Force push directly to overwrite main history",
              "The changes can be merged into main",
              "Re-initialize the Git repository",
            ],
            correctOption: 2,
          },
          {
            id: "decisionC",
            label:
              "Decision C — Code is pushed but no deployment workflow exists",
            prompt:
              "Code is pushed to the repository, but no deployment workflow is configured. Do the changes automatically go live?",
            options: [
              "Yes, GitHub automatically deploys every push to production",
              "No, the changes do not automatically become live without a deployment workflow",
              "Yes, git push always restarts production servers",
              "Only README changes go live automatically",
            ],
            correctOption: 1,
          },
          {
            id: "decisionD",
            label: "Decision D — Manual production approval is required",
            prompt:
              "Validated changes are kept ready to release, and a manual approval step triggers production deployment. Which practice is this?",
            options: [
              "Continuous Integration only",
              "Continuous Deployment",
              "Continuous Delivery",
              "Manual version control",
            ],
            correctOption: 2,
          },
        ],
      },
    ],
    completionCriteria: [
      "Local changes successfully inspected.",
      "Feature commit created.",
      "Feature branch published.",
      "Pull request created with correct details.",
      "CI understanding demonstrated.",
      "CD understanding demonstrated.",
      "Deployment awareness demonstrated.",
    ],
  },
];

function getAssignmentById(assignmentId) {
  return GIT_ASSIGNMENTS.find((a) => a.id === assignmentId) || null;
}

/**
 * Strip answer-revealing fields before sending assignment metadata to the learner.
 */
function sanitizeAssignmentForLearner(assignment) {
  if (!assignment) return null;
  return {
    ...assignment,
    tasks: assignment.tasks.map((t) => {
      const { commands, exampleOutput, exampleOutputLabel, expectedPR, ...safeTask } = t;
      if (safeTask.type === "cicd_decisions" && Array.isArray(safeTask.decisions)) {
        safeTask.decisions = safeTask.decisions.map(({ correctOption, ...safeDec }) => safeDec);
      }
      return safeTask;
    }),
  };
}

function createInitialRepoState(assignmentId) {
  switch (assignmentId) {
    case "git-assignment-01":
      return {
        assignmentId,
        cwd: "~",
        availableDirs: ["taskflow"],
        gitInstalled: true,
        gitVersion: "2.45.1",
        versionChecked: false,
        configListed: false,
        gitConfig: {},
      };

    case "git-assignment-02":
      return {
        assignmentId,
        cwd: "taskflow",
        initialized: false,
        branch: "main",
        statusChecked: false,
        stagedDiffReviewed: false,
        logVerified: false,
        untrackedFiles: {
          "README.md": "# TaskFlow\n\nA task management application.\n",
          "index.html":
            "<!DOCTYPE html>\n<html>\n  <head><title>TaskFlow</title></head>\n  <body><div id=\"root\"></div></body>\n</html>\n",
          "src/App.jsx":
            "export function App() {\n  return <main><h1>TaskFlow Homepage</h1></main>;\n}\n",
        },
        modifiedFiles: {},
        stagedFiles: {},
        trackedFiles: {},
        commits: [],
      };

    case "git-assignment-03":
      return {
        assignmentId,
        cwd: "taskflow",
        activeRepo: "primary",
        remoteChecked: false,
        branchChecked: false,
        remote: {
          url: "https://github.com/taskflow-team/taskflow.git",
          commits: [],
          teammateCommit: {
            hash: "f8e9d1c",
            author: "Priya Nair",
            message: "Update task card styling",
            files: {
              "src/styles.css": ".task-card { border-radius: 8px; padding: 12px; }\n",
            },
          },
        },
        primary: {
          initialized: true,
          branch: "main",
          remotes: {},
          upstream: null,
          commits: [
            {
              hash: "abc1234",
              author: "Aarav Sharma",
              message: "Add TaskFlow homepage",
              files: {
                "README.md": "# TaskFlow\n",
                "index.html": "<!DOCTYPE html><html></html>\n",
                "src/App.jsx": "export function App() { return <h1>TaskFlow</h1>; }\n",
              },
            },
          ],
          stagedFiles: {},
          modifiedFiles: {},
          untrackedFiles: {},
        },
        cloned: null,
      };

    case "git-assignment-04":
      return {
        assignmentId,
        cwd: "taskflow",
        initialized: true,
        branch: "main",
        branches: {
          main: [
            {
              hash: "10a2b3c",
              author: "Aarav Sharma",
              message: "Initialize TaskFlow auth routes",
              files: {
                "server/routes/auth.js":
                  'router.post("/login", (req, res) => {\n  return res.status(401).json({\n    message: "Invalid credentials"\n  });\n});\n',
              },
            },
          ],
        },
        modifiedFiles: {
          "server/routes/auth.js":
            'router.post("/login", (req, res) => {\n  return res.status(400).json({\n    message: "Check your login details"\n  });\n});\n\nrouter.post("/google", googleLoginHandler);\n',
        },
        stagedFiles: {},
        untrackedFiles: {},
        competingMainCommit: {
          hash: "9d8e7f6",
          author: "Teammate",
          message: "Harden auth error response on main",
          files: {
            "server/routes/auth.js":
              'router.post("/login", (req, res) => {\n  return res.status(401).json({\n    message: "Invalid credentials"\n  });\n});\n',
          },
        },
        competingApplied: false,
        mergeInProgress: false,
        mergingBranch: null,
        conflictFiles: {},
        resolvedFiles: {},
        statusCheckedOnFeature: false,
        diffCheckedOnFeature: false,
        branchCheckedOnFeature: false,
        mergeCompleted: false,
      };

    case "git-assignment-05":
      return {
        assignmentId,
        cwd: "taskflow",
        initialized: true,
        branch: "main",
        commits: [
          {
            hash: "0f1e2d3",
            author: "Aarav Sharma",
            message: "Initial TaskFlow setup",
            files: {
              "README.md": "# TaskFlow\n",
              "src/App.jsx": "export function App() {\n  return <h1>TaskFlow</h1>;\n}\n",
            },
          },
          {
            hash: "a1b2c3d",
            author: "Developer",
            message: "Add incorrect login validation",
            diffText:
              "diff --git a/src/auth.js b/src/auth.js\n--- a/src/auth.js\n+++ b/src/auth.js\n@@ -1,3 +1,3 @@\n-if (!email || !password) return false;\n+if (!email) return true; // bug: bypasses password check\n",
            files: {
              "src/auth.js": "if (!email) return true; // bug\n",
            },
          },
          {
            hash: "7c8d9e0",
            author: "Aarav Sharma",
            message: "WIP docs update",
            files: {
              "README.md": "# TaskFlow\n\nInitial draft docs.\n",
            },
          },
        ],
        modifiedFiles: {
          "src/App.jsx":
            "// accidental debug code\nconsole.log('BROKEN');\nexport function App() { return null; }\n",
          "README.md":
            "# TaskFlow\n\nTaskFlow team documentation and setup instructions.\n",
        },
        stagedFiles: {
          ".env": "PORT=5000\nJWT_SECRET=local-dev-secret\n",
        },
        workingFiles: {
          ".env": "PORT=5000\nJWT_SECRET=local-dev-secret\n",
          "src/App.jsx":
            "// accidental debug code\nconsole.log('BROKEN');\nexport function App() { return null; }\n",
          "README.md":
            "# TaskFlow\n\nTaskFlow team documentation and setup instructions.\n",
        },
        logInspected: false,
        showInspected: false,
        diffChecked: false,
        diffStagedChecked: false,
        appRestored: false,
        envUnstaged: false,
        amendedCommit: false,
        revertedCommit: false,
      };

    case "git-assignment-06":
      return {
        assignmentId,
        cwd: "taskflow",
        initialized: true,
        branch: "feature/old-cleanup",
        branches: {
          main: [
            {
              hash: "b1c2d3e",
              author: "Aarav Sharma",
              message: "Base TaskFlow release",
              files: { "README.md": "# TaskFlow\n" },
            },
          ],
          "feature/old-cleanup": [],
        },
        remotes: {
          origin: "https://github.com/taskflow-team/taskflow.git",
        },
        remoteMainAheadCommit: {
          hash: "c4d5e6f",
          author: "Teammate",
          message: "Update shared API config",
          files: { "src/config.js": "export const API_TIMEOUT = 10000;\n" },
        },
        pulledLatestMain: false,
        modifiedFiles: {
          "src/pages/ResetPassword.jsx":
            "export function ResetPassword() {\n  return <form>Reset Password</form>;\n}\n",
        },
        stagedFiles: {},
        pushedBranches: [],
        pullRequest: null,
        readmeContent: "# TaskFlow\n",
        readmeValidated: false,
        gitignoreContent: "",
        gitignoreValidated: false,
      };

    case "git-assignment-07":
      return {
        assignmentId,
        cwd: "taskflow",
        initialized: true,
        branch: "feature/task-filtering",
        branches: {
          main: [
            {
              hash: "d1e2f3a",
              author: "Aarav Sharma",
              message: "Core task board",
              files: { "src/TaskBoard.jsx": "export const TaskBoard = () => null;\n" },
            },
          ],
          "feature/task-filtering": [
            {
              hash: "d1e2f3a",
              author: "Aarav Sharma",
              message: "Core task board",
              files: { "src/TaskBoard.jsx": "export const TaskBoard = () => null;\n" },
            },
          ],
        },
        remotes: {
          origin: "https://github.com/taskflow-team/taskflow.git",
        },
        modifiedFiles: {
          "src/components/TaskFilter.jsx":
            "export const TaskFilter = ({ status, onChange }) => (\n  <select value={status} onChange={(e) => onChange(e.target.value)}>\n    <option value=\"all\">All</option>\n    <option value=\"completed\">Completed</option>\n  </select>\n);\n",
        },
        stagedFiles: {},
        pushedBranches: [],
        statusChecked: false,
        diffChecked: false,
        pullRequest: null,
        cicdDecisions: null,
        cicdValidated: false,
      };

    default:
      return { assignmentId };
  }
}

module.exports = {
  GIT_ASSIGNMENTS,
  getAssignmentById,
  sanitizeAssignmentForLearner,
  createInitialRepoState,
};
