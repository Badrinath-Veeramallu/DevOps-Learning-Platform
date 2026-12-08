/**
 * DevOps Learning Platform — Kubernetes Curriculum
 * Single Source of Truth based on provided final curriculum.
 * Exact content, objectives, commands, tables, diagrams, and YAML examples preserved.
 */

export const kubernetesCurriculum = [
  {
    id: "kubernetes-01",
    order: 1,
    number: "01",
    title: "01. Introduction to Kubernetes and Container Orchestration",
    shortTitle: "Introduction to Kubernetes & Orchestration",
    summary:
      "Understand container orchestration, core Kubernetes capabilities, Docker vs Kubernetes, cluster architecture basics, Minikube setup, and essential kubectl commands.",
    estimatedMinutes: 20,
    objectives: [
      "Understand container orchestration and why it is needed.",
      "Learn what Kubernetes is and how it works.",
      "Understand the difference between Docker and Kubernetes.",
      "Set up a local Kubernetes environment.",
    ],
    sections: [
      {
        number: 1,
        title: "1. What Is Container Orchestration?",
        blocks: [
          {
            type: "paragraph",
            text: "Imagine an e-commerce application running inside Docker containers. As the number of users increases, you may need multiple containers running across different servers.",
          },
          {
            type: "paragraph",
            text: "Managing these containers manually becomes difficult. You need a way to:",
          },
          {
            type: "list",
            items: [
              "Restart containers when they fail.",
              "Scale applications when traffic increases.",
              "Distribute traffic between containers.",
              "Manage containers across multiple machines.",
            ],
          },
          {
            type: "paragraph",
            text: "This process is called **container orchestration**.",
          },
        ],
      },
      {
        number: 2,
        title: "2. What Is Kubernetes?",
        blocks: [
          {
            type: "paragraph",
            text: "Kubernetes (K8s) is an open-source container orchestration platform originally developed by Google. It automates the deployment, scaling, networking, and management of containerized applications.",
          },
          {
            type: "paragraph",
            text: "Its main capabilities include:",
          },
          {
            type: "list",
            items: [
              "**Self-healing:** Replaces failed containers and Pods.",
              "**Auto-scaling:** Adjusts application replicas based on demand.",
              "**Load balancing:** Distributes traffic across application instances.",
              "**Rolling updates:** Updates applications without requiring complete downtime.",
              "**Service discovery:** Allows applications to communicate using stable service names.",
            ],
          },
        ],
      },
      {
        number: 3,
        title: "3. Docker vs Kubernetes",
        blocks: [
          {
            type: "table",
            headers: ["Docker", "Kubernetes"],
            rows: [
              ["Builds and runs containers", "Manages containerized applications"],
              ["Primarily handles individual containers", "Coordinates containers across multiple machines"],
              ["Uses Docker commands", "Uses Kubernetes resources and kubectl"],
              ["Suitable for building and running containers", "Suitable for managing applications at scale"],
            ],
          },
          {
            type: "paragraph",
            text: "Docker helps package applications into containers, while Kubernetes manages those containers across a cluster.",
          },
        ],
      },
      {
        number: 4,
        title: "4. Understanding a Kubernetes Cluster",
        blocks: [
          {
            type: "paragraph",
            text: "A Kubernetes cluster is a collection of machines that run containerized applications.",
          },
          {
            type: "paragraph",
            text: "It consists of:",
          },
          {
            type: "list",
            items: [
              "**Control Plane:** Manages the cluster and makes decisions.",
              "**Worker Nodes:** Run application workloads.",
              "**Pods:** The smallest deployable units in Kubernetes, containing one or more containers.",
            ],
          },
        ],
      },
      {
        number: 5,
        title: "5. Setting Up Kubernetes Locally",
        blocks: [
          {
            type: "paragraph",
            text: "For learning purposes, we can use Minikube, which creates a local Kubernetes cluster.",
          },
          {
            type: "paragraph",
            text: "Install Minikube and kubectl before running the following commands.",
          },
          {
            type: "paragraph",
            text: "Start the cluster:",
          },
          {
            type: "code",
            language: "bash",
            code: "minikube start",
          },
          {
            type: "paragraph",
            text: "Check cluster nodes:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl get nodes",
          },
          {
            type: "paragraph",
            text: "Check cluster information:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl cluster-info",
          },
          {
            type: "paragraph",
            text: "Check the active Kubernetes context:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl config current-context",
          },
        ],
      },
      {
        number: 6,
        title: "6. Introduction to kubectl",
        blocks: [
          {
            type: "paragraph",
            text: "`kubectl` is the command-line tool used to communicate with a Kubernetes cluster.",
          },
          {
            type: "paragraph",
            text: "Some commonly used commands:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl get pods\nkubectl get deployments\nkubectl get services\nkubectl get namespaces",
          },
          {
            type: "paragraph",
            text: "Namespaces help organize resources inside a cluster.",
          },
          {
            type: "paragraph",
            text: "Create a namespace:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl create namespace dev",
          },
          {
            type: "paragraph",
            text: "View Pods inside that namespace:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl get pods -n dev",
          },
        ],
      },
    ],
  },
  {
    id: "kubernetes-02",
    order: 2,
    number: "02",
    title: "02. Kubernetes Architecture and Core Components",
    shortTitle: "Architecture & Core Components",
    summary:
      "Explore the Kubernetes Control Plane and Worker Node components, desired-state reconciliation, and labels & selectors.",
    estimatedMinutes: 20,
    objectives: [
      "Understand the architecture of a Kubernetes cluster.",
      "Identify the responsibilities of control plane components.",
      "Understand worker node components.",
      "Learn how Kubernetes maintains the desired state of applications.",
    ],
    sections: [
      {
        number: 1,
        title: "1. Kubernetes Architecture",
        blocks: [
          {
            type: "paragraph",
            text: "Kubernetes follows a control plane and worker node architecture.",
          },
          {
            type: "code",
            language: "text",
            code: `                 Kubernetes Cluster
                         |
              +--------------------+
              |    Control Plane   |
              |--------------------|
              | API Server         |
              | etcd               |
              | Scheduler          |
              | Controller Manager |
              +--------------------+
                         |
                Worker Node(s)
                         |
              +--------------------+
              | Kubelet            |
              | Container Runtime  |
              | kube-proxy         |
              |                    |
              | Pods               |
              +--------------------+`,
          },
        ],
      },
      {
        number: 2,
        title: "2. Control Plane Components",
        blocks: [
          {
            type: "paragraph",
            text: "The control plane manages the overall Kubernetes cluster.",
          },
          {
            type: "subheading",
            text: "API Server",
          },
          {
            type: "paragraph",
            text: "The API Server is the main communication point of Kubernetes. Tools such as kubectl communicate with the cluster through it.",
          },
          {
            type: "subheading",
            text: "etcd",
          },
          {
            type: "paragraph",
            text: "etcd is a distributed key-value store that holds Kubernetes cluster data and configuration.",
          },
          {
            type: "subheading",
            text: "Scheduler",
          },
          {
            type: "paragraph",
            text: "The Scheduler decides which worker node should run a newly created Pod based on available resources and scheduling requirements.",
          },
          {
            type: "subheading",
            text: "Controller Manager",
          },
          {
            type: "paragraph",
            text: "The Controller Manager runs controllers that continuously monitor cluster resources and work to maintain the desired state.",
          },
        ],
      },
      {
        number: 3,
        title: "3. Worker Node Components",
        blocks: [
          {
            type: "paragraph",
            text: "Worker nodes run the actual application workloads.",
          },
          {
            type: "subheading",
            text: "Kubelet",
          },
          {
            type: "paragraph",
            text: "Kubelet communicates with the control plane and ensures that the required Pods are running on its node.",
          },
          {
            type: "subheading",
            text: "Container Runtime",
          },
          {
            type: "paragraph",
            text: "The container runtime runs containers. Kubernetes commonly works with containerd and CRI-O through the Container Runtime Interface (CRI).",
          },
          {
            type: "subheading",
            text: "kube-proxy",
          },
          {
            type: "paragraph",
            text: "kube-proxy helps implement Kubernetes Service networking and traffic forwarding.",
          },
        ],
      },
      {
        number: 4,
        title: "4. Desired State and Actual State",
        blocks: [
          {
            type: "paragraph",
            text: "Kubernetes works using a desired-state model.",
          },
          {
            type: "paragraph",
            text: "For example, suppose you request three replicas of an application.",
          },
          {
            type: "code",
            language: "yaml",
            code: "spec:\n  replicas: 3",
          },
          {
            type: "paragraph",
            text: "Kubernetes continuously checks the actual state against the desired state.",
          },
          {
            type: "paragraph",
            text: "If one Pod fails, Kubernetes attempts to create a replacement to maintain three replicas.",
          },
          {
            type: "paragraph",
            text: "This continuous process is called **reconciliation**.",
          },
        ],
      },
      {
        number: 5,
        title: "5. Labels and Selectors",
        blocks: [
          {
            type: "paragraph",
            text: "Labels are key-value pairs attached to Kubernetes resources. Selectors identify resources based on their labels.",
          },
          {
            type: "paragraph",
            text: "Example:",
          },
          {
            type: "code",
            language: "yaml",
            code: "metadata:\n  labels:\n    app: nginx\n    environment: development",
          },
          {
            type: "paragraph",
            text: "Find Pods with a particular label:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl get pods -l app=nginx",
          },
          {
            type: "paragraph",
            text: "Labels and selectors help connect resources such as Deployments and Services.",
          },
        ],
      },
    ],
  },
  {
    id: "kubernetes-03",
    order: 3,
    number: "03",
    title: "03. Pods, ReplicaSets and Deployments",
    shortTitle: "Pods, ReplicaSets & Deployments",
    summary:
      "Create and inspect Pods, understand ReplicaSets, manage Deployments, scale replicas, and perform rolling updates and rollbacks.",
    estimatedMinutes: 25,
    objectives: [
      "Understand Pods and their role in Kubernetes.",
      "Learn how ReplicaSets maintain application replicas.",
      "Understand Deployments and application management.",
      "Perform scaling and rolling updates.",
    ],
    sections: [
      {
        number: 1,
        title: "1. What Is a Pod?",
        blocks: [
          {
            type: "paragraph",
            text: "A Pod is the smallest deployable unit in Kubernetes.",
          },
          {
            type: "paragraph",
            text: "A Pod contains one or more containers that share:",
          },
          {
            type: "list",
            items: [
              "Network resources and an IP address.",
              "Storage volumes attached to the Pod.",
              "A common execution environment.",
            ],
          },
          {
            type: "paragraph",
            text: "Most applications use one main container per Pod.",
          },
        ],
      },
      {
        number: 2,
        title: "2. Creating a Pod",
        blocks: [
          {
            type: "paragraph",
            text: "Create a file named `pod.yaml`.",
          },
          {
            type: "code",
            language: "yaml",
            code: `apiVersion: v1
kind: Pod
metadata:
  name: nginx-pod
  labels:
    app: nginx
spec:
  containers:
    - name: nginx
      image: nginx:1.27
      ports:
        - containerPort: 80`,
          },
          {
            type: "paragraph",
            text: "Apply the configuration:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl apply -f pod.yaml",
          },
          {
            type: "paragraph",
            text: "Check the Pod:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl get pods",
          },
          {
            type: "paragraph",
            text: "View detailed information:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl describe pod nginx-pod",
          },
          {
            type: "paragraph",
            text: "View container logs:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl logs nginx-pod",
          },
          {
            type: "paragraph",
            text: "Delete the Pod:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl delete pod nginx-pod",
          },
        ],
      },
      {
        number: 3,
        title: "3. What Is a ReplicaSet?",
        blocks: [
          {
            type: "paragraph",
            text: "A ReplicaSet ensures that a specified number of identical Pod replicas are running.",
          },
          {
            type: "paragraph",
            text: "For example, if a ReplicaSet is configured for three Pods and one Pod fails, it creates another Pod to maintain the desired count.",
          },
          {
            type: "paragraph",
            text: "However, ReplicaSets are generally managed through Deployments rather than created directly.",
          },
        ],
      },
      {
        number: 4,
        title: "4. What Is a Deployment?",
        blocks: [
          {
            type: "paragraph",
            text: "A Deployment manages application Pods through ReplicaSets.",
          },
          {
            type: "paragraph",
            text: "It provides:",
          },
          {
            type: "list",
            items: [
              "Application scaling.",
              "Rolling updates.",
              "Rollback to previous versions.",
              "Replica management.",
            ],
          },
          {
            type: "paragraph",
            text: "Create a file named `deployment.yaml`.",
          },
          {
            type: "code",
            language: "yaml",
            code: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: nginx-deployment
spec:
  replicas: 3
  selector:
    matchLabels:
      app: nginx
  template:
    metadata:
      labels:
        app: nginx
    spec:
      containers:
        - name: nginx
          image: nginx:1.27
          ports:
            - containerPort: 80`,
          },
          {
            type: "paragraph",
            text: "Apply the Deployment:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl apply -f deployment.yaml",
          },
          {
            type: "paragraph",
            text: "Check the Deployment:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl get deployments",
          },
          {
            type: "paragraph",
            text: "Check the Pods:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl get pods",
          },
        ],
      },
      {
        number: 5,
        title: "5. Scaling Applications",
        blocks: [
          {
            type: "paragraph",
            text: "Suppose your application receives more traffic and needs additional replicas.",
          },
          {
            type: "paragraph",
            text: "Scale the Deployment:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl scale deployment nginx-deployment --replicas=5",
          },
          {
            type: "paragraph",
            text: "Verify the changes:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl get pods",
          },
        ],
      },
      {
        number: 6,
        title: "6. Rolling Updates and Rollbacks",
        blocks: [
          {
            type: "paragraph",
            text: "Update the container image:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl set image deployment/nginx-deployment nginx=nginx:1.28",
          },
          {
            type: "paragraph",
            text: "Check the rollout:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl rollout status deployment/nginx-deployment",
          },
          {
            type: "paragraph",
            text: "View rollout history:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl rollout history deployment/nginx-deployment",
          },
          {
            type: "paragraph",
            text: "Undo the latest update:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl rollout undo deployment/nginx-deployment",
          },
        ],
      },
    ],
  },
  {
    id: "kubernetes-04",
    order: 4,
    number: "04",
    title: "04. Kubernetes Services and Networking",
    shortTitle: "Services & Networking",
    summary:
      "Expose Pods reliably with ClusterIP, NodePort, and LoadBalancer Services, use Kubernetes DNS, understand Ingress, and troubleshoot networking.",
    estimatedMinutes: 25,
    objectives: [
      "Understand how Pods communicate with each other.",
      "Learn why Kubernetes Services are required.",
      "Understand ClusterIP, NodePort, and LoadBalancer.",
      "Learn the basics of Ingress and service discovery.",
    ],
    sections: [
      {
        number: 1,
        title: "1. Understanding Kubernetes Networking",
        blocks: [
          {
            type: "paragraph",
            text: "Every Pod receives its own IP address. However, Pods are temporary resources, and their IP addresses can change when they are recreated.",
          },
          {
            type: "paragraph",
            text: "This creates a problem when applications need to communicate with each other.",
          },
          {
            type: "paragraph",
            text: "Kubernetes solves this problem using **Services**.",
          },
          {
            type: "paragraph",
            text: "A Service provides a stable network endpoint for accessing a group of Pods.",
          },
        ],
      },
      {
        number: 2,
        title: "2. Types of Kubernetes Services",
        blocks: [
          {
            type: "subheading",
            text: "ClusterIP",
          },
          {
            type: "list",
            items: [
              "Default Service type.",
              "Provides internal access within the cluster.",
              "Commonly used for communication between application components.",
            ],
          },
          {
            type: "subheading",
            text: "NodePort",
          },
          {
            type: "list",
            items: [
              "Exposes an application through a port on each worker node.",
              "Useful for basic external access and development.",
            ],
          },
          {
            type: "subheading",
            text: "LoadBalancer",
          },
          {
            type: "list",
            items: [
              "Exposes an application using an external load balancer.",
              "Commonly used in cloud environments such as AWS.",
            ],
          },
        ],
      },
      {
        number: 3,
        title: "3. Creating a Service",
        blocks: [
          {
            type: "paragraph",
            text: "Create a file named `service.yaml`.",
          },
          {
            type: "code",
            language: "yaml",
            code: `apiVersion: v1
kind: Service
metadata:
  name: nginx-service
spec:
  type: ClusterIP
  selector:
    app: nginx
  ports:
    - protocol: TCP
      port: 80
      targetPort: 80`,
          },
          {
            type: "paragraph",
            text: "Apply the Service:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl apply -f service.yaml",
          },
          {
            type: "paragraph",
            text: "Check the Service:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl get services",
          },
          {
            type: "paragraph",
            text: "The Service selects Pods using the `app: nginx` label.",
          },
        ],
      },
      {
        number: 4,
        title: "4. Kubernetes DNS and Service Discovery",
        blocks: [
          {
            type: "paragraph",
            text: "Kubernetes provides DNS-based service discovery.",
          },
          {
            type: "paragraph",
            text: "Applications can communicate using a Service name instead of directly using a Pod IP.",
          },
          {
            type: "paragraph",
            text: "For example:",
          },
          {
            type: "code",
            language: "text",
            code: "http://nginx-service",
          },
          {
            type: "paragraph",
            text: "Within another namespace, the Service can be addressed using:",
          },
          {
            type: "code",
            language: "text",
            code: "http://nginx-service.dev.svc.cluster.local",
          },
        ],
      },
      {
        number: 5,
        title: "5. Introduction to Ingress",
        blocks: [
          {
            type: "paragraph",
            text: "Ingress manages external HTTP and HTTPS access to services inside a Kubernetes cluster.",
          },
          {
            type: "paragraph",
            text: "It can route requests based on:",
          },
          {
            type: "list",
            items: [
              "Domain names.",
              "URL paths.",
              "HTTP and HTTPS rules.",
            ],
          },
          {
            type: "paragraph",
            text: "An Ingress resource requires an Ingress Controller to implement the routing rules.",
          },
        ],
      },
      {
        number: 6,
        title: "6. Basic Networking Troubleshooting",
        blocks: [
          {
            type: "paragraph",
            text: "List Services:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl get services",
          },
          {
            type: "paragraph",
            text: "Inspect Service details:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl describe service nginx-service",
          },
          {
            type: "paragraph",
            text: "Check the endpoints selected by a Service:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl get endpoints nginx-service",
          },
          {
            type: "paragraph",
            text: "Forward a local port to a Service:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl port-forward service/nginx-service 8080:80",
          },
          {
            type: "paragraph",
            text: "You can then access the application at `http://localhost:8080`.",
          },
        ],
      },
    ],
  },
  {
    id: "kubernetes-05",
    order: 5,
    number: "05",
    title: "05. ConfigMaps, Secrets and Persistent Storage",
    shortTitle: "ConfigMaps, Secrets & Storage",
    summary:
      "Separate configuration and sensitive credentials from images using ConfigMaps and Secrets, and persist data using PVs, PVCs, and StorageClasses.",
    estimatedMinutes: 25,
    objectives: [
      "Understand how configuration is managed in Kubernetes.",
      "Learn the purpose of ConfigMaps and Secrets.",
      "Understand Persistent Volumes and Persistent Volume Claims.",
      "Learn how applications use persistent storage.",
    ],
    sections: [
      {
        number: 1,
        title: "1. What Are ConfigMaps?",
        blocks: [
          {
            type: "paragraph",
            text: "A ConfigMap stores non-sensitive configuration data separately from application container images.",
          },
          {
            type: "paragraph",
            text: "For example, an application may need:",
          },
          {
            type: "list",
            items: [
              "Database hostnames.",
              "Application environment names.",
              "Configuration values.",
              "Feature settings.",
            ],
          },
          {
            type: "paragraph",
            text: "Create a ConfigMap:",
          },
          {
            type: "code",
            language: "yaml",
            code: `apiVersion: v1
kind: ConfigMap
metadata:
  name: app-config
data:
  APP_ENV: production
  APP_PORT: "8080"`,
          },
          {
            type: "paragraph",
            text: "Apply it:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl apply -f configmap.yaml",
          },
          {
            type: "paragraph",
            text: "Check ConfigMaps:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl get configmaps",
          },
          {
            type: "paragraph",
            text: "Applications can consume ConfigMap values through environment variables or mounted files.",
          },
        ],
      },
      {
        number: 2,
        title: "2. What Are Secrets?",
        blocks: [
          {
            type: "paragraph",
            text: "Secrets store sensitive information such as passwords, API keys, and database credentials.",
          },
          {
            type: "paragraph",
            text: "Create a Secret using kubectl:",
          },
          {
            type: "code",
            language: "bash",
            code: `kubectl create secret generic db-secret \\
  --from-literal=username=admin \\
  --from-literal=password=change-me`,
          },
          {
            type: "paragraph",
            text: "List Secrets:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl get secrets",
          },
          {
            type: "paragraph",
            text: "Secrets can be referenced by Pods as environment variables or mounted files.",
          },
          {
            type: "paragraph",
            text: "**Important:** Kubernetes Secret values are Base64-encoded by default. Base64 is encoding, not encryption. Use appropriate RBAC permissions and encryption at rest to protect sensitive information.",
          },
        ],
      },
      {
        number: 3,
        title: "3. Understanding Kubernetes Storage",
        blocks: [
          {
            type: "paragraph",
            text: "Containers are generally designed to be replaceable. Data stored only inside a container can be lost when the container is recreated.",
          },
          {
            type: "paragraph",
            text: "Kubernetes provides persistent storage resources.",
          },
          {
            type: "subheading",
            text: "Persistent Volume (PV)",
          },
          {
            type: "paragraph",
            text: "A Persistent Volume represents storage available to the cluster.",
          },
          {
            type: "subheading",
            text: "Persistent Volume Claim (PVC)",
          },
          {
            type: "paragraph",
            text: "A PVC is a request for storage made by an application.",
          },
          {
            type: "subheading",
            text: "StorageClass",
          },
          {
            type: "paragraph",
            text: "A StorageClass defines how storage can be dynamically provisioned.",
          },
        ],
      },
      {
        number: 4,
        title: "4. Creating a Persistent Volume Claim",
        blocks: [
          {
            type: "paragraph",
            text: "Create a file named `pvc.yaml`.",
          },
          {
            type: "code",
            language: "yaml",
            code: `apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: app-storage
spec:
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 1Gi`,
          },
          {
            type: "paragraph",
            text: "Apply the configuration:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl apply -f pvc.yaml",
          },
          {
            type: "paragraph",
            text: "Check the PVC:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl get pvc",
          },
          {
            type: "paragraph",
            text: "A suitable StorageClass or available Persistent Volume is required for the claim to become bound.",
          },
        ],
      },
      {
        number: 5,
        title: "5. Mounting Storage into a Pod",
        blocks: [
          {
            type: "paragraph",
            text: "A Pod can use the PVC as a mounted volume.",
          },
          {
            type: "code",
            language: "yaml",
            code: `spec:
  containers:
    - name: app
      image: nginx:1.27
      volumeMounts:
        - name: app-data
          mountPath: /usr/share/nginx/html
  volumes:
    - name: app-data
      persistentVolumeClaim:
        claimName: app-storage`,
          },
          {
            type: "paragraph",
            text: "The mounted storage can retain data beyond the lifetime of an individual container.",
          },
        ],
      },
    ],
  },
  {
    id: "kubernetes-06",
    order: 6,
    number: "06",
    title: "06. Health Checks, Resource Management and Kubernetes Security",
    shortTitle: "Health Checks, Resources & Security",
    summary:
      "Configure liveness, readiness, and startup probes, enforce CPU/memory requests and limits, apply RBAC least privilege, and diagnose Pod errors.",
    estimatedMinutes: 25,
    objectives: [
      "Understand Kubernetes health probes.",
      "Learn how CPU and memory resources are managed.",
      "Understand basic Kubernetes security and RBAC.",
      "Troubleshoot common application failures.",
    ],
    sections: [
      {
        number: 1,
        title: "1. Health Checks in Kubernetes",
        blocks: [
          {
            type: "paragraph",
            text: "Kubernetes uses health probes to monitor application containers.",
          },
          {
            type: "subheading",
            text: "Liveness Probe",
          },
          {
            type: "paragraph",
            text: "Checks whether a container is still functioning. If it repeatedly fails, Kubernetes restarts the container.",
          },
          {
            type: "subheading",
            text: "Readiness Probe",
          },
          {
            type: "paragraph",
            text: "Checks whether a container is ready to receive traffic. An unready Pod is removed from the Service's available endpoints.",
          },
          {
            type: "subheading",
            text: "Startup Probe",
          },
          {
            type: "paragraph",
            text: "Checks whether an application has completed its initial startup. It helps protect slow-starting applications from premature liveness checks.",
          },
          {
            type: "paragraph",
            text: "Example:",
          },
          {
            type: "code",
            language: "yaml",
            code: `livenessProbe:
  httpGet:
    path: /
    port: 80
  initialDelaySeconds: 10
  periodSeconds: 10

readinessProbe:
  httpGet:
    path: /
    port: 80
  initialDelaySeconds: 5
  periodSeconds: 5`,
          },
        ],
      },
      {
        number: 2,
        title: "2. Resource Requests and Limits",
        blocks: [
          {
            type: "paragraph",
            text: "Kubernetes allows you to define how much CPU and memory a container requires.",
          },
          {
            type: "subheading",
            text: "Requests",
          },
          {
            type: "paragraph",
            text: "The minimum resources requested by a container for scheduling purposes.",
          },
          {
            type: "subheading",
            text: "Limits",
          },
          {
            type: "paragraph",
            text: "The maximum CPU and memory resources a container can use.",
          },
          {
            type: "paragraph",
            text: "Example:",
          },
          {
            type: "code",
            language: "yaml",
            code: `resources:
  requests:
    cpu: "250m"
    memory: "128Mi"
  limits:
    cpu: "500m"
    memory: "256Mi"`,
          },
          {
            type: "paragraph",
            text: "Setting appropriate resource requests and limits helps prevent applications from consuming excessive cluster resources.",
          },
        ],
      },
      {
        number: 3,
        title: "3. Kubernetes Security and RBAC",
        blocks: [
          {
            type: "paragraph",
            text: "Kubernetes provides Role-Based Access Control (RBAC) to control what users and service accounts can do.",
          },
          {
            type: "paragraph",
            text: "Important concepts:",
          },
          {
            type: "list",
            items: [
              "**ServiceAccount:** An identity used by applications and processes inside the cluster.",
              "**Role:** Defines permissions within a namespace.",
              "**ClusterRole:** Defines permissions across the cluster or for cluster-scoped resources.",
              "**RoleBinding:** Grants a Role or ClusterRole to a user, group, or ServiceAccount.",
            ],
          },
          {
            type: "paragraph",
            text: "For example, an application that only needs to read Pods should not receive administrator permissions.",
          },
          {
            type: "paragraph",
            text: "Follow the principle of least privilege: grant only the permissions required to perform a task.",
          },
        ],
      },
      {
        number: 4,
        title: "4. Common Kubernetes Errors",
        blocks: [
          {
            type: "table",
            headers: ["Error", "Possible cause"],
            rows: [
              ["ImagePullBackOff", "Image cannot be pulled"],
              ["CrashLoopBackOff", "Container repeatedly crashes"],
              ["Pending", "Pod cannot be scheduled"],
              ["OOMKilled", "Container exceeded its memory limit"],
            ],
          },
          {
            type: "paragraph",
            text: "Useful troubleshooting commands:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl describe pod <pod-name>",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl logs <pod-name>",
          },
          {
            type: "paragraph",
            text: "View logs from the previous container instance:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl logs <pod-name> --previous",
          },
          {
            type: "paragraph",
            text: "Check cluster events:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl get events --sort-by=.metadata.creationTimestamp",
          },
          {
            type: "paragraph",
            text: "View resource usage when Metrics Server is available:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl top pods",
          },
        ],
      },
    ],
  },
  {
    id: "kubernetes-07",
    order: 7,
    number: "07",
    title: "07. Helm, Monitoring, Autoscaling and Real-World Kubernetes Deployment",
    shortTitle: "Helm, Monitoring, HPA & Project",
    summary:
      "Package apps with Helm, monitor clusters with Prometheus and Grafana, autoscale workloads with HPA, and complete an end-to-end Kubernetes deployment project.",
    estimatedMinutes: 30,
    objectives: [
      "Understand Helm and Kubernetes package management.",
      "Learn the basics of monitoring applications.",
      "Understand Horizontal Pod Autoscaling.",
      "Deploy and manage an application using Kubernetes.",
    ],
    sections: [
      {
        number: 1,
        title: "1. What Is Helm?",
        blocks: [
          {
            type: "paragraph",
            text: "Helm is a package manager for Kubernetes. It simplifies installing, configuring, upgrading, and managing applications.",
          },
          {
            type: "paragraph",
            text: "Helm uses three important concepts:",
          },
          {
            type: "list",
            items: [
              "**Chart:** A package containing Kubernetes resource templates.",
              "**Values:** Configuration settings used by a chart.",
              "**Release:** An installed instance of a chart.",
            ],
          },
          {
            type: "paragraph",
            text: "Common Helm commands:",
          },
          {
            type: "code",
            language: "bash",
            code: "helm create my-app",
          },
          {
            type: "paragraph",
            text: "Install a chart:",
          },
          {
            type: "code",
            language: "bash",
            code: "helm install my-release ./my-app",
          },
          {
            type: "paragraph",
            text: "List installed releases:",
          },
          {
            type: "code",
            language: "bash",
            code: "helm list",
          },
          {
            type: "paragraph",
            text: "Upgrade a release:",
          },
          {
            type: "code",
            language: "bash",
            code: "helm upgrade my-release ./my-app",
          },
          {
            type: "paragraph",
            text: "Rollback a release:",
          },
          {
            type: "code",
            language: "bash",
            code: "helm rollback my-release 1",
          },
          {
            type: "paragraph",
            text: "Uninstall a release:",
          },
          {
            type: "code",
            language: "bash",
            code: "helm uninstall my-release",
          },
        ],
      },
      {
        number: 2,
        title: "2. Monitoring Kubernetes Applications",
        blocks: [
          {
            type: "paragraph",
            text: "Monitoring helps administrators understand application health and cluster performance.",
          },
          {
            type: "paragraph",
            text: "Two commonly used monitoring tools are:",
          },
          {
            type: "subheading",
            text: "Prometheus",
          },
          {
            type: "paragraph",
            text: "Collects and stores metrics such as CPU usage, memory usage, and application performance.",
          },
          {
            type: "subheading",
            text: "Grafana",
          },
          {
            type: "paragraph",
            text: "Creates dashboards and visualizations using metrics collected from systems such as Prometheus.",
          },
          {
            type: "paragraph",
            text: "Monitoring helps identify performance issues before they affect users.",
          },
        ],
      },
      {
        number: 3,
        title: "3. Kubernetes Autoscaling",
        blocks: [
          {
            type: "paragraph",
            text: "Autoscaling allows Kubernetes to adjust application resources based on workload demand.",
          },
          {
            type: "subheading",
            text: "Horizontal Pod Autoscaler (HPA)",
          },
          {
            type: "paragraph",
            text: "Automatically increases or decreases the number of Pod replicas based on metrics such as CPU utilization.",
          },
          {
            type: "paragraph",
            text: "Example:",
          },
          {
            type: "code",
            language: "bash",
            code: `kubectl autoscale deployment nginx-deployment \\
  --cpu-percent=50 \\
  --min=2 \\
  --max=10`,
          },
          {
            type: "paragraph",
            text: "Check autoscaling status:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl get hpa",
          },
          {
            type: "paragraph",
            text: "HPA requires suitable metrics availability. For CPU utilization-based scaling, configure resource requests for the relevant containers. Metrics Server is commonly used to provide the required resource metrics.",
          },
        ],
      },
      {
        number: 4,
        title: "4. Application Deployment Strategies",
        blocks: [
          {
            type: "paragraph",
            text: "Kubernetes supports different approaches to releasing application updates.",
          },
          {
            type: "list",
            items: [
              "**Rolling Update:** Gradually replaces old Pods with new Pods.",
              "**Blue-Green Deployment:** Maintains two application environments and switches traffic between them.",
              "**Canary Deployment:** Releases a new version to a small portion of users before wider deployment.",
            ],
          },
          {
            type: "paragraph",
            text: "Rolling updates are supported directly by Kubernetes Deployments. Blue-Green and Canary strategies generally require additional configuration or deployment tooling.",
          },
        ],
      },
      {
        number: 5,
        title: "5. Practical Project: Deploying an Application on Kubernetes",
        blocks: [
          {
            type: "paragraph",
            text: "In this practical exercise, we will deploy an Nginx application using a Kubernetes Deployment and Service.",
          },
          {
            type: "subheading",
            text: "Step 1: Create a Namespace",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl create namespace kubernetes-demo",
          },
          {
            type: "subheading",
            text: "Step 2: Create a Deployment",
          },
          {
            type: "paragraph",
            text: "Create `deployment.yaml`.",
          },
          {
            type: "code",
            language: "yaml",
            code: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: web-app
  namespace: kubernetes-demo
spec:
  replicas: 3
  selector:
    matchLabels:
      app: web-app
  template:
    metadata:
      labels:
        app: web-app
    spec:
      containers:
        - name: nginx
          image: nginx:1.27
          ports:
            - containerPort: 80`,
          },
          {
            type: "paragraph",
            text: "Apply the Deployment:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl apply -f deployment.yaml",
          },
          {
            type: "subheading",
            text: "Step 3: Verify the Deployment",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl get deployments -n kubernetes-demo\nkubectl get pods -n kubernetes-demo",
          },
          {
            type: "subheading",
            text: "Step 4: Expose the Application",
          },
          {
            type: "paragraph",
            text: "Create `service.yaml`.",
          },
          {
            type: "code",
            language: "yaml",
            code: `apiVersion: v1
kind: Service
metadata:
  name: web-service
  namespace: kubernetes-demo
spec:
  type: NodePort
  selector:
    app: web-app
  ports:
    - port: 80
      targetPort: 80`,
          },
          {
            type: "paragraph",
            text: "Apply the Service:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl apply -f service.yaml",
          },
          {
            type: "paragraph",
            text: "Check the Service:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl get services -n kubernetes-demo",
          },
          {
            type: "subheading",
            text: "Step 5: Access the Application",
          },
          {
            type: "paragraph",
            text: "Forward local port 8080 to the Service:",
          },
          {
            type: "code",
            language: "bash",
            code: `kubectl port-forward service/web-service 8080:80 \\
  -n kubernetes-demo`,
          },
          {
            type: "paragraph",
            text: "Open the following URL in your browser:",
          },
          {
            type: "code",
            language: "text",
            code: "http://localhost:8080",
          },
          {
            type: "paragraph",
            text: "You should see the Nginx welcome page.",
          },
          {
            type: "subheading",
            text: "Step 6: Test Kubernetes Self-Healing",
          },
          {
            type: "paragraph",
            text: "List the running Pods:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl get pods -n kubernetes-demo",
          },
          {
            type: "paragraph",
            text: "Delete one Pod:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl delete pod <pod-name> -n kubernetes-demo",
          },
          {
            type: "paragraph",
            text: "Check the Pods again:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl get pods -n kubernetes-demo",
          },
          {
            type: "paragraph",
            text: "The Deployment's ReplicaSet creates a replacement Pod to maintain the desired replica count.",
          },
          {
            type: "subheading",
            text: "Step 7: Scale the Application",
          },
          {
            type: "code",
            language: "bash",
            code: `kubectl scale deployment web-app \\
  --replicas=5 \\
  -n kubernetes-demo`,
          },
          {
            type: "paragraph",
            text: "Verify the number of replicas:",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl get pods -n kubernetes-demo",
          },
          {
            type: "subheading",
            text: "Step 8: Clean Up Resources",
          },
          {
            type: "code",
            language: "bash",
            code: "kubectl delete namespace kubernetes-demo",
          },
          {
            type: "paragraph",
            text: "This removes the resources created inside the practical exercise namespace.",
          },
        ],
      },
    ],
  },
];

export default kubernetesCurriculum;
