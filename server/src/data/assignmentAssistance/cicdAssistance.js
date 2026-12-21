module.exports = {
  "cicd-assignment-01": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Manual builds and deployments slow teams down and introduce human error. What problem does CI/CD solve?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Continuous Integration focuses on automated build and test feedback, while Continuous Delivery prepares verified artifacts for release."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Order your pipeline stages so fast checks like linting and unit tests run before packaging and deployment."
    },
    "solution": {
      "title": "Complete Solution — Understand CI/CD Fundamentals",
      "overview": "Identify ShopSphere's manual bottlenecks, define the CI workflow and Continuous Delivery approval distinction, arrange all seven pipeline stages in execution order, and execute the automated Node.js install, test, and build workflow.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Examine the Existing Development Workflow",
          "commands": [],
          "content": "Selected Option (Option 1): \"Manually integrating code changes, installing dependencies, running tests, building applications, and preparing releases.\"",
          "explanation": "These manual activities are the exact bottlenecks causing slow releases and dev-to-prod inconsistencies at ShopSphere. The other options describe automated CI/CD practices (automated commit tests, Argo CD rolling updates, PR container scanning).",
          "expectedOutput": "Correct answer recorded."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Implement Continuous Integration",
          "commands": [],
          "content": "Selected Option (Option 2): \"Source code checkout → dependency installation → automated testing → build verification.\"",
          "explanation": "Continuous Integration fetches the latest commit, installs reproducible dependencies, runs automated tests to catch regressions early, and verifies the application builds cleanly before anything moves downstream.",
          "expectedOutput": "Correct answer recorded."
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Implement Continuous Delivery",
          "commands": [],
          "content": "Selected Option (Option 3): \"Continuous Delivery prepares tested artifacts for release and requires manual approval before production deployment, whereas Continuous Deployment deploys automatically.\"",
          "explanation": "Both practices rely on full automated testing and produce release-ready artifacts. The defining difference is the manual production approval gate present in Continuous Delivery and removed in Continuous Deployment.",
          "expectedOutput": "Correct answer recorded."
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Organize the CI/CD Pipeline Stages",
          "commands": [],
          "content": "Selected Option (Option 1): \"Source → Build → Test → Quality Checks → Package → Deploy → Monitor\"",
          "explanation": "Code is fetched (Source), compiled/prepared (Build), validated functionally (Test), audited for coverage/code smells/security (Quality Checks), bundled into a deployable artifact (Package), released (Deploy), and observed in production (Monitor).",
          "expectedOutput": "Correct answer recorded."
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Configure an Automated Build Workflow",
          "commands": [
            "npm install",
            "npm test",
            "npm run build"
          ],
          "explanation": "`npm install` installs project dependencies, `npm test` runs the unit test suite to verify code behavior, and `npm run build` compiles the production bundle into `dist/`. Running them in order mirrors a minimal CI build job.",
          "expectedOutput": "added 412 packages in 2.1s\nfound 0 vulnerabilities\nPASS tests/unit.test.js\nTests: 14 passed, 14 total\nvite build\n✓ built in 1.12s (dist/ ready)"
        }
      ],
      "verificationSteps": [
        "All four knowledge tasks (task-1 through task-4) are marked complete.",
        "Dependency installation reports 0 vulnerabilities.",
        "The unit test run shows all 14 tests passing.",
        "The build script completes and produces the `dist/` artifact directory."
      ],
      "troubleshooting": [
        "Wrong option selected on Task 1–4: Re-read whether the question asks about manual problems, CI ordering, the delivery approval gate, or the 7-stage lifecycle.",
        "Command rejected by the simulator: Run `npm install`, `npm test`, and `npm run build` one command at a time — command chaining with `&&` or `;` is disabled.",
        "Task 5 stays incomplete after running `npm test`: Make sure all three commands (`npm install`, `npm test`, and `npm run build`) have been executed in the session."
      ]
    }
  },
  "cicd-assignment-02": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Automation servers need to know how to build your project reproducibly. Where is a Jenkins pipeline defined?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "A declarative Jenkinsfile organizes work into agent, triggers, stages, and steps checked into source control."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Verify the Jenkins environment first, then configure build triggers and clear stage boundaries inside your Jenkinsfile."
    },
    "solution": {
      "title": "Complete Solution — Automate Builds Using Jenkins",
      "overview": "Verify Jenkins architecture and runtime prerequisites, create and configure triggers for the `shopsphere-backend-build` job, write a declarative `Jenkinsfile` with all four stages, and run the pipeline.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Explore Jenkins Architecture",
          "commands": [],
          "content": "Selected Option (Option 1): \"The Jenkins Controller coordinates build execution and delegates jobs to Agents; Jobs define tasks, Builds are individual runs, and Plugins extend integrations.\"",
          "explanation": "This accurately captures the separation of concerns in Jenkins: the Controller orchestrates and serves the UI, Agents execute workloads, Jobs define automation, Builds record executions, and Plugins extend SCM/cloud/build integrations.",
          "expectedOutput": "Correct answer recorded."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Verify the Jenkins Environment",
          "commands": [
            "java -version",
            "jenkins --version"
          ],
          "explanation": "`java -version` confirms a compatible JVM (OpenJDK 21 LTS) is available for Jenkins. `jenkins --version` verifies the Jenkins controller version and confirms agents are reachable.",
          "expectedOutput": "openjdk version \"21.0.4\" 2024-07-16 LTS\nJenkins LTS 2.462.2 (Controller: Online, Agents: 2 idle)"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Create a Jenkins Job",
          "commands": [
            "jenkins create-job shopsphere-backend-build --repo=https://github.com/shopsphere/backend.git --branch=main",
            "jenkins build shopsphere-backend-build"
          ],
          "explanation": "The first command registers `shopsphere-backend-build` bound to the `main` branch of the ShopSphere backend repository. The second command manually triggers Build #1 on an available agent.",
          "expectedOutput": "Created Jenkins job 'shopsphere-backend-build'\nBuilding shopsphere-backend-build #1 on agent-linux-01\nFinished: SUCCESS"
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Configure Build Triggers",
          "commands": [
            "jenkins configure-triggers shopsphere-backend-build --poll-scm --github-webhook"
          ],
          "explanation": "Enables both periodic Poll SCM checks (for environments where inbound webhooks are restricted) and GitHub webhook notifications (for immediate event-driven builds), alongside manual triggering.",
          "expectedOutput": "Configured triggers on 'shopsphere-backend-build': poll-scm, github-webhook"
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Create a Jenkinsfile",
          "commands": [],
          "content": "pipeline {\n  agent any\n\n  environment {\n    NODE_ENV = 'test'\n  }\n\n  stages {\n    stage('Checkout') {\n      steps {\n        git branch: 'main', url: 'https://github.com/shopsphere/backend.git'\n      }\n    }\n    stage('Install Dependencies') {\n      steps {\n        sh 'npm ci'\n      }\n    }\n    stage('Run Tests') {\n      steps {\n        sh 'npm test'\n      }\n    }\n    stage('Build Application') {\n      steps {\n        sh 'npm run build'\n      }\n    }\n  }\n\n  post {\n    always {\n      echo 'Archiving build artifacts and cleaning workspace.'\n    }\n    success {\n      echo 'ShopSphere backend pipeline succeeded.'\n    }\n    failure {\n      echo 'ShopSphere backend pipeline failed — notify team.'\n    }\n  }\n}",
          "explanation": "Includes every required declarative block (`pipeline`, `agent`, `environment`, `stages`, `stage`, `steps`, and `post`) and organizes the four ShopSphere stages in execution order.",
          "expectedOutput": "Jenkinsfile validated and saved."
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Configure a Declarative Pipeline",
          "commands": [
            "jenkins run-pipeline Jenkinsfile"
          ],
          "explanation": "Executes the saved declarative `Jenkinsfile`, running Checkout, Install Dependencies, Run Tests, Build Application, and the `post` actions sequentially.",
          "expectedOutput": "[Stage: Checkout] OK\n[Stage: Install Dependencies] OK\n[Stage: Run Tests] OK\n[Stage: Build Application] OK\n[Post: always] Archived artifacts. Pipeline: SUCCESS"
        }
      ],
      "verificationSteps": [
        "`java -version` and `jenkins --version` both succeed.",
        "Job `shopsphere-backend-build` exists, ran Build #1 to `SUCCESS`, and has `poll-scm` and `github-webhook` triggers configured.",
        "`Jenkinsfile` is saved with all required declarative blocks and 4 stages.",
        "`jenkins run-pipeline Jenkinsfile` prints `OK` for all stages and `Pipeline: SUCCESS`."
      ],
      "troubleshooting": [
        "`Error: Jenkins job 'shopsphere-backend-build' not found`: Run `jenkins create-job shopsphere-backend-build ...` before calling `jenkins build` or `jenkins configure-triggers`.",
        "`Jenkinsfile must include declarative blocks: ...`: Ensure your `Jenkinsfile` literally contains `pipeline`, `agent`, `stages`, `stage`, `steps`, `environment`, and `post`.",
        "`Error: Create a valid Jenkinsfile first before running the pipeline`: Save Task 5 in the editor before executing Task 6 in the terminal."
      ]
    }
  },
  "cicd-assignment-03": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "GitHub-hosted repositories can run automation natively on push or pull request events. Where do workflow files live?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "GitHub Actions workflows are YAML files under .github/workflows that define triggers, runner jobs, secrets, and artifacts."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Store sensitive tokens in repository secrets rather than YAML, and upload build outputs as artifacts for downstream inspection."
    },
    "solution": {
      "title": "Complete Solution — Automate Workflows Using GitHub Actions",
      "overview": "Create `.github/workflows/basic-ci.yml` and incrementally configure triggers, an Ubuntu runner job with checkout, Node.js 22 install/test/build steps, a GitHub Secret reference, and frontend build artifact upload.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Create a GitHub Actions Workflow",
          "commands": [
            "mkdir -p .github/workflows",
            "touch .github/workflows/basic-ci.yml"
          ],
          "explanation": "`mkdir -p` creates both `.github` and its nested `workflows` directory without failing if `.github` already exists. `touch` creates the empty YAML workflow file that GitHub Actions will recognize.",
          "expectedOutput": "Created directory '.github/workflows'\nCreated file '.github/workflows/basic-ci.yml'"
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Configure Workflow Triggers",
          "commands": [],
          "content": "name: ShopSphere Basic CI\n\non:\n  push:\n    branches:\n      - main\n  pull_request:\n  workflow_dispatch:",
          "explanation": "Triggers the workflow automatically on commits pushed to `main`, on any pull request event, and on-demand via the GitHub UI (`workflow_dispatch`).",
          "expectedOutput": "Workflow triggers validated."
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Configure a GitHub Actions Job",
          "commands": [],
          "content": "name: ShopSphere Basic CI\n\non:\n  push:\n    branches:\n      - main\n  pull_request:\n  workflow_dispatch:\n\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - name: Checkout source code\n        uses: actions/checkout@v4\n\n      - name: Print runner message\n        run: echo \"Running ShopSphere CI workflow on ubuntu-latest\"",
          "explanation": "Defines the `build` job on a fresh `ubuntu-latest` hosted runner, checks out repository code using `actions/checkout@v4`, and executes a shell step confirming runner execution.",
          "expectedOutput": "GitHub Actions job configuration validated."
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Configure a Node.js CI Pipeline",
          "commands": [],
          "content": "name: ShopSphere Basic CI\n\non:\n  push:\n    branches:\n      - main\n  pull_request:\n  workflow_dispatch:\n\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - name: Checkout source code\n        uses: actions/checkout@v4\n\n      - name: Setup Node.js 22\n        uses: actions/setup-node@v4\n        with:\n          node-version: 22\n\n      - name: Install dependencies\n        run: npm ci\n\n      - name: Run tests\n        run: npm test\n\n      - name: Build application\n        run: npm run build",
          "explanation": "Pins Node.js 22 via `actions/setup-node@v4`, installs exact locked dependencies with `npm ci` (preferred over `npm install` in CI), runs automated tests, and executes the production build.",
          "expectedOutput": "Node.js 22 CI steps validated."
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Configure GitHub Secrets",
          "commands": [],
          "content": "name: ShopSphere Basic CI\n\non:\n  push:\n    branches:\n      - main\n  pull_request:\n  workflow_dispatch:\n\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - name: Checkout source code\n        uses: actions/checkout@v4\n\n      - name: Setup Node.js 22\n        uses: actions/setup-node@v4\n        with:\n          node-version: 22\n\n      - name: Install dependencies\n        run: npm ci\n\n      - name: Run tests\n        run: npm test\n\n      - name: Build application\n        run: npm run build\n\n      - name: Verify deployment token access\n        env:\n          DEPLOYMENT_TOKEN: ${{ secrets.DEPLOYMENT_TOKEN }}\n        run: echo \"Deployment token configured securely\"",
          "explanation": "Passes the repository secret `DEPLOYMENT_TOKEN` via an environment variable using `${{ secrets.DEPLOYMENT_TOKEN }}`. GitHub masks secret values in logs and prevents committing plaintext credentials.",
          "expectedOutput": "GitHub Secret reference validated."
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Upload Build Artifacts",
          "commands": [],
          "content": "name: ShopSphere Basic CI\n\non:\n  push:\n    branches:\n      - main\n  pull_request:\n  workflow_dispatch:\n\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - name: Checkout source code\n        uses: actions/checkout@v4\n\n      - name: Setup Node.js 22\n        uses: actions/setup-node@v4\n        with:\n          node-version: 22\n\n      - name: Install dependencies\n        run: npm ci\n\n      - name: Run tests\n        run: npm test\n\n      - name: Build application\n        run: npm run build\n\n      - name: Verify deployment token access\n        env:\n          DEPLOYMENT_TOKEN: ${{ secrets.DEPLOYMENT_TOKEN }}\n        run: echo \"Deployment token configured securely\"\n\n      - name: Upload frontend build artifact\n        uses: actions/upload-artifact@v4\n        with:\n          name: frontend-build\n          path: dist/",
          "explanation": "Uses `actions/upload-artifact@v4` to persist the compiled `dist/` directory under the artifact name `frontend-build` so downstream jobs or reviewers can download it.",
          "expectedOutput": "Workflow artifact upload validated."
        }
      ],
      "verificationSteps": [
        "`.github/workflows` directory and `.github/workflows/basic-ci.yml` file exist.",
        "Triggers include `push` (`main`), `pull_request`, and `workflow_dispatch`.",
        "The job runs on `ubuntu-latest`, uses `actions/checkout@v4` and `actions/setup-node@v4` (`node-version: 22`), and runs `npm ci`, `npm test`, and `npm run build`.",
        "The workflow references `${{ secrets.DEPLOYMENT_TOKEN }}` with no hardcoded secrets.",
        "`actions/upload-artifact@v4` uploads `dist/` with `name: frontend-build`."
      ],
      "troubleshooting": [
        "Task 1 not marked complete: Ensure you ran `mkdir -p .github/workflows` (exact path without trailing slash) and `touch .github/workflows/basic-ci.yml`.",
        "Editor says `Check the current task requirements for .github/workflows/basic-ci.yml`: Make sure exact action versions (`actions/checkout@v4`, `actions/setup-node@v4`, `actions/upload-artifact@v4`), Node version `22`, `secrets.DEPLOYMENT_TOKEN`, `frontend-build`, and `dist` are included.",
        "YAML indentation errors in real GitHub Actions: Always use 2-space indentation and avoid tabs."
      ]
    }
  },
  "cicd-assignment-04": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "A green build means little if bugs or vulnerabilities slip into production. What checks belong in CI?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Combine unit, integration, and end-to-end tests with code coverage thresholds, static analysis, and dependency audits."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Configure quality gates to fail the pipeline when coverage drops or high-severity dependency vulnerabilities are detected."
    },
    "solution": {
      "title": "Complete Solution — Automated Testing and Code Quality",
      "overview": "Author Jest unit tests for order calculations, execute integration, Playwright E2E, and coverage runs, identify CI quality gate rules, run SonarQube static analysis, and audit/fix/gate npm dependencies.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Configure Unit Testing",
          "commands": [],
          "content": "function calculateOrderTotal(price, quantity, discount = 0) {\n  if (price < 0 || quantity <= 0) {\n    throw new Error(\"Invalid order input\");\n  }\n  const subtotal = price * quantity;\n  return subtotal - subtotal * discount;\n}\n\ndescribe(\"ShopSphere order calculation\", () => {\n  test(\"calculates total for product price and quantity\", () => {\n    expect(calculateOrderTotal(100, 3)).toBe(300);\n  });\n\n  test(\"applies percentage discount correctly\", () => {\n    expect(calculateOrderTotal(100, 2, 0.1)).toBe(180);\n  });\n\n  test(\"throws error on invalid price or quantity\", () => {\n    expect(() => calculateOrderTotal(-10, 2)).toThrow(\"Invalid order input\");\n    expect(() => calculateOrderTotal(50, 0)).toThrow(\"Invalid order input\");\n  });\n});",
          "explanation": "Uses Jest's `describe`, `test`, and `expect` to cover pricing, quantity updates, discounts, and invalid input guards.",
          "expectedOutput": "Jest unit tests validated and saved."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Configure Integration Testing",
          "commands": [
            "npm run test:integration"
          ],
          "explanation": "Runs ShopSphere's integration suite verifying order API request handling, service interactions, and error responses.",
          "expectedOutput": "PASS tests/integration/orderApi.test.js\nOrder API Integration: 6 passed, 6 total"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Configure End-to-End Testing",
          "commands": [
            "npx playwright test"
          ],
          "explanation": "Runs Playwright browser tests exercising the complete customer registration journey end to end.",
          "expectedOutput": "Running 3 tests using 1 worker\n  ✓ registration.spec.js: Customer registration journey (1.4s)\n3 passed"
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Analyze Code Coverage",
          "commands": [
            "npm test -- --coverage"
          ],
          "explanation": "Passes `--coverage` through `npm test` to Jest, producing statement, branch, function, and line coverage metrics.",
          "expectedOutput": "PASS tests/order.test.js\n----------|---------|----------|---------|---------|\nFile      | % Stmts | % Branch | % Funcs | % Lines |\n----------|---------|----------|---------|---------|\nAll files |   94.12 |    88.89 |   95.00 |   94.12 |\n----------|---------|----------|---------|---------|"
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Implement Quality Gates",
          "commands": [],
          "content": "Selected Option (Option 1): \"All required tests pass, minimum code coverage thresholds are satisfied, and no critical security issues are detected.\"",
          "explanation": "A CI quality gate turns testing, coverage, and security scans into automated pass/fail checkpoints so defective builds cannot advance toward deployment.",
          "expectedOutput": "Correct answer recorded."
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Integrate SonarQube",
          "commands": [
            "sonar-scanner"
          ],
          "explanation": "Runs SonarQube static code analysis to report bugs, security vulnerabilities, code smells, duplicated lines, and the overall quality gate verdict.",
          "expectedOutput": "INFO: Quality Gate status: PASSED\nINFO: Bugs: 0 | Vulnerabilities: 0 | Code Smells: 2 | Duplications: 0.4%"
        },
        {
          "taskId": "task-7",
          "title": "Task 7 — Configure Dependency Security Scanning",
          "commands": [
            "npm audit",
            "npm audit fix",
            "npm audit --audit-level=high"
          ],
          "explanation": "`npm audit` identifies known vulnerabilities, `npm audit fix` applies safe compatible patches, and `npm audit --audit-level=high` serves as the CI gate that fails only when high or critical vulnerabilities remain.",
          "expectedOutput": "2 moderate severity vulnerabilities found. Run `npm audit fix` to resolve.\nfixed 2 of 2 vulnerabilities in 412 scanned packages\nfound 0 high or critical vulnerabilities"
        }
      ],
      "verificationSteps": [
        "`tests/order.test.js` is saved and validated with `describe`, `test`, and `expect`.",
        "Integration tests (6/6), Playwright E2E tests (3/3), and Jest coverage report all succeed.",
        "Quality gate knowledge question is completed.",
        "SonarQube reports `Quality Gate status: PASSED` with 0 bugs and 0 vulnerabilities.",
        "All three `npm audit` commands have been executed ending with 0 high/critical vulnerabilities."
      ],
      "troubleshooting": [
        "Unit test validation fails: Verify `tests/order.test.js` includes all three Jest primitives: `describe`, `test`, and `expect`.",
        "Forgetting `--` in `npm test -- --coverage`: Without the argument separator, npm interprets `--coverage` as an npm flag instead of forwarding it to Jest.",
        "Task 7 remains incomplete: All three commands (`npm audit`, `npm audit fix`, and `npm audit --audit-level=high`) must be run individually."
      ]
    }
  },
  "cicd-assignment-05": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Replacing all running instances at once risks full downtime if a release breaks. How can deployments reduce blast radius?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Rolling, blue-green, and canary strategies control how traffic shifts between old and new application versions."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Keep a fast rollback path ready and choose canary or blue-green when you need instant traffic switchback."
    },
    "solution": {
      "title": "Complete Solution — Deployment Strategies and Release Management",
      "overview": "Establish environment promotion order, execute rolling, blue-green, and canary deployments in Kubernetes, roll back a bad release, and capture backward-compatible database release practices.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Configure Deployment Environments",
          "commands": [],
          "content": "Selected Option (Option 1): \"Development → Staging → Production\"",
          "explanation": "Changes are validated in Development, tested under production-like conditions in Staging, and only then promoted to Production to protect customer orders and revenue.",
          "expectedOutput": "Correct answer recorded."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Implement Rolling Deployment",
          "commands": [
            "kubectl set image deployment/shopsphere-app app=shopsphere/app:v2",
            "kubectl rollout status deployment/shopsphere-app"
          ],
          "explanation": "`kubectl set image` triggers a rolling update replacing the 3 replicas gradually with `shopsphere/app:v2`. `kubectl rollout status` blocks until the new ReplicaSet finishes rolling out cleanly.",
          "expectedOutput": "deployment.apps/shopsphere-app image updated\ndeployment \"shopsphere-app\" successfully rolled out"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Implement Blue-Green Deployment",
          "commands": [
            "kubectl patch service shopsphere-svc --target=green"
          ],
          "explanation": "Redirects `shopsphere-svc` traffic from the existing Blue environment to the newly verified Green environment instantly with zero downtime and fast rollback back to Blue if needed.",
          "expectedOutput": "service/shopsphere-svc patched (selector version=green)"
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Implement Canary Deployment",
          "commands": [
            "kubectl canary shopsphere-svc --v1=95 --v2=5"
          ],
          "explanation": "Exposes only 5% of real production traffic to `v2` while keeping 95% on `v1`, letting the team monitor error rates and latency before expanding the rollout.",
          "expectedOutput": "Canary weights applied: v1=95%, v2=5%"
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Configure Application Rollback",
          "commands": [
            "kubectl rollout history deployment/shopsphere-app",
            "kubectl rollout undo deployment/shopsphere-app"
          ],
          "explanation": "`rollout history` lists previous deployment revisions (v1 and v2), and `rollout undo` restores the prior working revision.",
          "expectedOutput": "REVISION  CHANGE-CAUSE\n1         shopsphere/app:v1\n2         shopsphere/app:v2\ndeployment.apps/shopsphere-app rolled back"
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Implement Release Management",
          "commands": [],
          "content": "Selected Option (Option 1): \"Database schema changes and external dependencies must remain backward-compatible so rolling back application code does not break the database.\"",
          "explanation": "Using expand-and-contract (backward-compatible) schema migrations ensures the previous application version continues operating normally if a deployment must be rolled back.",
          "expectedOutput": "Correct answer recorded."
        }
      ],
      "verificationSteps": [
        "Both knowledge tasks (environment promotion order and rollback-safe database migrations) are completed.",
        "`deployment/shopsphere-app` updated to `v2` and rollout status verified.",
        "`shopsphere-svc` patched to `green` and canary traffic split set to `v1=95%`, `v2=5%`.",
        "Rollout history inspected and `deployment/shopsphere-app` rolled back cleanly."
      ],
      "troubleshooting": [
        "Blue-green command rejected: Ensure the command targets `green` (the simulator checks for `patch` and `green` in the command string).",
        "Task 2 stays incomplete after `set image`: Remember to also run `kubectl rollout status deployment/shopsphere-app` to verify rollout completion.",
        "Task 5 stays incomplete after `rollout undo`: Make sure you inspect `kubectl rollout history deployment/shopsphere-app` as well."
      ]
    }
  },
  "cicd-assignment-06": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Manual kubectl apply commands can leave clusters out of sync with Git. What makes Git the single source of truth?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "In GitOps, an agent like Argo CD continuously compares cluster state against Kubernetes manifests in a Git repository."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Connect your manifest repo to Argo CD, watch how it detects configuration drift, and roll back by reverting in Git."
    },
    "solution": {
      "title": "Complete Solution — Implement GitOps Using Argo CD",
      "overview": "Initialize the `shopsphere-gitops` repository, author a 3-replica Deployment manifest, install Argo CD, connect and sync `web-app`, detect and reconcile manual drift, and perform a Git-based rollback.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Initialize a GitOps Repository",
          "commands": [
            "mkdir shopsphere-gitops",
            "cd shopsphere-gitops",
            "git init"
          ],
          "explanation": "Creates a dedicated GitOps repository directory separate from application code and initializes Git version tracking.",
          "expectedOutput": "Created directory 'shopsphere-gitops'\nInitialized empty Git repository in shopsphere-gitops/.git/"
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Create Kubernetes Deployment Manifests",
          "commands": [],
          "content": "apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: web-app\n  labels:\n    app: web-app\nspec:\n  replicas: 3\n  selector:\n    matchLabels:\n      app: web-app\n  template:\n    metadata:\n      labels:\n        app: web-app\n    spec:\n      containers:\n        - name: web-app\n          image: shopsphere/web-app:v1\n          ports:\n            - containerPort: 3000",
          "explanation": "Declares the desired state for `web-app`: 3 replicas, matching `selector` and template `labels`, container image `shopsphere/web-app:v1`, and `containerPort: 3000`.",
          "expectedOutput": "Deployment manifest validated and saved."
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Understand the GitOps Architecture",
          "commands": [],
          "content": "Selected Option (Option 1): \"The GitOps controller (Argo CD) continuously compares desired manifests in the Git repository against the live Kubernetes cluster state and reconciles differences.\"",
          "explanation": "Argo CD implements a pull-based reconciliation loop where Git is always the single source of truth and any live drift is flagged and reconciled.",
          "expectedOutput": "Correct answer recorded."
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Install and Explore Argo CD",
          "commands": [
            "kubectl create namespace argocd",
            "kubectl apply -n argocd -f argocd-install.yaml",
            "kubectl get pods -n argocd"
          ],
          "explanation": "Isolates Argo CD in its own namespace, installs its manifests, and verifies the API server (`argocd-server`), repository server (`argocd-repo-server`), and controller (`argocd-application-controller`) are Running.",
          "expectedOutput": "namespace/argocd created\nresources configured/created\nNAME                                  READY   STATUS    RESTARTS\nargocd-server-6b9d8f4c-x12            1/1     Running   0\nargocd-repo-server-7c4d2a-y34         1/1     Running   0\nargocd-application-controller-0       1/1     Running   0"
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Connect the GitOps Repository",
          "commands": [
            "argocd app create web-app --repo https://github.com/shopsphere/shopsphere-gitops.git --path manifests --dest-server https://kubernetes.default.svc --dest-namespace default"
          ],
          "explanation": "Registers the `web-app` Argo CD Application pointing to the `manifests` directory in the GitOps repository and targeting the local cluster's `default` namespace.",
          "expectedOutput": "application 'web-app' created"
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Synchronize the Application",
          "commands": [
            "argocd app sync web-app",
            "argocd app get web-app"
          ],
          "explanation": "Forces Argo CD to apply the desired Git manifests to Kubernetes and verifies that the application reaches `Synced` and `Healthy` status.",
          "expectedOutput": "Synchronizing web-app...\nSync Status: Synced\nHealth Status: Healthy\nName: web-app\nSync Status: Synced\nHealth Status: Healthy"
        },
        {
          "taskId": "task-7",
          "title": "Task 7 — Detect and Resolve Configuration Drift",
          "commands": [
            "kubectl scale deployment web-app --replicas=5",
            "argocd app get web-app",
            "argocd app sync web-app"
          ],
          "explanation": "Manually scaling to 5 replicas causes live state to diverge from Git (`replicas: 3`). `argocd app get` reveals `OutOfSync`, and `argocd app sync` restores the desired replica count of 3.",
          "expectedOutput": "deployment.apps/web-app scaled (replicas=5; Argo CD status: OutOfSync)\nName: web-app\nSync Status: OutOfSync (Live replicas=5, Desired=3)\nHealth Status: Healthy\nSynchronizing web-app...\nSync Status: Synced\nHealth Status: Healthy"
        },
        {
          "taskId": "task-8",
          "title": "Task 8 — Perform a GitOps Rollback",
          "commands": [
            "git revert HEAD",
            "git push",
            "argocd app sync web-app"
          ],
          "explanation": "`git revert HEAD` creates a new audit-friendly commit undoing the faulty change without rewriting history. Pushing and syncing reconciles the cluster cleanly to the prior manifest state.",
          "expectedOutput": "[main 8b4d12a] Revert \"Problematic deployment config\"\n 1 file changed, 1 insertion(+), 1 deletion(-)\nTo https://github.com/shopsphere/shopsphere-gitops.git\n   4c2a11f..8b4d12a  main -> main\nSynchronizing web-app...\nSync Status: Synced\nHealth Status: Healthy"
        }
      ],
      "verificationSteps": [
        "`shopsphere-gitops` directory is created and initialized with Git.",
        "`manifests/deployment.yaml` defines `kind: Deployment`, `replicas: 3`, matching selector/labels, container image, and `containerPort`.",
        "Argo CD components are Running in the `argocd` namespace.",
        "`web-app` is created, synced, drift-tested (scaled to 5, observed `OutOfSync`, reconciled back to 3), and rolled back through `git revert HEAD`, `git push`, and `argocd app sync web-app`."
      ],
      "troubleshooting": [
        "Order matters in Task 7: Run `kubectl scale ... --replicas=5` first, then `argocd app get web-app` (to record `inspectedDrift`), and finally `argocd app sync web-app` (to record `resolvedDrift`).",
        "Order matters in Task 8: Run `git revert HEAD` BEFORE `argocd app sync web-app` so the simulator registers `syncedRollback`.",
        "Manifest rejected: Verify `manifests/deployment.yaml` includes exact substrings `Deployment`, `replicas: 3`, and `containerPort`."
      ]
    }
  },
  "cicd-assignment-07": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "A production pipeline ties source control, container builds, registry publishing, and cluster delivery together. Where does each stage hand off?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Containerize and verify the app locally, push the image to a registry from CI, and let GitOps deploy the updated tag."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Trace failures stage by stage—from Docker build and registry auth to Kubernetes manifest sync—when troubleshooting the pipeline."
    },
    "solution": {
      "title": "Complete Solution — Build a Production CI/CD Pipeline",
      "overview": "Design the complete delivery architecture, containerize and publish `shopsphere/devops-backend:v1`, automate SHA-tagged CI in GitHub Actions, create and sync the 2-replica Kubernetes Deployment via Argo CD, and run full Docker and Kubernetes diagnostics.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Design the CI/CD Architecture",
          "commands": [],
          "content": "Selected Option (Option 1): \"GitHub repository → GitHub Actions / Jenkins → Automated testing → Docker image build → Container registry → GitOps repository → Argo CD → Kubernetes cluster\"",
          "explanation": "Connects source control, CI automation, container packaging/storage, declarative GitOps configuration, and Kubernetes reconciliation in the proper production sequence.",
          "expectedOutput": "Correct answer recorded."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Containerize the Backend Application",
          "commands": [],
          "content": "FROM node:22-alpine\n\nWORKDIR /app\n\nCOPY package*.json ./\nRUN npm ci\n\nCOPY . .\n\nEXPOSE 5000\n\nCMD [\"node\", \"server.js\"]",
          "explanation": "Uses lightweight `node:22-alpine`, installs locked dependencies cleanly with `npm ci` (leveraging Docker layer caching on `package*.json`), documents port `5000`, and starts the Node.js server.",
          "expectedOutput": "Production Dockerfile validated and saved."
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Run and Verify the Docker Container",
          "commands": [
            "docker build -t devops-backend:v1 .",
            "docker run -d --name backend -p 5000:5000 devops-backend:v1"
          ],
          "explanation": "Builds the local image tagged `devops-backend:v1` and runs it detached (`-d`) as container `backend` with port `5000` published to the host.",
          "expectedOutput": "Successfully built and tagged devops-backend:v1\nc84e19a7b2d1 (backend listening on port 5000)"
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Push the Docker Image to a Container Registry",
          "commands": [
            "docker login",
            "docker tag devops-backend:v1 shopsphere/devops-backend:v1",
            "docker push shopsphere/devops-backend:v1"
          ],
          "explanation": "Authenticates to the container registry, tags the local image with the target registry repository name (`shopsphere/devops-backend:v1`), and pushes it so Kubernetes nodes can pull it. Note: the simulator echoes shortened arg tokens in its mock output for `tag`/`push`.",
          "expectedOutput": "Login Succeeded (simulated registry session)\nTagged tag as devops-backend:v1\nPushed push to registry"
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Automate CI Using GitHub Actions",
          "commands": [],
          "content": "name: ShopSphere Production CI\n\non:\n  push:\n    branches:\n      - main\n\njobs:\n  build-and-package:\n    runs-on: ubuntu-latest\n    steps:\n      - name: Checkout source code\n        uses: actions/checkout@v4\n\n      - name: Setup Node.js 22\n        uses: actions/setup-node@v4\n        with:\n          node-version: 22\n\n      - name: Install dependencies\n        run: npm ci\n\n      - name: Run automated tests\n        run: npm test\n\n      - name: Build application\n        run: npm run build\n\n      - name: Build immutable Docker image\n        run: docker build -t shopsphere/devops-backend:${{ github.sha }} .",
          "explanation": "Runs on pushes to `main`, validates the app under Node.js 22 with `npm ci`, `npm test`, and `npm run build`, and builds a Docker image tagged with the exact commit SHA (`${{ github.sha }}`) for immutable traceability.",
          "expectedOutput": "Production CI workflow validated and saved."
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Deploy the Application to Kubernetes",
          "commands": [],
          "content": "apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: backend\n  labels:\n    app: backend\nspec:\n  replicas: 2\n  selector:\n    matchLabels:\n      app: backend\n  template:\n    metadata:\n      labels:\n        app: backend\n    spec:\n      containers:\n        - name: backend\n          image: shopsphere/devops-backend:v1\n          ports:\n            - containerPort: 5000",
          "explanation": "Defines the `backend` Kubernetes Deployment running 2 replicas of `shopsphere/devops-backend:v1` exposing container port `5000`.",
          "expectedOutput": "Backend Kubernetes manifest validated and saved."
        },
        {
          "taskId": "task-7",
          "title": "Task 7 — Integrate GitOps Deployment",
          "commands": [
            "kubectl apply -f k8s/backend-deployment.yaml",
            "argocd app sync backend"
          ],
          "explanation": "Applies the Kubernetes manifest and reconciles the `backend` Argo CD application so live cluster state is `Synced` and `Healthy`.",
          "expectedOutput": "resources configured/created\nSynchronizing backend...\nSync Status: Synced\nHealth Status: Healthy"
        },
        {
          "taskId": "task-8",
          "title": "Task 8 — Troubleshoot the CI/CD Pipeline",
          "commands": [
            "docker ps -a",
            "docker images",
            "kubectl get pods",
            "kubectl get deployments",
            "kubectl describe pod backend",
            "kubectl logs backend",
            "kubectl rollout status deployment/backend"
          ],
          "explanation": "Inspects the full stack: running/stopped Docker containers, locally cached images, Kubernetes Pod health, Deployment replica readiness, Pod events/configuration, backend application logs, and rollout completion status.",
          "expectedOutput": "CONTAINER ID   IMAGE               STATUS         PORTS                    NAMES\nc84e19a7b2d1   devops-backend:v1   Up 2 minutes   0.0.0.0:5000->5000/tcp   backend\nREPOSITORY                    TAG   IMAGE ID       SIZE\ndevops-backend                v1    a7b8c9d0e1f2   142MB\nNAME                       READY   STATUS    RESTARTS   AGE\nbackend-6d7f8b9c4-a101     1/1     Running   0          2m\nbackend-6d7f8b9c4-b202     1/1     Running   0          2m\nNAME      READY   UP-TO-DATE   AVAILABLE   AGE\nbackend   2/2     2            2           2m\nName: backend-6d7f8b9c4-a101\nStatus: Running\nPort: 5000/TCP\nShopSphere backend listening on port 5000\nMongoDB connected\ndeployment \"backend\" successfully rolled out"
        }
      ],
      "verificationSteps": [
        "All three editor files (`Dockerfile`, `.github/workflows/prod-ci.yml`, `k8s/backend-deployment.yaml`) are saved and validated.",
        "Backend container image is built, run locally on port `5000`, tagged, and pushed to the registry.",
        "Kubernetes Deployment `backend` is applied and synced via Argo CD (`Synced` / `Healthy`).",
        "All seven troubleshooting commands have been executed, confirming 2/2 ready replicas and healthy logs."
      ],
      "troubleshooting": [
        "`prod-ci.yml` validation fails: Ensure the YAML includes `push`, `22`, `npm ci`, `npm test`, `npm run build`, and `github.sha`.",
        "`Dockerfile` validation fails: Ensure `node:22-alpine`, `/app`, `npm ci`, and `5000` are all present.",
        "Task 8 remains incomplete: All seven commands (`docker ps -a`, `docker images`, `kubectl get pods`, `kubectl get deployments`, `kubectl describe pod backend`, `kubectl logs backend`, and `kubectl rollout status deployment/backend`) must be executed individually."
      ]
    }
  }
};
