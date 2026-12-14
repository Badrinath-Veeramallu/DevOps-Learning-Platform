/**
 * DevOps Learning Platform — 7 Practical Docker Assignments
 * Authoritative content preserved verbatim (completion-based validation, no scoring).
 * Learner-facing task prompts describe the problem and goal without revealing answers.
 */

const DOCKER_ASSIGNMENTS = [
  {
    id: "docker-assignment-01",
    number: "01",
    title: "Docker Assignment 01 — Introduction to Docker & Containerization",
    shortTitle: "Introduction to Docker & Containerization",
    level: "Beginner",
    subtopicNumber: "01",
    subtopicId: "docker-01",
    subtopicTitle: "Introduction to Docker & Containerization",
    scenario:
      "You have joined CloudNova Technologies as a junior DevOps developer. Your team is developing a web application called CloudNova Portal using React and Node.js.\n\nThe development team faces a common problem: the application works on one developer's computer but fails on another because of differences in Node.js versions, dependencies, and system configurations.\n\nYour team lead asks you to introduce Docker to the development environment.",
    objective:
      "Set up Docker on your development machine and verify that it can successfully run containers.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Identify the containerization problem",
        type: "knowledge",
        problem:
          'Your team lead reports that CloudNova Portal works correctly on the development machine but fails on another developer\'s machine because of different Node.js versions and dependencies.',
        instruction:
          'Select the explanation that accurately describes the "It works on my machine" problem and how containerization solves it.',
        hints: [
          "Think about why two machines behave differently when running the same code.",
          "Containerization bundles the application with its dependencies.",
          "Consistent environments across dev, test, and production eliminate environment drift.",
        ],
        options: [
          "Different environments cause inconsistent behavior; containerization packages the app with its dependencies so it runs consistently across dev, test, and production.",
          "The problem happens only when using Git branches; containerization replaces version control.",
          "It is caused by slow internet speed; containers fix it by caching browser cookies.",
          "Containers remove the need to write Node.js dependencies altogether.",
        ],
        correctOption: 0,
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Understand Docker",
        type: "knowledge",
        problem:
          "Your team lead wants you to explain why Docker is being introduced into the CloudNova development workflow.",
        instruction: "Select the option that captures the primary responsibilities of Docker.",
        hints: [
          "Docker handles images, registries, and running containers.",
          "It also manages container networks and storage.",
          "Look for the option covering build, package, distribute, run, and manage.",
        ],
        options: [
          "Only compiling React JSX files in the browser.",
          "Building applications into images, packaging apps with dependencies, distributing images through registries, running containers, and managing networks/images/storage.",
          "Replacing all cloud networking firewalls automatically.",
          "Hosting source code repositories instead of GitHub.",
        ],
        correctOption: 1,
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Differentiate virtual machines and containers",
        type: "knowledge",
        problem:
          "CloudNova is evaluating whether to use virtual machines or containers for application deployment.",
        instruction:
          "Identify the architectural difference involving hardware, hypervisor, guest OS, host OS kernel, and containers.",
        hints: [
          "Virtual machines run full guest operating systems via a hypervisor.",
          "Containers share the host OS kernel directly.",
          "Sharing the kernel makes containers lighter and faster to start.",
        ],
        options: [
          "Containers require a separate guest OS per app, while VMs share the host kernel.",
          "VMs run separate guest operating systems via a hypervisor; containers share the host OS kernel, so containers generally start faster and use fewer resources.",
          "VMs and containers have identical resource usage and boot times.",
          "Containers run directly on bare hardware without any operating system kernel.",
        ],
        correctOption: 1,
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Install Docker Desktop",
        type: "confirm",
        problem:
          "Your team lead asks you to install Docker Desktop on your development machine from https://www.docker.com/products/docker-desktop/.",
        instruction:
          "This is an external real-world action. Download and start Docker Desktop for your OS, then confirm below when ready.",
        externalUrl: "https://www.docker.com/products/docker-desktop/",
        confirmLabel: "I have installed/started Docker Desktop (or reviewed the installation guide).",
        hints: [
          "Download the installer suitable for Windows, macOS, or Linux.",
          "Start Docker Desktop and wait until the Docker engine status shows Running.",
          "Check the confirmation box and click Confirm to record completion.",
        ],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Verify Docker installation",
        type: "terminal",
        problem:
          "Confirm that Docker is installed and its engine is accessible before beginning development.",
        instruction:
          "Display the Docker version and detailed Docker system information.",
        hints: [
          "First check the Docker CLI version flag.",
          "Next inspect detailed system-wide Docker engine information.",
          "Run `docker --version` and `docker info`.",
        ],
        commands: ["docker --version", "docker info"],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Run your first Docker container",
        type: "terminal",
        problem:
          "Verify that Docker can download an image and successfully execute a container.",
        instruction: "Run Docker's official Hello World test image.",
        hints: [
          "Use the `docker run` command.",
          "The official test image is named `hello-world`.",
          "Run `docker run hello-world`.",
        ],
        commands: ["docker run hello-world"],
        exampleOutput:
          "Hello from Docker!\nThis message shows that your installation appears to be working correctly.",
      },
    ],
    completionCriteria: [
      'Identified the "It works on my machine" problem and containerization solution.',
      "Explained the primary responsibilities of Docker.",
      "Differentiated virtual machine and container architectures.",
      "Confirmed Docker Desktop installation guidance.",
      "Verified Docker version and engine system info.",
      "Ran the hello-world test container successfully.",
    ],
  },
  {
    id: "docker-assignment-02",
    number: "02",
    title: "Docker Assignment 02 — Docker Architecture, Images & Containers",
    shortTitle: "Docker Architecture, Images & Containers",
    level: "Beginner",
    subtopicNumber: "02",
    subtopicId: "docker-02",
    subtopicTitle: "Docker Architecture, Images & Containers",
    scenario:
      "CloudNova Technologies wants to run its web application using Docker instead of manually configuring the development environment.\n\nDocker uses a client-server architecture in which the Docker Client communicates with the Docker Daemon to manage images and containers.",
    objective:
      "Download an Nginx image and deploy a running web server container for CloudNova.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Verify Docker architecture",
        type: "terminal",
        problem:
          "Inspect the Docker environment before deploying the application to view both Docker client and server version information.",
        instruction: "Display Docker client and server version details.",
        hints: [
          "Unlike `--version`, another subcommand prints both Client and Server sections.",
          "Run `docker` with the `version` subcommand.",
          "Run `docker version`.",
        ],
        commands: ["docker version"],
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Download the Nginx image",
        type: "terminal",
        problem: "The CloudNova development team requires Nginx as its web server.",
        instruction: "Download the `nginx` image from Docker Hub.",
        hints: [
          "Use the Docker subcommand that downloads an image from a registry.",
          "Specify the image name `nginx`.",
          "Run `docker pull nginx`.",
        ],
        commands: ["docker pull nginx"],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Inspect available Docker images",
        type: "terminal",
        problem: "Verify whether the Nginx image has been downloaded successfully.",
        instruction: "Display all locally available Docker images.",
        hints: [
          "Use the Docker command that lists local images.",
          "Run `docker images`.",
          "Confirm `nginx` appears with tag `latest`.",
        ],
        commands: ["docker images"],
        exampleOutput: "REPOSITORY   TAG       IMAGE ID\nnginx        latest    abc123",
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Run an Nginx container",
        type: "terminal",
        problem:
          "Create a detached container named `cloudnova-web` from the `nginx` image, mapping host port `8080` to container port `80`.",
        instruction:
          "Start `cloudnova-web` in detached mode with port mapping `8080:80` using `nginx`.",
        hints: [
          "Use `-d` for detached mode, `-p 8080:80` for port mapping, and `--name cloudnova-web`.",
          "Specify `nginx` as the image at the end.",
          "Run `docker run -d -p 8080:80 --name cloudnova-web nginx`.",
        ],
        commands: ["docker run -d -p 8080:80 --name cloudnova-web nginx"],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Inspect and monitor containers",
        type: "terminal",
        problem: "Inspect currently running containers and all containers (including stopped ones).",
        instruction: "List running containers and then list all containers.",
        hints: [
          "Use `docker ps` for running containers.",
          "Add `-a` to include stopped containers.",
          "Run `docker ps` and `docker ps -a`.",
        ],
        commands: ["docker ps", "docker ps -a"],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Manage the container lifecycle",
        type: "terminal",
        problem:
          "Inspect the logs of `cloudnova-web`, stop it, start it again, stop it, and finally remove it.",
        instruction:
          "Run logs, stop, start, stop, and remove on `cloudnova-web` sequentially (a container must be stopped before `docker rm`).",
        hints: [
          "Use `docker logs cloudnova-web` first.",
          "Cycle with `docker stop cloudnova-web` and `docker start cloudnova-web`.",
          "Stop `cloudnova-web` again and delete it with `docker rm cloudnova-web`.",
        ],
        commands: [
          "docker logs cloudnova-web",
          "docker stop cloudnova-web",
          "docker start cloudnova-web",
          "docker stop cloudnova-web",
          "docker rm cloudnova-web",
        ],
      },
    ],
    completionCriteria: [
      "Displayed client and server version with `docker version`.",
      "Pulled `nginx` image from Docker Hub.",
      "Listed local images with `docker images`.",
      "Ran detached `cloudnova-web` mapped to `8080:80`.",
      "Inspected running and all containers.",
      "Checked logs, stopped, started, stopped, and removed `cloudnova-web`.",
    ],
  },
  {
    id: "docker-assignment-03",
    number: "03",
    title: "Docker Assignment 03 — Dockerfile & Building Custom Images",
    shortTitle: "Dockerfile & Building Custom Images",
    level: "Intermediate",
    subtopicNumber: "03",
    subtopicId: "docker-03",
    subtopicTitle: "Dockerfile & Building Custom Images",
    scenario:
      "CloudNova Technologies is developing a Node.js application.\n\nPreviously, developers manually installed Node.js, copied application files, and installed dependencies on every machine. Your team lead wants to eliminate this repetitive process by creating a Dockerfile.",
    objective:
      "Package the CloudNova Portal Node.js application into a reusable Docker image.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Prepare the application directory",
        type: "terminal",
        problem:
          "Create a project directory named `cloudnova-app`, enter it, and create `server.js`, `package.json`, and `Dockerfile`.",
        instruction: "Create the directory, navigate into it, and touch the three required files.",
        hints: [
          "Use `mkdir cloudnova-app` and `cd cloudnova-app`.",
          "Create empty files using `touch`.",
          "Create `server.js`, `package.json`, and `Dockerfile`.",
        ],
        commands: ["mkdir cloudnova-app", "cd cloudnova-app", "touch server.js package.json Dockerfile"],
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Create the Node.js application",
        type: "editor",
        targetFile: "server.js",
        secondaryFile: "package.json",
        problem:
          "Add the CloudNova HTTP server code to `server.js` (listening on port 3000 returning `Welcome to CloudNova Portal!`) and configure `package.json` with a `start` script running `node server.js`.",
        instruction: "Edit both `server.js` and `package.json`, then save and validate.",
        hints: [
          "Use `http.createServer` listening on port `3000` responding with `Welcome to CloudNova Portal!`.",
          'In `package.json`, set `"name": "cloudnova-app"`, `"main": "server.js"`, and `"start": "node server.js"`.',
          "Save & validate both files in the editor.",
        ],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Create a Dockerfile",
        type: "editor",
        targetFile: "Dockerfile",
        problem:
          "Define the application environment: Node.js 20 base image, `/app` working directory, copy `package*.json`, install dependencies, copy remaining files, expose port `3000`, and start via `npm start`.",
        instruction:
          "Write a valid `Dockerfile` using `FROM`, `WORKDIR`, `COPY`, `RUN`, `EXPOSE`, and `CMD`.",
        hints: [
          "Start with `FROM node:20` and `WORKDIR /app`.",
          "Copy `package*.json ./`, run `npm install`, then `COPY . .`.",
          'Finish with `EXPOSE 3000` and `CMD ["npm", "start"]`.',
        ],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Build a custom Docker image",
        type: "terminal",
        problem: "Build a Docker image named `cloudnova-app` from the current build context.",
        instruction: "Build the image tagged `cloudnova-app` using `.` as context.",
        hints: [
          "Use `docker build` with the `-t` tag flag.",
          "Image name: `cloudnova-app`.",
          "Run `docker build -t cloudnova-app .`.",
        ],
        commands: ["docker build -t cloudnova-app ."],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Run the custom application container",
        type: "terminal",
        problem:
          "Create a detached container named `cloudnova-container` using `cloudnova-app`, mapping host port `3000` to container port `3000`.",
        instruction: "Run `cloudnova-container` detached on port `3000:3000`.",
        hints: [
          "Use `docker run -d -p 3000:3000 --name cloudnova-container`.",
          "Specify the image `cloudnova-app`.",
          "Simulated endpoint `http://localhost:3000` returns `Welcome to CloudNova Portal!`.",
        ],
        commands: ["docker run -d -p 3000:3000 --name cloudnova-container cloudnova-app"],
        exampleOutput: "Welcome to CloudNova Portal!",
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Manage image versions and build caching",
        type: "terminal",
        problem:
          "Build a second version of the image tagged `cloudnova-app:v2` and inspect local images to see both versions.",
        instruction: "Build `cloudnova-app:v2` and list local images.",
        hints: [
          "Append `:v2` to the image name when tagging.",
          "Run `docker build -t cloudnova-app:v2 .`.",
          "List images with `docker images`.",
        ],
        commands: ["docker build -t cloudnova-app:v2 .", "docker images"],
      },
    ],
    completionCriteria: [
      "Created `cloudnova-app` directory and required files.",
      "Created valid `server.js` and `package.json`.",
      "Created valid `Dockerfile` with FROM, WORKDIR, COPY, RUN, EXPOSE, CMD.",
      "Built `cloudnova-app` image.",
      "Ran `cloudnova-container` on port `3000:3000`.",
      "Built `cloudnova-app:v2` and inspected images.",
    ],
  },
  {
    id: "docker-assignment-04",
    number: "04",
    title: "Docker Assignment 04 — Docker Storage, Volumes & Networking",
    shortTitle: "Docker Storage, Volumes & Networking",
    level: "Intermediate",
    subtopicNumber: "04",
    subtopicId: "docker-04",
    subtopicTitle: "Docker Storage, Volumes & Networking",
    scenario:
      "CloudNova Technologies is developing an application that stores important customer records in a database container.\n\nApplication data must remain available even when containers are removed, and frontend, backend, and database containers must communicate securely.",
    objective:
      "Configure persistent storage and networking for the CloudNova application.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Create a persistent Docker volume",
        type: "terminal",
        problem: "Store CloudNova database data independently of its container lifecycle.",
        instruction: "Create a Docker volume named `cloudnova-data` and list all volumes.",
        hints: [
          "Use `docker volume create <name>`.",
          "Volume name: `cloudnova-data`.",
          "Verify with `docker volume ls`.",
        ],
        commands: ["docker volume create cloudnova-data", "docker volume ls"],
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Run a database container with a volume",
        type: "terminal",
        problem:
          "Run a detached `mysql:8` container named `cloudnova-database` mounting `cloudnova-data` at `/var/lib/mysql` with `MYSQL_ROOT_PASSWORD=example`.",
        instruction: "Launch `cloudnova-database` with the named volume and environment variable.",
        hints: [
          "Use `-v cloudnova-data:/var/lib/mysql`.",
          "Set `-e MYSQL_ROOT_PASSWORD=example`.",
          "Use image `mysql:8`.",
        ],
        commands: [
          "docker run -d --name cloudnova-database -v cloudnova-data:/var/lib/mysql -e MYSQL_ROOT_PASSWORD=example mysql:8",
        ],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Configure a bind mount",
        type: "terminal",
        problem:
          "Create `cloudnova-project`, enter it, and run a detached `node:20` container named `cloudnova-dev` on port `3000:3000` bind-mounting the current directory to `/app`.",
        instruction: "Prepare `cloudnova-project` and run `cloudnova-dev` with a bind mount.",
        hints: [
          "Run `mkdir cloudnova-project` and `cd cloudnova-project`.",
          'Use `-v "$(pwd):/app"` (or `-v ./:/app`) with `-p 3000:3000`.',
          "Use image `node:20`.",
        ],
        commands: [
          "mkdir cloudnova-project",
          "cd cloudnova-project",
          'docker run -d --name cloudnova-dev -p 3000:3000 -v "$(pwd):/app" node:20',
        ],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Understand Docker networking",
        type: "terminal",
        problem:
          "Inspect existing Docker networks to review built-in networking drivers (bridge, host, none, overlay).",
        instruction: "List all available Docker networks.",
        hints: [
          "Use the `docker network` subcommand group.",
          "Pass `ls` to list networks.",
          "Run `docker network ls`.",
        ],
        commands: ["docker network ls"],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Create a custom Docker network",
        type: "terminal",
        problem: "Create a custom bridge network so frontend and backend containers can resolve each other by name.",
        instruction: "Create a Docker network named `cloudnova-network`.",
        hints: [
          "Use `docker network create <name>`.",
          "Network name: `cloudnova-network`.",
          "Run `docker network create cloudnova-network`.",
        ],
        commands: ["docker network create cloudnova-network"],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Connect application containers",
        type: "terminal",
        problem:
          "Create `cloudnova-backend` and `cloudnova-frontend` containers (using `nginx`) attached to `cloudnova-network`, then inspect the network.",
        instruction: "Launch both containers on `cloudnova-network` and inspect `cloudnova-network`.",
        hints: [
          "Use `--network cloudnova-network` on both `docker run -d` commands.",
          "Name them `cloudnova-backend` and `cloudnova-frontend`.",
          "Verify with `docker network inspect cloudnova-network`.",
        ],
        commands: [
          "docker run -d --name cloudnova-backend --network cloudnova-network nginx",
          "docker run -d --name cloudnova-frontend --network cloudnova-network nginx",
          "docker network inspect cloudnova-network",
        ],
      },
    ],
    completionCriteria: [
      "Created and listed `cloudnova-data` volume.",
      "Started `cloudnova-database` with named volume and env var.",
      "Created `cloudnova-project` and started `cloudnova-dev` with bind mount.",
      "Listed existing Docker networks.",
      "Created `cloudnova-network`.",
      "Connected `cloudnova-backend` and `cloudnova-frontend` and inspected the network.",
    ],
  },
  {
    id: "docker-assignment-05",
    number: "05",
    title: "Docker Assignment 05 — Docker Compose & Multi-Container Applications",
    shortTitle: "Docker Compose & Multi-Container Applications",
    level: "Intermediate",
    subtopicNumber: "05",
    subtopicId: "docker-05",
    subtopicTitle: "Docker Compose & Multi-Container Applications",
    scenario:
      "CloudNova Technologies is developing a web application consisting of a web server and a database server.\n\nPreviously, developers started each container separately using multiple Docker commands. Your team lead wants you to simplify this process using Docker Compose.",
    objective:
      "Create a Docker Compose configuration that runs the CloudNova web server and database together.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Identify the need for Docker Compose",
        type: "knowledge",
        problem:
          "Explain why managing separate web and database containers individually becomes difficult and how Docker Compose simplifies it.",
        instruction: "Select the statement that best describes how Docker Compose helps.",
        hints: [
          "Compose replaces many separate `docker run` commands.",
          "Services, networks, and volumes live in one YAML file.",
          "All services can be started and stopped together.",
        ],
        options: [
          "Docker Compose defines multiple services, shared networks, and persistent volumes in one YAML file and manages them together.",
          "Docker Compose compiles JavaScript into native machine code.",
          "Docker Compose eliminates the need for Docker images.",
          "Docker Compose only works for single-container apps.",
        ],
        correctOption: 0,
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Create a Docker Compose project",
        type: "terminal",
        problem: "Create a directory named `cloudnova-compose`, navigate into it, and create `compose.yaml`.",
        instruction: "Create `cloudnova-compose` and an empty `compose.yaml` inside it.",
        hints: [
          "Use `mkdir cloudnova-compose` and `cd cloudnova-compose`.",
          "Use `touch compose.yaml`.",
          "Execute sequentially.",
        ],
        commands: ["mkdir cloudnova-compose", "cd cloudnova-compose", "touch compose.yaml"],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Define web and database services",
        type: "editor",
        targetFile: "compose.yaml",
        problem:
          "Define `web` (`nginx`, port `8080:80`) and `db` (`mysql:8`, `MYSQL_ROOT_PASSWORD: example`, volume `db-data:/var/lib/mysql`) along with the top-level `volumes:` declaration.",
        instruction: "Write the valid `compose.yaml` configuration and validate it.",
        hints: [
          "Start with `services:` containing `web:` and `db:`.",
          "Mount `db-data:/var/lib/mysql` under `db.volumes`.",
          "Declare `db-data:` under top-level `volumes:`.",
        ],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Start the application services",
        type: "terminal",
        problem: "Launch both services defined in `compose.yaml` in detached mode.",
        instruction: "Start the Compose stack in detached mode.",
        hints: [
          "Use `docker compose up`.",
          "Add `-d` for detached mode.",
          "Run `docker compose up -d`.",
        ],
        commands: ["docker compose up -d"],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Monitor and manage Compose services",
        type: "terminal",
        problem:
          "Inspect running Compose services, view logs, bring down the stack (keeping named volumes), and verify volumes remain.",
        instruction: "Run Compose `ps`, `logs`, `down`, and `docker volume ls`.",
        hints: [
          "Use `docker compose ps` and `docker compose logs`.",
          "Tear down containers/networks with `docker compose down`.",
          "Verify `db-data` persists with `docker volume ls`.",
        ],
        commands: ["docker compose ps", "docker compose logs", "docker compose down", "docker volume ls"],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Configure service dependencies",
        type: "editor",
        targetFile: "compose-depends.yaml",
        problem:
          "Add `depends_on` so `backend` (`nginx`) starts after `db` (`mysql:8`, `MYSQL_ROOT_PASSWORD: example`). Note: `depends_on` alone does not guarantee database readiness.",
        instruction: "Write the Compose YAML configuring `depends_on: [db]` on `backend`.",
        hints: [
          "Define `backend:` using `image: nginx`.",
          "Add `depends_on:` listing `- db`.",
          "Include `db:` using `image: mysql:8`.",
        ],
      },
    ],
    completionCriteria: [
      "Explained the benefit of Docker Compose.",
      "Created `cloudnova-compose` and `compose.yaml`.",
      "Defined `web` and `db` services with named volume.",
      "Started services with `docker compose up -d`.",
      "Monitored logs, ran `down`, and verified `db-data` volume retained.",
      "Configured `depends_on` for `backend` depending on `db`.",
    ],
  },
  {
    id: "docker-assignment-06",
    number: "06",
    title: "Docker Assignment 06 — Docker Hub, Image Distribution & Best Practices",
    shortTitle: "Docker Hub, Image Distribution & Best Practices",
    level: "Intermediate",
    subtopicNumber: "06",
    subtopicId: "docker-06",
    subtopicTitle: "Docker Hub, Image Distribution & Best Practices",
    scenario:
      "CloudNova Technologies has successfully built a Docker image for its application.\n\nInstead of rebuilding the application image on every machine, you must publish it to Docker Hub and follow security and optimization best practices.",
    objective:
      "Publish the CloudNova application image to Docker Hub and make it available for deployment.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Understand Docker Hub",
        type: "knowledge",
        problem:
          "Identify the roles of repository, image tag, push, pull, public repository, and private repository in Docker Hub.",
        instruction: "Select the accurate summary of Docker Hub concepts.",
        hints: [
          "Repositories store related image versions identified by tags.",
          "Push uploads images; pull downloads images.",
          "Public repos are open to everyone; private repos restrict access.",
        ],
        options: [
          "Repositories group images, tags version them, push uploads, pull downloads, public repos are accessible to all, and private repos require authorized access.",
          "Tags delete unused volumes while push compiles source code.",
          "Private repositories are only for storing `.env` passwords.",
          "Pull uploads local images to GitHub Actions.",
        ],
        correctOption: 0,
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Create a Docker Hub repository",
        type: "confirm",
        problem:
          "Visit https://hub.docker.com/ and create a repository named `cloudnova-app` (public or private according to team requirements).",
        instruction:
          "This is an external real-world action. Confirm once you have created the repository or reviewed the steps.",
        externalUrl: "https://hub.docker.com/",
        confirmLabel: "I have reviewed or created the `cloudnova-app` repository on Docker Hub.",
        hints: [
          "Sign in to Docker Hub.",
          "Create a new repository named `cloudnova-app`.",
          "Check the confirmation box below to continue.",
        ],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Authenticate with Docker Hub",
        type: "terminal",
        problem: "Authenticate your simulated local Docker environment with Docker Hub using placeholder credentials.",
        instruction: "Run the Docker authentication command.",
        hints: [
          "Never use real passwords in a simulator.",
          "Use the `docker login` command.",
          "Run `docker login`.",
        ],
        commands: ["docker login"],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Tag the CloudNova image",
        type: "terminal",
        problem:
          "Tag `cloudnova-app:latest` as `<username>/cloudnova-app:v1` (e.g., `demo-user/cloudnova-app:v1`) and list images.",
        instruction: "Tag `cloudnova-app:latest` with your Docker Hub username and `:v1`, then run `docker images`.",
        hints: [
          "Format: `docker tag cloudnova-app:latest <username>/cloudnova-app:v1`.",
          "Use a simulated username like `demo-user` or `YOUR-USERNAME`.",
          "Then verify with `docker images`.",
        ],
        commands: ["docker tag cloudnova-app:latest YOUR-USERNAME/cloudnova-app:v1", "docker images"],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Publish and download the image",
        type: "terminal",
        problem:
          "Push `<username>/cloudnova-app:v1` to simulated Docker Hub, pull it back, and run container `cloudnova-production` detached on port `3000:3000`.",
        instruction: "Push, pull, and run the published `cloudnova-app:v1` image.",
        hints: [
          "Use `docker push <username>/cloudnova-app:v1`.",
          "Use `docker pull <username>/cloudnova-app:v1`.",
          "Run `docker run -d --name cloudnova-production -p 3000:3000 <username>/cloudnova-app:v1`.",
        ],
        commands: [
          "docker push YOUR-USERNAME/cloudnova-app:v1",
          "docker pull YOUR-USERNAME/cloudnova-app:v1",
          "docker run -d --name cloudnova-production -p 3000:3000 YOUR-USERNAME/cloudnova-app:v1",
        ],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Apply Docker security and optimization best practices",
        type: "editor",
        targetFile: ".dockerignore",
        problem:
          "Exclude unnecessary and sensitive files from the Docker build context: `node_modules`, `.git`, `.env`, and `*.log`.",
        instruction: "Write a `.dockerignore` file containing all four required patterns.",
        hints: [
          "List one pattern per line.",
          "Include `node_modules`, `.git`, and `.env`.",
          "Include `*.log`.",
        ],
      },
    ],
    completionCriteria: [
      "Identified core Docker Hub concepts.",
      "Confirmed Docker Hub repository creation guidance.",
      "Authenticated with simulated `docker login`.",
      "Tagged `cloudnova-app:latest` as `<username>/cloudnova-app:v1`.",
      "Pushed, pulled, and ran `cloudnova-production`.",
      "Created `.dockerignore` excluding `node_modules`, `.git`, `.env`, and `*.log`.",
    ],
  },
  {
    id: "docker-assignment-07",
    number: "07",
    title: "Docker Assignment 07 — Docker in a Real DevOps Workflow",
    shortTitle: "Docker in a Real DevOps Workflow",
    level: "Intermediate",
    subtopicNumber: "07",
    subtopicId: "docker-07",
    subtopicTitle: "Docker in a Real DevOps Workflow",
    scenario:
      "CloudNova Technologies wants to automate its application delivery process by integrating Git, GitHub, Docker, Docker Hub, and GitHub Actions into one automated CI/CD workflow.",
    objective:
      "Create an automated CI/CD workflow that builds, publishes, and prepares the CloudNova application for deployment.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Understand the DevOps lifecycle",
        type: "knowledge",
        problem:
          "Explain how Git, GitHub, Docker, Docker Hub, and GitHub Actions work together in CloudNova's delivery pipeline.",
        instruction: "Select the correct automated delivery flow.",
        hints: [
          "Code changes start in Git and are hosted on GitHub.",
          "GitHub Actions tests and builds the Docker image.",
          "Docker Hub stores the image for the deployment server to pull.",
        ],
        options: [
          "Code → Git → GitHub → GitHub Actions → Automated Testing → Docker Image Build → Docker Hub → Deployment Server → Running Container",
          "Docker Hub → Git → Browser → Email → Production",
          "Production Server → GitHub Actions → Local Laptop → Git init",
          "Running Container → Dockerfile → Git commit → Manual FTP",
        ],
        correctOption: 0,
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Push the application to GitHub",
        type: "terminal",
        problem:
          "Initialize Git, stage files, commit with `\"Prepare CloudNova application for Docker deployment\"`, rename branch to `main`, add `origin`, and push `main`.",
        instruction: "Run the Git initialization, commit, branch, remote, and push commands sequentially.",
        hints: [
          'Use `git init`, `git add .`, and `git commit -m "Prepare CloudNova application for Docker deployment"`.',
          "Use `git branch -M main` and `git remote add origin <url>`.",
          "Finish with `git push -u origin main`.",
        ],
        commands: [
          "git init",
          "git add .",
          'git commit -m "Prepare CloudNova application for Docker deployment"',
          "git branch -M main",
          "git remote add origin https://github.com/cloudnova/cloudnova-app.git",
          "git push -u origin main",
        ],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Build and test the Docker application",
        type: "terminal",
        problem:
          "Build `cloudnova-app:v1` locally and run detached container `cloudnova-test` on port `3000:3000`.",
        instruction: "Build `cloudnova-app:v1` and launch `cloudnova-test`.",
        hints: [
          "Use `docker build -t cloudnova-app:v1 .`.",
          "Run `docker run -d --name cloudnova-test -p 3000:3000 cloudnova-app:v1`.",
          "Verify both steps succeed.",
        ],
        commands: [
          "docker build -t cloudnova-app:v1 .",
          "docker run -d --name cloudnova-test -p 3000:3000 cloudnova-app:v1",
        ],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Create a GitHub Actions workflow",
        type: "editor",
        targetFile: ".github/workflows/docker-build.yml",
        problem:
          "Create `.github/workflows/docker-build.yml` triggered on `push` and `pull_request` to `main`, using `actions/checkout@v4`, `docker/setup-buildx-action@v3`, and `docker/build-push-action@v6`.",
        instruction: "Write the GitHub Actions workflow YAML and validate it.",
        hints: [
          "Include `on:` with `push` and `pull_request` on `main`.",
          "Add `actions/checkout@v4` and `docker/setup-buildx-action@v3`.",
          "Add `docker/build-push-action@v6` building `cloudnova-app:latest`.",
        ],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Publish Docker images automatically",
        type: "editor",
        targetFile: ".github/workflows/docker-build.yml",
        mode: "publish",
        problem:
          "Add `docker/login-action@v3` and update `docker/build-push-action@v6` with `push: true` using GitHub Actions secrets `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN` (never hardcode secrets).",
        instruction: "Update `docker-build.yml` to log in to Docker Hub and push securely using secrets.",
        hints: [
          "Add `docker/login-action@v3` referencing `${{ secrets.DOCKERHUB_USERNAME }}` and `${{ secrets.DOCKERHUB_TOKEN }}`.",
          "Set `push: true` in `docker/build-push-action@v6`.",
          "Tag as `${{ secrets.DOCKERHUB_USERNAME }}/cloudnova-app:latest`.",
        ],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Deploy the published application",
        type: "terminal",
        problem:
          "Simulate the deployment server pulling `<username>/cloudnova-app:latest` and starting `cloudnova-production` detached on port `3000:3000`.",
        instruction: "Pull the published image and start `cloudnova-production`.",
        hints: [
          "Use `docker pull <username>/cloudnova-app:latest`.",
          "Run `docker run -d --name cloudnova-production -p 3000:3000 <username>/cloudnova-app:latest`.",
          "Never use real credentials in the simulator.",
        ],
        commands: [
          "docker pull YOUR-USERNAME/cloudnova-app:latest",
          "docker run -d --name cloudnova-production -p 3000:3000 YOUR-USERNAME/cloudnova-app:latest",
        ],
      },
    ],
    completionCriteria: [
      "Understood end-to-end Docker DevOps lifecycle.",
      "Initialized, committed, and pushed CloudNova repo to GitHub.",
      "Built `cloudnova-app:v1` and ran `cloudnova-test`.",
      "Created valid `.github/workflows/docker-build.yml`.",
      "Added Docker Hub login and push using GitHub Secrets.",
      "Pulled and deployed `cloudnova-production`.",
    ],
  },
];

function getDockerAssignmentById(assignmentId) {
  return DOCKER_ASSIGNMENTS.find((a) => a.id === assignmentId) || null;
}

function sanitizeDockerAssignmentForLearner(assignment) {
  if (!assignment) return null;
  return {
    ...assignment,
    tasks: assignment.tasks.map((t) => {
      const { commands, exampleOutput, correctOption, ...safeTask } = t;
      return safeTask;
    }),
  };
}

function createInitialDockerEnvState(assignmentId) {
  return {
    assignmentId,
    cwd: "~",
    dirs: ["~"],
    files: {},
    images: [],
    containers: [],
    volumes: [],
    networks: ["bridge", "host", "none"],
    loggedInUser: null,
    git: {
      initialized: false,
      staged: false,
      committed: false,
      branch: "master",
      remoteUrl: null,
      pushed: false,
    },
    flags: {},
  };
}

module.exports = {
  DOCKER_ASSIGNMENTS,
  getDockerAssignmentById,
  sanitizeDockerAssignmentForLearner,
  createInitialDockerEnvState,
};
