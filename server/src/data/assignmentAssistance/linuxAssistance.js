module.exports = {
  "linux-assignment-01": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Orientation comes first in a Linux shell. How can you confirm which directory you are currently in?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Standard file utilities let you create nested directories, copy or move files, and filter log lines by pattern."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Use parent-creating flags when building nested folders, inspect file contents before filtering with grep, and verify the final directory listing."
    },
    "solution": {
      "title": "Complete Solution — Linux Fundamentals & File System Navigation",
      "overview": "Navigate into /home/student/cloudnova, create logs/archive and config plus config/app.env, copy backup and move draft.txt, inspect logs/app.log three ways, search with grep, clean up old-notes.txt and temp/, and verify with ls -la.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Enter project directory and verify location",
          "commands": [
            "cd cloudnova",
            "pwd"
          ],
          "explanation": "Moves from /home/student into /home/student/cloudnova and prints the confirmed working directory path.",
          "expectedOutput": "Current directory: /home/student/cloudnova\n/home/student/cloudnova"
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Create the project directory structure",
          "commands": [
            "mkdir -p logs/archive config",
            "touch config/app.env"
          ],
          "explanation": "mkdir -p builds nested directories (logs/archive) and config safely; touch creates an empty config/app.env file.",
          "expectedOutput": "Created directories: logs/archive, config\nCreated file config/app.env"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Copy and move project files",
          "commands": [
            "cp config/app.env logs/archive/app.env.bak",
            "mv temp/draft.txt config/settings.txt"
          ],
          "explanation": "cp creates a backup copy while leaving config/app.env intact; mv relocates and renames temp/draft.txt to config/settings.txt.",
          "expectedOutput": "Copied 'config/app.env' -> 'logs/archive/app.env.bak'\nMoved 'temp/draft.txt' -> 'config/settings.txt'"
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Inspect file contents",
          "commands": [
            "cat logs/app.log",
            "head -n 5 logs/app.log",
            "less logs/app.log"
          ],
          "explanation": "Demonstrates three common log inspection patterns: full dump (cat), first 5 lines (head -n 5), and interactive pager view (less).",
          "expectedOutput": "2026-12-10 09:00:01 INFO CloudNova server starting\n...\n[Simulated less pager — press q to quit]\n...\n(END)"
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Search logs with grep",
          "commands": [
            "grep -i error logs/app.log",
            "grep -r error logs"
          ],
          "explanation": "grep -i matches both ERROR and Error case-insensitively in app.log; grep -r recursively searches files under logs/.",
          "expectedOutput": "2026-12-10 09:01:15 ERROR Failed to reach cache node\n2026-12-10 09:05:40 Error: timeout on /api/tasks\n/home/student/cloudnova/logs/app.log:2026-12-10 09:01:15 ERROR Failed to reach cache node\n..."
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Clean up files and verify listing",
          "commands": [
            "rm old-notes.txt",
            "rm -r temp",
            "ls -la"
          ],
          "explanation": "Removes the obsolete text file and recursively deletes temp/, then lists all remaining entries including . and .. in long format.",
          "expectedOutput": "Removed file 'old-notes.txt'\nRemoved directory 'temp'\ndrwxr-xr-x 1 student student 4096 Dec 14 09:00 .\n..."
        }
      ],
      "verificationSteps": [
        "pwd returned /home/student/cloudnova.",
        "logs/archive/app.env.bak and config/settings.txt exist; temp/draft.txt, old-notes.txt, and temp/ are gone.",
        "cat, head -n 5, less, grep -i, grep -r, and ls -la all executed cleanly."
      ],
      "troubleshooting": [
        "\"mkdir: cannot create directory\": pass -p when creating nested directories such as logs/archive.",
        "\"rm: cannot remove 'temp': Is a directory\": add -r when deleting directories.",
        "Command chaining errors: this terminal blocks &&, ||, ;, pipes (|), and redirections (>); run one command per line.",
        "Task 4 incomplete: make sure you inspect logs/app.log with head -n 5 (5 lines or fewer), not plain head (10 lines)."
      ]
    }
  },
  "linux-assignment-02": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Access errors in Linux usually come down to who owns a file and which permission bits are set. Who are you logged in as?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Permissions can be updated numerically with octal modes or symbolically for user, group, and others, while ownership uses a separate command."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Inspect the long listing to read rwx bits and owner/group columns, then apply numeric or symbolic changes and elevate privileges only when required."
    },
    "solution": {
      "title": "Complete Solution — Linux Permissions & User Management",
      "overview": "Verify user identity and groups, inspect permissions with ls -l, apply 755 to deploy.sh and 644 to notes.txt, execute chmod u+x deploy.sh, update ownership to student:developers with sudo chown, and run sudo apt update.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Verify user identity and groups",
          "commands": [
            "whoami",
            "id"
          ],
          "explanation": "whoami prints the effective user; id displays UID, GID, and supplementary groups including developers and sudo.",
          "expectedOutput": "student\nuid=1000(student) gid=1000(student) groups=1000(student),1001(developers),27(sudo)"
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Inspect current file permissions",
          "commands": [
            "ls -l"
          ],
          "explanation": "Displays current permission bits and ownership (deploy.sh starts at 600, notes.txt starts at 666).",
          "expectedOutput": "-rw------- 1 student student 256 Dec 14 10:00 deploy.sh\n-rw-rw-rw- 1 student student 256 Dec 14 10:00 notes.txt"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Set numeric permissions",
          "commands": [
            "chmod 755 deploy.sh",
            "chmod 644 notes.txt"
          ],
          "explanation": "Sets deploy.sh to rwxr-xr-x (755) so it can run as an executable script, and restricts notes.txt to rw-r--r-- (644) so others cannot modify it.",
          "expectedOutput": "Updated permissions of 'deploy.sh' to 755 (-rwxr-xr-x)\nUpdated permissions of 'notes.txt' to 644 (-rw-r--r--)"
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Add execute permission symbolically",
          "commands": [
            "chmod u+x deploy.sh"
          ],
          "explanation": "Explicitly sets the owner (u) execute (+x) bit using symbolic chmod notation.",
          "expectedOutput": "Added owner execute permission to 'deploy.sh' (-rwxr-xr-x)"
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Change file ownership",
          "commands": [
            "sudo chown student:developers deploy.sh"
          ],
          "explanation": "Uses sudo with chown user:group syntax to assign deploy.sh to the student user and developers group.",
          "expectedOutput": "Changed ownership of 'deploy.sh' to student:developers"
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Run privileged package index update",
          "commands": [
            "sudo apt update"
          ],
          "explanation": "Confirms sudo access by refreshing the simulated APT package list.",
          "expectedOutput": "Hit:1 http://archive.ubuntu.com/ubuntu noble InRelease\nReading package lists... Done\nSimulated APT index updated."
        }
      ],
      "verificationSteps": [
        "whoami and id both ran showing student in developers and sudo groups.",
        "deploy.sh has mode 755, symbolic execution flag set, and ownership student:developers.",
        "notes.txt has mode 644.",
        "sudo apt update succeeded."
      ],
      "troubleshooting": [
        "Forgetting sudo on chown: this lab requires sudo chown student:developers deploy.sh.",
        "Skipping symbolic chmod u+x after chmod 755: even though 755 already includes owner execute, Task 4 explicitly checks that symbolic mode u+x was run.",
        "Invalid chmod mode error: this simulator accepts three-digit octal modes (like 755, 644) and u+x."
      ]
    }
  },
  "linux-assignment-03": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "When an application hangs or a web server is unreachable, you need visibility into active processes. How do you list them?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Linux lets you terminate a misbehaving process by its PID and manage background daemons through the service manager."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Identify the stuck process ID before stopping it, then check the web server's service status, boot enablement, and recent journal logs."
    },
    "solution": {
      "title": "Complete Solution — Processes, Services & System Logs",
      "overview": "Inspect processes with ps aux and top, terminate PID 2450, check nginx status, start/restart/enable nginx via systemctl, and review its logs with journalctl.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Inspect running processes",
          "commands": [
            "ps aux",
            "top"
          ],
          "explanation": "ps aux lists all running processes with CPU/MEM columns; top opens the live snapshot showing PID 2450 at 98.4% CPU.",
          "expectedOutput": "USER       PID %CPU %MEM COMMAND\nroot         1  0.1  0.4 /sbin/init\nstudent   1024  1.2  1.8 node server.js\nstudent   2450 98.4 14.2 cloudnova-worker --stuck\n..."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Terminate the stuck process",
          "commands": [
            "kill 2450"
          ],
          "explanation": "Sends SIGTERM (default) to PID 2450 so the runaway worker terminates cleanly. (kill -9 2450 is also accepted.)",
          "expectedOutput": "Terminated process 2450 (SIGTERM)"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Check Nginx service status",
          "commands": [
            "systemctl status nginx"
          ],
          "explanation": "Displays the systemd unit state confirming nginx is loaded (disabled) and inactive (dead).",
          "expectedOutput": "● nginx.service - A high performance web server\n   Loaded: loaded (disabled)\n   Active: inactive (dead)"
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Start and restart Nginx",
          "commands": [
            "systemctl start nginx",
            "systemctl restart nginx"
          ],
          "explanation": "Starts nginx and appends a startup log entry, then restarts it cleanly and sets the restarted state.",
          "expectedOutput": "Started nginx.service\nRestarted nginx.service"
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Enable Nginx at boot",
          "commands": [
            "systemctl enable nginx"
          ],
          "explanation": "Registers nginx.service in multi-user.target.wants so it starts automatically after server reboots.",
          "expectedOutput": "Created symlink /etc/systemd/system/multi-user.target.wants/nginx.service."
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Inspect Nginx service logs",
          "commands": [
            "journalctl -u nginx",
            "journalctl -u nginx -n 20",
            "journalctl -u nginx -f"
          ],
          "explanation": "Views unit-scoped journal logs, bounds output to the last 20 entries (-n 20), and simulates live tailing (-f).",
          "expectedOutput": "Dec 14 09:10:00 cloudnova systemd[1]: Stopping A high performance web server...\n...\nDec 14 09:20:00 cloudnova systemd[1]: Started A high performance web server.\nDec 14 09:21:00 cloudnova systemd[1]: Restarted A high performance web server.\n[Simulated live log tail complete]"
        }
      ],
      "verificationSteps": [
        "PID 2450 no longer appears in the active process list.",
        "nginx is active (running), restarted, and enabled.",
        "journalctl was executed with -u nginx, -n 20, and -f."
      ],
      "troubleshooting": [
        "\"kill: permission denied\": do not target PID 1 (init); target PID 2450.",
        "\"No such process\": PID 2450 was already terminated.",
        "Task 6 stays incomplete: run journalctl -u nginx -n 20 and journalctl -u nginx -f as separate commands in addition to journalctl -u nginx."
      ]
    }
  },
  "linux-assignment-04": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Network troubleshooting separates reachability, name resolution, and open ports. Which layer are you testing first?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "CLI tools can test ICMP reachability, inspect HTTP response headers, and list sockets listening on local ports."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Verify the service is listening on the expected port before testing HTTP responses, and use an Ed25519 key pair for passwordless SSH access."
    },
    "solution": {
      "title": "Complete Solution — Networking & Remote Access",
      "overview": "Pass the networking quiz, send 4 pings to google.com, inspect HTTP body and headers on http://192.168.1.50, check listening sockets with ss and sudo ss, generate an Ed25519 SSH key pair, copy it to student@192.168.1.50, and connect over SSH.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Understand IP addresses, ports, and DNS",
          "commands": [],
          "content": "netQ1 (option 1): The IP address of the CloudNova server\nnetQ2 (option 0): Port 22\nnetQ3 (option 2): Port 443\nnetQ4 (option 1): Translating domain names into IP addresses",
          "explanation": "192.168.1.50 is the server IP, SSH listens on port 22, HTTPS uses port 443, and DNS resolves human-readable domains to IP addresses.",
          "expectedOutput": "All networking knowledge checks passed."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Test network connectivity",
          "commands": [
            "ping -c 4 google.com"
          ],
          "explanation": "Sends exactly 4 ICMP echo requests (-c 4) to verify external network and DNS connectivity.",
          "expectedOutput": "PING google.com (142.250.190.78) 56(84) bytes of data.\n...\n4 packets transmitted, 4 received, 0% packet loss"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Test HTTP responses with curl",
          "commands": [
            "curl http://192.168.1.50",
            "curl -I http://192.168.1.50"
          ],
          "explanation": "First command retrieves the HTML response body; -I sends a HEAD request to inspect HTTP status and response headers only.",
          "expectedOutput": "<!DOCTYPE html><html><body><h1>CloudNova App</h1></body></html>\nHTTP/1.1 200 OK\nServer: nginx/1.24.0\nContent-Type: text/html; charset=UTF-8"
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Inspect listening ports",
          "commands": [
            "ss -tuln",
            "sudo ss -tulpn"
          ],
          "explanation": "ss -tuln lists TCP/UDP listening sockets numerically; adding -p under sudo maps each port (22, 80, 443, 3000) to its owning process.",
          "expectedOutput": "Netid State  Local Address:Port\ntcp   LISTEN 0.0.0.0:22\ntcp   LISTEN 0.0.0.0:80\ntcp   LISTEN 0.0.0.0:443\ntcp   LISTEN 127.0.0.1:3000\n...\n(with users:((\"sshd\",pid=512)), \"nginx\", and \"node\")"
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Generate an Ed25519 SSH key pair",
          "commands": [
            "ssh-keygen -t ed25519"
          ],
          "explanation": "Generates a modern Ed25519 private/public key pair under /home/student/.ssh/.",
          "expectedOutput": "Generating public/private ed25519 key pair.\nYour identification has been saved in /home/student/.ssh/id_ed25519\nYour public key has been saved in /home/student/.ssh/id_ed25519.pub"
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Copy public key and connect via SSH",
          "commands": [
            "ssh-copy-id student@192.168.1.50",
            "ssh student@192.168.1.50"
          ],
          "explanation": "Installs your public key onto the CloudNova server and opens a public-key-authenticated SSH session.",
          "expectedOutput": "Number of key(s) added: 1\n...\nAuthenticated with public key (ed25519).\nWelcome to CloudNova Server (192.168.1.50)!"
        }
      ],
      "verificationSteps": [
        "All 4 networking quiz answers validated (netQ1=1, netQ2=0, netQ3=2, netQ4=1).",
        "ping -c 4, curl, curl -I, ss -tuln, and sudo ss -tulpn all succeeded.",
        "Ed25519 key generated, copied, and used to connect to student@192.168.1.50."
      ],
      "troubleshooting": [
        "\"ssh-copy-id: ERROR: No identities found\": generate the key pair with ssh-keygen -t ed25519 before running ssh-copy-id.",
        "\"curl: try specifying a URL\": include the http:// scheme (http://192.168.1.50).",
        "ping fails in simulator: include both -c and 4 (ping -c 4 google.com).",
        "Wrong SSH target: use student@192.168.1.50 for both ssh-copy-id and ssh."
      ]
    }
  },
  "linux-assignment-05": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Different Linux families use different package managers. How do you identify which distribution you are running?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Debian-based systems manage packages with APT, Red Hat-based systems use DNF, and configuration files can be edited in Nano or Vim."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Check the OS release file to confirm the distro family, practice the matching package commands, and verify your final config file contents."
    },
    "solution": {
      "title": "Complete Solution — Package Management & Text Editing",
      "overview": "Inspect /etc/os-release, run APT update/install/upgrade and DNF install/update/remove, configure app.conf in simulated Nano and Vim, and verify final contents with cat app.conf.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Identify Linux distribution",
          "commands": [
            "cat /etc/os-release"
          ],
          "explanation": "Displays standardized OS release key-value fields identifying Ubuntu 24.04 LTS (Debian-like).",
          "expectedOutput": "PRETTY_NAME=\"Ubuntu 24.04 LTS\"\nNAME=\"Ubuntu\"\nVERSION_ID=\"24.04\"\nID=ubuntu\nID_LIKE=debian"
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Manage packages with APT (Ubuntu/Debian)",
          "commands": [
            "sudo apt update",
            "sudo apt install nginx",
            "sudo apt upgrade"
          ],
          "explanation": "Refreshes repository metadata, installs the nginx package, and upgrades packages on the Ubuntu server.",
          "expectedOutput": "Hit:1 http://archive.ubuntu.com/ubuntu noble InRelease\nReading package lists... Done\nSetting up nginx (simulated APT install)... Done.\nAll simulated packages upgraded successfully."
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Practice DNF commands (Red Hat-based simulation)",
          "commands": [
            "sudo dnf install nginx",
            "sudo dnf update",
            "sudo dnf remove nginx"
          ],
          "explanation": "Demonstrates equivalent package lifecycle commands used on Fedora/RHEL/Rocky Linux systems.",
          "expectedOutput": "Installed: nginx (simulated DNF environment)\nSimulated DNF packages updated.\nRemoved: nginx (simulated DNF environment)"
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Edit app.conf with Nano",
          "commands": [],
          "content": "APP_NAME=CloudNova\nPORT=3000\nENV=production",
          "explanation": "Populates the three required CloudNova settings in the simulated Nano editor cell and saves (Ctrl+O, Ctrl+X).",
          "expectedOutput": "Saved app.conf in simulated Nano (Ctrl+O, Ctrl+X)."
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Edit app.conf with Vim",
          "commands": [],
          "content": "APP_NAME=CloudNova\nPORT=3000\nENV=production\nLOG_LEVEL=info",
          "explanation": "Preserves the existing settings and appends LOG_LEVEL=info in the simulated Vim editor cell before saving and quitting with :wq.",
          "expectedOutput": "Wrote and quit app.conf in simulated Vim (:wq)."
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Verify final app.conf contents",
          "commands": [
            "cat app.conf"
          ],
          "explanation": "Confirms all four lines persisted cleanly to app.conf.",
          "expectedOutput": "APP_NAME=CloudNova\nPORT=3000\nENV=production\nLOG_LEVEL=info"
        }
      ],
      "verificationSteps": [
        "/etc/os-release displayed Ubuntu 24.04 LTS.",
        "APT ran update, install nginx, and upgrade; DNF ran install nginx, update, and remove nginx.",
        "Nano and Vim saves both succeeded and cat app.conf shows all four lines."
      ],
      "troubleshooting": [
        "Typing nano app.conf or vim app.conf in the terminal: the simulator directs you to use the dedicated Nano/Vim editor cells below to submit changes.",
        "Nano save rejected: verify exact keys and values (APP_NAME=CloudNova, PORT=3000, ENV=production).",
        "Vim save rejected: make sure LOG_LEVEL=info is present before clicking/executing :wq.",
        "Forgetting sudo on apt/dnf: all package commands in this lab require the sudo prefix."
      ]
    }
  },
  "linux-assignment-06": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "A shell script needs to tell the OS which interpreter should run it. What goes on the very first line?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "After adding a shebang and execute permission, scripts can read positional arguments, evaluate conditions, and loop over items."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Test your file-existence conditional before automating backups, and make sure the script has execute permission before running it directly."
    },
    "solution": {
      "title": "Complete Solution — Shell Scripting & Automation",
      "overview": "Write hello.sh, chmod +x and run it, then author and validate greet.sh, check_file.sh, loop.sh, and backup.sh to create a timestamped backup under /home/student/backups.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Create hello.sh with shebang and echo",
          "commands": [],
          "content": "#!/bin/bash\necho \"Hello, CloudNova!\"",
          "explanation": "Starts with #!/bin/bash so the OS invokes Bash, then prints a greeting via echo.",
          "expectedOutput": "hello.sh validated and executed safely.\nHello, CloudNova!"
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Make hello.sh executable and run it",
          "commands": [
            "chmod +x hello.sh",
            "./hello.sh"
          ],
          "explanation": "Grants execute permission (+x) to hello.sh and executes it directly from the current directory using ./.",
          "expectedOutput": "Added execute permission to hello.sh\nHello, CloudNova!"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Variables and command-line arguments",
          "commands": [],
          "content": "#!/bin/bash\nPROJECT=\"CloudNova\"\necho \"Hello $1 from $PROJECT!\"",
          "explanation": "Assigns PROJECT directly after the shebang (no spaces around = and no preceding comment line so the validator regex matches cleanly) and references the first CLI argument with $1.",
          "expectedOutput": "greet.sh validated and executed safely.\nSimulated run with arg 'Developer': Hello Developer from CloudNova!"
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Conditionals and file checks",
          "commands": [],
          "content": "#!/bin/bash\nif [ -d \"$1\" ]; then\n  echo \"Directory exists: $1\"\nelse\n  echo \"Not found: $1\"\nfi",
          "explanation": "Uses an if/else/fi block with the -d directory test (or -f for files) to safely check existence of the target path.",
          "expectedOutput": "check_file.sh validated and executed safely.\nSimulated check: target exists (exit 0)."
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Loops in Bash",
          "commands": [],
          "content": "#!/bin/bash\nfor item in web api db; do\n  echo \"$item\"\ndone",
          "explanation": "Iterates across web, api, and db using a standard Bash for ... in ...; do ... done loop and prints each item.",
          "expectedOutput": "loop.sh validated and executed safely.\nweb\napi\ndb"
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Build and run automated backup.sh",
          "commands": [],
          "content": "#!/bin/bash\nTIMESTAMP=$(date +%Y%m%d_%H%M%S)\nDEST=\"$HOME/backups/my-project-$TIMESTAMP\"\nmkdir -p \"$DEST\"\ncp -r my-project/* \"$DEST/\"\necho \"Backup created at $DEST\"",
          "explanation": "Generates a sortable timestamp with date, creates a timestamped directory under $HOME/backups with mkdir -p, and copies my-project contents with cp -r. The validator also registers the backup entry and marks backup.sh executable (755).",
          "expectedOutput": "backup.sh validated and executed safely.\nBackup created at /home/student/backups/my-project-<timestamp>\nCopied: my-project/README.txt"
        }
      ],
      "verificationSteps": [
        "hello.sh passed validation, was marked executable, and ran via ./hello.sh.",
        "greet.sh, check_file.sh, and loop.sh all passed script validation.",
        "backup.sh passed validation and recorded a timestamped backup containing README.txt under /home/student/backups."
      ],
      "troubleshooting": [
        "\"Script must start with the Bash shebang\": put #!/bin/bash on the very first line with no blank line above it.",
        "\"Permission denied\" on ./hello.sh: run chmod +x hello.sh before executing ./hello.sh.",
        "greet.sh fails validation even though it assigns a variable: avoid putting comment lines between #!/bin/bash and your variable assignment, and omit spaces around =.",
        "backup.sh fails validation: ensure the script references date, mkdir, cp, and backups."
      ]
    }
  }
};
