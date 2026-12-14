/**
 * DevOps Learning Platform — 6 Practical Linux Assignments
 * Completion-based validation (no scores, points, grades, or percentages).
 * Learner-facing task prompts describe the problem and goal without revealing answers.
 */

const LINUX_ASSIGNMENTS = [
  {
    id: "linux-assignment-01",
    number: "01",
    title: "ASSIGNMENT 01 — Linux Fundamentals & File System Navigation",
    shortTitle: "Linux Fundamentals & File System Navigation",
    level: "Beginner",
    subtopicNumber: "01",
    subtopicId: "linux-01",
    subtopicTitle: "Linux Fundamentals & File System Navigation",
    scenario:
      "You have joined the CloudNova engineering team as a junior DevOps engineer.\n\nYour team maintains a web application inside the `cloudnova` project directory in your home folder.\n\nBefore working on deployments, you need to navigate the project, organize its directory structure, inspect configuration and log files, search logs for errors, and clean up temporary artifacts.",
    objective:
      "Navigate the CloudNova file system, create and organize directories and files, inspect file contents, search logs with grep, and clean up obsolete files.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Enter project directory and verify location",
        type: "terminal",
        problem: "You start in your home directory (`/home/student`). The `cloudnova` project is inside it.",
        instruction: "Change into the `cloudnova` directory and print your current working directory path.",
        hints: [
          "Use the directory navigation command to move into `cloudnova`.",
          "Next, run the command that prints your working directory.",
          "Execute `cd` followed by `pwd` one command at a time.",
        ],
        commands: ["cd cloudnova", "pwd"],
        exampleOutput: "/home/student/cloudnova",
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Create the project directory structure",
        type: "terminal",
        problem: "CloudNova needs a nested directory structure for logs and backups, plus an initial config file.",
        instruction: "Create the nested directory path `logs/archive` (creating parent directories as needed) and create an empty file `config/app.env` (after ensuring `config` exists, or create `config` and `logs/archive` together).",
        hints: [
          "Use `mkdir` with the parent-creation flag to build nested directories in one step.",
          "Create `config` and `logs/archive` inside `cloudnova`.",
          "Use `touch` to create `config/app.env`.",
        ],
        commands: ["mkdir -p logs/archive config", "touch config/app.env"],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Copy and move project files",
        type: "terminal",
        problem: "A backup copy of `config/app.env` is needed inside `logs/archive`, and `temp/draft.txt` should be moved into `config/settings.txt`.",
        instruction: "Copy `config/app.env` to `logs/archive/app.env.bak` and move `temp/draft.txt` to `config/settings.txt`.",
        hints: [
          "Use `cp <source> <destination>` to create a backup copy.",
          "Use `mv <source> <destination>` to move and rename a file.",
          "Copy `config/app.env` to `logs/archive/app.env.bak`, then move `temp/draft.txt` to `config/settings.txt`.",
        ],
        commands: [
          "cp config/app.env logs/archive/app.env.bak",
          "mv temp/draft.txt config/settings.txt",
        ],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Inspect file contents",
        type: "terminal",
        problem: "Review the application log file `logs/app.log` using full output, the first five lines, and a scrollable pager.",
        instruction: "Inspect `logs/app.log` using full display, first-5-lines preview, and pager view.",
        hints: [
          "Use `cat` to print the entire file.",
          "Use `head -n 5` to show the first 5 lines.",
          "Use `less` to open the simulated pager view.",
        ],
        commands: ["cat logs/app.log", "head -n 5 logs/app.log", "less logs/app.log"],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Search logs with grep",
        type: "terminal",
        problem: "Investigate application errors across `logs/app.log` and all subdirectories under `logs/`.",
        instruction: "Run a case-insensitive search for `error` in `logs/app.log`, then run a recursive search for `error` across `logs/`.",
        hints: [
          "Use `grep` with the case-insensitive flag (`-i`).",
          "Use `grep` with the recursive flag (`-r`) on the `logs` directory.",
          "Run both `grep -i` on `logs/app.log` and `grep -r` on `logs`.",
        ],
        commands: ["grep -i error logs/app.log", "grep -r error logs"],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Clean up files and verify listing",
        type: "terminal",
        problem: "Remove the obsolete file `old-notes.txt` and the temporary directory `temp`, then list all remaining files including hidden ones in long format.",
        instruction: "Delete `old-notes.txt`, recursively delete `temp`, and list directory contents with hidden files and details.",
        hints: [
          "Use `rm` to remove a regular file.",
          "Use `rm -r` to remove a directory and its contents.",
          "Use `ls -la` to inspect the final directory state.",
        ],
        commands: ["rm old-notes.txt", "rm -r temp", "ls -la"],
      },
    ],
    completionCriteria: [
      "Entered `cloudnova` directory and verified working path.",
      "Created nested directories and configuration file.",
      "Copied backup file and moved draft file successfully.",
      "Inspected `logs/app.log` with `cat`, `head`, and `less`.",
      "Searched logs using case-insensitive and recursive `grep`.",
      "Removed obsolete file and directory, then listed remaining contents.",
    ],
  },
  {
    id: "linux-assignment-02",
    number: "02",
    title: "ASSIGNMENT 02 — Linux Permissions & User Management",
    shortTitle: "Linux Permissions & User Management",
    level: "Beginner",
    subtopicNumber: "02",
    subtopicId: "linux-02",
    subtopicTitle: "Linux Permissions & User Management",
    scenario:
      "You are configuring file permissions and ownership on a shared CloudNova server.\n\nThe server contains a deployment script (`deploy.sh`) and a documentation file (`notes.txt`) owned by the `student` user and `developers` group.\n\nYou must verify your user identity, inspect current permissions, apply secure numeric and symbolic permissions, update ownership, and run a privileged package update.",
    objective:
      "Verify user identity and group membership, inspect and modify Linux permissions and ownership, and execute a simulated privileged command with sudo.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Verify user identity and groups",
        type: "terminal",
        problem: "Before changing permissions, confirm which user account you are logged in as and which groups you belong to.",
        instruction: "Display your current username and detailed user/group IDs.",
        hints: [
          "Use the command that prints only your effective username.",
          "Use the command that prints UID, GID, and supplementary groups.",
          "Run `whoami` and `id`.",
        ],
        commands: ["whoami", "id"],
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Inspect current file permissions",
        type: "terminal",
        problem: "Examine the current ownership and permission bits on `deploy.sh` and `notes.txt`.",
        instruction: "List the files in long format showing permissions, owner, and group.",
        hints: [
          "Use `ls` with the long-listing format flag.",
          "Pass `-l` to `ls`.",
          "Run `ls -l`.",
        ],
        commands: ["ls -l"],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Set numeric permissions",
        type: "terminal",
        problem: "`deploy.sh` should be readable/writable/executable by the owner and readable/executable by group and others (`755`). `notes.txt` should be readable/writable by owner and readable by everyone else (`644`).",
        instruction: "Apply numeric permissions `755` to `deploy.sh` and `644` to `notes.txt`.",
        hints: [
          "Use `chmod` with octal numeric mode.",
          "755 maps to `rwxr-xr-x`; 644 maps to `rw-r--r--`.",
          "Run `chmod 755 deploy.sh` and `chmod 644 notes.txt`.",
        ],
        commands: ["chmod 755 deploy.sh", "chmod 644 notes.txt"],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Add execute permission symbolically",
        type: "terminal",
        problem: "Ensure the owner execute permission is explicitly granted using symbolic notation on `deploy.sh`.",
        instruction: "Use symbolic `chmod` notation to add execute permission for the owner on `deploy.sh`.",
        hints: [
          "Symbolic mode uses `u` (user/owner), `g` (group), `o` (others).",
          "Use `+x` to add execute permission.",
          "Combine `u+x` with `chmod` on `deploy.sh`.",
        ],
        commands: ["chmod u+x deploy.sh"],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Change file ownership",
        type: "terminal",
        problem: "Transfer ownership of `deploy.sh` to user `student` and group `developers` with elevated privileges.",
        instruction: "Update the owner and group of `deploy.sh` to `student:developers` using `sudo`.",
        hints: [
          "Changing ownership requires administrative privileges (`sudo`).",
          "Use `chown <user>:<group> <file>`.",
          "Run `sudo chown student:developers deploy.sh`.",
        ],
        commands: ["sudo chown student:developers deploy.sh"],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Run privileged package index update",
        type: "terminal",
        problem: "Verify your sudo privilege by refreshing the simulated APT package index.",
        instruction: "Update the package index using `sudo`.",
        hints: [
          "Refreshing package lists on Debian/Ubuntu uses `apt update`.",
          "Prefix the command with `sudo`.",
          "Run `sudo apt update`.",
        ],
        commands: ["sudo apt update"],
      },
    ],
    completionCriteria: [
      "Verified current user identity and group membership.",
      "Inspected existing file permissions with `ls -l`.",
      "Applied `755` to `deploy.sh` and `644` to `notes.txt`.",
      "Applied symbolic permission `u+x` to `deploy.sh`.",
      "Updated ownership of `deploy.sh` to `student:developers`.",
      "Ran simulated `sudo apt update` successfully.",
    ],
  },
  {
    id: "linux-assignment-03",
    number: "03",
    title: "ASSIGNMENT 03 — Processes, Services & System Logs",
    shortTitle: "Processes, Services & System Logs",
    level: "Intermediate",
    subtopicNumber: "03",
    subtopicId: "linux-03",
    subtopicTitle: "Processes, Services & System Logs",
    scenario:
      "The CloudNova web server is experiencing issues. A runaway application process (PID `2450`) is consuming high CPU, and the `nginx` service is stopped.\n\nYour mission is to inspect running processes, terminate the stuck process, start and enable `nginx`, and inspect its system logs.",
    objective:
      "Inspect and manage running processes, control the Nginx systemd service lifecycle, and examine service logs with journalctl.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Inspect running processes",
        type: "terminal",
        problem: "Identify the runaway CloudNova process consuming CPU.",
        instruction: "List all running processes and open the live process viewer.",
        hints: [
          "Use `ps` with `aux` to view all processes with CPU and memory details.",
          "Use `top` to inspect the simulated live process table.",
          "Run `ps aux` and `top`.",
        ],
        commands: ["ps aux", "top"],
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Terminate the stuck process",
        type: "terminal",
        problem: "PID `2450` is stuck and must be terminated safely (or forcefully if it ignores SIGTERM).",
        instruction: "Send a termination signal to PID `2450`.",
        hints: [
          "Use `kill` followed by the PID number.",
          "If a process resists graceful termination, use `-9` (SIGKILL).",
          "Run `kill 2450` (or `kill -9 2450`).",
        ],
        commands: ["kill 2450"],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Check Nginx service status",
        type: "terminal",
        problem: "Verify whether the `nginx` service is currently active or stopped.",
        instruction: "Inspect the systemd status of `nginx`.",
        hints: [
          "Services on modern Linux are controlled with `systemctl`.",
          "Use the `status` subcommand with `nginx`.",
          "Run `systemctl status nginx`.",
        ],
        commands: ["systemctl status nginx"],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Start and restart Nginx",
        type: "terminal",
        problem: "Bring the `nginx` service online and perform a clean restart to reload configuration.",
        instruction: "Start the `nginx` service, then restart it.",
        hints: [
          "Use `systemctl start` on `nginx` first.",
          "Then use `systemctl restart` on `nginx`.",
          "Execute both commands sequentially.",
        ],
        commands: ["systemctl start nginx", "systemctl restart nginx"],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Enable Nginx at boot",
        type: "terminal",
        problem: "Ensure `nginx` automatically starts after a server reboot.",
        instruction: "Enable the `nginx` systemd unit.",
        hints: [
          "Use `systemctl` with the `enable` subcommand.",
          "Target unit: `nginx`.",
          "Run `systemctl enable nginx`.",
        ],
        commands: ["systemctl enable nginx"],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Inspect Nginx service logs",
        type: "terminal",
        problem: "Review `nginx` logs from the systemd journal to confirm healthy startup.",
        instruction: "View logs for `nginx`, then display the last 20 lines, and simulate following the live log stream.",
        hints: [
          "Use `journalctl -u nginx` to filter by service unit.",
          "Add `-n 20` to limit to the last 20 entries.",
          "Add `-f` to simulate following new log entries.",
        ],
        commands: [
          "journalctl -u nginx",
          "journalctl -u nginx -n 20",
          "journalctl -u nginx -f",
        ],
      },
    ],
    completionCriteria: [
      "Inspected running processes with `ps aux` and `top`.",
      "Terminated runaway process PID `2450`.",
      "Checked `nginx` status with `systemctl status nginx`.",
      "Started and restarted `nginx` successfully.",
      "Enabled `nginx` to start at boot.",
      "Inspected `nginx` logs using `journalctl`.",
    ],
  },
  {
    id: "linux-assignment-04",
    number: "04",
    title: "ASSIGNMENT 04 — Networking & Remote Access",
    shortTitle: "Networking & Remote Access",
    level: "Intermediate",
    subtopicNumber: "04",
    subtopicId: "linux-04",
    subtopicTitle: "Networking & Remote Access",
    scenario:
      "You need to verify connectivity between your developer machine (`192.168.1.10`) and the CloudNova server (`192.168.1.50`), inspect listening ports, test HTTP responses, and configure secure SSH key authentication.\n\n**Network reference:** Developer machine `192.168.1.10` · CloudNova server `192.168.1.50` · SSH port `22` · HTTP port `80` · HTTPS port `443`.",
    objective:
      "Understand core networking concepts, test connectivity and HTTP headers, inspect listening sockets, and set up Ed25519 SSH key authentication.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Understand IP addresses, ports, and DNS",
        type: "networking_quiz",
        problem: "Review the CloudNova network details: Developer machine `192.168.1.10`, Server `192.168.1.50`, SSH port `22`, HTTP port `80`, HTTPS port `443`.",
        instruction: "Match each networking concept to its role in the CloudNova environment.",
        hints: [
          "IP addresses identify hosts on a network; ports identify specific services.",
          "DNS translates human-readable domain names into IP addresses.",
          "SSH uses port 22, HTTP uses port 80, and HTTPS uses port 443.",
        ],
        questions: [
          {
            id: "netQ1",
            prompt: "What does `192.168.1.50` represent?",
            options: [
              "A DNS domain name",
              "The IP address of the CloudNova server",
              "The HTTP listening port",
              "An SSH private key",
            ],
            correctOption: 1,
          },
          {
            id: "netQ2",
            prompt: "Which port is used for secure remote shell access (SSH)?",
            options: ["Port 22", "Port 80", "Port 443", "Port 3000"],
            correctOption: 0,
          },
          {
            id: "netQ3",
            prompt: "Which port serves encrypted HTTPS traffic?",
            options: ["Port 22", "Port 80", "Port 443", "Port 5432"],
            correctOption: 2,
          },
          {
            id: "netQ4",
            prompt: "What is the role of DNS?",
            options: [
              "Encrypting SSH key pairs",
              "Translating domain names into IP addresses",
              "Starting systemd services",
              "Editing configuration files",
            ],
            correctOption: 1,
          },
        ],
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Test network connectivity",
        type: "terminal",
        problem: "Check simulated external DNS/network reachability by sending 4 ICMP echo requests to `google.com`.",
        instruction: "Send exactly 4 ping packets to `google.com`.",
        hints: [
          "Use `ping` with the count flag `-c`.",
          "Set the count to `4`.",
          "Target host: `google.com`.",
        ],
        commands: ["ping -c 4 google.com"],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Test HTTP responses with curl",
        type: "terminal",
        problem: "Verify that the CloudNova server at `http://192.168.1.50` responds properly and inspect its HTTP response headers.",
        instruction: "Fetch the body from `http://192.168.1.50` and then fetch only the HTTP headers.",
        hints: [
          "Use `curl` with the URL to fetch the response body.",
          "Add `-I` to `curl` to fetch HTTP headers only.",
          "Run `curl http://192.168.1.50` and `curl -I http://192.168.1.50`.",
        ],
        commands: ["curl http://192.168.1.50", "curl -I http://192.168.1.50"],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Inspect listening ports",
        type: "terminal",
        problem: "Check which TCP and UDP ports are listening (including the local backend on port 3000) and identify the owning processes.",
        instruction: "Inspect listening sockets first without process names, then with `sudo` to reveal process ownership.",
        hints: [
          "Use `ss -tuln` to list listening TCP/UDP numeric sockets.",
          "Add `-p` with `sudo` (`sudo ss -tulpn`) to show process info.",
          "Execute both commands sequentially.",
        ],
        commands: ["ss -tuln", "sudo ss -tulpn"],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Generate an Ed25519 SSH key pair",
        type: "terminal",
        problem: "Create a modern SSH key pair for passwordless authentication to the CloudNova server.",
        instruction: "Generate an Ed25519 SSH key pair.",
        hints: [
          "Use `ssh-keygen` to generate SSH keys.",
          "Specify the key type with `-t ed25519`.",
          "Run `ssh-keygen -t ed25519`.",
        ],
        commands: ["ssh-keygen -t ed25519"],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Copy public key and connect via SSH",
        type: "terminal",
        problem: "Install your public key onto `student@192.168.1.50` and connect using SSH.",
        instruction: "Copy your SSH public key to `student@192.168.1.50`, then open an SSH session to `student@192.168.1.50`.",
        hints: [
          "Use `ssh-copy-id` with `student@192.168.1.50`.",
          "Then run `ssh student@192.168.1.50`.",
          "Execute both commands sequentially.",
        ],
        commands: ["ssh-copy-id student@192.168.1.50", "ssh student@192.168.1.50"],
      },
    ],
    completionCriteria: [
      "Demonstrated understanding of IP addresses, ports, and DNS.",
      "Verified simulated network connectivity with `ping -c 4`.",
      "Inspected HTTP body and headers with `curl` and `curl -I`.",
      "Inspected listening sockets with `ss -tuln` and `sudo ss -tulpn`.",
      "Generated an Ed25519 SSH key pair.",
      "Copied the public key and connected via SSH.",
    ],
  },
  {
    id: "linux-assignment-05",
    number: "05",
    title: "ASSIGNMENT 05 — Package Management & Text Editing",
    shortTitle: "Package Management & Text Editing",
    level: "Intermediate",
    subtopicNumber: "05",
    subtopicId: "linux-05",
    subtopicTitle: "Package Management & Text Editing",
    scenario:
      "You are preparing two CloudNova Linux servers: an Ubuntu/Debian server (using `apt`) and a Red Hat-based reference environment (using `dnf`).\n\nYou must identify the OS distribution, manage packages with `apt` and `dnf`, and edit `app.conf` using simulated Nano and Vim editors.",
    objective:
      "Identify Linux distributions, install/update/remove packages with apt and dnf, and edit/verify `app.conf` using Nano and Vim.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Identify Linux distribution",
        type: "terminal",
        problem: "Check which Linux distribution and version this server is running before selecting a package manager.",
        instruction: "Display the contents of `/etc/os-release`.",
        hints: [
          "Distribution identity is stored in `/etc/os-release`.",
          "Use `cat` to display the file.",
          "Run `cat /etc/os-release`.",
        ],
        commands: ["cat /etc/os-release"],
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Manage packages with APT (Ubuntu/Debian)",
        type: "terminal",
        problem: "Refresh package metadata, install `nginx`, and upgrade packages on the Ubuntu server.",
        instruction: "Run `apt` update, install `nginx`, and upgrade using `sudo`.",
        hints: [
          "Always start with `sudo apt update`.",
          "Install `nginx` with `sudo apt install nginx`.",
          "Finish with `sudo apt upgrade`.",
        ],
        commands: [
          "sudo apt update",
          "sudo apt install nginx",
          "sudo apt upgrade",
        ],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Practice DNF commands (Red Hat-based simulation)",
        type: "terminal",
        problem: "Practice Red Hat-family package operations in the simulated DNF environment: install `nginx`, update packages, and remove `nginx`.",
        instruction: "Execute `dnf` install, update, and remove for `nginx` using `sudo`.",
        hints: [
          "Use `sudo dnf install nginx`.",
          "Use `sudo dnf update`.",
          "Use `sudo dnf remove nginx`.",
        ],
        commands: [
          "sudo dnf install nginx",
          "sudo dnf update",
          "sudo dnf remove nginx",
        ],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Edit app.conf with Nano",
        type: "editor",
        editorMode: "nano",
        targetFile: "app.conf",
        problem: "Create or edit `app.conf` in the simulated Nano editor to define CloudNova settings.",
        instruction:
          "Use the simulated Nano editor to configure `app.conf` with `APP_NAME=CloudNova`, `PORT=3000`, and `ENV=production`, then save (`Ctrl+O`) and exit (`Ctrl+X`).",
        hints: [
          "Include `APP_NAME=CloudNova`.",
          "Include `PORT=3000`.",
          "Include `ENV=production` and click Save & Exit.",
        ],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Edit app.conf with Vim",
        type: "editor",
        editorMode: "vim",
        targetFile: "app.conf",
        problem: "Open `app.conf` in the simulated Vim editor and add `LOG_LEVEL=info`.",
        instruction:
          "Update `app.conf` in Vim to include `LOG_LEVEL=info`, then save and quit using `:wq`.",
        hints: [
          "Keep the existing `APP_NAME`, `PORT`, and `ENV` lines.",
          "Add `LOG_LEVEL=info` on a new line.",
          "Type `:wq` in the Vim command bar to save and quit.",
        ],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Verify final app.conf contents",
        type: "terminal",
        problem: "Confirm that all required configuration lines were persisted to `app.conf`.",
        instruction: "Display the complete contents of `app.conf`.",
        hints: [
          "Use `cat` to print file contents.",
          "Target file: `app.conf`.",
          "Run `cat app.conf`.",
        ],
        commands: ["cat app.conf"],
      },
    ],
    completionCriteria: [
      "Identified Linux distribution using `/etc/os-release`.",
      "Updated, installed `nginx`, and upgraded packages with `apt`.",
      "Installed, updated, and removed `nginx` with `dnf`.",
      "Edited and saved `app.conf` in simulated Nano.",
      "Updated and saved `app.conf` in simulated Vim (`:wq`).",
      "Verified final `app.conf` contents with `cat app.conf`.",
    ],
  },
  {
    id: "linux-assignment-06",
    number: "06",
    title: "ASSIGNMENT 06 — Shell Scripting & Automation",
    shortTitle: "Shell Scripting & Automation",
    level: "Intermediate",
    subtopicNumber: "06",
    subtopicId: "linux-06",
    subtopicTitle: "Shell Scripting & Automation",
    scenario:
      "Manual backups are error-prone. You need to automate CloudNova tasks using Bash scripts inside a safe virtual Linux environment.\n\nYou will write a greeting script (`hello.sh`), practice variables, arguments (`$1`), conditionals (`if/else`), and `for` loops, and finally build and run an executable `backup.sh` script that creates timestamped backups under `/home/student/backups`.",
    objective:
      "Write, make executable, and run safe Bash scripts covering variables, arguments, conditionals, loops, and automated timestamped backups.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Create hello.sh with shebang and echo",
        type: "script",
        targetFile: "hello.sh",
        problem: "Create a Bash script named `hello.sh` that starts with the Bash shebang and prints a greeting using `echo`.",
        instruction: "Write `hello.sh` starting with `#!/bin/bash` and using `echo` to print a message (e.g. `Hello, CloudNova!`).",
        hints: [
          "The first line of a Bash script is the shebang: `#!/bin/bash`.",
          "Use `echo \"Hello, CloudNova!\"` to print output.",
          "Save and run the script inside the cell validator.",
        ],
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Make hello.sh executable and run it",
        type: "terminal",
        problem: "A newly created script cannot be executed directly until execute permission is granted.",
        instruction: "Add execute permission to `hello.sh` and execute it as `./hello.sh`.",
        hints: [
          "Use `chmod +x hello.sh`.",
          "Then run `./hello.sh`.",
          "Execute both commands sequentially.",
        ],
        commands: ["chmod +x hello.sh", "./hello.sh"],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Variables and command-line arguments",
        type: "script",
        targetFile: "greet.sh",
        problem: "Create `greet.sh` that assigns a variable and prints a message using the first command-line argument `$1`.",
        instruction: "Write `greet.sh` with `#!/bin/bash`, at least one variable assignment, and output referencing `$1`.",
        hints: [
          "Assign a variable without spaces around `=`, e.g., `PROJECT=\"CloudNova\"`.",
          "Reference the first argument using `$1`.",
          "Print both the variable and `$1` with `echo`.",
        ],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Conditionals and file checks",
        type: "script",
        targetFile: "check_file.sh",
        problem: "Write `check_file.sh` to check whether a directory or file exists using `if`/`else`.",
        instruction: "Write `check_file.sh` with `#!/bin/bash`, an `if` / `else` / `fi` block, and a file or directory test (`-f` or `-d`).",
        hints: [
          "Use `if [ -d \"$1\" ]; then` or `if [ -f \"$1\" ]; then`.",
          "Provide both the `then` branch and an `else` branch.",
          "Close the conditional with `fi`.",
        ],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Loops in Bash",
        type: "script",
        targetFile: "loop.sh",
        problem: "Create `loop.sh` using a `for` loop to iterate over items and print each item.",
        instruction: "Write `loop.sh` with `#!/bin/bash` and a `for ... in ...; do ... done` loop that prints items with `echo`.",
        hints: [
          "Start with `#!/bin/bash`.",
          "Use `for item in web api db; do` followed by `echo \"$item\"`.",
          "Close the loop with `done`.",
        ],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Build and run automated backup.sh",
        type: "script",
        targetFile: "backup.sh",
        problem: "Automate backups of `my-project` (which contains `README.txt`) into a timestamped folder under `$HOME/backups`.",
        instruction:
          "Write `backup.sh` with `#!/bin/bash`, timestamp generation (`date`), `mkdir -p`, and `cp -r` to back up `my-project` into `$HOME/backups/my-project-$TIMESTAMP`. Saving and running validates and executes the simulated backup.",
        hints: [
          "Generate a timestamp with `TIMESTAMP=$(date +%Y%m%d_%H%M%S)`.",
          "Create the destination with `mkdir -p \"$HOME/backups/my-project-$TIMESTAMP\"`.",
          "Copy `my-project` into the timestamped backup directory with `cp -r`.",
        ],
      },
    ],
    completionCriteria: [
      "Created `hello.sh` with shebang and `echo`.",
      "Made `hello.sh` executable (`chmod +x`) and ran `./hello.sh`.",
      "Wrote `greet.sh` using variables and `$1`.",
      "Wrote `check_file.sh` using `if`/`else`/`fi` and file/directory checks.",
      "Wrote `loop.sh` using a `for` loop.",
      "Built and executed `backup.sh` creating a timestamped backup containing `README.txt`.",
    ],
  },
];

function getLinuxAssignmentById(assignmentId) {
  return LINUX_ASSIGNMENTS.find((a) => a.id === assignmentId) || null;
}

function sanitizeLinuxAssignmentForLearner(assignment) {
  if (!assignment) return null;
  return {
    ...assignment,
    tasks: assignment.tasks.map((t) => {
      const { commands, exampleOutput, ...safeTask } = t;
      if (safeTask.type === "networking_quiz" && Array.isArray(safeTask.questions)) {
        safeTask.questions = safeTask.questions.map(({ correctOption, ...safeQ }) => safeQ);
      }
      return safeTask;
    }),
  };
}

function createInitialLinuxEnvState(assignmentId) {
  switch (assignmentId) {
    case "linux-assignment-01":
      return {
        assignmentId,
        cwd: "/home/student",
        user: "student",
        hostname: "cloudnova",
        dirs: [
          "/home/student",
          "/home/student/cloudnova",
          "/home/student/cloudnova/logs",
          "/home/student/cloudnova/temp",
        ],
        files: {
          "/home/student/cloudnova/old-notes.txt": "Temporary notes to delete.\n",
          "/home/student/cloudnova/temp/draft.txt": "PORT=3000\nMODE=staging\n",
          "/home/student/cloudnova/logs/app.log": [
            "2026-12-10 09:00:01 INFO CloudNova server starting",
            "2026-12-10 09:00:02 INFO Connected to database",
            "2026-12-10 09:01:15 ERROR Failed to reach cache node",
            "2026-12-10 09:01:16 WARN Retrying cache connection",
            "2026-12-10 09:01:18 INFO Cache connection restored",
            "2026-12-10 09:05:40 Error: timeout on /api/tasks",
          ].join("\n"),
        },
        flags: {},
      };

    case "linux-assignment-02":
      return {
        assignmentId,
        cwd: "/home/student/cloudnova",
        user: "student",
        groups: ["student", "developers", "sudo"],
        hostname: "cloudnova",
        filesMeta: {
          "deploy.sh": { mode: "600", owner: "student", group: "student", symbolicExecuted: false },
          "notes.txt": { mode: "666", owner: "student", group: "student" },
        },
        flags: {},
      };

    case "linux-assignment-03":
      return {
        assignmentId,
        cwd: "/home/student",
        user: "student",
        hostname: "cloudnova",
        processes: [
          { pid: 1, user: "root", cpu: "0.1", mem: "0.4", cmd: "/sbin/init" },
          { pid: 1024, user: "student", cpu: "1.2", mem: "1.8", cmd: "node server.js" },
          { pid: 2450, user: "student", cpu: "98.4", mem: "14.2", cmd: "cloudnova-worker --stuck" },
        ],
        services: {
          nginx: {
            active: false,
            enabled: false,
            restarted: false,
            logs: [
              "Dec 14 09:10:00 cloudnova systemd[1]: Stopping A high performance web server...",
              "Dec 14 09:10:01 cloudnova systemd[1]: nginx.service: Deactivated successfully.",
            ],
          },
        },
        flags: {},
      };

    case "linux-assignment-04":
      return {
        assignmentId,
        cwd: "/home/student",
        user: "student",
        hostname: "dev-machine",
        localIp: "192.168.1.10",
        serverIp: "192.168.1.50",
        sshKeyGenerated: false,
        sshKeyCopied: false,
        sshConnected: false,
        networkingQuizPassed: false,
        networkingAnswers: null,
        flags: {},
      };

    case "linux-assignment-05":
      return {
        assignmentId,
        cwd: "/home/student",
        user: "student",
        hostname: "cloudnova-app",
        osRelease:
          'PRETTY_NAME="Ubuntu 24.04 LTS"\nNAME="Ubuntu"\nVERSION_ID="24.04"\nID=ubuntu\nID_LIKE=debian\n',
        aptUpdated: false,
        aptInstalled: [],
        aptUpgraded: false,
        dnfInstalled: [],
        dnfUpdated: false,
        dnfRemoved: [],
        files: {
          "app.conf": "",
        },
        nanoSaved: false,
        vimSaved: false,
        flags: {},
      };

    case "linux-assignment-06":
      return {
        assignmentId,
        cwd: "/home/student",
        user: "student",
        hostname: "cloudnova-dev",
        home: "/home/student",
        files: {
          "my-project/README.txt": "CloudNova Backup Test Project\n",
        },
        fileModes: {},
        scripts: {},
        backups: [],
        flags: {},
      };

    default:
      return { assignmentId, cwd: "/home/student", flags: {} };
  }
}

module.exports = {
  LINUX_ASSIGNMENTS,
  getLinuxAssignmentById,
  sanitizeLinuxAssignmentForLearner,
  createInitialLinuxEnvState,
};
