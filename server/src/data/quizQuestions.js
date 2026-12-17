/**
 * DevOps Learning Platform — Final Quiz Question Bank
 * 20 questions per pathway.
 * Correct answers and explanations remain backend-only.
 */

const PATHWAY_PREREQUISITES = {
  git: ["git-01", "git-02", "git-03", "git-04", "git-05", "git-06", "git-07"],
  docker: ["docker-01", "docker-02", "docker-03", "docker-04", "docker-05", "docker-06", "docker-07"],
  linux: ["linux-01", "linux-02", "linux-03", "linux-04", "linux-05", "linux-06"],
  cicd: ["cicd-01", "cicd-02", "cicd-03", "cicd-04", "cicd-05", "cicd-06", "cicd-07"],
  aws: ["aws-01", "aws-02", "aws-03", "aws-04", "aws-05", "aws-06", "aws-07", "aws-08", "aws-09"],
  kubernetes: [
    "kubernetes-01",
    "kubernetes-02",
    "kubernetes-03",
    "kubernetes-04",
    "kubernetes-05",
    "kubernetes-06",
    "kubernetes-07",
  ],
  terraform: [
    "terraform-01",
    "terraform-02",
    "terraform-03",
    "terraform-04",
    "terraform-05",
    "terraform-06",
    "terraform-07",
  ],
};

const PASSING_SCORE = 10;
const FAST_TRACK_PASSING_SCORE = 14;
const TOTAL_QUESTIONS_PER_QUIZ = 20;

const QUIZ_BANKS = {
  // ============================================================
  // GIT & GITHUB — 20 QUESTIONS
  // ============================================================
  git: [
    {
      id: "git-q01",
      moduleId: "git-01",
      question: "What is the primary purpose of Git?",
      options: [
        "To host websites",
        "To track changes in files and source code",
        "To manage databases",
        "To execute application code"
      ],
      correctOption: 1,
      explanation: "Git is a version control system that tracks changes in files and helps developers manage source code history."
    },
    {
      id: "git-q02",
      moduleId: "git-01",
      question: "What is the main difference between Git and GitHub?",
      options: [
        "Git is a programming language, while GitHub is an operating system",
        "Git and GitHub are exactly the same",
        "Git is a version control system, while GitHub hosts Git repositories online",
        "GitHub is used only for writing code"
      ],
      correctOption: 2,
      explanation: "Git manages version history locally, while GitHub provides an online platform for hosting and collaborating on Git repositories."
    },
    {
      id: "git-q03",
      moduleId: "git-02",
      question: "Which command initializes a new Git repository in the current directory?",
      options: [
        "git init",
        "git start",
        "git create",
        "git repository"
      ],
      correctOption: 0,
      explanation: "git init creates a new Git repository in the current directory."
    },
    {
      id: "git-q04",
      moduleId: "git-02",
      question: "What does the command git add file.txt do?",
      options: [
        "Uploads file.txt to GitHub",
        "Deletes file.txt from the repository",
        "Creates a commit immediately",
        "Stages file.txt for the next commit"
      ],
      correctOption: 3,
      explanation: "git add stages changes so they can be included in the next commit."
    },
    {
      id: "git-q05",
      moduleId: "git-02",
      question: "Which command displays changes that have not yet been staged?",
      options: [
        "git log",
        "git diff",
        "git push",
        "git clone"
      ],
      correctOption: 1,
      explanation: "git diff displays differences between the working directory and the staging area."
    },
    {
      id: "git-q06",
      moduleId: "git-02",
      question: "What is the purpose of git commit -m?",
      options: [
        "To download a repository",
        "To create a new branch",
        "To save staged changes as a commit with a message",
        "To upload changes to a remote repository"
      ],
      correctOption: 2,
      explanation: "git commit records staged changes in the repository history with a descriptive commit message."
    },
    {
      id: "git-q07",
      moduleId: "git-03",
      question: "What does the command git remote add origin URL do?",
      options: [
        "Connects the local repository to a remote repository named origin",
        "Creates a new local commit",
        "Deletes the current branch",
        "Downloads all repository files"
      ],
      correctOption: 0,
      explanation: "git remote add origin configures a remote repository and gives it the name origin."
    },
    {
      id: "git-q08",
      moduleId: "git-03",
      question: "Which command uploads the local main branch to origin and sets its upstream tracking branch?",
      options: [
        "git clone origin main",
        "git pull origin main",
        "git merge origin main",
        "git push -u origin main"
      ],
      correctOption: 3,
      explanation: "git push -u origin main uploads the main branch and establishes upstream tracking."
    },
    {
      id: "git-q09",
      moduleId: "git-03",
      question: "What does git pull generally do?",
      options: [
        "Deletes the remote repository",
        "Fetches remote changes and integrates them into the current branch",
        "Creates a new GitHub account",
        "Stages all local files"
      ],
      correctOption: 1,
      explanation: "git pull fetches changes from a remote repository and integrates them into the current branch."
    },
    {
      id: "git-q10",
      moduleId: "git-04",
      question: "Why do developers create feature branches?",
      options: [
        "To permanently replace the main branch",
        "To avoid using commits",
        "To work on changes independently without directly modifying the main branch",
        "To delete remote repositories"
      ],
      correctOption: 2,
      explanation: "Feature branches isolate development work and allow changes to be reviewed before merging."
    },
    {
      id: "git-q11",
      moduleId: "git-04",
      question: "Which command creates and switches to a new branch named feature-login?",
      options: [
        "git switch -c feature-login",
        "git branch delete feature-login",
        "git merge feature-login",
        "git push feature-login"
      ],
      correctOption: 0,
      explanation: "git switch -c creates a new branch and switches the working directory to it."
    },
    {
      id: "git-q12",
      moduleId: "git-04",
      question: "What do conflict markers such as <<<<<<< and ======= indicate?",
      options: [
        "A successful deployment",
        "A new remote repository",
        "A deleted Git branch",
        "Conflicting changes that require manual resolution"
      ],
      correctOption: 3,
      explanation: "Git uses conflict markers to identify sections where changes could not be automatically merged."
    },
    {
      id: "git-q13",
      moduleId: "git-05",
      question: "Which command displays the commit history in a compact, one-line format?",
      options: [
        "git status --short",
        "git log --oneline",
        "git diff --staged",
        "git remote -v"
      ],
      correctOption: 1,
      explanation: "git log --oneline displays each commit in a compact format."
    },
    {
      id: "git-q14",
      moduleId: "git-05",
      question: "Which command creates a new commit that reverses the changes introduced by an earlier commit?",
      options: [
        "git restore",
        "git amend",
        "git revert",
        "git clone"
      ],
      correctOption: 2,
      explanation: "git revert creates a new commit that reverses the changes from a specified earlier commit."
    },
    {
      id: "git-q15",
      moduleId: "git-05",
      question: "What does git restore --staged file.txt do?",
      options: [
        "Removes file.txt from the staging area while keeping its working-directory changes",
        "Deletes file.txt permanently",
        "Pushes file.txt to GitHub",
        "Creates a commit for file.txt"
      ],
      correctOption: 0,
      explanation: "git restore --staged unstages the file without discarding its working-directory modifications."
    },
    {
      id: "git-q16",
      moduleId: "git-06",
      question: "What is the main purpose of a Pull Request on GitHub?",
      options: [
        "To install Git",
        "To delete a repository",
        "To automatically publish an application",
        "To propose changes for review and merging into another branch"
      ],
      correctOption: 3,
      explanation: "A Pull Request allows collaborators to review, discuss, and approve proposed changes before merging."
    },
    {
      id: "git-q17",
      moduleId: "git-06",
      question: "What is the purpose of a .gitignore file?",
      options: [
        "To delete all existing commits",
        "To specify files and directories Git should ignore when untracked",
        "To configure GitHub account passwords",
        "To automatically merge branches"
      ],
      correctOption: 1,
      explanation: ".gitignore specifies intentionally untracked files and directories that Git should ignore."
    },
    {
      id: "git-q18",
      moduleId: "git-06",
      question: "A developer accidentally commits an API secret to a repository. What is the safest immediate response?",
      options: [
        "Rename the secret variable",
        "Add the secret to README.md",
        "Revoke or rotate the exposed secret and remove it from the repository as appropriate",
        "Ignore the issue because the repository is private"
      ],
      correctOption: 2,
      explanation: "An exposed credential should be considered compromised. Revoke or rotate it immediately; removing it from the latest commit alone does not invalidate it."
    },
    {
      id: "git-q19",
      moduleId: "git-07",
      question: "In a DevOps workflow, what commonly happens after a developer pushes code to a GitHub repository?",
      options: [
        "A configured CI workflow can automatically run builds and tests",
        "The operating system is automatically reinstalled",
        "Git deletes the source code",
        "The application is always deployed without any checks"
      ],
      correctOption: 0,
      explanation: "A configured CI pipeline can trigger automatically after a push to build the application and run automated tests."
    },
    {
      id: "git-q20",
      moduleId: "git-07",
      question: "What is the difference between Continuous Delivery and Continuous Deployment?",
      options: [
        "They both mean manually uploading source code",
        "Continuous Delivery does not use automated testing",
        "Continuous Deployment requires every developer to merge directly into main",
        "Continuous Delivery keeps software ready for release, while Continuous Deployment automatically releases qualifying changes to production"
      ],
      correctOption: 3,
      explanation: "Continuous Delivery prepares validated changes for release, while Continuous Deployment automatically deploys qualifying changes to production."
    }
  ],

  // ============================================================
  // DOCKER — 20 QUESTIONS
  // ============================================================
  docker: [
    {
      id: "docker-q01",
      moduleId: "docker-01",
      question: "What problem does containerization primarily help solve?",
      options: [
        "The need for version control",
        "Differences between development and deployment environments",
        "The need for network connectivity",
        "The need to write application code"
      ],
      correctOption: 1,
      explanation: "Containers package applications and their dependencies consistently, helping reduce environment-related differences."
    },
    {
      id: "docker-q02",
      moduleId: "docker-01",
      question: "How do containers generally differ from traditional virtual machines?",
      options: [
        "Every container requires a separate physical server",
        "Containers always include a complete guest operating system",
        "Containers generally share the host operating system kernel",
        "Virtual machines do not use operating systems"
      ],
      correctOption: 2,
      explanation: "Containers share the host kernel, while traditional virtual machines run separate guest operating systems."
    },
    {
      id: "docker-q03",
      moduleId: "docker-01",
      question: "Which command runs the Docker hello-world image?",
      options: [
        "docker run hello-world",
        "docker start hello-world",
        "docker create hello-world",
        "docker build hello-world"
      ],
      correctOption: 0,
      explanation: "docker run hello-world downloads the image if necessary and starts a container to verify Docker is working."
    },
    {
      id: "docker-q04",
      moduleId: "docker-02",
      question: "Which Docker component is responsible for managing containers, images, and other Docker objects?",
      options: [
        "Dockerfile",
        "Docker Hub",
        "Docker Compose YAML",
        "Docker daemon (dockerd)"
      ],
      correctOption: 3,
      explanation: "The Docker daemon, dockerd, manages Docker objects and handles Docker API requests."
    },
    {
      id: "docker-q05",
      moduleId: "docker-02",
      question: "What is the main difference between a Docker image and a Docker container?",
      options: [
        "An image is always running, while a container is a registry",
        "An image is a template used to create containers, while a container is an instance of an image",
        "An image stores only logs, while a container stores source code",
        "There is no difference"
      ],
      correctOption: 1,
      explanation: "An image is a packaged template, and a container is a created instance of that image."
    },
    {
      id: "docker-q06",
      moduleId: "docker-02",
      question: "What does docker run -d -p 8080:80 nginx do?",
      options: [
        "Deletes the nginx image",
        "Maps container port 8080 to host port 80",
        "Runs nginx in the background and maps host port 8080 to container port 80",
        "Builds a new nginx image"
      ],
      correctOption: 2,
      explanation: "-d runs the container in detached mode, and -p 8080:80 maps host port 8080 to container port 80."
    },
    {
      id: "docker-q07",
      moduleId: "docker-03",
      question: "Which Dockerfile instruction specifies the base image?",
      options: [
        "FROM",
        "COPY",
        "EXPOSE",
        "CMD"
      ],
      correctOption: 0,
      explanation: "FROM defines the base image on which the Docker image is built."
    },
    {
      id: "docker-q08",
      moduleId: "docker-03",
      question: "What does the COPY instruction do in a Dockerfile?",
      options: [
        "Starts a container",
        "Publishes an image to Docker Hub",
        "Deletes files from the host",
        "Copies files or directories from the build context into the image"
      ],
      correctOption: 3,
      explanation: "COPY transfers files from the build context into the image filesystem."
    },
    {
      id: "docker-q09",
      moduleId: "docker-03",
      question: "Which command builds a Docker image named my-node-app using the current directory as the build context?",
      options: [
        "docker run my-node-app",
        "docker build -t my-node-app .",
        "docker pull my-node-app",
        "docker images my-node-app ."
      ],
      correctOption: 1,
      explanation: "docker build -t assigns the image name, and the dot specifies the current directory as the build context."
    },
    {
      id: "docker-q10",
      moduleId: "docker-04",
      question: "What happens to data stored only in a container's writable layer when the container is removed?",
      options: [
        "It is automatically uploaded to Docker Hub",
        "It becomes a Docker image",
        "It is lost when the container is removed",
        "It is automatically copied to every other container"
      ],
      correctOption: 2,
      explanation: "The writable layer belongs to the container and is removed with it. Persistent storage should use volumes or bind mounts."
    },
    {
      id: "docker-q11",
      moduleId: "docker-04",
      question: "What is a Docker volume primarily used for?",
      options: [
        "Persisting data independently of a container's lifecycle",
        "Building Docker images",
        "Creating Dockerfiles",
        "Replacing the Docker daemon"
      ],
      correctOption: 0,
      explanation: "Volumes provide persistent storage that can exist independently of individual containers."
    },
    {
      id: "docker-q12",
      moduleId: "docker-04",
      question: "On a user-defined Docker bridge network, how can one container commonly reach another container?",
      options: [
        "Only by using its physical MAC address",
        "Only by using Docker Hub",
        "By restarting both containers",
        "By using the other container's name as its network hostname"
      ],
      correctOption: 3,
      explanation: "Containers on a user-defined bridge network can resolve one another by container name."
    },
    {
      id: "docker-q13",
      moduleId: "docker-05",
      question: "What is Docker Compose primarily designed for?",
      options: [
        "Managing Git commits",
        "Defining and running multi-container applications",
        "Replacing Linux package managers",
        "Editing source code"
      ],
      correctOption: 1,
      explanation: "Docker Compose uses a YAML configuration file to define and manage multi-container applications."
    },
    {
      id: "docker-q14",
      moduleId: "docker-05",
      question: "Which command starts the services defined in a Compose file in detached mode?",
      options: [
        "docker compose stop",
        "docker compose images",
        "docker compose up -d",
        "docker compose remove"
      ],
      correctOption: 2,
      explanation: "docker compose up -d creates and starts the configured services in the background."
    },
    {
      id: "docker-q15",
      moduleId: "docker-05",
      question: "In a Compose application, what hostname should an application commonly use to connect to a database service named db?",
      options: [
        "db",
        "localhost",
        "dockerhub",
        "127.0.0.1"
      ],
      correctOption: 0,
      explanation: "Compose services on the default network can discover each other using their service names."
    },
    {
      id: "docker-q16",
      moduleId: "docker-06",
      question: "What is Docker Hub?",
      options: [
        "A Linux text editor",
        "A Docker container runtime",
        "A Dockerfile instruction",
        "A registry service for storing and distributing container images"
      ],
      correctOption: 3,
      explanation: "Docker Hub is a registry where users can store, share, and retrieve container images."
    },
    {
      id: "docker-q17",
      moduleId: "docker-06",
      question: "Which command uploads a locally tagged image to a registry?",
      options: [
        "docker run",
        "docker push",
        "docker stop",
        "docker logs"
      ],
      correctOption: 1,
      explanation: "docker push uploads a locally available image to its configured registry repository."
    },
    {
      id: "docker-q18",
      moduleId: "docker-06",
      question: "Why should credentials not be written directly into a Dockerfile?",
      options: [
        "Dockerfiles cannot contain text",
        "Credentials automatically expire when an image is built",
        "They may become exposed through image layers, history, or shared source code",
        "Docker Hub does not support credentials"
      ],
      correctOption: 2,
      explanation: "Hardcoded credentials can be exposed through image metadata, layers, build history, or source repositories. Use appropriate secret-management mechanisms."
    },
    {
      id: "docker-q19",
      moduleId: "docker-07",
      question: "In a typical DevOps workflow, what role does a CI pipeline play after a code change?",
      options: [
        "It can automatically build the application and run tests",
        "It replaces the need for source control",
        "It permanently deletes old containers",
        "It automatically grants production access to every developer"
      ],
      correctOption: 0,
      explanation: "Continuous Integration automates tasks such as building and testing code changes."
    },
    {
      id: "docker-q20",
      moduleId: "docker-07",
      question: "What is an important reason to use multi-stage builds in Docker?",
      options: [
        "To make every image contain all development tools",
        "To avoid using a base image",
        "To store passwords in the final image",
        "To separate build tools from the final runtime image and reduce its size"
      ],
      correctOption: 3,
      explanation: "Multi-stage builds allow build dependencies and tools to be excluded from the final runtime image, helping reduce image size and attack surface."
    }
  ],

  // ============================================================
  // LINUX ESSENTIALS — 20 QUESTIONS
  // ============================================================
  linux: [
    {
      id: "linux-q01",
      moduleId: "linux-01",
      question: "Which Linux directory is the top-level directory of the filesystem hierarchy?",
      options: [
        "/home",
        "/root",
        "/",
        "/etc"
      ],
      correctOption: 2,
      explanation: "The root directory / is the top-level directory from which the Linux filesystem hierarchy begins."
    },
    {
      id: "linux-q02",
      moduleId: "linux-01",
      question: "Which command displays the current working directory?",
      options: [
        "pwd",
        "ls",
        "cd",
        "whoami"
      ],
      correctOption: 0,
      explanation: "pwd prints the absolute path of the current working directory."
    },
    {
      id: "linux-q03",
      moduleId: "linux-01",
      question: "What does the command ls -la display?",
      options: [
        "Only running processes",
        "Only directory names",
        "Only files larger than 1 MB",
        "Detailed directory contents, including hidden entries"
      ],
      correctOption: 3,
      explanation: "The -l option displays detailed information, while -a includes hidden entries."
    },
    {
      id: "linux-q04",
      moduleId: "linux-01",
      question: "Which command recursively searches for the word error inside files under the current directory?",
      options: [
        "pwd error",
        "grep -r error .",
        "touch error",
        "mkdir -p error"
      ],
      correctOption: 1,
      explanation: "grep -r searches recursively through files in the specified directory."
    },
    {
      id: "linux-q05",
      moduleId: "linux-02",
      question: "What do the Linux permission values 4, 2, and 1 represent?",
      options: [
        "Read, write, and execute respectively",
        "Write, execute, and read respectively",
        "Read, execute, and write respectively",
        "Owner, group, and others respectively"
      ],
      correctOption: 0,
      explanation: "In numeric permissions, read is 4, write is 2, and execute is 1."
    },
    {
      id: "linux-q06",
      moduleId: "linux-02",
      question: "What permissions does chmod 755 script.sh assign?",
      options: [
        "Everyone gets read and write permissions",
        "Only the owner can execute the file",
        "Owner gets read, write, and execute; group and others get read and execute",
        "Owner gets read only; everyone else gets write permission"
      ],
      correctOption: 2,
      explanation: "7 means read, write, and execute; 5 means read and execute. Therefore, 755 assigns 7 to the owner and 5 to group and others."
    },
    {
      id: "linux-q07",
      moduleId: "linux-02",
      question: "Which command changes the ownership of a file?",
      options: [
        "chmod",
        "chown",
        "whoami",
        "id"
      ],
      correctOption: 1,
      explanation: "chown changes the owner and optionally the group associated with a file or directory."
    },
    {
      id: "linux-q08",
      moduleId: "linux-03",
      question: "Which command displays running processes with detailed information?",
      options: [
        "systemctl start",
        "journalctl -f",
        "pwd",
        "ps aux"
      ],
      correctOption: 3,
      explanation: "ps aux displays a detailed snapshot of running processes."
    },
    {
      id: "linux-q09",
      moduleId: "linux-03",
      question: "What does PID represent in Linux process management?",
      options: [
        "Process Identifier",
        "Package Installation Directory",
        "Primary Internet Domain",
        "Permission Information Data"
      ],
      correctOption: 0,
      explanation: "PID is the unique Process Identifier assigned to a running process."
    },
    {
      id: "linux-q10",
      moduleId: "linux-03",
      question: "Which command follows a systemd service's logs in real time?",
      options: [
        "systemctl enable nginx",
        "ps aux",
        "journalctl -u nginx -f",
        "chmod 755 nginx"
      ],
      correctOption: 2,
      explanation: "journalctl -u filters logs for a particular unit, while -f follows new log entries."
    },
    {
      id: "linux-q11",
      moduleId: "linux-04",
      question: "Which port is commonly used by SSH?",
      options: [
        "80",
        "22",
        "443",
        "3306"
      ],
      correctOption: 1,
      explanation: "SSH commonly uses TCP port 22 for secure remote access."
    },
    {
      id: "linux-q12",
      moduleId: "linux-04",
      question: "What is the purpose of the command curl -I URL?",
      options: [
        "To delete a remote website",
        "To create an SSH key",
        "To display local IP addresses only",
        "To request and display HTTP response headers"
      ],
      correctOption: 3,
      explanation: "curl -I sends a request for response headers, allowing inspection of HTTP metadata."
    },
    {
      id: "linux-q13",
      moduleId: "linux-04",
      question: "Which command generates an Ed25519 SSH key pair?",
      options: [
        "ssh-keygen -t ed25519",
        "ssh-copy-id -t ed25519",
        "ping -c 4 ed25519",
        "curl -I ed25519"
      ],
      correctOption: 0,
      explanation: "ssh-keygen -t ed25519 generates an SSH key pair using the Ed25519 algorithm."
    },
    {
      id: "linux-q14",
      moduleId: "linux-05",
      question: "What does apt update do on a Debian-based Linux system?",
      options: [
        "Immediately upgrades every installed package",
        "Removes outdated packages",
        "Refreshes the local package index information",
        "Changes file ownership"
      ],
      correctOption: 2,
      explanation: "apt update refreshes package information from configured repositories. It does not itself upgrade installed packages."
    },
    {
      id: "linux-q15",
      moduleId: "linux-05",
      question: "In Nano, which keyboard shortcut saves the current file?",
      options: [
        "Ctrl + X",
        "Ctrl + O",
        "Ctrl + C",
        "Ctrl + Z"
      ],
      correctOption: 1,
      explanation: "Ctrl + O writes the current file in Nano. Ctrl + X exits the editor."
    },
    {
      id: "linux-q16",
      moduleId: "linux-05",
      question: "In Vim, what does the command :wq do?",
      options: [
        "Deletes the current file",
        "Enters insert mode",
        "Quits without saving",
        "Saves the file and quits"
      ],
      correctOption: 3,
      explanation: ":wq writes the changes to the file and then quits Vim."
    },
    {
      id: "linux-q17",
      moduleId: "linux-06",
      question: "What is the purpose of the shebang line #!/bin/bash at the beginning of a script?",
      options: [
        "It identifies the interpreter used to execute the script",
        "It grants root permissions automatically",
        "It installs Bash",
        "It creates a backup directory"
      ],
      correctOption: 0,
      explanation: "The shebang identifies the interpreter that should execute the script."
    },
    {
      id: "linux-q18",
      moduleId: "linux-06",
      question: "Which command makes hello.sh executable?",
      options: [
        "chown hello.sh",
        "mkdir hello.sh",
        "chmod +x hello.sh",
        "touch +x hello.sh"
      ],
      correctOption: 2,
      explanation: "chmod +x adds execute permission to the script."
    },
    {
      id: "linux-q19",
      moduleId: "linux-06",
      question: "Inside a Bash script, what does $1 represent?",
      options: [
        "The script's exit status",
        "The first positional command-line argument",
        "The current working directory",
        "The process identifier"
      ],
      correctOption: 1,
      explanation: "$1 refers to the first positional argument passed to a Bash script."
    },
    {
      id: "linux-q20",
      moduleId: "linux-06",
      question: "In a backup script, what is the purpose of the command cp -r source destination?",
      options: [
        "To rename the source directory",
        "To check whether a directory exists",
        "To display the current date",
        "To copy a directory and its contents recursively"
      ],
      correctOption: 3,
      explanation: "cp -r recursively copies a directory and its contents to the specified destination."
    }
  ],

  // ============================================================
  // CI/CD & GITOPS DELIVERY — 20 QUESTIONS
  // ============================================================
  cicd: [
    {
      id: "cicd-q01",
      moduleId: "cicd-01",
      question: "What is the primary goal of Continuous Integration (CI)?",
      options: [
        "Frequently integrating and automatically verifying code changes into a shared repository",
        "Automating server hardware provisioning",
        "Directly modifying production database schemas manually",
        "Eliminating the need for automated testing",
      ],
      correctOption: 0,
      explanation: "Continuous Integration focuses on frequently merging code changes into a central repository and automatically validating them with builds and tests."
    },
    {
      id: "cicd-q02",
      moduleId: "cicd-01",
      question: "What is the key difference between Continuous Delivery and Continuous Deployment?",
      options: [
        "Continuous Delivery compiles code, while Continuous Deployment does not",
        "Continuous Delivery requires manual approval before release to production, while Continuous Deployment releases automatically",
        "Continuous Delivery only supports Jenkins, while Continuous Deployment only supports GitHub Actions",
        "Continuous Deployment does not run automated tests",
      ],
      correctOption: 1,
      explanation: "Continuous Delivery keeps every release candidate production-ready but requires manual promotion to deploy to production. Continuous Deployment automatically deploys passing builds directly."
    },
    {
      id: "cicd-q03",
      moduleId: "cicd-01",
      question: "In a standard CI/CD pipeline, which stage typically precedes artifact packaging?",
      options: [
        "Production deployment",
        "Production traffic monitoring",
        "Automated testing and quality verification",
        "Domain DNS configuration",
      ],
      correctOption: 2,
      explanation: "Automated testing and code quality checks run before packaging to ensure only validated code is bundled into deployable artifacts or container images."
    },
    {
      id: "cicd-q04",
      moduleId: "cicd-02",
      question: "In Jenkins architecture, what is the primary role of an Agent node?",
      options: [
        "Managing user accounts and hosting the Web UI",
        "Monitoring cloud hosting invoices",
        "Storing primary Git repository commit histories",
        "Executing the actual build, test, and deployment workloads dispatched by the controller",
      ],
      correctOption: 3,
      explanation: "The Jenkins Controller manages jobs, UI, and scheduling, while Agent nodes execute the assigned pipeline stages and build steps."
    },
    {
      id: "cicd-q05",
      moduleId: "cicd-02",
      question: "Which top-level section is required in a Declarative Jenkinsfile to specify where jobs execute?",
      options: [
        "environment",
        "parameters",
        "agent",
        "triggers",
      ],
      correctOption: 2,
      explanation: "The 'agent' directive in Declarative Pipelines specifies where the pipeline or specific stage will execute (e.g. agent any, agent { docker ... })."
    },
    {
      id: "cicd-q06",
      moduleId: "cicd-02",
      question: "In a Declarative Jenkinsfile, what block contains the sequential stages of the pipeline?",
      options: [
        "stages",
        "steps",
        "post",
        "matrix"
      ],
      correctOption: 0,
      explanation: "The 'stages' block encloses individual 'stage' definitions, which in turn contain the executable 'steps'."
    },
    {
      id: "cicd-q07",
      moduleId: "cicd-03",
      question: "In GitHub Actions, in which directory must workflow YAML files be stored within a repository?",
      options: [
        "scripts/actions",
        "config/pipelines",
        ".ci/github",
        ".github/workflows",
      ],
      correctOption: 3,
      explanation: "GitHub Actions detects and executes workflow definitions located in the '.github/workflows' directory of the repository."
    },
    {
      id: "cicd-q08",
      moduleId: "cicd-03",
      question: "In a GitHub Actions workflow, which keyword specifies the triggers that run the workflow (such as push or pull_request)?",
      options: [
        "when",
        "on",
        "triggers",
        "listen"
      ],
      correctOption: 1,
      explanation: "The 'on' keyword specifies which repository events (e.g., push, pull_request, workflow_dispatch) trigger workflow execution."
    },
    {
      id: "cicd-q09",
      moduleId: "cicd-03",
      question: "How should sensitive credentials (such as API keys and Docker tokens) be accessed inside GitHub Actions?",
      options: [
        "Hardcoded directly in the YAML file",
        "Referenced using the ${{ secrets.SECRET_NAME }} context from GitHub Repository Secrets",
        "Committed into Git in a plain text secrets.env file",
        "Passed as public repository query parameters",
      ],
      correctOption: 1,
      explanation: "GitHub Actions provides encrypted repository secrets accessible securely via the ${{ secrets.SECRET_NAME }} expression."
    },
    {
      id: "cicd-q10",
      moduleId: "cicd-04",
      question: "According to the Test Pyramid, which type of tests should form the largest and fastest base of your test suite?",
      options: [
        "End-to-End (E2E) browser UI tests",
        "Stress load tests",
        "Manual exploratory regression tests",
        "Unit tests",
      ],
      correctOption: 3,
      explanation: "Unit tests are isolated, fast, and lightweight, providing the broadest foundation and quickest feedback in the testing pyramid."
    },
    {
      id: "cicd-q11",
      moduleId: "cicd-04",
      question: "What is the purpose of a Quality Gate in tools like SonarQube during a CI pipeline?",
      options: [
        "To block the pipeline and fail the build if code fails required thresholds for coverage, security vulnerabilities, or code smells",
        "To format HTML and CSS stylesheets",
        "To reboot the CI runner whenever a commit arrives",
        "To assign Jira tickets to developers",
      ],
      correctOption: 0,
      explanation: "Quality Gates enforce measurable thresholds (such as minimum code coverage and zero critical vulnerabilities); failing stops pipeline progression."
    },
    {
      id: "cicd-q12",
      moduleId: "cicd-04",
      question: "What is Static Application Security Testing (SAST) in a CI/CD pipeline?",
      options: [
        "Verifying network firewall port configurations",
        "Simulating a live penetration attack against an active production server",
        "Analyzing source code or compiled binaries for known security vulnerabilities without executing the program",
        "Tracking application memory usage under continuous user traffic",
      ],
      correctOption: 2,
      explanation: "SAST scans non-running source code early in the pipeline to detect vulnerabilities, security anti-patterns, and insecure dependencies."
    },
    {
      id: "cicd-q13",
      moduleId: "cicd-05",
      question: "Why is using specific Git commit SHA or semantic version tags preferred over using the ':latest' tag for container images in production pipelines?",
      options: [
        "':latest' takes longer to download from the container registry",
        "Git repositories do not support tags",
        "Docker engines refuse to pull images tagged with ':latest'",
        "Immutable, unique tags guarantee reproducibility, traceability, and safe rollbacks",
      ],
      correctOption: 3,
      explanation: "Commit SHAs and SemVer tags provide immutable versions, ensuring deployments can be traced back to exact source revisions and reliably rolled back."
    },
    {
      id: "cicd-q14",
      moduleId: "cicd-05",
      question: "Which deployment strategy maintains two identical production environments and shifts all live traffic instantly using a router or load balancer?",
      options: [
        "Recreate deployment",
        "Shadow mirroring deployment",
        "Blue/Green deployment",
        "In-place deployment",
      ],
      correctOption: 2,
      explanation: "Blue/Green deployment maintains current (Blue) and new (Green) versions in parallel, switching traffic instantly with near-zero downtime."
    },
    {
      id: "cicd-q15",
      moduleId: "cicd-05",
      question: "How does a Canary deployment reduce release risk?",
      options: [
        "By testing the code only on a local developer laptop",
        "By releasing the update to a small subset of real users first and observing metrics before expanding to the rest of the fleet",
        "By shutting down the entire infrastructure before deploying",
        "By skipping unit and integration tests"
      ],
      correctOption: 1,
      explanation: "Canary releases route a small fraction of live traffic to the new version to verify stability and metrics before full rollout."
    },
    {
      id: "cicd-q16",
      moduleId: "cicd-06",
      question: "What is the core philosophy of GitOps?",
      options: [
        "Using Git repositories as the single source of truth for declarative infrastructure and application state",
        "Deploying applications manually using SSH connections",
        "Replacing Git with container registries",
        "Running builds without source control",
      ],
      correctOption: 0,
      explanation: "GitOps uses Git repositories as the authoritative single source of truth for declarative system specifications and deployment configs."
    },
    {
      id: "cicd-q17",
      moduleId: "cicd-06",
      question: "What is the role of an automated reconciliation loop in GitOps controllers like Argo CD?",
      options: [
        "Periodically comparing the desired state in Git with the live cluster state and automatically synchronizing or alerting on drift",
        "Sending daily email newsletters to customers",
        "Compiling Java bytecode into native machine code",
        "Purging all Docker containers every hour"
      ],
      correctOption: 0,
      explanation: "Argo CD continuously monitors live Kubernetes clusters against target Git manifests, correcting configuration drift to maintain the desired state."
    },
    {
      id: "cicd-q18",
      moduleId: "cicd-06",
      question: "Why does GitOps enhance security compared to traditional CI-driven push deployments?",
      options: [
        "It removes the need to encrypt database passwords",
        "It disables HTTPS encryption",
        "The deployment agent runs inside the cluster pulling from Git, avoiding the need to expose cluster API credentials to external CI runners",
        "It executes code without user permissions",
      ],
      correctOption: 2,
      explanation: "A pull-based GitOps operator lives inside the cluster and pulls manifests from Git, so external CI runners do not require administrative cluster access."
    },
    {
      id: "cicd-q19",
      moduleId: "cicd-07",
      question: "In an end-to-end production GitOps pipeline, what action completes the CI phase and triggers deployment?",
      options: [
        "Manually running kubectl apply on a production bastion host",
        "Rebooting the cluster master node",
        "Deleting old Docker images from the local machine",
        "Building and pushing the versioned container image, then updating the image tag in the GitOps deployment repository",
      ],
      correctOption: 3,
      explanation: "CI builds and tests the app, publishes a tagged container image, and commits the updated tag to the GitOps config repository, triggering Argo CD's sync."
    },
    {
      id: "cicd-q20",
      moduleId: "cicd-07",
      question: "In a production CI/CD setup, how is an instant rollback achieved when an issue is detected after a GitOps deployment?",
      options: [
        "Stopping all server power supplies",
        "Reverting the commit in the GitOps repository or selecting the previous healthy release in Argo CD",
        "Re-writing the source code from scratch",
        "Reinstalling the Kubernetes operating system",
      ],
      correctOption: 1,
      explanation: "Because Git holds the complete history of declarative manifests, rolling back is as fast and safe as reverting the Git commit or rolling back to the prior revision in Argo CD."
    }
  ],

  // ============================================================
  // AWS ESSENTIALS FOR DOCKER — 20 QUESTIONS
  // ============================================================
  aws: [
    {
      id: "aws-q01",
      moduleId: "aws-01",
      question: "What is the primary benefit of Cloud Computing for DevOps teams?",
      options: [
        "It eliminates the need to maintain physical data centers by offering on-demand compute and storage over the internet",
        "It replaces the need to write unit and integration tests",
        "It forces applications to run exclusively as desktop executables",
        "It requires upfront capital expenditure on physical hardware before deployment"
      ],
      correctOption: 0,
      explanation: "Cloud computing provides on-demand computing resources over the internet, allowing organizations to scale dynamically without purchasing and maintaining physical data center hardware."
    },
    {
      id: "aws-q02",
      moduleId: "aws-01",
      question: "What is the architectural difference between an AWS Region and an Availability Zone (AZ)?",
      options: [
        "An Availability Zone contains several geographical Regions connected by satellite links",
        "A Region is a geographic area containing multiple isolated Availability Zones, while an AZ is an isolated data center location within a Region",
        "Regions and Availability Zones are identical and can be used interchangeably",
        "Availability Zones are only used for CloudFront caching, while Regions run EC2 instances",
      ],
      correctOption: 1,
      explanation: "An AWS Region is a geographical area where AWS operates infrastructure. Each Region consists of multiple isolated, physically separated Availability Zones connected with low-latency networking."
    },
    {
      id: "aws-q03",
      moduleId: "aws-01",
      question: "Which AWS CLI command is used to verify configured credentials and view your current IAM identity and account ID?",
      options: [
        "aws ec2 check-auth",
        "aws iam whoami",
        "aws sts get-caller-identity",
        "aws configure --verify",
      ],
      correctOption: 2,
      explanation: "aws sts get-caller-identity returns details about the IAM identity whose credentials are used to call the API, including the Account, UserId, and Arn."
    },
    {
      id: "aws-q04",
      moduleId: "aws-02",
      question: "Why should applications running on EC2 or ECS use IAM Roles instead of hardcoded IAM user access keys?",
      options: [
        "IAM Roles are only allowed to access S3 buckets, not container registries",
        "IAM Roles allow root account credentials to be embedded safely in source code",
        "IAM Roles run faster than standard access keys because they bypass network firewalls",
        "IAM Roles provide temporary credentials automatically rotated by AWS, eliminating the risk of leaked access keys",
      ],
      correctOption: 3,
      explanation: "IAM Roles provide temporary security credentials managed and rotated automatically by AWS, preventing sensitive long-term access keys from being stored inside code or containers."
    },
    {
      id: "aws-q05",
      moduleId: "aws-02",
      question: "What does the Principle of Least Privilege mandate when configuring IAM policies for container workloads?",
      options: [
        "Always attach the AdministratorAccess managed policy to every service role",
        "Never use IAM policies and rely solely on Linux file permissions",
        "Grant only the minimum permissions required for the container or service to perform its specific task",
        "Share a single root access key across all microservices",
      ],
      correctOption: 2,
      explanation: "The Principle of Least Privilege states that users and workloads should be granted only the minimum permissions necessary to accomplish their tasks, minimizing attack surface."
    },
    {
      id: "aws-q06",
      moduleId: "aws-02",
      question: "Which element in an IAM policy JSON document determines whether the specified actions are allowed or denied?",
      options: [
        "Effect",
        "Version",
        "Resource",
        "Principal"
      ],
      correctOption: 0,
      explanation: "The Effect element in an IAM policy statement specifies whether the statement will result in an 'Allow' or an explicit 'Deny'."
    },
    {
      id: "aws-q07",
      moduleId: "aws-03",
      question: "What is an Amazon Machine Image (AMI)?",
      options: [
        "A relational database service managed by AWS",
        "A Dockerfile instruction used to expose container ports",
        "A physical rack installed inside an AWS facility",
        "A template containing the operating system, architecture, and pre-installed software used to launch EC2 instances",
      ],
      correctOption: 3,
      explanation: "An AMI is a pre-configured template containing the operating system, applications, and configuration required to launch a new EC2 virtual server."
    },
    {
      id: "aws-q08",
      moduleId: "aws-03",
      question: "Why must you set private key permissions with 'chmod 400 my-key.pem' before connecting to an EC2 instance via SSH?",
      options: [
        "To make the private key world-readable for debugging purposes",
        "SSH clients reject private key files that are accessible by other users on your local machine for security reasons",
        "To compress the key file so it uploads faster over the internet",
        "To convert the RSA key into an OpenSSL certificate"
      ],
      correctOption: 1,
      explanation: "OpenSSH requires private key files to be read-only for the owner (permissions 400 or 600). If the file is readable by group or others, SSH will refuse the connection."
    },
    {
      id: "aws-q09",
      moduleId: "aws-03",
      question: "When running an Nginx container on EC2 with 'sudo docker run -d -p 80:80 nginx', what else must be configured to allow public browser traffic?",
      options: [
        "Reboot the EC2 instance three times",
        "Add an inbound rule in the EC2 instance's Security Group allowing TCP traffic on port 80 from 0.0.0.0/0",
        "Delete the default VPC",
        "Disable Linux systemd services"
      ],
      correctOption: 1,
      explanation: "Traffic reaching the EC2 network interface must pass the instance's Security Group. An inbound rule allowing TCP on port 80 is required for external HTTP access."
    },
    {
      id: "aws-q10",
      moduleId: "aws-04",
      question: "What is the defining characteristic of a Public Subnet in an Amazon VPC?",
      options: [
        "It is always open to all internet traffic without any Security Groups",
        "It does not require any IP addresses",
        "It cannot host any virtual machines or container workloads",
        "It has a direct route in its route table pointing to an Internet Gateway (0.0.0.0/0 -> igw)",
      ],
      correctOption: 3,
      explanation: "A public subnet has a route table entry routing default internet traffic (0.0.0.0/0) directly to an Internet Gateway attached to the VPC."
    },
    {
      id: "aws-q11",
      moduleId: "aws-04",
      question: "Why do container workloads in a Private Subnet require a NAT Gateway?",
      options: [
        "To enable outbound internet access (e.g. pulling images, OS updates) without allowing unsolicited inbound connections from the internet",
        "To allow unsolicited inbound traffic from hackers on the internet",
        "To convert IPv4 packets into IPv6 addresses",
        "To replace the need for an Amazon ECR registry",
      ],
      correctOption: 0,
      explanation: "A NAT Gateway allows instances and containers in private subnets to make outbound connections to the internet (for updates/patches) while blocking inbound traffic from the outside world."
    },
    {
      id: "aws-q12",
      moduleId: "aws-04",
      question: "How do AWS Security Groups behave regarding state and traffic filtering?",
      options: [
        "They only filter outbound traffic and ignore incoming packets",
        "They are stateless: every response packet must have a matching outbound rule",
        "They are stateful: if an inbound request is allowed, the response traffic is automatically allowed regardless of outbound rules",
        "They operate at the subnet level rather than the instance network interface level",
      ],
      correctOption: 2,
      explanation: "Security Groups are stateful virtual firewalls applied at the network interface level. Return traffic for an allowed inbound connection is automatically allowed outbound."
    },
    {
      id: "aws-q13",
      moduleId: "aws-05",
      question: "What is Amazon Elastic Container Registry (ECR)?",
      options: [
        "A DNS routing service that replaces Amazon Route 53",
        "A virtual machine operating system built specifically for Python scripts",
        "A tool for editing Dockerfiles in the web browser",
        "A managed, highly available Docker container registry that securely stores, shares, and deploys container images",
      ],
      correctOption: 3,
      explanation: "Amazon ECR is a fully managed container registry that makes it easy to store, manage, share, and deploy Docker container images with integrated IAM security."
    },
    {
      id: "aws-q14",
      moduleId: "aws-05",
      question: "Which command pipeline authenticates the standard Docker CLI to push images to an Amazon ECR registry?",
      options: [
        "docker login --username admin --password password ecr.aws.com",
        "aws auth docker-login --all-registries",
        "aws ecr get-login-password --region <region> | docker login --username AWS --password-stdin <account_id>.dkr.ecr.<region>.amazonaws.com",
        "docker push --aws-credentials ~/.aws/credentials",
      ],
      correctOption: 2,
      explanation: "aws ecr get-login-password retrieves an authentication token that is piped into docker login with the username AWS and the target ECR registry URI."
    },
    {
      id: "aws-q15",
      moduleId: "aws-05",
      question: "Before running 'docker push' to an Amazon ECR repository, how must the local image be tagged?",
      options: [
        "It must be named 'latest' with no registry prefix",
        "It must be tagged with the repository URI: <account_id>.dkr.ecr.<region>.amazonaws.com/<repository-name>:<tag>",
        "It must be tagged with 'docker.io/library/devops-app'",
        "It must be converted into a .tar.gz archive first",
      ],
      correctOption: 1,
      explanation: "Docker uses the image name prefix to determine the target registry. For ECR, the image must include the complete repository URI: <account_id>.dkr.ecr.<region>.amazonaws.com/<repo>:<tag>."
    },
    {
      id: "aws-q16",
      moduleId: "aws-06",
      question: "In Amazon Elastic Container Service (ECS), what is a Task Definition?",
      options: [
        "A blueprint in JSON format that specifies container image, CPU, memory, port mappings, environment variables, and IAM roles",
        "A running physical server located inside an Availability Zone",
        "A Git commit hook that triggers a Jenkins pipeline",
        "A software firewall rule inside an AWS Security Group"
      ],
      correctOption: 0,
      explanation: "An ECS Task Definition is the declarative blueprint for your application describing one or more containers, their resource requirements, logging, environment variables, and volumes."
    },
    {
      id: "aws-q17",
      moduleId: "aws-06",
      question: "What is the primary advantage of deploying ECS tasks with the AWS Fargate launch type over the EC2 launch type?",
      options: [
        "Fargate is completely serverless: AWS provisions, manages, and patches the underlying compute servers automatically",
        "Fargate allows users to log into the underlying Linux host using root SSH keys",
        "Fargate does not require any IAM roles or VPC networking",
        "Fargate only runs containers that use less than 10MB of memory"
      ],
      correctOption: 0,
      explanation: "AWS Fargate is a serverless compute engine for containers. You only pay for the resources required by your tasks, with no EC2 instances or cluster nodes to manage, patch, or scale."
    },
    {
      id: "aws-q18",
      moduleId: "aws-06",
      question: "In Amazon ECS, what is the role of an ECS Service?",
      options: [
        "It compiles C++ source code before Docker build",
        "It edits container source code when exceptions occur",
        "It maintains the desired number of running task instances, handles rolling updates, and integrates with application load balancers",
        "It deletes unused AWS accounts automatically",
      ],
      correctOption: 2,
      explanation: "An ECS Service lets you run and maintain a specified number of instances of a task definition simultaneously. If a task fails or terminates, the service automatically launches a replacement."
    },
    {
      id: "aws-q19",
      moduleId: "aws-07",
      question: "How do containers running in Amazon ECS forward their stdout/stderr logs to Amazon CloudWatch Logs?",
      options: [
        "By emailing the log files to the AWS root user daily",
        "By printing logs onto paper in the local office",
        "By saving text files to a local USB flash drive",
        "By configuring the 'awslogs' log driver in the ECS Task Definition with log group and region settings",
      ],
      correctOption: 3,
      explanation: "ECS task definitions use the 'awslogs' log driver to route container standard output and standard error streams directly to CloudWatch Logs."
    },
    {
      id: "aws-q20",
      moduleId: "aws-07",
      question: "How does configuring a HEALTHCHECK instruction in a Dockerfile protect a production ECS deployment?",
      options: [
        "It increases the CPU clock speed of the virtual server",
        "It allows the orchestrator to periodically probe container health and automatically replace containers that fail health checks",
        "It automatically fixes syntax errors in application code",
        "It prevents all network traffic from ever reaching the container",
      ],
      correctOption: 1,
      explanation: "The HEALTHCHECK instruction allows container orchestrators (like ECS or Docker daemon) to determine whether the application inside is genuinely responding, enabling automated recovery."
    }
  ],

  // ============================================================
  // KUBERNETES — 20 QUESTIONS
  // ============================================================
  kubernetes: [
    {
      id: "k8s-q01",
      moduleId: "kubernetes-01",
      question: "What is the primary difference between Docker and Kubernetes?",
      options: [
        "Docker replaces the Linux kernel, while Kubernetes compiles source code",
        "Docker builds and runs individual containers, while Kubernetes orchestrates containers across a cluster",
        "Kubernetes can only run virtual machines, while Docker runs containers",
        "Docker and Kubernetes perform the exact same single-host role"
      ],
      correctOption: 1,
      explanation: "Docker packages and runs containers, whereas Kubernetes automates deployment, scaling, networking, and self-healing of containers across multiple machines."
    },
    {
      id: "k8s-q02",
      moduleId: "kubernetes-01",
      question: "Which command creates a new Kubernetes namespace named dev?",
      options: [
        "kubectl new namespace dev",
        "kubectl init namespace dev",
        "kubectl create namespace dev",
        "kubectl apply namespace dev"
      ],
      correctOption: 2,
      explanation: "kubectl create namespace dev creates a namespace named dev to organize resources inside the cluster."
    },
    {
      id: "k8s-q03",
      moduleId: "kubernetes-02",
      question: "Which Kubernetes control plane component stores cluster state and configuration data in a distributed key-value store?",
      options: [
        "kube-proxy",
        "Scheduler",
        "Kubelet",
        "etcd"
      ],
      correctOption: 3,
      explanation: "etcd is the distributed key-value store that persists Kubernetes cluster data and configuration."
    },
    {
      id: "k8s-q04",
      moduleId: "kubernetes-02",
      question: "Which component runs on each worker node and ensures that required Pods are running on that node?",
      options: [
        "Kubelet",
        "API Server",
        "Controller Manager",
        "Helm"
      ],
      correctOption: 0,
      explanation: "Kubelet communicates with the control plane and ensures the containers in assigned Pods are running on its worker node."
    },
    {
      id: "k8s-q05",
      moduleId: "kubernetes-02",
      question: "What is reconciliation in Kubernetes?",
      options: [
        "Deleting unused container images from Docker Hub",
        "Continuously comparing the actual cluster state against the desired state and correcting differences",
        "Converting YAML manifests into JSON files",
        "Encrypting Secret values with TLS certificates"
      ],
      correctOption: 1,
      explanation: "Kubernetes controllers continuously compare actual state against desired state (such as spec.replicas) and take action to maintain it."
    },
    {
      id: "k8s-q06",
      moduleId: "kubernetes-02",
      question: "Which command finds Pods that have the label app=nginx?",
      options: [
        "kubectl get pods --name app=nginx",
        "kubectl describe pods app:nginx",
        "kubectl get pods -l app=nginx",
        "kubectl find pods app=nginx"
      ],
      correctOption: 2,
      explanation: "The -l (selector) flag filters resources by label key-value pairs, such as kubectl get pods -l app=nginx."
    },
    {
      id: "k8s-q07",
      moduleId: "kubernetes-03",
      question: "What is the smallest deployable unit in Kubernetes?",
      options: [
        "Node",
        "Deployment",
        "Namespace",
        "Pod"
      ],
      correctOption: 3,
      explanation: "A Pod is the smallest deployable unit in Kubernetes and contains one or more containers sharing network and storage."
    },
    {
      id: "k8s-q08",
      moduleId: "kubernetes-03",
      question: "Which resource manages ReplicaSets to support scaling, rolling updates, and rollbacks?",
      options: [
        "Deployment",
        "ConfigMap",
        "ServiceAccount",
        "StorageClass"
      ],
      correctOption: 0,
      explanation: "A Deployment manages application Pods through ReplicaSets and provides declarative scaling, rolling updates, and rollbacks."
    },
    {
      id: "k8s-q09",
      moduleId: "kubernetes-03",
      question: "Which command reverts a Deployment named nginx-deployment to its previous revision?",
      options: [
        "kubectl rollback deployment/nginx-deployment",
        "kubectl rollout undo deployment/nginx-deployment",
        "kubectl revert deployment/nginx-deployment",
        "kubectl scale deployment/nginx-deployment --previous"
      ],
      correctOption: 1,
      explanation: "kubectl rollout undo deployment/nginx-deployment rolls back the Deployment to the previous revision."
    },
    {
      id: "k8s-q10",
      moduleId: "kubernetes-04",
      question: "Which Kubernetes Service type is the default and provides internal cluster-only access?",
      options: [
        "NodePort",
        "LoadBalancer",
        "ClusterIP",
        "ExternalName"
      ],
      correctOption: 2,
      explanation: "ClusterIP is the default Service type and exposes the Service on an internal cluster IP."
    },
    {
      id: "k8s-q11",
      moduleId: "kubernetes-04",
      question: "Which Kubernetes resource manages external HTTP and HTTPS routing based on domain names and URL paths?",
      options: [
        "ReplicaSet",
        "PersistentVolume",
        "Kubelet",
        "Ingress"
      ],
      correctOption: 3,
      explanation: "Ingress manages external HTTP and HTTPS access to cluster Services based on hostnames and URL paths, implemented by an Ingress Controller."
    },
    {
      id: "k8s-q12",
      moduleId: "kubernetes-04",
      question: "Which command forwards local port 8080 to port 80 of nginx-service for local testing?",
      options: [
        "kubectl port-forward service/nginx-service 8080:80",
        "kubectl expose service/nginx-service --port=8080:80",
        "kubectl proxy service/nginx-service 8080:80",
        "kubectl tunnel service/nginx-service 8080:80"
      ],
      correctOption: 0,
      explanation: "kubectl port-forward service/nginx-service 8080:80 forwards local port 8080 to port 80 on the Service."
    },
    {
      id: "k8s-q13",
      moduleId: "kubernetes-05",
      question: "Which statement accurately describes Kubernetes Secrets by default?",
      options: [
        "Secrets are automatically hardware-encrypted by Docker",
        "Secret values are Base64-encoded by default, which is encoding rather than encryption",
        "Secrets can only store public non-sensitive environment names",
        "Secrets cannot be mounted as files inside a Pod"
      ],
      correctOption: 1,
      explanation: "Kubernetes Secret values are Base64-encoded by default; Base64 is encoding, not encryption, so RBAC and encryption at rest should be used."
    },
    {
      id: "k8s-q14",
      moduleId: "kubernetes-05",
      question: "What is a Persistent Volume Claim (PVC) in Kubernetes?",
      options: [
        "A container image registry credential",
        "A network load balancer rule",
        "A request for persistent storage made by an application",
        "A control plane component that schedules Pods"
      ],
      correctOption: 2,
      explanation: "A PVC is a request for storage by an application that binds to an available Persistent Volume or is provisioned via a StorageClass."
    },
    {
      id: "k8s-q15",
      moduleId: "kubernetes-06",
      question: "What happens when a Pod's Readiness Probe fails?",
      options: [
        "Kubernetes permanently deletes the Deployment",
        "The worker node shuts down immediately",
        "The container image is rebuilt from scratch",
        "The unready Pod is removed from the Service's available endpoints"
      ],
      correctOption: 3,
      explanation: "A Readiness Probe checks if a container is ready to serve traffic; when it fails, the Pod is removed from Service endpoints."
    },
    {
      id: "k8s-q16",
      moduleId: "kubernetes-06",
      question: "Which Pod error indicates that a container exceeded its configured memory limit?",
      options: [
        "OOMKilled",
        "ImagePullBackOff",
        "Pending",
        "ErrImageNeverPull"
      ],
      correctOption: 0,
      explanation: "OOMKilled (Out Of Memory Killed) occurs when a container exceeds its memory limit and is terminated by the kernel."
    },
    {
      id: "k8s-q17",
      moduleId: "kubernetes-06",
      question: "In Kubernetes RBAC, what is the difference between a Role and a ClusterRole?",
      options: [
        "A Role stores passwords, while a ClusterRole stores ConfigMaps",
        "A Role defines permissions within a namespace, while a ClusterRole defines permissions cluster-wide or for cluster-scoped resources",
        "A Role applies only to Nodes, while a ClusterRole applies only to Pods",
        "There is no difference between them"
      ],
      correctOption: 1,
      explanation: "A Role grants permissions within a single namespace, whereas a ClusterRole can apply across all namespaces or to cluster-scoped resources."
    },
    {
      id: "k8s-q18",
      moduleId: "kubernetes-07",
      question: "In Helm, what are the three core concepts used to package and deploy applications?",
      options: [
        "Pod, Service, and Ingress",
        "Image, Container, and Volume",
        "Chart, Values, and Release",
        "Branch, Commit, and Tag"
      ],
      correctOption: 2,
      explanation: "Helm uses Charts (resource template packages), Values (configuration settings), and Releases (installed instances of a chart)."
    },
    {
      id: "k8s-q19",
      moduleId: "kubernetes-07",
      question: "What is required for Horizontal Pod Autoscaler (HPA) to scale Pods based on CPU utilization?",
      options: [
        "Deleting all Liveness Probes from the Pod",
        "Using NodePort instead of ClusterIP",
        "Setting replicas to 1 without resource requests",
        "Configuring container CPU resource requests and having Metrics Server (or suitable metrics) available"
      ],
      correctOption: 3,
      explanation: "CPU-based HPA requires container resource requests to be defined and resource metrics available (commonly via Metrics Server)."
    },
    {
      id: "k8s-q20",
      moduleId: "kubernetes-07",
      question: "Which two open-source tools are commonly paired together in Kubernetes for collecting metrics and building visual dashboards?",
      options: [
        "Prometheus and Grafana",
        "Minikube and etcd",
        "Dockerfile and Compose",
        "ConfigMap and Secret"
      ],
      correctOption: 0,
      explanation: "Prometheus collects and stores time-series metrics, while Grafana visualizes those metrics in dashboards."
    }
  ],
  // ============================================================
  // TERRAFORM (IAC) — 20 QUESTIONS
  // ============================================================
  terraform: [
    {
      id: "tf-q01",
      moduleId: "terraform-01",
      question: "What problem does Infrastructure as Code (IaC) primarily solve?",
      options: [
        "Defining and managing infrastructure through configuration files instead of manual dashboard steps",
        "Eliminating the need for cloud providers",
        "Replacing application source code with shell scripts",
        "Storing database backups inside Git",
      ],
      correctOption: 0,
      explanation: "IaC allows teams to define and manage infrastructure using configuration files, bringing automation, consistency, version control, and reusability."
    },
    {
      id: "tf-q02",
      moduleId: "terraform-01",
      question: "Which configuration language does Terraform use to define infrastructure?",
      options: [
        "XML",
        "HashiCorp Configuration Language (HCL)",
        "SQL",
        "Markdown",
      ],
      correctOption: 1,
      explanation: "Terraform configurations are written in HashiCorp Configuration Language (HCL)."
    },
    {
      id: "tf-q03",
      moduleId: "terraform-01",
      question: "How does Terraform's declarative approach differ from an imperative approach?",
      options: [
        "It only works with shell scripts",
        "You must write step-by-step procedural commands for every API call",
        "You describe the desired state and Terraform determines the required actions",
        "It cannot track changes in version control",
      ],
      correctOption: 2,
      explanation: "In Terraform's declarative approach, you describe the desired final state and Terraform figures out the actions needed to reach it."
    },
    {
      id: "tf-q04",
      moduleId: "terraform-02",
      question: "What is the purpose of a Terraform provider?",
      options: [
        "To format HCL files automatically",
        "To encrypt AWS IAM passwords",
        "To store local state snapshots",
        "To act as a plugin that allows Terraform to interact with an external platform or service",
      ],
      correctOption: 3,
      explanation: "A provider is a plugin (such as hashicorp/aws) that enables Terraform to communicate with and manage resources on external platforms."
    },
    {
      id: "tf-q05",
      moduleId: "terraform-02",
      question: "Which command downloads required providers and initializes a Terraform working directory?",
      options: [
        "terraform plan",
        "terraform validate",
        "terraform init",
        "terraform fmt"
      ],
      correctOption: 2,
      explanation: "terraform init initializes the working directory and downloads the required provider plugins."
    },
    {
      id: "tf-q06",
      moduleId: "terraform-02",
      question: "Which command previews the infrastructure changes Terraform intends to make without applying them?",
      options: [
        "terraform plan",
        "terraform destroy",
        "terraform init",
        "terraform apply",
      ],
      correctOption: 0,
      explanation: "terraform plan generates an execution plan showing what actions Terraform will take to reach the desired state."
    },
    {
      id: "tf-q07",
      moduleId: "terraform-02",
      question: "Which AWS CLI command verifies the currently configured AWS identity before running Terraform?",
      options: [
        "terraform show",
        "aws s3 ls",
        "terraform version",
        "aws sts get-caller-identity",
      ],
      correctOption: 3,
      explanation: "aws sts get-caller-identity returns details about the IAM user or role whose credentials are active in the CLI."
    },
    {
      id: "tf-q08",
      moduleId: "terraform-03",
      question: "In the block `resource \"aws_s3_bucket\" \"example\"`, what does `example` represent?",
      options: [
        "The cloud provider name",
        "The local resource name within the Terraform configuration",
        "The resource type",
        "The AWS account ID",
      ],
      correctOption: 1,
      explanation: "In HCL, the first label (aws_s3_bucket) is the resource type and the second label (example) is the local resource name."
    },
    {
      id: "tf-q09",
      moduleId: "terraform-03",
      question: "How does a Terraform data source differ from a resource?",
      options: [
        "A data source always destroys infrastructure after apply",
        "A data source reads existing infrastructure information without creating or managing its lifecycle",
        "A data source can only be used in modules",
        "A data source replaces the provider block",
      ],
      correctOption: 1,
      explanation: "Data sources retrieve read-only information about existing infrastructure and do not create or manage the underlying object."
    },
    {
      id: "tf-q10",
      moduleId: "terraform-03",
      question: "How does Terraform normally determine implicit dependencies between resources?",
      options: [
        "By alphabetical order of .tf filenames",
        "Only when terraform fmt is run",
        "By reading comments in main.tf",
        "When one resource configuration references an attribute of another resource",
      ],
      correctOption: 3,
      explanation: "Terraform automatically builds a dependency graph when one resource references another resource's attributes (for example, aws_security_group.web.id)."
    },
    {
      id: "tf-q11",
      moduleId: "terraform-04",
      question: "Which file does Terraform automatically load to populate input variable values?",
      options: [
        "terraform.tfvars",
        "terraform.tfstate",
        ".gitignore",
        "outputs.tf",
      ],
      correctOption: 0,
      explanation: "Terraform automatically loads variable definitions from a standard terraform.tfvars file in the working directory."
    },
    {
      id: "tf-q12",
      moduleId: "terraform-04",
      question: "Which Terraform variable type represents an ordered collection such as `[\"dev\", \"prod\"]`?",
      options: [
        "bool",
        "map",
        "list",
        "number"
      ],
      correctOption: 2,
      explanation: "The list type stores an ordered collection of values, such as [\"dev\", \"prod\"]."
    },
    {
      id: "tf-q13",
      moduleId: "terraform-04",
      question: "What is the purpose of a `locals` block in Terraform?",
      options: [
        "To destroy all EC2 instances",
        "To download provider plugins",
        "To store remote state in Amazon S3",
        "To assign reusable expressions to named values inside a configuration",
      ],
      correctOption: 3,
      explanation: "Local values let you define reusable named expressions (such as common_tags) within a Terraform module or configuration."
    },
    {
      id: "tf-q14",
      moduleId: "terraform-04",
      question: "Which command displays a specific output value named `instance_public_ip`?",
      options: [
        "terraform show instance_public_ip",
        "terraform state list instance_public_ip",
        "terraform output instance_public_ip",
        "terraform validate instance_public_ip",
      ],
      correctOption: 2,
      explanation: "terraform output <name> prints the value of the specified output variable."
    },
    {
      id: "tf-q15",
      moduleId: "terraform-05",
      question: "Where does Terraform store infrastructure state by default when no remote backend is configured?",
      options: [
        "In terraform.tfvars",
        "In a local file named terraform.tfstate",
        "Inside provider.tf",
        "In ~/.ssh/known_hosts",
      ],
      correctOption: 1,
      explanation: "By default, Terraform stores state locally in a file named terraform.tfstate."
    },
    {
      id: "tf-q16",
      moduleId: "terraform-05",
      question: "Why is remote state with state locking recommended for teams?",
      options: [
        "It shares state centrally and prevents conflicting simultaneous state modifications",
        "It eliminates the need for variables",
        "It automatically formats HCL code",
        "It disables infrastructure drift detection",
      ],
      correctOption: 0,
      explanation: "A remote backend (such as S3) stores shared state centrally and, when locking is supported, prevents concurrent runs from corrupting state."
    },
    {
      id: "tf-q17",
      moduleId: "terraform-05",
      question: "Which command associates an existing cloud resource with a Terraform resource address and state?",
      options: [
        "terraform import",
        "terraform refresh",
        "terraform fmt",
        "terraform init",
      ],
      correctOption: 0,
      explanation: "terraform import brings an existing resource under Terraform management by recording it in state."
    },
    {
      id: "tf-q18",
      moduleId: "terraform-06",
      question: "In a Terraform project, what is the difference between the root module and a child module?",
      options: [
        "Root modules only support local state",
        "Child modules cannot have variables.tf or outputs.tf",
        "The root module is where commands are executed, while a child module is a reusable module called by another module",
        "Child modules run without any provider",
      ],
      correctOption: 2,
      explanation: "The root module is the main working directory where Terraform runs, and child modules are reusable directories invoked via module blocks."
    },
    {
      id: "tf-q19",
      moduleId: "terraform-06",
      question: "Which lifecycle argument prevents Terraform from destroying a protected resource while the rule remains in configuration?",
      options: [
        "ignore_changes",
        "create_before_destroy",
        "depends_on",
        "prevent_destroy",
      ],
      correctOption: 3,
      explanation: "Setting prevent_destroy = true inside a lifecycle block causes Terraform to reject plans that would destroy that resource."
    },
    {
      id: "tf-q20",
      moduleId: "terraform-07",
      question: "Which command formats and validates configuration syntax before reviewing `terraform plan`?",
      options: [
        "terraform destroy",
        "terraform fmt and terraform validate",
        "terraform state list",
        "terraform workspace new"
      ],
      correctOption: 1,
      explanation: "terraform fmt formats HCL files to canonical style and terraform validate checks syntax and internal consistency."
    }
  ]
};

/**
 * Returns sanitized questions for client consumption.
 * Correct answers and explanations are never exposed here.
 */
function getSanitizedQuestions(pathwayId) {
  const norm = (pathwayId || "").toLowerCase();
  const bank = QUIZ_BANKS[norm];

  if (!bank) return null;

  return bank.map((q) => ({
    id: q.id,
    question: q.question,
    options: [...q.options],
  }));
}

/**
 * Evaluates submitted answers against the secure backend question bank.
 *
 * userAnswers format:
 * {
 *   "git-q01": 1,
 *   "git-q02": 2
 * }
 */
function evaluateQuiz(pathwayId, userAnswers = {}, options = {}) {
  const norm = (pathwayId || "").toLowerCase();
  const bank = QUIZ_BANKS[norm];

  if (!bank) {
    throw new Error(`Unsupported pathway: ${pathwayId}`);
  }

  const requiredScore =
    typeof options.passingScore === "number" && options.passingScore > 0
      ? options.passingScore
      : PASSING_SCORE;

  let score = 0;

  const review = bank.map((q) => {
    const selected = userAnswers[q.id];

    const hasSelected =
      typeof selected === "number" &&
      Number.isInteger(selected) &&
      selected >= 0 &&
      selected < q.options.length;

    const isCorrect = hasSelected && selected === q.correctOption;

    if (isCorrect) {
      score += 1;
    }

    return {
      id: q.id,
      question: q.question,
      options: [...q.options],
      selectedOption: hasSelected ? selected : null,
      correctOption: q.correctOption,
      isCorrect,
      isAttempted: hasSelected,
      explanation: q.explanation,
    };
  });

  const totalQuestions = bank.length;
  const percentage = Math.round((score / totalQuestions) * 100);
  const passed = score >= requiredScore;

  return {
    score,
    totalQuestions,
    percentage,
    passed,
    passingScore: requiredScore,
    review,
  };
}

module.exports = {
  PATHWAY_PREREQUISITES,
  PASSING_SCORE,
  FAST_TRACK_PASSING_SCORE,
  TOTAL_QUESTIONS_PER_QUIZ,
  QUIZ_BANKS,
  getSanitizedQuestions,
  evaluateQuiz,
};
