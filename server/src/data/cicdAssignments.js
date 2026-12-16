/**
 * DevOps Learning Platform — 7 Practical CI/CD Assignments (ShopSphere)
 * Authoritative ShopSphere content preserved (completion-based validation, no scoring).
 */

const CICD_ASSIGNMENTS = [
  {
    id: "cicd-assignment-01",
    number: "01",
    title: "Assignment 01 — Understand CI/CD Fundamentals",
    shortTitle: "Understand CI/CD Fundamentals",
    level: "Beginner",
    subtopicNumber: "01",
    subtopicId: "cicd-01",
    subtopicTitle: "CI/CD Fundamentals",
    scenario:
      "ShopSphere is an expanding e-commerce company where developers work on the frontend, backend, and payment services.\n\nCurrently, developers manually test their code, build applications, and coordinate releases. This process is slow and creates inconsistencies between development and production environments.\n\nThe engineering team wants to introduce CI/CD to automate the software delivery process.",
    objective:
      "Understand Continuous Integration and Continuous Delivery, differentiate Continuous Delivery from Continuous Deployment, identify the stages of a CI/CD pipeline, and execute an automated Node.js build workflow.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Examine the Existing Development Workflow",
        type: "knowledge",
        problem:
          "Review the current software development process at ShopSphere where developers manually test, build, and coordinate releases.",
        instruction:
          "Identify the manual activities creating bottlenecks in ShopSphere's existing development workflow.",
        options: [
          "Manually integrating code changes, installing dependencies, running tests, building applications, and preparing releases.",
          "Automated unit tests running on every Git commit without developer intervention.",
          "Zero-downtime rolling updates triggered automatically from Argo CD.",
          "Automated container scanning on every pull request.",
        ],
        correctOption: 0,
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Implement Continuous Integration",
        type: "knowledge",
        problem:
          "Design a Continuous Integration workflow for ShopSphere so incoming code changes are automatically integrated and validated.",
        instruction:
          "Select the sequence that correctly implements Continuous Integration.",
        options: [
          "Deploy directly to production first, then install dependencies.",
          "Source code checkout → dependency installation → automated testing → build verification.",
          "Manual email approval → skip tests → copy files to server via FTP.",
          "Only run `git status` locally once a month.",
        ],
        correctOption: 1,
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Implement Continuous Delivery",
        type: "knowledge",
        problem:
          "Configure a delivery workflow where successfully tested applications are prepared for deployment, while production requires manual approval.",
        instruction:
          "Identify the key difference between Continuous Delivery and Continuous Deployment.",
        options: [
          "Continuous Delivery skips automated testing completely.",
          "Continuous Delivery automatically deploys every commit to production with no review.",
          "Continuous Delivery prepares tested artifacts for release and requires manual approval before production deployment, whereas Continuous Deployment deploys automatically.",
          "Continuous Deployment only runs on developer laptops.",
        ],
        correctOption: 2,
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Organize the CI/CD Pipeline Stages",
        type: "knowledge",
        problem:
          "Arrange the seven ShopSphere CI/CD pipeline stages in the correct execution order.",
        instruction:
          "Select the accurate execution order for Source, Build, Test, Quality Checks, Package, Deploy, and Monitor.",
        options: [
          "Source → Build → Test → Quality Checks → Package → Deploy → Monitor",
          "Deploy → Build → Source → Test → Package → Monitor → Quality Checks",
          "Monitor → Package → Source → Quality Checks → Test → Build → Deploy",
          "Source → Deploy → Test → Build → Monitor → Package → Quality Checks",
        ],
        correctOption: 0,
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Configure an Automated Build Workflow",
        type: "terminal",
        problem:
          "Execute ShopSphere's basic Node.js automated build workflow in the `shopsphere` directory.",
        instruction:
          "Run `npm install`, `npm test`, and `npm run build` sequentially and verify the workflow completes.",
        commands: ["npm install", "npm test", "npm run build"],
      },
    ],
    completionCriteria: [
      "Identified manual activities in the existing workflow.",
      "Explained the difference between CI, Continuous Delivery, and Continuous Deployment.",
      "Designed a CI workflow.",
      "Configured a delivery approval process.",
      "Organized all seven pipeline stages correctly.",
      "Successfully executed the automated build workflow.",
    ],
  },
  {
    id: "cicd-assignment-02",
    number: "02",
    title: "Assignment 02 — Automate Builds Using Jenkins",
    shortTitle: "Automate Builds Using Jenkins",
    level: "Beginner",
    subtopicNumber: "02",
    subtopicId: "cicd-02",
    subtopicTitle: "Jenkins Architecture & Pipelines",
    scenario:
      "ShopSphere's development team frequently introduces new features and fixes bugs in its backend application.\n\nManually building and testing every code change is becoming inefficient.\n\nThe DevOps team decides to introduce Jenkins to automate application builds and pipeline execution.\n\nYou are responsible for setting up Jenkins and creating the first automated backend pipeline.",
    objective:
      "Understand Jenkins architecture, configure Jenkins for automation, create and manage Jenkins jobs, write a Jenkinsfile, and run a declarative pipeline.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Explore Jenkins Architecture",
        type: "knowledge",
        problem:
          "Inspect the Jenkins environment and identify how Controller, Agent, Job, Build, and Plugin work together.",
        instruction:
          "Select the statement that accurately describes Jenkins architecture.",
        options: [
          "The Jenkins Controller coordinates build execution and delegates jobs to Agents; Jobs define tasks, Builds are individual runs, and Plugins extend integrations.",
          "Agents manage the UI while Plugins compile Java into Docker images directly.",
          "A Build is a permanent server node and a Controller cannot schedule jobs.",
          "Jenkins replaces Git repositories so source code is not needed.",
        ],
        correctOption: 0,
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Verify the Jenkins Environment",
        type: "terminal",
        problem:
          "Verify the Java runtime required by Jenkins and inspect the Jenkins service status.",
        instruction:
          "Check the Java version and Jenkins version/status in the terminal.",
        commands: ["java -version", "jenkins --version"],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Create a Jenkins Job",
        type: "terminal",
        problem:
          "Create a Jenkins job named `shopsphere-backend-build` connected to ShopSphere's Git repository and run a build.",
        instruction:
          "Create `shopsphere-backend-build` with `--repo=https://github.com/shopsphere/backend.git --branch=main` and trigger it.",
        commands: [
          "jenkins create-job shopsphere-backend-build --repo=https://github.com/shopsphere/backend.git --branch=main",
          "jenkins build shopsphere-backend-build",
        ],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Configure Build Triggers",
        type: "terminal",
        problem:
          "Configure `shopsphere-backend-build` to support manual execution, Poll SCM, and GitHub webhook-based triggering.",
        instruction:
          "Enable `poll-scm` and `github-webhook` triggers on `shopsphere-backend-build`.",
        commands: [
          "jenkins configure-triggers shopsphere-backend-build --poll-scm --github-webhook",
        ],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Create a Jenkinsfile",
        type: "editor",
        targetFile: "Jenkinsfile",
        problem:
          "Create a `Jenkinsfile` for ShopSphere's backend application with sequential stages: Checkout, Install Dependencies, Run Tests, and Build Application.",
        instruction:
          "Write a `Jenkinsfile` containing `pipeline`, `agent`, `stages`, `environment`, `post`, and all 4 required stages.",
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Configure a Declarative Pipeline",
        type: "terminal",
        problem:
          "Validate and execute your declarative `Jenkinsfile` pipeline for `shopsphere-backend-build`.",
        instruction:
          "Run the declarative pipeline using `jenkins run-pipeline Jenkinsfile`.",
        commands: ["jenkins run-pipeline Jenkinsfile"],
      },
    ],
    completionCriteria: [
      "Identified the major Jenkins architecture components.",
      "Verified the Java and Jenkins environment.",
      "Created the `shopsphere-backend-build` job.",
      "Configured manual and automated triggers.",
      "Created a working Jenkinsfile.",
      "Successfully executed all pipeline stages.",
    ],
  },
  {
    id: "cicd-assignment-03",
    number: "03",
    title: "Assignment 03 — Automate Workflows Using GitHub Actions",
    shortTitle: "Automate Workflows Using GitHub Actions",
    level: "Intermediate",
    subtopicNumber: "03",
    subtopicId: "cicd-03",
    subtopicTitle: "GitHub Actions CI Workflows",
    scenario:
      "ShopSphere hosts its application source code on GitHub.\n\nThe development team wants to automatically test and build applications whenever developers push changes or create pull requests.\n\nThe DevOps team decides to use GitHub Actions to implement CI workflows directly inside the repository.",
    objective:
      "Understand GitHub Actions architecture, create workflow files, configure triggers, automate Node.js 22 builds and tests, manage GitHub Secrets, and upload build artifacts.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Create a GitHub Actions Workflow",
        type: "terminal",
        problem:
          "Inside ShopSphere's repository, create `.github/workflows/` and the workflow file `basic-ci.yml`.",
        instruction:
          "Create `.github/workflows` and `touch .github/workflows/basic-ci.yml`.",
        commands: [
          "mkdir -p .github/workflows",
          "touch .github/workflows/basic-ci.yml",
        ],
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Configure Workflow Triggers",
        type: "editor",
        targetFile: ".github/workflows/basic-ci.yml",
        mode: "triggers",
        problem:
          "Configure `basic-ci.yml` to execute on `push` to `main`, `pull_request`, and manual `workflow_dispatch`.",
        instruction:
          "Define `on:` with `push` (`main`), `pull_request`, and `workflow_dispatch` inside `.github/workflows/basic-ci.yml`.",
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Configure a GitHub Actions Job",
        type: "editor",
        targetFile: ".github/workflows/basic-ci.yml",
        mode: "job",
        problem:
          "Configure a job running on `ubuntu-latest` with `actions/checkout@v4` and an execution message.",
        instruction:
          "Add `jobs:` with `runs-on: ubuntu-latest`, `actions/checkout@v4`, and a `run:` message.",
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Configure a Node.js CI Pipeline",
        type: "editor",
        targetFile: ".github/workflows/basic-ci.yml",
        mode: "node",
        problem:
          "Configure Node.js 22 using `actions/setup-node@v4` and run `npm ci`, `npm test`, and `npm run build`.",
        instruction:
          "Update `.github/workflows/basic-ci.yml` with `actions/setup-node@v4` (`node-version: 22`) and `npm ci`, `npm test`, `npm run build`.",
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Configure GitHub Secrets",
        type: "editor",
        targetFile: ".github/workflows/basic-ci.yml",
        mode: "secrets",
        problem:
          "ShopSphere requires secure access to deployment credentials via a GitHub Secret named `DEPLOYMENT_TOKEN`.",
        instruction:
          "Reference `${{ secrets.DEPLOYMENT_TOKEN }}` in `.github/workflows/basic-ci.yml` without hardcoding any token.",
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Upload Build Artifacts",
        type: "editor",
        targetFile: ".github/workflows/basic-ci.yml",
        mode: "artifact",
        problem:
          "Upload the frontend build directory `dist/` using `actions/upload-artifact@v4` with artifact name `frontend-build`.",
        instruction:
          "Add `actions/upload-artifact@v4` with `name: frontend-build` and `path: dist/` to `.github/workflows/basic-ci.yml`.",
      },
    ],
    completionCriteria: [
      "Created a workflow inside `.github/workflows/`.",
      "Configured push, pull request, and manual triggers.",
      "Successfully configured an Ubuntu runner.",
      "Executed Node.js installation, testing, and build steps.",
      "Configured and accessed GitHub Secrets.",
      "Uploaded and verified the frontend build artifact.",
    ],
  },
  {
    id: "cicd-assignment-04",
    number: "04",
    title: "Assignment 04 — Automated Testing and Code Quality",
    shortTitle: "Automated Testing and Code Quality",
    level: "Intermediate",
    subtopicNumber: "04",
    subtopicId: "cicd-04",
    subtopicTitle: "Automated Testing, Coverage & Security",
    scenario:
      "ShopSphere is introducing new features for product listings, shopping carts, customer registration, and order processing.\n\nRecently, several bugs have reached production because developers were not testing all application components before deployment.\n\nThe engineering team wants to introduce automated testing and code quality checks into the CI pipeline.",
    objective:
      "Configure unit, integration, and end-to-end tests, analyze code coverage, enforce quality gates, integrate SonarQube, and scan dependencies for vulnerabilities.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Configure Unit Testing",
        type: "editor",
        targetFile: "tests/order.test.js",
        problem:
          "Create Jest unit tests for ShopSphere's order calculation verifying product prices, quantity updates, discounts, and invalid inputs.",
        instruction:
          "Write Jest `describe`/`test`/`expect` tests in `tests/order.test.js` covering price, quantity, discount, and invalid inputs.",
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Configure Integration Testing",
        type: "terminal",
        problem:
          "Execute integration tests for ShopSphere's order API to verify request processing, component interaction, and error handling.",
        instruction: "Run the integration test suite with `npm run test:integration`.",
        commands: ["npm run test:integration"],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Configure End-to-End Testing",
        type: "terminal",
        problem:
          "Execute an end-to-end test for the customer registration journey using Playwright.",
        instruction: "Run the end-to-end test suite with `npx playwright test`.",
        commands: ["npx playwright test"],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Analyze Code Coverage",
        type: "terminal",
        problem:
          "Generate a Jest test coverage report displaying Line, Statement, Branch, and Function coverage.",
        instruction: "Run `npm test -- --coverage` to inspect coverage metrics.",
        commands: ["npm test -- --coverage"],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Implement Quality Gates",
        type: "knowledge",
        problem:
          "Configure quality gates so ShopSphere's application cannot proceed when quality requirements fail.",
        instruction:
          "Select the conditions enforced by a CI quality gate.",
        options: [
          "All required tests pass, minimum code coverage thresholds are satisfied, and no critical security issues are detected.",
          "Skip failing tests automatically and push to production.",
          "Deploy whenever at least one developer approves in chat.",
          "Ignore coverage drops if the build runs faster.",
        ],
        correctOption: 0,
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Integrate SonarQube",
        type: "terminal",
        problem:
          "Run SonarQube static analysis to inspect bugs, code smells, security vulnerabilities, duplicated code, and maintainability.",
        instruction: "Execute `sonar-scanner` in the project directory.",
        commands: ["sonar-scanner"],
      },
      {
        id: "task-7",
        order: 7,
        title: "Task 7 — Configure Dependency Security Scanning",
        type: "terminal",
        problem:
          "Inspect and remediate vulnerable dependencies and enforce high-severity failure in CI.",
        instruction:
          "Run `npm audit`, `npm audit fix`, and `npm audit --audit-level=high`.",
        commands: [
          "npm audit",
          "npm audit fix",
          "npm audit --audit-level=high",
        ],
      },
    ],
    completionCriteria: [
      "Created unit tests using Jest.",
      "Configured integration tests for the order API.",
      "Implemented an end-to-end registration test.",
      "Generated and understood coverage reports.",
      "Configured quality gates.",
      "Integrated SonarQube analysis.",
      "Implemented dependency vulnerability scanning.",
      "Verified that failed checks stop pipeline execution.",
    ],
  },
  {
    id: "cicd-assignment-05",
    number: "05",
    title: "Assignment 05 — Deployment Strategies and Release Management",
    shortTitle: "Deployment Strategies and Release Management",
    level: "Intermediate",
    subtopicNumber: "05",
    subtopicId: "cicd-05",
    subtopicTitle: "Deployment Strategies & Rollbacks",
    scenario:
      "ShopSphere is experiencing increasing customer traffic, especially during promotional campaigns and seasonal sales.\n\nDeploying new application versions has become risky because downtime can affect customer orders and revenue.\n\nThe DevOps team wants to introduce deployment strategies that reduce downtime and provide reliable rollback mechanisms.",
    objective:
      "Configure deployment environments, implement rolling, blue-green, and canary deployments, perform Kubernetes rollbacks, and establish release management.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Configure Deployment Environments",
        type: "knowledge",
        problem:
          "Organize ShopSphere's deployment environments and promotion flow.",
        instruction:
          "Select the standard environment promotion order before reaching customers.",
        options: [
          "Development → Staging → Production",
          "Production → Development → Staging",
          "Staging → Production → Development",
          "Development → Production (skipping Staging)",
        ],
        correctOption: 0,
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Implement Rolling Deployment",
        type: "terminal",
        problem:
          "ShopSphere runs 3 application instances. Perform a zero-downtime rolling update on `shopsphere-app`.",
        instruction:
          "Update `deployment/shopsphere-app` to image `shopsphere/app:v2` and verify rollout status.",
        commands: [
          "kubectl set image deployment/shopsphere-app app=shopsphere/app:v2",
          "kubectl rollout status deployment/shopsphere-app",
        ],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Implement Blue-Green Deployment",
        type: "terminal",
        problem:
          "Blue runs current production while Green runs the new validated version. Switch production traffic from Blue to Green.",
        instruction:
          "Switch traffic to the `green` environment using `kubectl patch service shopsphere-svc --target=green` (or `deploy switch-blue-green green`).",
        commands: ["kubectl patch service shopsphere-svc --target=green"],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Implement Canary Deployment",
        type: "terminal",
        problem:
          "Route 95% of traffic to Version 1 and 5% of traffic to Version 2 before expanding rollout.",
        instruction:
          "Configure canary weights `v1=95` and `v2=5` using `kubectl canary shopsphere-svc --v1=95 --v2=5`.",
        commands: ["kubectl canary shopsphere-svc --v1=95 --v2=5"],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Configure Application Rollback",
        type: "terminal",
        problem:
          "Simulate an unsuccessful deployment and restore the previous application version using Kubernetes rollout commands.",
        instruction:
          "Inspect rollout history and undo the deployment on `deployment/shopsphere-app`.",
        commands: [
          "kubectl rollout history deployment/shopsphere-app",
          "kubectl rollout undo deployment/shopsphere-app",
        ],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Implement Release Management",
        type: "knowledge",
        problem:
          "Prepare a release management process for ShopSphere considering versioning, release notes, approvals, scheduling, and database migrations.",
        instruction:
          "Select the critical consideration when planning rollbacks with database schema changes.",
        options: [
          "Database schema changes and external dependencies must remain backward-compatible so rolling back application code does not break the database.",
          "Deleting the production database automatically solves all rollback issues.",
          "Release notes replace the need for versioning or approvals.",
          "Rollbacks never affect database schemas.",
        ],
        correctOption: 0,
      },
    ],
    completionCriteria: [
      "Configured Development, Staging, and Production environments.",
      "Implemented rolling deployment.",
      "Configured blue-green deployment.",
      "Implemented canary deployment.",
      "Successfully performed an application rollback.",
      "Prepared a release management process.",
    ],
  },
  {
    id: "cicd-assignment-06",
    number: "06",
    title: "Assignment 06 — Implement GitOps Using Argo CD",
    shortTitle: "Implement GitOps Using Argo CD",
    level: "Advanced",
    subtopicNumber: "06",
    subtopicId: "cicd-06",
    subtopicTitle: "GitOps with Argo CD",
    scenario:
      "ShopSphere manages its Kubernetes application deployments through manually executed commands.\n\nAs the application grows, maintaining consistency between the desired application configuration and the actual cluster state becomes difficult.\n\nThe DevOps team decides to introduce GitOps using Argo CD.\n\nYou are responsible for configuring the GitOps workflow and ensuring that Kubernetes deployments remain synchronized with Git.",
    objective:
      "Initialize a GitOps repository, author declarative Kubernetes manifests, install Argo CD, connect and synchronize the `web-app` application, resolve configuration drift, and perform a GitOps rollback.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Initialize a GitOps Repository",
        type: "terminal",
        problem:
          "Create a separate Git repository directory `shopsphere-gitops` for Kubernetes deployment manifests.",
        instruction:
          "Create `shopsphere-gitops`, enter it, and initialize Git.",
        commands: ["mkdir shopsphere-gitops", "cd shopsphere-gitops", "git init"],
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Create Kubernetes Deployment Manifests",
        type: "editor",
        targetFile: "manifests/deployment.yaml",
        problem:
          "Create a declarative Kubernetes Deployment manifest configuring 3 replicas, container image, labels, selectors, and container port.",
        instruction:
          "Write `manifests/deployment.yaml` with `kind: Deployment`, `replicas: 3`, `selector`, `labels`, `image`, and `containerPort`.",
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Understand the GitOps Architecture",
        type: "knowledge",
        problem:
          "Identify how Git repository, GitOps controller, Kubernetes cluster, and application deployment interact.",
        instruction:
          "Select the statement that describes how GitOps updates the Kubernetes cluster.",
        options: [
          "The GitOps controller (Argo CD) continuously compares desired manifests in the Git repository against the live Kubernetes cluster state and reconciles differences.",
          "Developers SSH into worker nodes and edit running containers manually.",
          "Kubernetes pushes live cluster edits back into Git automatically as the source of truth.",
          "Argo CD replaces Kubernetes entirely.",
        ],
        correctOption: 0,
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Install and Explore Argo CD",
        type: "terminal",
        problem:
          "Create the `argocd` namespace, install Argo CD, and verify its components (API Server, Repository Server, Application Controller).",
        instruction:
          "Create namespace `argocd`, install Argo CD, and list Pods in `-n argocd`.",
        commands: [
          "kubectl create namespace argocd",
          "kubectl apply -n argocd -f argocd-install.yaml",
          "kubectl get pods -n argocd",
        ],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Connect the GitOps Repository",
        type: "terminal",
        problem:
          "Create an Argo CD application named `web-app` pointing to the GitOps repository and `manifests` path.",
        instruction:
          "Run `argocd app create web-app --repo https://github.com/shopsphere/shopsphere-gitops.git --path manifests --dest-server https://kubernetes.default.svc --dest-namespace default`.",
        commands: [
          "argocd app create web-app --repo https://github.com/shopsphere/shopsphere-gitops.git --path manifests --dest-server https://kubernetes.default.svc --dest-namespace default",
        ],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Synchronize the Application",
        type: "terminal",
        problem:
          "Trigger synchronization for `web-app` and verify its state transitions to `Synced`.",
        instruction: "Run `argocd app sync web-app` and `argocd app get web-app`.",
        commands: ["argocd app sync web-app", "argocd app get web-app"],
      },
      {
        id: "task-7",
        order: 7,
        title: "Task 7 — Detect and Resolve Configuration Drift",
        type: "terminal",
        problem:
          "Simulate manual cluster drift increasing replicas from 3 to 5, inspect Argo CD `OutOfSync` status, and reconcile back to 3 replicas.",
        instruction:
          "Scale `web-app` to 5, check `argocd app get web-app`, and re-sync with `argocd app sync web-app`.",
        commands: [
          "kubectl scale deployment web-app --replicas=5",
          "argocd app get web-app",
          "argocd app sync web-app",
        ],
      },
      {
        id: "task-8",
        order: 8,
        title: "Task 8 — Perform a GitOps Rollback",
        type: "terminal",
        problem:
          "Revert the problematic Git commit using `git revert`, push, and synchronize `web-app` through Argo CD.",
        instruction:
          "Run `git revert HEAD`, `git push`, and `argocd app sync web-app`.",
        commands: ["git revert HEAD", "git push", "argocd app sync web-app"],
      },
    ],
    completionCriteria: [
      "Created a separate GitOps repository.",
      "Created declarative Kubernetes manifests.",
      "Understood the GitOps architecture.",
      "Installed and verified Argo CD.",
      "Created and configured the `web-app` application.",
      "Successfully synchronized application resources.",
      "Detected and resolved configuration drift.",
      "Performed a rollback through Git.",
    ],
  },
  {
    id: "cicd-assignment-07",
    number: "07",
    title: "Assignment 07 — Build a Production CI/CD Pipeline",
    shortTitle: "Build a Production CI/CD Pipeline",
    level: "Advanced",
    subtopicNumber: "07",
    subtopicId: "cicd-07",
    subtopicTitle: "End-to-End Production CI/CD Pipeline",
    scenario:
      "ShopSphere is preparing to launch a major update to its e-commerce platform.\n\nThe application consists of a React frontend, a Node.js backend, and a MongoDB database.\n\nThe engineering team wants to establish a complete CI/CD pipeline that automatically tests, builds, packages, and deploys application updates to Kubernetes.\n\nYou are assigned the responsibility of implementing the end-to-end pipeline using GitHub Actions, Docker, a container registry, Kubernetes, and Argo CD.",
    objective:
      "Design the end-to-end CI/CD architecture, containerize and publish the Node.js backend, automate CI with GitHub Actions, deploy to Kubernetes, integrate GitOps with Argo CD, and troubleshoot failures.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Design the CI/CD Architecture",
        type: "knowledge",
        problem:
          "Design the end-to-end CI/CD delivery architecture for ShopSphere.",
        instruction:
          "Select the complete end-to-end flow connecting source control, CI, registry, GitOps, and Kubernetes.",
        options: [
          "GitHub repository → GitHub Actions / Jenkins → Automated testing → Docker image build → Container registry → GitOps repository → Argo CD → Kubernetes cluster",
          "Kubernetes cluster → GitHub repository → Local laptop → Docker build",
          "Container registry → Argo CD → Manual FTP → Unit tests",
          "MongoDB → GitHub Actions → Browser → Localhost",
        ],
        correctOption: 0,
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Containerize the Backend Application",
        type: "editor",
        targetFile: "Dockerfile",
        problem:
          "Create a `Dockerfile` for ShopSphere's Node.js backend using `node:22-alpine`, `/app` WORKDIR, `npm ci`, port `5000`, and startup command.",
        instruction:
          "Write the `Dockerfile` and save to validate (`FROM node:22-alpine`, `WORKDIR /app`, `npm ci`, `EXPOSE 5000`, `CMD`).",
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Run and Verify the Docker Container",
        type: "terminal",
        problem:
          "Build `devops-backend:v1` and run detached container `backend` mapped to `5000:5000`.",
        instruction:
          "Run `docker build -t devops-backend:v1 .` and `docker run -d --name backend -p 5000:5000 devops-backend:v1`.",
        commands: [
          "docker build -t devops-backend:v1 .",
          "docker run -d --name backend -p 5000:5000 devops-backend:v1",
        ],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Push the Docker Image to a Container Registry",
        type: "terminal",
        problem:
          "Log in to the container registry, tag `devops-backend:v1`, and push it.",
        instruction:
          "Run `docker login`, `docker tag devops-backend:v1 shopsphere/devops-backend:v1`, and `docker push shopsphere/devops-backend:v1`.",
        commands: [
          "docker login",
          "docker tag devops-backend:v1 shopsphere/devops-backend:v1",
          "docker push shopsphere/devops-backend:v1",
        ],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Automate CI Using GitHub Actions",
        type: "editor",
        targetFile: ".github/workflows/prod-ci.yml",
        problem:
          "Create a GitHub Actions workflow on `push` to `main` that checks out code, sets up Node.js 22, runs `npm ci`, `npm test`, `npm run build`, and builds/tags the Docker image using `${{ github.sha }}`.",
        instruction:
          "Write `.github/workflows/prod-ci.yml` with `push` (`main`), `node-version: 22`, `npm ci`, `npm test`, `npm run build`, and Docker tag `${{ github.sha }}`.",
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Deploy the Application to Kubernetes",
        type: "editor",
        targetFile: "k8s/backend-deployment.yaml",
        problem:
          "Create a Kubernetes Deployment manifest named `backend` with `replicas: 2`, published image, and `containerPort: 5000`.",
        instruction:
          "Write `k8s/backend-deployment.yaml` defining Deployment `backend` with 2 replicas and port `5000`.",
      },
      {
        id: "task-7",
        order: 7,
        title: "Task 7 — Integrate GitOps Deployment",
        type: "terminal",
        problem:
          "Apply/sync the updated GitOps configuration through Argo CD so Kubernetes deploys `backend`.",
        instruction:
          "Deploy with `kubectl apply -f k8s/backend-deployment.yaml` and sync via `argocd app sync backend`.",
        commands: [
          "kubectl apply -f k8s/backend-deployment.yaml",
          "argocd app sync backend",
        ],
      },
      {
        id: "task-8",
        order: 8,
        title: "Task 8 — Troubleshoot the CI/CD Pipeline",
        type: "terminal",
        problem:
          "Inspect containers, images, Pods, Deployments, logs, and rollout status to verify healthy production deployment.",
        instruction:
          "Run `docker ps -a`, `docker images`, `kubectl get pods`, `kubectl get deployments`, `kubectl describe pod backend`, `kubectl logs backend`, and `kubectl rollout status deployment/backend`.",
        commands: [
          "docker ps -a",
          "docker images",
          "kubectl get pods",
          "kubectl get deployments",
          "kubectl describe pod backend",
          "kubectl logs backend",
          "kubectl rollout status deployment/backend",
        ],
      },
    ],
    completionCriteria: [
      "Designed the complete CI/CD architecture.",
      "Created a working Dockerfile.",
      "Built and ran the backend container.",
      "Published the Docker image to a container registry.",
      "Configured automated CI using GitHub Actions.",
      "Successfully deployed the backend to Kubernetes.",
      "Integrated GitOps using Argo CD.",
      "Verified automated deployment updates.",
      "Troubleshot and resolved deployment issues.",
    ],
  },
];

function getCicdAssignmentById(assignmentId) {
  return CICD_ASSIGNMENTS.find((a) => a.id === assignmentId) || null;
}

function sanitizeCicdAssignmentForLearner(assignment) {
  if (!assignment) return null;
  return {
    ...assignment,
    tasks: assignment.tasks.map((t) => {
      const { commands, correctOption, ...safeTask } = t;
      return safeTask;
    }),
  };
}

function createInitialCicdEnvState(assignmentId) {
  return {
    assignmentId,
    cwd: "shopsphere",
    dirs: ["shopsphere"],
    files: {},
    jenkinsJobs: [],
    git: { initialized: false, commits: 1, pushed: false },
    images: [],
    containers: [],
    deployments:
      assignmentId === "cicd-assignment-05"
        ? [{ name: "shopsphere-app", image: "shopsphere/app:v1", replicas: 3, revision: 1, history: ["shopsphere/app:v1"] }]
        : assignmentId === "cicd-assignment-06"
        ? [{ name: "web-app", image: "shopsphere/web-app:v1", replicas: 3, revision: 1, history: ["shopsphere/web-app:v1"] }]
        : [],
    namespaces: ["default", "kube-system"],
    argoApps: [],
    flags: {},
  };
}

module.exports = {
  CICD_ASSIGNMENTS,
  getCicdAssignmentById,
  sanitizeCicdAssignmentForLearner,
  createInitialCicdEnvState,
};
