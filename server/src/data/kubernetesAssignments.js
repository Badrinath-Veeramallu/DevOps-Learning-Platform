/**
 * DevOps Learning Platform — 7 Practical Kubernetes Assignments
 * Authoritative NovaCart content preserved verbatim (completion-based validation, no scoring).
 * Learner-facing task prompts describe the problem and goal without revealing answers.
 */

const KUBERNETES_ASSIGNMENTS = [
  {
    id: "kubernetes-assignment-01",
    number: "01",
    title: "Assignment 01 — Prepare Your Kubernetes Environment",
    shortTitle: "Prepare Your Kubernetes Environment",
    level: "Beginner",
    subtopicNumber: "01",
    subtopicId: "kubernetes-01",
    subtopicTitle: "Introduction to Kubernetes and Container Orchestration",
    scenario:
      "You have joined a software development company called NovaCart as a junior DevOps engineer.\n\nNovaCart is developing an e-commerce application that allows customers to browse products, place orders, and track deliveries.\n\nThe development team has already containerized the application using Docker. The company now plans to use Kubernetes to manage and deploy its application containers.\n\nBefore working on the deployment, your first responsibility is to prepare and verify the Kubernetes environment.",
    objective:
      "Prepare your Kubernetes environment so that you can communicate with and manage a Kubernetes cluster.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Verify Kubernetes CLI installation",
        type: "terminal",
        problem:
          "Your team lead asks you to confirm that the Kubernetes command-line tool is available before you begin managing the cluster.",
        instruction: "Check whether `kubectl` is installed and display its version.",
        hints: [
          "Use the Kubernetes CLI tool `kubectl`.",
          "Pass the `version` subcommand.",
          "Run `kubectl version` (or `kubectl version --client`).",
        ],
        commands: ["kubectl version"],
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Verify cluster information",
        type: "terminal",
        problem:
          "Before deploying NovaCart, you need to make sure that the Kubernetes cluster is accessible.",
        instruction: "Display the Kubernetes cluster information.",
        hints: [
          "Use `kubectl` to query cluster-level endpoints.",
          "The subcommand is `cluster-info`.",
          "Run `kubectl cluster-info`.",
        ],
        commands: ["kubectl cluster-info"],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Inspect cluster nodes",
        type: "terminal",
        problem:
          "The infrastructure team wants to confirm which machines are available to run NovaCart's application workloads.",
        instruction: "List all nodes in the Kubernetes cluster.",
        hints: [
          "Use `kubectl get` followed by the resource type.",
          "The resource type is `nodes` (or `no`).",
          "Run `kubectl get nodes`.",
        ],
        commands: ["kubectl get nodes"],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Verify the active context",
        type: "terminal",
        problem:
          "Your company manages multiple Kubernetes environments. You must ensure that your commands target the intended cluster.",
        instruction: "Display the currently active Kubernetes context.",
        hints: [
          "Use `kubectl config` subcommands.",
          "Pass `current-context`.",
          "Run `kubectl config current-context`.",
        ],
        commands: ["kubectl config current-context"],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Explore Kubernetes namespaces",
        type: "terminal",
        problem:
          "NovaCart wants to organize its application resources into separate environments.",
        instruction: "List all available Kubernetes namespaces.",
        hints: [
          "Use `kubectl get`.",
          "Resource type is `namespaces` (or `ns`).",
          "Run `kubectl get namespaces`.",
        ],
        commands: ["kubectl get namespaces"],
      },
    ],
    completionCriteria: [
      "Kubernetes CLI installation verified.",
      "Cluster information successfully displayed.",
      "Cluster nodes listed.",
      "Active Kubernetes context verified.",
      "Available namespaces successfully listed.",
    ],
  },
  {
    id: "kubernetes-assignment-02",
    number: "02",
    title: "Assignment 02 — Explore Kubernetes Architecture and Core Components",
    shortTitle: "Explore Kubernetes Architecture and Core Components",
    level: "Beginner",
    subtopicNumber: "02",
    subtopicId: "kubernetes-02",
    subtopicTitle: "Kubernetes Architecture and Core Components",
    scenario:
      "You have successfully prepared the Kubernetes environment for NovaCart.\n\nBefore deploying the e-commerce application, your team lead wants you to understand how Kubernetes manages applications across a cluster.\n\nYou are responsible for exploring the Control Plane, Worker Nodes, and the components that keep the cluster running.\n\nThe company also wants a separate namespace for its development environment.",
    objective:
      "Explore Kubernetes architecture and core components, inspect cluster resources, and organize NovaCart's development environment.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Inspect cluster nodes",
        type: "terminal",
        problem:
          "The infrastructure team wants an overview of the machines participating in the Kubernetes cluster.",
        instruction: "Display all cluster nodes and their current status.",
        hints: [
          "Use `kubectl get` on nodes.",
          "Run `kubectl get nodes`.",
          "You can also add `-o wide` for extra details.",
        ],
        commands: ["kubectl get nodes"],
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Examine a worker node",
        type: "terminal",
        problem:
          "Your team lead asks you to investigate the configuration and condition of a worker node.",
        instruction: "Display detailed information about a selected cluster node.",
        hints: [
          "Use `kubectl describe node <node-name>`.",
          "Check node names from `kubectl get nodes` (e.g., `worker-01`).",
          "Run `kubectl describe node worker-01`.",
        ],
        commands: ["kubectl describe node worker-01"],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Explore Control Plane components",
        type: "terminal",
        problem:
          "The team wants you to identify the system components responsible for managing the Kubernetes cluster.",
        instruction: "List the Pods running inside the `kube-system` namespace.",
        hints: [
          "Use `kubectl get pods` with a namespace flag.",
          "Pass `-n kube-system`.",
          "Run `kubectl get pods -n kube-system`.",
        ],
        commands: ["kubectl get pods -n kube-system"],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Inspect a Kubernetes component",
        type: "terminal",
        problem:
          "The infrastructure team wants you to investigate a Kubernetes system component in more detail.",
        instruction:
          "Display detailed information about a selected Kubernetes system Pod.",
        hints: [
          "Use `kubectl describe pod <pod-name> -n kube-system`.",
          "Pick a Pod listed in `kube-system` such as `kube-apiserver-control-plane` or `coredns-5dd5756b68-abc12`.",
          "Run `kubectl describe pod kube-apiserver-control-plane -n kube-system`.",
        ],
        commands: ["kubectl describe pod kube-apiserver-control-plane -n kube-system"],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Create a development namespace",
        type: "terminal",
        problem:
          "NovaCart wants to separate development resources from other Kubernetes workloads.",
        instruction: "Create a namespace named `development`.",
        hints: [
          "Use `kubectl create namespace <name>`.",
          "The namespace name is `development`.",
          "Run `kubectl create namespace development`.",
        ],
        commands: ["kubectl create namespace development"],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Organize application resources using labels",
        type: "terminal",
        problem:
          "The development team is preparing the backend component of NovaCart for deployment.",
        instruction:
          "Create a Pod named `novacart-backend` in the `development` namespace with the label `app=backend`. Retrieve the Pod using a label selector.",
        hints: [
          "Create the Pod with `kubectl run novacart-backend --image=nginx -n development --labels=app=backend` (or `-l app=backend`).",
          "Then query it using `-l app=backend` in namespace `development`.",
          "Run `kubectl get pods -n development -l app=backend`.",
        ],
        commands: [
          "kubectl run novacart-backend --image=nginx -n development --labels=app=backend",
          "kubectl get pods -n development -l app=backend",
        ],
      },
    ],
    completionCriteria: [
      "Cluster nodes and their status inspected.",
      "Worker node details displayed.",
      "Control Plane-related Pods listed.",
      "Kubernetes system component inspected.",
      "Development namespace created.",
      "Backend Pod created and retrieved using labels.",
    ],
  },
  {
    id: "kubernetes-assignment-03",
    number: "03",
    title: "Assignment 03 — Deploy and Manage NovaCart Applications",
    shortTitle: "Deploy and Manage NovaCart Applications",
    level: "Intermediate",
    subtopicNumber: "03",
    subtopicId: "kubernetes-03",
    subtopicTitle: "Pods, ReplicaSets and Deployments",
    scenario:
      "NovaCart has completed the first version of its e-commerce application.\n\nThe development team wants to deploy the application on Kubernetes so that it can handle increasing customer traffic.\n\nYour team lead assigns you the responsibility of creating application workloads, maintaining multiple instances, and managing application updates.\n\nThe application must remain available even when individual Pods fail or new versions are introduced.",
    objective:
      "Deploy and manage NovaCart's application using Pods, ReplicaSets, and Deployments. Practice scaling, rolling updates, and rollbacks.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Create an application Pod",
        type: "terminal",
        problem:
          "The development team wants to run the first instance of its web application inside Kubernetes.",
        instruction:
          "Create a Pod named `novacart-web` using the Nginx container image.",
        hints: [
          "Use `kubectl run` to create a Pod.",
          "Specify `--image=nginx`.",
          "Run `kubectl run novacart-web --image=nginx`.",
        ],
        commands: ["kubectl run novacart-web --image=nginx"],
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Inspect the application Pod",
        type: "terminal",
        problem:
          "Before proceeding, verify that the web application workload has been created successfully.",
        instruction:
          "Inspect the status and detailed information of the `novacart-web` Pod.",
        hints: [
          "Use `kubectl describe pod <name>`.",
          "Target `novacart-web`.",
          "Run `kubectl describe pod novacart-web`.",
        ],
        commands: ["kubectl describe pod novacart-web"],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Create an application Deployment",
        type: "terminal",
        problem:
          "Your team lead wants Kubernetes to manage application instances instead of relying on manually created Pods.",
        instruction:
          "Create a Deployment named `novacart-deployment` using the Nginx image.",
        hints: [
          "Use `kubectl create deployment <name> --image=<image>`.",
          "Name is `novacart-deployment`, image is `nginx`.",
          "Run `kubectl create deployment novacart-deployment --image=nginx`.",
        ],
        commands: ["kubectl create deployment novacart-deployment --image=nginx"],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Scale the application",
        type: "terminal",
        problem:
          "NovaCart is preparing for increased customer traffic during an upcoming sale.",
        instruction: "Scale `novacart-deployment` to 3 replicas.",
        hints: [
          "Use `kubectl scale deployment <name> --replicas=<count>`.",
          "Set `--replicas=3`.",
          "Run `kubectl scale deployment novacart-deployment --replicas=3`.",
        ],
        commands: ["kubectl scale deployment novacart-deployment --replicas=3"],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Verify application availability",
        type: "terminal",
        problem:
          "The operations team wants to confirm that Kubernetes has created all the required application instances.",
        instruction: "Verify that all 3 Deployment replicas are available.",
        hints: [
          "List deployments or pods using `kubectl get`.",
          "Check `READY 3/3` in `kubectl get deployments` or `kubectl get pods`.",
          "Run `kubectl get deployments`.",
        ],
        commands: ["kubectl get deployments"],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Perform an application update",
        type: "terminal",
        problem:
          "The development team has released a newer version of the web application.",
        instruction:
          "Update the Deployment to use a newer Nginx image version and inspect the rollout status.",
        hints: [
          "Use `kubectl set image deployment/novacart-deployment nginx=nginx:1.25`.",
          "Then verify with `kubectl rollout status deployment/novacart-deployment`.",
          "Run both commands sequentially.",
        ],
        commands: [
          "kubectl set image deployment/novacart-deployment nginx=nginx:1.25",
          "kubectl rollout status deployment/novacart-deployment",
        ],
      },
      {
        id: "task-7",
        order: 7,
        title: "Task 7 — Roll back the application",
        type: "terminal",
        problem:
          "After the update, the testing team discovers an issue affecting the new release.",
        instruction:
          "Roll back the Deployment to its previous revision and verify its status.",
        hints: [
          "Use `kubectl rollout undo deployment/novacart-deployment`.",
          "Then verify with `kubectl rollout status deployment/novacart-deployment` (or `kubectl rollout history deployment/novacart-deployment`).",
          "Run both commands sequentially.",
        ],
        commands: [
          "kubectl rollout undo deployment/novacart-deployment",
          "kubectl rollout status deployment/novacart-deployment",
        ],
      },
    ],
    completionCriteria: [
      "Application Pod created.",
      "Pod status and details inspected.",
      "Deployment created successfully.",
      "Application scaled to 3 replicas.",
      "Replica availability verified.",
      "Rolling update completed.",
      "Previous Deployment revision restored successfully.",
    ],
  },
  {
    id: "kubernetes-assignment-04",
    number: "04",
    title: "Assignment 04 — Configure NovaCart Services and Networking",
    shortTitle: "Configure NovaCart Services and Networking",
    level: "Intermediate",
    subtopicNumber: "04",
    subtopicId: "kubernetes-04",
    subtopicTitle: "Kubernetes Services and Networking",
    scenario:
      "NovaCart's web application is now running on Kubernetes.\n\nHowever, the development team faces a networking challenge. Application Pods can be recreated, which means their IP addresses may change.\n\nOther application components need a reliable way to communicate with the web application. The testing team also needs a way to access the application from outside the cluster.\n\nYour responsibility is to configure networking and make the application accessible through Kubernetes Services.",
    objective:
      "Configure Kubernetes Services and explore DNS, service discovery, Ingress, and basic networking troubleshooting.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Inspect application labels",
        type: "terminal",
        problem:
          "The infrastructure team wants to identify which Pods belong to NovaCart's web application.",
        instruction: "Display the labels assigned to the application Pods.",
        hints: [
          "Use `kubectl get pods` with a flag to show labels.",
          "Pass `--show-labels`.",
          "Run `kubectl get pods --show-labels`.",
        ],
        commands: ["kubectl get pods --show-labels"],
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Create an internal application Service",
        type: "terminal",
        problem:
          "The backend application needs a stable internal endpoint to communicate with the web application.",
        instruction:
          "Create a ClusterIP Service named `novacart-service` that selects the appropriate application Pods.",
        hints: [
          "Use `kubectl expose deployment novacart-deployment --name=novacart-service --port=80 --type=ClusterIP` (or expose Pod `novacart-web`).",
          "ClusterIP is the default Service type.",
          "Run `kubectl expose deployment novacart-deployment --name=novacart-service --port=80 --type=ClusterIP`.",
        ],
        commands: [
          "kubectl expose deployment novacart-deployment --name=novacart-service --port=80 --type=ClusterIP",
        ],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Verify Service endpoints",
        type: "terminal",
        problem:
          "Your team lead wants to confirm that the Service is connected to the correct application instances.",
        instruction: "Inspect the Service and verify its endpoints.",
        hints: [
          "Use `kubectl get endpoints` or `kubectl describe service novacart-service`.",
          "Both commands show the backing Pod IPs.",
          "Run `kubectl get endpoints novacart-service`.",
        ],
        commands: ["kubectl get endpoints novacart-service"],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Expose the application externally",
        type: "terminal",
        problem:
          "The testing team needs to access NovaCart's web application through a NodePort Service.",
        instruction: "Create a NodePort Service named `novacart-frontend`.",
        hints: [
          "Use `kubectl expose deployment novacart-deployment --name=novacart-frontend --port=80 --type=NodePort`.",
          "Verify `--type=NodePort` is specified.",
          "Run `kubectl expose deployment novacart-deployment --name=novacart-frontend --port=80 --type=NodePort`.",
        ],
        commands: [
          "kubectl expose deployment novacart-deployment --name=novacart-frontend --port=80 --type=NodePort",
        ],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Explore Kubernetes DNS",
        type: "terminal",
        problem:
          "The development team wants application components to communicate using Service names instead of manually tracking changing IP addresses.",
        instruction:
          "Inspect the Kubernetes DNS-related resources and configuration.",
        hints: [
          "CoreDNS runs in `kube-system` with a `kube-dns` Service.",
          "Check `kubectl get svc -n kube-system` or `kubectl get pods -n kube-system -l k8s-app=kube-dns`.",
          "Run `kubectl get svc -n kube-system`.",
        ],
        commands: ["kubectl get svc -n kube-system"],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Inspect Ingress resources",
        type: "terminal",
        problem:
          "NovaCart plans to route external HTTP traffic to its application through an Ingress resource.",
        instruction: "List the available Ingress resources in the cluster.",
        hints: [
          "Use `kubectl get ingress` (or `ing`).",
          "Include `-A` or default namespace.",
          "Run `kubectl get ingress`.",
        ],
        commands: ["kubectl get ingress"],
      },
      {
        id: "task-7",
        order: 7,
        title: "Task 7 — Troubleshoot application connectivity",
        type: "terminal",
        problem:
          "The testing team reports that the NovaCart Service is not routing traffic to the expected application Pods.",
        instruction:
          "Inspect the Service selectors and endpoints to investigate the connectivity issue.",
        hints: [
          "Use `kubectl describe service novacart-service` to inspect Selector and Endpoints.",
          "You can also check `kubectl get svc -o wide`.",
          "Run `kubectl describe service novacart-service`.",
        ],
        commands: ["kubectl describe service novacart-service"],
      },
    ],
    completionCriteria: [
      "Application Pod labels inspected.",
      "ClusterIP Service created.",
      "Service endpoints verified.",
      "NodePort Service created.",
      "DNS configuration inspected.",
      "Ingress resources inspected.",
      "Service connectivity investigated.",
    ],
  },
  {
    id: "kubernetes-assignment-05",
    number: "05",
    title: "Assignment 05 — Configure NovaCart Application Settings and Storage",
    shortTitle: "Configure NovaCart Application Settings and Storage",
    level: "Intermediate",
    subtopicNumber: "05",
    subtopicId: "kubernetes-05",
    subtopicTitle: "ConfigMaps, Secrets and Persistent Storage",
    scenario:
      "NovaCart's application is now running and accessible through Kubernetes Services.\n\nThe development team is preparing the application for different environments, including development and production.\n\nThey need to manage application settings separately from container images, securely store database credentials, and ensure important application data is preserved even when Pods are recreated.\n\nYour responsibility is to configure application settings and persistent storage.",
    objective:
      "Configure ConfigMaps, Secrets, Persistent Volume Claims, and storage mounts for the NovaCart application.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Create application configuration",
        type: "terminal",
        problem:
          "The development team wants to store application settings separately from the application container.",
        instruction:
          "Create a ConfigMap named `novacart-config` containing application configuration values.",
        hints: [
          "Use `kubectl create configmap novacart-config --from-literal=APP_ENV=production`.",
          "Include at least one `--from-literal=KEY=VALUE` pair.",
          "Run `kubectl create configmap novacart-config --from-literal=APP_ENV=production --from-literal=LOG_LEVEL=info`.",
        ],
        commands: [
          "kubectl create configmap novacart-config --from-literal=APP_ENV=production --from-literal=LOG_LEVEL=info",
        ],
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Verify application configuration",
        type: "terminal",
        problem:
          "Before using the configuration, confirm that Kubernetes has stored the required values.",
        instruction:
          "Inspect `novacart-config` and display its configuration data.",
        hints: [
          "Use `kubectl describe configmap novacart-config` or `kubectl get configmap novacart-config -o yaml`.",
          "Target `novacart-config`.",
          "Run `kubectl describe configmap novacart-config`.",
        ],
        commands: ["kubectl describe configmap novacart-config"],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Store application credentials",
        type: "terminal",
        problem:
          "NovaCart needs database credentials for its application. These values should be stored separately from ordinary configuration settings.",
        instruction:
          "Create a Secret named `novacart-secret` containing application credentials.",
        hints: [
          "Use `kubectl create secret generic novacart-secret --from-literal=...`.",
          "Provide credentials such as `DB_USER=admin` and `DB_PASS=secret123`.",
          "Run `kubectl create secret generic novacart-secret --from-literal=DB_USER=admin --from-literal=DB_PASS=secret123`.",
        ],
        commands: [
          "kubectl create secret generic novacart-secret --from-literal=DB_USER=admin --from-literal=DB_PASS=secret123",
        ],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Inspect application Secret",
        type: "terminal",
        problem:
          "Your team lead wants to verify that the application Secret has been created correctly.",
        instruction: "Inspect the metadata of `novacart-secret`.",
        hints: [
          "Use `kubectl describe secret novacart-secret`.",
          "Notice that `describe secret` shows keys and byte sizes without exposing raw Secret values.",
          "Run `kubectl describe secret novacart-secret`.",
        ],
        commands: ["kubectl describe secret novacart-secret"],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Request persistent storage",
        type: "terminal",
        problem:
          "NovaCart needs storage that remains available independently of an individual Pod's lifecycle.",
        instruction:
          "Create a Persistent Volume Claim named `novacart-storage`.",
        hints: [
          "You can create a PVC using `kubectl create pvc novacart-storage --size=1Gi` or `kubectl apply` with PVC YAML/flags.",
          "Provide a valid storage request like `1Gi`.",
          "Run `kubectl create pvc novacart-storage --size=1Gi`.",
        ],
        commands: ["kubectl create pvc novacart-storage --size=1Gi"],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Verify storage availability",
        type: "terminal",
        problem:
          "The infrastructure team wants to confirm that Kubernetes has processed the storage request.",
        instruction: "Inspect the status of `novacart-storage`.",
        hints: [
          "Use `kubectl get pvc` or `kubectl describe pvc novacart-storage`.",
          "Confirm the PVC status is `Bound`.",
          "Run `kubectl describe pvc novacart-storage`.",
        ],
        commands: ["kubectl describe pvc novacart-storage"],
      },
      {
        id: "task-7",
        order: 7,
        title: "Task 7 — Mount storage into the application",
        type: "terminal",
        problem:
          "The application needs access to persistent storage for its data.",
        instruction:
          "Create a Pod that mounts `novacart-storage` at `/data` and verify the storage mount.",
        hints: [
          "Use `kubectl run novacart-app --image=nginx --mount-pvc=novacart-storage:/data`.",
          "Then verify the mount with `kubectl describe pod novacart-app`.",
          "Run both commands sequentially.",
        ],
        commands: [
          "kubectl run novacart-app --image=nginx --mount-pvc=novacart-storage:/data",
          "kubectl describe pod novacart-app",
        ],
      },
    ],
    completionCriteria: [
      "Application ConfigMap created.",
      "Configuration data verified.",
      "Application Secret created.",
      "Secret metadata inspected.",
      "Persistent Volume Claim created.",
      "Storage claim status verified.",
      "Persistent storage mounted into a Pod.",
    ],
  },
  {
    id: "kubernetes-assignment-06",
    number: "06",
    title: "Assignment 06 — Improve NovaCart Reliability and Security",
    shortTitle: "Improve NovaCart Reliability and Security",
    level: "Advanced",
    subtopicNumber: "06",
    subtopicId: "kubernetes-06",
    subtopicTitle: "Health Checks, Resource Management and Kubernetes Security",
    scenario:
      "NovaCart is preparing to move its e-commerce application into production.\n\nDuring testing, the operations team notices that some application Pods restart unexpectedly. The application also consumes more CPU and memory than expected.\n\nAt the same time, the security team wants to ensure that application components have only the permissions they actually require.\n\nYour team lead assigns you the responsibility of improving application reliability, managing resource consumption, and configuring access control.",
    objective:
      "Configure Kubernetes health checks, resource requests and limits, ServiceAccounts, Roles, and RoleBindings.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Inspect application health",
        type: "terminal",
        problem:
          "The operations team reports that some NovaCart application instances may not be healthy.",
        instruction:
          "Inspect application Pod statuses and identify their current health conditions.",
        hints: [
          "Use `kubectl get pods` or `kubectl describe pod <name>`.",
          "Look at pod STATUS, RESTARTS, and Conditions.",
          "Run `kubectl get pods` and `kubectl describe pod novacart-deployment` (or the pod name).",
        ],
        commands: ["kubectl get pods"],
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Configure readiness checks",
        type: "terminal",
        problem:
          "NovaCart should receive traffic only when its application instances are ready to handle requests.",
        instruction:
          "Configure a readiness probe for the application Deployment.",
        hints: [
          "Use `kubectl set probe deployment/novacart-deployment --readiness --get-url=http://:80/healthz`.",
          "Target Deployment `novacart-deployment`.",
          "Run `kubectl set probe deployment/novacart-deployment --readiness --get-url=http://:80/healthz`.",
        ],
        commands: [
          "kubectl set probe deployment/novacart-deployment --readiness --get-url=http://:80/healthz",
        ],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Configure liveness checks",
        type: "terminal",
        problem:
          "The operations team wants Kubernetes to detect application instances that are no longer functioning correctly.",
        instruction:
          "Configure a liveness probe for the application Deployment.",
        hints: [
          "Use `kubectl set probe deployment/novacart-deployment --liveness --get-url=http://:80/healthz`.",
          "Target Deployment `novacart-deployment`.",
          "Run `kubectl set probe deployment/novacart-deployment --liveness --get-url=http://:80/healthz`.",
        ],
        commands: [
          "kubectl set probe deployment/novacart-deployment --liveness --get-url=http://:80/healthz",
        ],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Configure resource requests",
        type: "terminal",
        problem:
          "The infrastructure team wants Kubernetes to reserve sufficient resources for the application.",
        instruction:
          "Configure CPU and memory requests for the application Deployment.",
        hints: [
          "Use `kubectl set resources deployment/novacart-deployment --requests=cpu=100m,memory=128Mi`.",
          "Include both `cpu` and `memory` under `--requests`.",
          "Run `kubectl set resources deployment/novacart-deployment --requests=cpu=100m,memory=128Mi`.",
        ],
        commands: [
          "kubectl set resources deployment/novacart-deployment --requests=cpu=100m,memory=128Mi",
        ],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Set resource limits",
        type: "terminal",
        problem:
          "NovaCart wants to prevent application containers from consuming excessive cluster resources.",
        instruction:
          "Configure CPU and memory limits for the application Deployment.",
        hints: [
          "Use `kubectl set resources deployment/novacart-deployment --limits=cpu=500m,memory=256Mi`.",
          "Include both `cpu` and `memory` under `--limits`.",
          "Run `kubectl set resources deployment/novacart-deployment --limits=cpu=500m,memory=256Mi`.",
        ],
        commands: [
          "kubectl set resources deployment/novacart-deployment --limits=cpu=500m,memory=256Mi",
        ],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Create an application ServiceAccount",
        type: "terminal",
        problem:
          "The security team wants the application to use a dedicated identity when communicating with the Kubernetes API.",
        instruction:
          "Create a ServiceAccount named `novacart-service-account`.",
        hints: [
          "Use `kubectl create serviceaccount <name>`.",
          "Name is `novacart-service-account`.",
          "Run `kubectl create serviceaccount novacart-service-account`.",
        ],
        commands: ["kubectl create serviceaccount novacart-service-account"],
      },
      {
        id: "task-7",
        order: 7,
        title: "Task 7 — Create a restricted Role",
        type: "terminal",
        problem:
          "NovaCart's application requires permission to read Pod information within its namespace.",
        instruction:
          "Create a Role that allows reading Pods in the appropriate namespace.",
        hints: [
          "Use `kubectl create role pod-reader --verb=get,list,watch --resource=pods`.",
          "Ensure `--resource=pods` and read verbs (`get` / `list`) are set.",
          "Run `kubectl create role pod-reader --verb=get,list,watch --resource=pods`.",
        ],
        commands: [
          "kubectl create role pod-reader --verb=get,list,watch --resource=pods",
        ],
      },
      {
        id: "task-8",
        order: 8,
        title: "Task 8 — Bind permissions to the application",
        type: "terminal",
        problem:
          "The security team wants the dedicated ServiceAccount to receive only the permissions defined in the Role.",
        instruction:
          "Create a RoleBinding connecting the Role to `novacart-service-account`.",
        hints: [
          "Use `kubectl create rolebinding <name> --role=pod-reader --serviceaccount=default:novacart-service-account`.",
          "Bind your Role to `novacart-service-account`.",
          "Run `kubectl create rolebinding novacart-pod-reader --role=pod-reader --serviceaccount=default:novacart-service-account`.",
        ],
        commands: [
          "kubectl create rolebinding novacart-pod-reader --role=pod-reader --serviceaccount=default:novacart-service-account",
        ],
      },
    ],
    completionCriteria: [
      "Application health inspected.",
      "Readiness probe configured.",
      "Liveness probe configured.",
      "CPU and memory requests configured.",
      "CPU and memory limits configured.",
      "Dedicated ServiceAccount created.",
      "Restricted Role created.",
      "RoleBinding configured successfully.",
    ],
  },
  {
    id: "kubernetes-assignment-07",
    number: "07",
    title: "Assignment 07 — Prepare NovaCart for Production Deployment",
    shortTitle: "Prepare NovaCart for Production Deployment",
    level: "Advanced",
    subtopicNumber: "07",
    subtopicId: "kubernetes-07",
    subtopicTitle: "Helm, Monitoring, Autoscaling and Real-World Kubernetes Deployment",
    scenario:
      "NovaCart's application has successfully passed development and testing.\n\nThe company is now preparing for a major production launch. Customer traffic is expected to increase, and the infrastructure team needs a reliable way to manage application releases, monitor resource consumption, and scale workloads automatically.\n\nYour team lead asks you to use Helm, monitoring, autoscaling, and deployment strategies to prepare the application for production.\n\nYou are now responsible for managing the final deployment process.",
    objective:
      "Use Helm, monitoring, autoscaling, and deployment strategies to prepare NovaCart for production.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Verify Helm installation",
        type: "terminal",
        problem:
          "NovaCart has decided to use Helm to simplify Kubernetes application management.",
        instruction: "Check whether Helm is installed and display its version.",
        hints: [
          "Use the `helm` CLI tool.",
          "Pass `version`.",
          "Run `helm version`.",
        ],
        commands: ["helm version"],
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Add a Helm chart repository",
        type: "terminal",
        problem:
          "The infrastructure team needs access to application charts from a Helm repository.",
        instruction: "Add the required Helm chart repository.",
        hints: [
          "Use `helm repo add <name> <url>`.",
          "For example, `helm repo add bitnami https://charts.bitnami.com/bitnami`.",
          "Run `helm repo add bitnami https://charts.bitnami.com/bitnami`.",
        ],
        commands: ["helm repo add bitnami https://charts.bitnami.com/bitnami"],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Search for an application chart",
        type: "terminal",
        problem:
          "Before installing the application, your team lead wants you to identify an available chart.",
        instruction:
          "Search the configured Helm repository for an application chart.",
        hints: [
          "Use `helm search repo <keyword>`.",
          "Search for `nginx` or `novacart`.",
          "Run `helm search repo nginx`.",
        ],
        commands: ["helm search repo nginx"],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Install the application using Helm",
        type: "terminal",
        problem: "The team has selected a suitable chart for deployment.",
        instruction:
          "Install the application using Helm with the release name `novacart-release`.",
        hints: [
          "Use `helm install <release-name> <chart>`.",
          "Release name must be `novacart-release`.",
          "Run `helm install novacart-release bitnami/nginx`.",
        ],
        commands: ["helm install novacart-release bitnami/nginx"],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Inspect the Helm release",
        type: "terminal",
        problem:
          "The operations team wants to confirm that the application release has been installed correctly.",
        instruction: "Display the installed Helm release and its status.",
        hints: [
          "Use `helm list` or `helm status novacart-release`.",
          "Inspect `novacart-release`.",
          "Run `helm status novacart-release`.",
        ],
        commands: ["helm status novacart-release"],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Inspect application resource usage",
        type: "terminal",
        problem:
          "The infrastructure team wants to understand how much CPU and memory the application is consuming.",
        instruction:
          "Inspect the available application resource usage information.",
        hints: [
          "Use `kubectl top pods` (or `kubectl top nodes`).",
          "Run `kubectl top pods`.",
          "Metrics show CPU and MEMORY usage per Pod.",
        ],
        commands: ["kubectl top pods"],
      },
      {
        id: "task-7",
        order: 7,
        title: "Task 7 — Configure application autoscaling",
        type: "terminal",
        problem:
          "NovaCart expects increased customer traffic during its production launch.",
        instruction:
          "Configure a Horizontal Pod Autoscaler for the application Deployment.",
        hints: [
          "Use `kubectl autoscale deployment novacart-deployment --cpu-percent=70 --min=2 --max=6`.",
          "Target Deployment `novacart-deployment`.",
          "Run `kubectl autoscale deployment novacart-deployment --cpu-percent=70 --min=2 --max=6`.",
        ],
        commands: [
          "kubectl autoscale deployment novacart-deployment --cpu-percent=70 --min=2 --max=6",
        ],
      },
      {
        id: "task-8",
        order: 8,
        title: "Task 8 — Verify autoscaling configuration",
        type: "terminal",
        problem:
          "The operations team wants to confirm that Kubernetes is monitoring the application scaling configuration.",
        instruction:
          "Inspect the Horizontal Pod Autoscaler and its current status.",
        hints: [
          "Use `kubectl get hpa` or `kubectl describe hpa novacart-deployment`.",
          "Both display targets, min/max pods, and current replicas.",
          "Run `kubectl get hpa`.",
        ],
        commands: ["kubectl get hpa"],
      },
      {
        id: "task-9",
        order: 9,
        title: "Task 9 — Perform a rolling deployment",
        type: "terminal",
        problem:
          "The development team has prepared another application release.",
        instruction:
          "Perform a rolling update and verify that the application Deployment is healthy after the update.",
        hints: [
          "Update the Deployment image with `kubectl set image deployment/novacart-deployment nginx=nginx:1.26`.",
          "Then verify rollout health with `kubectl rollout status deployment/novacart-deployment`.",
          "Run both commands sequentially.",
        ],
        commands: [
          "kubectl set image deployment/novacart-deployment nginx=nginx:1.26",
          "kubectl rollout status deployment/novacart-deployment",
        ],
      },
    ],
    completionCriteria: [
      "Helm installation verified.",
      "Helm chart repository added.",
      "Application chart located.",
      "Helm release installed.",
      "Release status inspected.",
      "Application resource usage inspected.",
      "Horizontal Pod Autoscaler configured.",
      "Autoscaler status verified.",
      "Rolling deployment completed.",
      "Application health verified.",
    ],
  },
];

function getKubernetesAssignmentById(assignmentId) {
  return KUBERNETES_ASSIGNMENTS.find((a) => a.id === assignmentId) || null;
}

function sanitizeKubernetesAssignmentForLearner(assignment) {
  if (!assignment) return null;
  return {
    ...assignment,
    tasks: assignment.tasks.map((t) => {
      const { commands, ...safeTask } = t;
      return safeTask;
    }),
  };
}

function createInitialKubernetesEnvState(assignmentId) {
  const basePods = [
    {
      name: "coredns-5dd5756b68-abc12",
      namespace: "kube-system",
      image: "registry.k8s.io/coredns/coredns:v1.11.1",
      status: "Running",
      ready: "1/1",
      restarts: 0,
      node: "control-plane",
      ip: "10.244.0.2",
      labels: { "k8s-app": "kube-dns" },
    },
    {
      name: "etcd-control-plane",
      namespace: "kube-system",
      image: "registry.k8s.io/etcd:3.5.12-0",
      status: "Running",
      ready: "1/1",
      restarts: 0,
      node: "control-plane",
      ip: "192.168.49.2",
      labels: { component: "etcd", tier: "control-plane" },
    },
    {
      name: "kube-apiserver-control-plane",
      namespace: "kube-system",
      image: "registry.k8s.io/kube-apiserver:v1.30.2",
      status: "Running",
      ready: "1/1",
      restarts: 0,
      node: "control-plane",
      ip: "192.168.49.2",
      labels: { component: "kube-apiserver", tier: "control-plane" },
    },
    {
      name: "kube-controller-manager-control-plane",
      namespace: "kube-system",
      image: "registry.k8s.io/kube-controller-manager:v1.30.2",
      status: "Running",
      ready: "1/1",
      restarts: 0,
      node: "control-plane",
      ip: "192.168.49.2",
      labels: { component: "kube-controller-manager", tier: "control-plane" },
    },
    {
      name: "kube-scheduler-control-plane",
      namespace: "kube-system",
      image: "registry.k8s.io/kube-scheduler:v1.30.2",
      status: "Running",
      ready: "1/1",
      restarts: 0,
      node: "control-plane",
      ip: "192.168.49.2",
      labels: { component: "kube-scheduler", tier: "control-plane" },
    },
    {
      name: "kube-proxy-xyz99",
      namespace: "kube-system",
      image: "registry.k8s.io/kube-proxy:v1.30.2",
      status: "Running",
      ready: "1/1",
      restarts: 0,
      node: "worker-01",
      ip: "192.168.49.3",
      labels: { "k8s-app": "kube-proxy" },
    },
  ];

  const baseServices = [
    {
      name: "kubernetes",
      namespace: "default",
      type: "ClusterIP",
      clusterIP: "10.96.0.1",
      port: 443,
      targetPort: 6443,
      nodePort: null,
      selector: {},
    },
    {
      name: "kube-dns",
      namespace: "kube-system",
      type: "ClusterIP",
      clusterIP: "10.96.0.10",
      port: 53,
      targetPort: 53,
      nodePort: null,
      selector: { "k8s-app": "kube-dns" },
    },
  ];

  const baseDeployments = [];
  const baseReplicaSets = [];
  const baseIngresses = [];

  if (
    assignmentId === "kubernetes-assignment-04" ||
    assignmentId === "kubernetes-assignment-06" ||
    assignmentId === "kubernetes-assignment-07"
  ) {
    baseDeployments.push({
      name: "novacart-deployment",
      namespace: "default",
      image: "nginx:1.24",
      containerName: "nginx",
      replicas: 2,
      availableReplicas: 2,
      revision: 1,
      history: [{ revision: 1, image: "nginx:1.24" }],
      labels: { app: "novacart-deployment" },
      readinessProbe: null,
      livenessProbe: null,
      resources: { requests: null, limits: null },
    });
    baseReplicaSets.push({
      name: "novacart-deployment-6b8d7f9c4",
      namespace: "default",
      deployment: "novacart-deployment",
      desired: 2,
      ready: 2,
    });
    basePods.push(
      {
        name: "novacart-deployment-6b8d7f9c4-p101",
        namespace: "default",
        image: "nginx:1.24",
        status: assignmentId === "kubernetes-assignment-06" ? "Running" : "Running",
        ready: "1/1",
        restarts: assignmentId === "kubernetes-assignment-06" ? 2 : 0,
        node: "worker-01",
        ip: "10.244.1.10",
        labels: { app: "novacart-deployment" },
      },
      {
        name: "novacart-deployment-6b8d7f9c4-p102",
        namespace: "default",
        image: "nginx:1.24",
        status: "Running",
        ready: "1/1",
        restarts: assignmentId === "kubernetes-assignment-06" ? 1 : 0,
        node: "worker-02",
        ip: "10.244.2.11",
        labels: { app: "novacart-deployment" },
      }
    );
  }

  if (assignmentId === "kubernetes-assignment-04") {
    baseIngresses.push({
      name: "novacart-ingress",
      namespace: "default",
      className: "nginx",
      hosts: ["novacart.local"],
      address: "192.168.49.2",
      ports: "80",
    });
  }

  return {
    assignmentId,
    cwd: "novacart",
    currentContext: "novacart-cluster",
    nodes: [
      { name: "control-plane", status: "Ready", roles: "control-plane", age: "14d", version: "v1.30.2", ip: "192.168.49.2" },
      { name: "worker-01", status: "Ready", roles: "worker", age: "14d", version: "v1.30.2", ip: "192.168.49.3" },
      { name: "worker-02", status: "Ready", roles: "worker", age: "14d", version: "v1.30.2", ip: "192.168.49.4" },
    ],
    namespaces: ["default", "kube-system", "kube-public", "kube-node-lease"],
    pods: basePods,
    deployments: baseDeployments,
    replicaSets: baseReplicaSets,
    services: baseServices,
    ingresses: baseIngresses,
    configMaps: [],
    secrets: [],
    pvs: [
      { name: "pv-novacart-01", capacity: "5Gi", accessModes: "RWO", status: "Available", claim: "" },
    ],
    pvcs: [],
    serviceAccounts: [{ name: "default", namespace: "default" }],
    roles: [],
    roleBindings: [],
    hpas: [],
    helmRepos: [],
    helmReleases: [],
    flags: {},
  };
}

module.exports = {
  KUBERNETES_ASSIGNMENTS,
  getKubernetesAssignmentById,
  sanitizeKubernetesAssignmentForLearner,
  createInitialKubernetesEnvState,
};
