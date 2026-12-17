const TERMINAL_BATTLE_CHALLENGES = [
  {
    challengeId: "tb-directory-setup",
    title: "Directory Setup",
    description:
      "Bootstrap a DevOps workspace directory and create a documented notes file inside it.",
    category: "Linux File Management",
    difficulty: "easy",
    timeLimitSeconds: 300,
    maxScore: 100,
    instructions: [
      "Create a directory named `devops` inside `/home/player`.",
      "Create a file named `notes.txt` inside `/home/player/devops`.",
      "Write the exact text `Hello DevOps` into `/home/player/devops/notes.txt`.",
    ],
    allowedCommands: [
      "pwd", "ls", "cd", "mkdir", "touch", "cat", "echo", "cp", "mv", "rm",
      "find", "head", "tail", "wc", "grep", "sort", "uniq", "chmod", "stat",
    ],
    initialFs: {
      "/": { type: "dir", mode: "755" },
      "/home": { type: "dir", mode: "755" },
      "/home/player": { type: "dir", mode: "755" },
      "/home/player/README.txt": {
        type: "file",
        mode: "644",
        content: "Welcome to DevOps Terminal Battle!\nComplete the task before the 5-minute timer expires.\n",
      },
      "/tmp": { type: "dir", mode: "777" },
    },
    evaluationRules: [
      { id: "r1", label: "Directory /home/player/devops exists", type: "dir_exists", path: "/home/player/devops" },
      { id: "r2", label: "File /home/player/devops/notes.txt exists", type: "file_exists", path: "/home/player/devops/notes.txt" },
      {
        id: "r3",
        label: "notes.txt contains Hello DevOps",
        type: "file_content_exact",
        path: "/home/player/devops/notes.txt",
        expected: "Hello DevOps",
      },
    ],
  },
  {
    challengeId: "tb-file-organization",
    title: "File Organization",
    description:
      "Organize a cluttered home directory by creating structured folders and relocating the application log.",
    category: "Linux Directory Operations",
    difficulty: "easy",
    timeLimitSeconds: 300,
    maxScore: 100,
    instructions: [
      "Create three directories inside `/home/player`: `logs`, `backups`, and `scripts`.",
      "Move `/home/player/app.log` into `/home/player/logs/app.log`.",
      "Ensure `app.log` is no longer in `/home/player`.",
    ],
    allowedCommands: [
      "pwd", "ls", "cd", "mkdir", "touch", "cat", "echo", "cp", "mv", "rm",
      "find", "head", "tail", "wc", "grep", "sort", "uniq", "chmod", "stat",
    ],
    initialFs: {
      "/": { type: "dir", mode: "755" },
      "/home": { type: "dir", mode: "755" },
      "/home/player": { type: "dir", mode: "755" },
      "/home/player/app.log": {
        type: "file",
        mode: "644",
        content: "2026-12-17 INFO Server started on port 5000\n2026-12-17 INFO Health check passed\n",
      },
      "/tmp": { type: "dir", mode: "777" },
    },
    evaluationRules: [
      { id: "r1", label: "Directory /home/player/logs exists", type: "dir_exists", path: "/home/player/logs" },
      { id: "r2", label: "Directory /home/player/backups exists", type: "dir_exists", path: "/home/player/backups" },
      { id: "r3", label: "Directory /home/player/scripts exists", type: "dir_exists", path: "/home/player/scripts" },
      { id: "r4", label: "app.log moved into /home/player/logs/app.log", type: "file_exists", path: "/home/player/logs/app.log" },
      { id: "r5", label: "app.log removed from /home/player", type: "file_not_exists", path: "/home/player/app.log" },
    ],
  },
  {
    challengeId: "tb-search-config",
    title: "Search for a Configuration",
    description:
      "Locate a buried microservice configuration file and save its contents to the root workspace.",
    category: "File Searching & Text Processing",
    difficulty: "medium",
    timeLimitSeconds: 300,
    maxScore: 100,
    instructions: [
      "Search inside `/home/player/projects` to locate `service.conf`.",
      "Inspect its contents in the terminal.",
      "Copy or save `service.conf` to `/home/player/found-config.txt` with identical contents.",
    ],
    allowedCommands: [
      "pwd", "ls", "cd", "mkdir", "touch", "cat", "echo", "cp", "mv", "rm",
      "find", "head", "tail", "wc", "grep", "sort", "uniq", "chmod", "stat",
    ],
    initialFs: {
      "/": { type: "dir", mode: "755" },
      "/home": { type: "dir", mode: "755" },
      "/home/player": { type: "dir", mode: "755" },
      "/home/player/projects": { type: "dir", mode: "755" },
      "/home/player/projects/alpha": { type: "dir", mode: "755" },
      "/home/player/projects/alpha/readme.md": { type: "file", mode: "644", content: "# Alpha Service\n" },
      "/home/player/projects/beta": { type: "dir", mode: "755" },
      "/home/player/projects/beta/config": { type: "dir", mode: "755" },
      "/home/player/projects/beta/config/service.conf": {
        type: "file",
        mode: "644",
        content: "PORT=8080\nENV=production\nLOG_LEVEL=warn\n",
      },
      "/tmp": { type: "dir", mode: "777" },
    },
    evaluationRules: [
      { id: "r1", label: "File /home/player/found-config.txt exists", type: "file_exists", path: "/home/player/found-config.txt" },
      {
        id: "r2",
        label: "found-config.txt matches service.conf contents",
        type: "file_content_exact",
        path: "/home/player/found-config.txt",
        expected: "PORT=8080\nENV=production\nLOG_LEVEL=warn",
      },
    ],
  },
  {
    challengeId: "tb-file-permissions",
    title: "File Permissions",
    description:
      "Create an executable deployment script and configure its POSIX permissions.",
    category: "Linux Permissions",
    difficulty: "easy",
    timeLimitSeconds: 300,
    maxScore: 100,
    instructions: [
      "Create a script file at `/home/player/deploy.sh`.",
      "Write `#!/bin/bash` into `/home/player/deploy.sh`.",
      "Set permissions on `/home/player/deploy.sh` to `755` (`rwxr-xr-x`).",
    ],
    allowedCommands: [
      "pwd", "ls", "cd", "mkdir", "touch", "cat", "echo", "cp", "mv", "rm",
      "find", "head", "tail", "wc", "grep", "sort", "uniq", "chmod", "stat",
    ],
    initialFs: {
      "/": { type: "dir", mode: "755" },
      "/home": { type: "dir", mode: "755" },
      "/home/player": { type: "dir", mode: "755" },
      "/tmp": { type: "dir", mode: "777" },
    },
    evaluationRules: [
      { id: "r1", label: "File /home/player/deploy.sh exists", type: "file_exists", path: "/home/player/deploy.sh" },
      {
        id: "r2",
        label: "deploy.sh contains #!/bin/bash",
        type: "file_content_includes",
        path: "/home/player/deploy.sh",
        expectedLines: ["#!/bin/bash"],
      },
      {
        id: "r3",
        label: "deploy.sh has mode 755",
        type: "file_mode",
        path: "/home/player/deploy.sh",
        expectedMode: "755",
      },
    ],
  },
  {
    challengeId: "tb-text-processing",
    title: "Text Processing",
    description:
      "Filter critical error entries from a production log stream and store them in an output file.",
    category: "File Searching & Text Processing",
    difficulty: "medium",
    timeLimitSeconds: 300,
    maxScore: 100,
    instructions: [
      "Inspect `/home/player/server.log`.",
      "Extract all lines containing `ERROR` from `/home/player/server.log`.",
      "Save only those matching `ERROR` lines into `/home/player/errors.log`.",
    ],
    allowedCommands: [
      "pwd", "ls", "cd", "mkdir", "touch", "cat", "echo", "cp", "mv", "rm",
      "find", "head", "tail", "wc", "grep", "sort", "uniq", "chmod", "stat",
    ],
    initialFs: {
      "/": { type: "dir", mode: "755" },
      "/home": { type: "dir", mode: "755" },
      "/home/player": { type: "dir", mode: "755" },
      "/home/player/server.log": {
        type: "file",
        mode: "644",
        content: [
          "2026-12-17 INFO Booting worker-1",
          "2026-12-17 ERROR Database connection timeout",
          "2026-12-17 WARN Retry attempt 1",
          "2026-12-17 ERROR Redis cache unreachable",
          "2026-12-17 INFO Request completed in 42ms",
        ].join("\n") + "\n",
      },
      "/tmp": { type: "dir", mode: "777" },
    },
    evaluationRules: [
      { id: "r1", label: "File /home/player/errors.log exists", type: "file_exists", path: "/home/player/errors.log" },
      {
        id: "r2",
        label: "errors.log contains both ERROR lines and no INFO/WARN lines",
        type: "file_content_exact",
        path: "/home/player/errors.log",
        expected: "2026-12-17 ERROR Database connection timeout\n2026-12-17 ERROR Redis cache unreachable",
      },
    ],
  },
];

function getChallengeById(challengeId) {
  return TERMINAL_BATTLE_CHALLENGES.find((c) => c.challengeId === challengeId) || null;
}

function selectRandomTerminalChallenge() {
  const idx = Math.floor(Math.random() * TERMINAL_BATTLE_CHALLENGES.length);
  return TERMINAL_BATTLE_CHALLENGES[idx];
}

function sanitizeChallengeForClient(challenge) {
  if (!challenge) return null;
  return {
    challengeId: challenge.challengeId,
    title: challenge.title,
    description: challenge.description,
    category: challenge.category,
    difficulty: challenge.difficulty,
    instructions: challenge.instructions || [],
    allowedCommands: challenge.allowedCommands || [],
    timeLimitSeconds: challenge.timeLimitSeconds || 300,
    maxScore: challenge.maxScore || 100,
  };
}

module.exports = {
  TERMINAL_BATTLE_CHALLENGES,
  getChallengeById,
  selectRandomTerminalChallenge,
  sanitizeChallengeForClient,
};
