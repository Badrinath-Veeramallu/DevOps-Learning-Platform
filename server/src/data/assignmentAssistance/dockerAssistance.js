module.exports = {
  "docker-assignment-01": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Applications often fail when moving between laptops and servers. What makes environment differences disappear?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Containers share the host OS kernel instead of booting a full guest operating system like a virtual machine."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Verify the Docker CLI is available in your shell, then run the standard starter image to confirm the daemon can launch a container."
    },
    "solution": {
      "title": "Complete Solution — Introduction to Docker & Containerization",
      "overview": "Answers the three containerization fundamentals checks, confirms Docker Desktop readiness, verifies the Docker CLI/engine, and runs hello-world.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Identify the containerization problem",
          "commands": [],
          "content": "Different environments cause inconsistent behavior; containerization packages the app with its dependencies so it runs consistently across dev, test, and production.",
          "explanation": "Packaging application code with its exact Node.js runtime and dependencies eliminates the 'It works on my machine' problem.",
          "expectedOutput": "Knowledge check validated successfully."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Understand Docker",
          "commands": [],
          "content": "Building applications into images, packaging apps with dependencies, distributing images through registries, running containers, and managing networks/images/storage.",
          "explanation": "Docker provides the complete toolchain for image lifecycle, registry distribution, container execution, networking, and persistent storage.",
          "expectedOutput": "Knowledge check validated successfully."
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Differentiate virtual machines and containers",
          "commands": [],
          "content": "VMs run separate guest operating systems via a hypervisor; containers share the host OS kernel, so containers generally start faster and use fewer resources.",
          "explanation": "Sharing the host OS kernel removes guest OS boot and memory overhead.",
          "expectedOutput": "Knowledge check validated successfully."
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Install Docker Desktop",
          "commands": [],
          "content": "Download Docker Desktop for your OS, launch it until the engine reports Running, check the confirmation box, and click Confirm.",
          "explanation": "Real-world prerequisite ensuring the Docker Engine daemon is ready locally.",
          "expectedOutput": "Task confirmed and marked completed."
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Verify Docker installation",
          "commands": [
            "docker --version",
            "docker info"
          ],
          "explanation": "`docker --version` checks the installed CLI version; `docker info` connects to the daemon and prints containers, images, storage driver, and OS info.",
          "expectedOutput": "Docker version 27.3.1, build ce12230\nClient: Docker Engine - Community ... Server: Storage Driver: overlay2"
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Run your first Docker container",
          "commands": [
            "docker run hello-world"
          ],
          "explanation": "Pulls the official `hello-world` test image (if missing) and executes a short-lived container verifying end-to-end Docker operation.",
          "expectedOutput": "Hello from Docker!\nThis message shows that your installation appears to be working correctly."
        }
      ],
      "verificationSteps": [
        "All three conceptual knowledge checks are marked completed.",
        "Docker Desktop confirmation is checked.",
        "Both `docker --version` and `docker info` succeed without errors.",
        "`docker run hello-world` prints the confirmation message."
      ],
      "troubleshooting": [
        "If `docker info` cannot connect on a real machine, ensure Docker Desktop is started and running.",
        "Confusing `docker --version` with `docker version`: Task 5 specifically expects the `--version` flag followed by `info`."
      ]
    }
  },
  "docker-assignment-02": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "An image is a read-only template, whereas a container is a running instance. How do you check if Docker's daemon is active?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "You can pull an image from a registry, list local images, and map a host port when starting a detached container."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Inspect running containers and logs to verify the web server is up, then practice stopping and removing the container cleanly."
    },
    "solution": {
      "title": "Complete Solution — Docker Architecture, Images & Containers",
      "overview": "Verifies Docker client/server architecture, pulls Nginx, runs `cloudnova-web` on 8080:80, inspects containers, and executes the complete container lifecycle.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Verify Docker architecture",
          "commands": [
            "docker version"
          ],
          "explanation": "Shows both the Docker Client CLI and Server Daemon engine versions and OS/architecture details.",
          "expectedOutput": "Client: Docker Engine - Community ... Server: Docker Engine - Community ..."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Download the Nginx image",
          "commands": [
            "docker pull nginx"
          ],
          "explanation": "Downloads the official `nginx:latest` image from Docker Hub into the local image cache.",
          "expectedOutput": "Status: Downloaded newer image for nginx:latest"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Inspect available Docker images",
          "commands": [
            "docker images"
          ],
          "explanation": "Displays all locally cached Docker images, repositories, tags, and IDs.",
          "expectedOutput": "REPOSITORY   TAG       IMAGE ID\nnginx        latest    ..."
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Run an Nginx container",
          "commands": [
            "docker run -d -p 8080:80 --name cloudnova-web nginx"
          ],
          "explanation": "`-d` runs detached, `-p 8080:80` forwards host port 8080 to container port 80, and `--name cloudnova-web` names the container.",
          "expectedOutput": "Container ID hash returned."
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Inspect and monitor containers",
          "commands": [
            "docker ps",
            "docker ps -a"
          ],
          "explanation": "`docker ps` lists running containers; `-a` includes stopped/exited containers.",
          "expectedOutput": "Table listing `cloudnova-web` with status `Up`."
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Manage the container lifecycle",
          "commands": [
            "docker logs cloudnova-web",
            "docker stop cloudnova-web",
            "docker start cloudnova-web",
            "docker stop cloudnova-web",
            "docker rm cloudnova-web"
          ],
          "explanation": "Views startup/request logs, stops and restarts the container to verify persistence of config, stops it again, then removes it safely.",
          "expectedOutput": "Nginx log lines followed by `cloudnova-web` confirmation for each lifecycle action."
        }
      ],
      "verificationSteps": [
        "All 6 tasks show completed in the assignment progress indicator.",
        "The container lifecycle followed stop → start → stop → remove in order."
      ],
      "troubleshooting": [
        "Trying to remove a running container fails—always run `docker stop` before `docker rm`.",
        "Remember the port mapping order is `HOST_PORT:CONTAINER_PORT` (`8080:80`, not `80:8080`)."
      ]
    }
  },
  "docker-assignment-03": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Pre-built images don't include your custom application code. What file tells Docker how to assemble an image?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "A Dockerfile defines a base image, working directory, dependency installation, and startup command in ordered layers."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Copy dependency manifests before source code to take advantage of layer caching, then build and tag the image before running it."
    },
    "solution": {
      "title": "Complete Solution — Dockerfile & Building Custom Images",
      "overview": "Scaffolds the CloudNova Node.js project, validates `server.js`, `package.json`, and `Dockerfile`, builds `cloudnova-app`, runs it, and builds `cloudnova-app:v2`.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Prepare the application directory",
          "commands": [
            "mkdir cloudnova-app",
            "cd cloudnova-app",
            "touch server.js package.json Dockerfile"
          ],
          "explanation": "Creates and enters `cloudnova-app` and creates the three empty files required for the custom image build.",
          "expectedOutput": "Directory and files created: server.js, package.json, Dockerfile."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Create the Node.js application",
          "commands": [],
          "content": "server.js:\nconst http = require('http');\nconst server = http.createServer((req, res) => {\n  res.writeHead(200, { 'Content-Type': 'text/plain' });\n  res.end('Welcome to CloudNova Portal!');\n});\nserver.listen(3000, () => console.log('Listening on port 3000'));\n\npackage.json:\n{\n  \"name\": \"cloudnova-app\",\n  \"version\": \"1.0.0\",\n  \"main\": \"server.js\",\n  \"scripts\": {\n    \"start\": \"node server.js\"\n  }\n}",
          "explanation": "Validates that `server.js` uses `http`, listens on port `3000`, responds with `Welcome to CloudNova Portal!`, and `package.json` is valid JSON with `scripts.start` running `node server.js`.",
          "expectedOutput": "Saved and validated server.js and package.json."
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Create a Dockerfile",
          "commands": [],
          "content": "FROM node:20\nWORKDIR /app\nCOPY package*.json ./\nRUN npm install\nCOPY . .\nEXPOSE 3000\nCMD [\"npm\", \"start\"]",
          "explanation": "Defines the Node 20 base image, sets `/app`, caches `npm install` by copying package manifests first, copies app files, documents port 3000, and runs `npm start`.",
          "expectedOutput": "Dockerfile validated and saved."
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Build a custom Docker image",
          "commands": [
            "docker build -t cloudnova-app ."
          ],
          "explanation": "`-t cloudnova-app` tags the image as `cloudnova-app:latest`, and `.` sets the build context to the current directory.",
          "expectedOutput": "Successfully built and tagged cloudnova-app:latest."
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Run the custom application container",
          "commands": [
            "docker run -d -p 3000:3000 --name cloudnova-container cloudnova-app"
          ],
          "explanation": "Runs `cloudnova-container` in detached mode exposing the Node.js HTTP server on host port 3000.",
          "expectedOutput": "Container ID returned; app responds with Welcome to CloudNova Portal!"
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Manage image versions and build caching",
          "commands": [
            "docker build -t cloudnova-app:v2 .",
            "docker images"
          ],
          "explanation": "Builds a tagged `v2` image reusing cached unchanged layers and lists local images to confirm both versions exist.",
          "expectedOutput": "Both `cloudnova-app:latest` and `cloudnova-app:v2` appear in `docker images`."
        }
      ],
      "verificationSteps": [
        "All three files pass editor validation.",
        "Both `cloudnova-app:latest` and `cloudnova-app:v2` exist locally.",
        "`cloudnova-container` runs detached on port `3000:3000`."
      ],
      "troubleshooting": [
        "Invalid JSON (trailing comma or single quotes) causes `package.json` validation to fail.",
        "Forgetting the `.` build context at the end of `docker build` causes an error.",
        "Exact response string must match `Welcome to CloudNova Portal!` including the exclamation mark."
      ]
    }
  },
  "docker-assignment-04": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Container filesystems disappear when a container is removed. How do databases keep their data across restarts?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Docker provides managed volumes for persistent data, bind mounts for host files, and custom bridge networks for name-based discovery."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Attach a named volume to the database data path and place both containers on the same user-defined network so they resolve by name."
    },
    "solution": {
      "title": "Complete Solution — Docker Storage, Volumes & Networking",
      "overview": "Creates persistent volume storage for MySQL, sets up a bind-mounted Node.js dev container, creates a custom bridge network, and connects backend and frontend containers.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Create a persistent Docker volume",
          "commands": [
            "docker volume create cloudnova-data",
            "docker volume ls"
          ],
          "explanation": "Creates a Docker-managed named volume that persists database files beyond container removal, then verifies it in the volume list.",
          "expectedOutput": "cloudnova-data\nDRIVER    VOLUME NAME\nlocal     cloudnova-data"
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Run a database container with a volume",
          "commands": [
            "docker run -d --name cloudnova-database -v cloudnova-data:/var/lib/mysql -e MYSQL_ROOT_PASSWORD=example mysql:8"
          ],
          "explanation": "Mounts `cloudnova-data` to MySQL's data directory `/var/lib/mysql` and supplies `MYSQL_ROOT_PASSWORD` via `-e`.",
          "expectedOutput": "Container ID returned for `cloudnova-database`."
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Configure a bind mount",
          "commands": [
            "mkdir cloudnova-project",
            "cd cloudnova-project",
            "docker run -d --name cloudnova-dev -p 3000:3000 -v \"$(pwd):/app\" node:20"
          ],
          "explanation": "Creates the host workspace folder and bind-mounts it directly into `/app` inside the `node:20` container.",
          "expectedOutput": "Directory created and container `cloudnova-dev` started."
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Understand Docker networking",
          "commands": [
            "docker network ls"
          ],
          "explanation": "Lists default Docker networks (`bridge`, `host`, `none`).",
          "expectedOutput": "Table showing default Docker networks and drivers."
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Create a custom Docker network",
          "commands": [
            "docker network create cloudnova-network"
          ],
          "explanation": "Creates a custom bridge network enabling automatic DNS resolution between attached containers.",
          "expectedOutput": "Network ID returned."
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Connect application containers",
          "commands": [
            "docker run -d --name cloudnova-backend --network cloudnova-network nginx",
            "docker run -d --name cloudnova-frontend --network cloudnova-network nginx",
            "docker network inspect cloudnova-network"
          ],
          "explanation": "Connects both services to `cloudnova-network` and inspects the network metadata to confirm both containers are attached.",
          "expectedOutput": "JSON inspection showing `cloudnova-backend` and `cloudnova-frontend` connected."
        }
      ],
      "verificationSteps": [
        "`cloudnova-data` volume exists and is mounted by `cloudnova-database`.",
        "`cloudnova-dev` runs with a bind mount targeting `/app`.",
        "`cloudnova-network` includes both `cloudnova-backend` and `cloudnova-frontend`."
      ],
      "troubleshooting": [
        "Ensure you run `cd cloudnova-project` before running the bind-mount container.",
        "Both `cloudnova-backend` and `cloudnova-frontend` must explicitly include `--network cloudnova-network`."
      ]
    }
  },
  "docker-assignment-05": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Running multiple containers with long CLI flags quickly becomes error-prone. How can you declare them together?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Docker Compose uses a YAML file to define services, ports, volumes, and startup dependencies in one place."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Define the web and database services with depends_on ordering, bring the stack up in detached mode, and inspect service status and logs."
    },
    "solution": {
      "title": "Complete Solution — Docker Compose & Multi-Container Applications",
      "overview": "Defines a multi-container CloudNova stack with persistent volume storage, runs Compose lifecycle commands, and configures `depends_on` ordering.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Identify the need for Docker Compose",
          "commands": [],
          "content": "Docker Compose defines multiple services, shared networks, and persistent volumes in one YAML file and manages them together.",
          "explanation": "Replaces repetitive manual `docker run` commands with reproducible declarative YAML.",
          "expectedOutput": "Knowledge check validated successfully."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Create a Docker Compose project",
          "commands": [
            "mkdir cloudnova-compose",
            "cd cloudnova-compose",
            "touch compose.yaml"
          ],
          "explanation": "Creates the project folder and starter `compose.yaml`.",
          "expectedOutput": "Created directory and compose.yaml."
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Define web and database services",
          "commands": [],
          "content": "services:\n  web:\n    image: nginx\n    ports:\n      - \"8080:80\"\n  db:\n    image: mysql:8\n    environment:\n      MYSQL_ROOT_PASSWORD: example\n    volumes:\n      - db-data:/var/lib/mysql\nvolumes:\n  db-data:",
          "explanation": "Declares both services, maps port 8080 to Nginx port 80, configures MySQL root password, and attaches persistent volume `db-data`.",
          "expectedOutput": "compose.yaml validated and saved."
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Start the application services",
          "commands": [
            "docker compose up -d"
          ],
          "explanation": "Starts all services defined in `compose.yaml` in detached mode on a shared project network.",
          "expectedOutput": "Containers web and db created and started."
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Monitor and manage Compose services",
          "commands": [
            "docker compose ps",
            "docker compose logs",
            "docker compose down",
            "docker volume ls"
          ],
          "explanation": "Checks status and logs, removes containers/networks with `down`, and proves named volume `db-data` persists.",
          "expectedOutput": "Status/logs printed, stack stopped, `db-data` still listed."
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Configure service dependencies",
          "commands": [],
          "content": "services:\n  backend:\n    image: nginx\n    depends_on:\n      - db\n  db:\n    image: mysql:8\n    environment:\n      MYSQL_ROOT_PASSWORD: example",
          "explanation": "Starts `db` before `backend`. In production, pair `depends_on` with healthchecks because startup order alone doesn't guarantee MySQL readiness.",
          "expectedOutput": "Dependency configuration validated and saved."
        }
      ],
      "verificationSteps": [
        "Both YAML editors pass validation.",
        "All Compose lifecycle commands complete and `db-data` remains present after `docker compose down`."
      ],
      "troubleshooting": [
        "YAML indentation matters—use 2 spaces consistently under `services:`, `web:`, `db:`, and `volumes:`.",
        "Remember to include the top-level `volumes:` section declaring `db-data:`."
      ]
    }
  },
  "docker-assignment-06": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "A locally built image cannot be pulled by teammates or servers yet. Where do teams store and share images?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Docker Hub requires authentication and tagging an image with your repository namespace before pushing."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Tag the image with your username and version rather than relying only on latest, push it, and review non-root and slim-image practices."
    },
    "solution": {
      "title": "Complete Solution — Docker Hub, Image Distribution & Best Practices",
      "overview": "Covers Docker Hub concepts, simulated login, image tagging/pushing/pulling, deploying `cloudnova-production`, and securing build context with `.dockerignore`.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Understand Docker Hub",
          "commands": [],
          "content": "Repositories group images, tags version them, push uploads, pull downloads, public repos are accessible to all, and private repos require authorized access.",
          "explanation": "Core terminology for working with Docker container registries.",
          "expectedOutput": "Knowledge check validated successfully."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Create a Docker Hub repository",
          "commands": [],
          "content": "Create repository `cloudnova-app` at https://hub.docker.com/ and confirm in the assignment panel.",
          "explanation": "Real-world registry setup step.",
          "expectedOutput": "Task confirmed."
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Authenticate with Docker Hub",
          "commands": [
            "docker login"
          ],
          "explanation": "Authenticates Docker CLI to push/pull images from Docker Hub (simulated safely with no real secrets).",
          "expectedOutput": "Login Succeeded"
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Tag the CloudNova image",
          "commands": [
            "docker tag cloudnova-app:latest YOUR-USERNAME/cloudnova-app:v1",
            "docker images"
          ],
          "explanation": "Creates a registry-qualified tag required before pushing to Docker Hub and verifies it locally.",
          "expectedOutput": "Tagged message followed by local image table showing `YOUR-USERNAME/cloudnova-app:v1`."
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Publish and download the image",
          "commands": [
            "docker push YOUR-USERNAME/cloudnova-app:v1",
            "docker pull YOUR-USERNAME/cloudnova-app:v1",
            "docker run -d --name cloudnova-production -p 3000:3000 YOUR-USERNAME/cloudnova-app:v1"
          ],
          "explanation": "Uploads the image to the registry, downloads it back to simulate a target host, and starts `cloudnova-production`.",
          "expectedOutput": "Push digest, pull completion, and container ID returned."
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Apply Docker security and optimization best practices",
          "commands": [],
          "content": "node_modules\n.git\n.env\n*.log",
          "explanation": "Prevents bloated dependencies, Git history, secret environment files, and log noise from entering the Docker build context.",
          "expectedOutput": ".dockerignore validated and saved."
        }
      ],
      "verificationSteps": [
        "Image is tagged, pushed, pulled, and running as `cloudnova-production`.",
        "`.dockerignore` includes all four required patterns."
      ],
      "troubleshooting": [
        "Tag mismatch: ensure the exact same `<username>/cloudnova-app:v1` reference is used in tag, push, pull, and run.",
        "Never skip `.env` in `.dockerignore`—accidental inclusion bakes secrets directly into image layers."
      ]
    }
  },
  "docker-assignment-07": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Manual builds and pushes don't scale for frequent releases. What connects code commits to container delivery?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "A CI workflow can build, test, and publish Docker images automatically whenever changes are pushed to GitHub."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Ensure your GitHub Actions workflow logs in to the registry with secrets, builds the tested image, and triggers deployment."
    },
    "solution": {
      "title": "Complete Solution — Docker in a Real DevOps Workflow",
      "overview": "Completes the end-to-end automated pipeline from Git push and local Docker test through GitHub Actions CI/CD publishing with Secrets to production deployment.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Understand the DevOps lifecycle",
          "commands": [],
          "content": "Code → Git → GitHub → GitHub Actions → Automated Testing → Docker Image Build → Docker Hub → Deployment Server → Running Container",
          "explanation": "Standard automated CI/CD container delivery sequence.",
          "expectedOutput": "Knowledge check validated successfully."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Push the application to GitHub",
          "commands": [
            "git init",
            "git add .",
            "git commit -m \"Prepare CloudNova application for Docker deployment\"",
            "git branch -M main",
            "git remote add origin https://github.com/cloudnova/cloudnova-app.git",
            "git push -u origin main"
          ],
          "explanation": "Initializes version control, commits the app, sets `main` as default branch, configures `origin`, and pushes upstream.",
          "expectedOutput": "To https://github.com/cloudnova/cloudnova-app.git\n * [new branch] main -> main"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Build and test the Docker application",
          "commands": [
            "docker build -t cloudnova-app:v1 .",
            "docker run -d --name cloudnova-test -p 3000:3000 cloudnova-app:v1"
          ],
          "explanation": "Validates the Docker build locally and runs a test container before automating in CI.",
          "expectedOutput": "Image built and `cloudnova-test` container started."
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Create a GitHub Actions workflow",
          "commands": [],
          "content": "name: Docker Build\non:\n  push:\n    branches: [ main ]\n  pull_request:\n    branches: [ main ]\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: docker/setup-buildx-action@v3\n      - uses: docker/build-push-action@v6\n        with:\n          context: .\n          push: false\n          tags: cloudnova-app:latest",
          "explanation": "Defines automated Docker builds on pushes and pull requests to `main`.",
          "expectedOutput": "GitHub Actions build workflow validated and saved."
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Publish Docker images automatically",
          "commands": [],
          "content": "name: Docker Build and Publish\non:\n  push:\n    branches: [ main ]\n  pull_request:\n    branches: [ main ]\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: docker/setup-buildx-action@v3\n      - uses: docker/login-action@v3\n        with:\n          username: ${{ secrets.DOCKERHUB_USERNAME }}\n          password: ${{ secrets.DOCKERHUB_TOKEN }}\n      - uses: docker/build-push-action@v6\n        with:\n          context: .\n          push: true\n          tags: ${{ secrets.DOCKERHUB_USERNAME }}/cloudnova-app:latest",
          "explanation": "Authenticates securely via GitHub Actions Secrets and pushes the built image to Docker Hub.",
          "expectedOutput": "GitHub Actions publish workflow validated with Secrets."
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Deploy the published application",
          "commands": [
            "docker pull YOUR-USERNAME/cloudnova-app:latest",
            "docker run -d --name cloudnova-production -p 3000:3000 YOUR-USERNAME/cloudnova-app:latest"
          ],
          "explanation": "Deployment server pulls the pre-built image from Docker Hub and runs it detached on port 3000.",
          "expectedOutput": "Image pulled and `cloudnova-production` container running."
        }
      ],
      "verificationSteps": [
        "All Git commands execute in order and push `main`.",
        "Both workflow validations succeed with Secrets referenced properly.",
        "`cloudnova-production` runs the pulled `latest` image."
      ],
      "troubleshooting": [
        "Running `git commit` before `git add .` or `git push` before `git remote add origin` fails in the simulator.",
        "Ensure Task 5 includes `docker/login-action@v3`, both Secret names, and `push: true`."
      ]
    }
  }
};
