module.exports = {
  "kubernetes-assignment-01": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Before deploying workloads, you need to confirm your CLI can talk to the cluster. Is kubectl installed?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Kubectl provides subcommands to inspect cluster endpoints, node readiness, and the active kubeconfig context."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Verify your current context and explore existing namespaces so you know where resources will be created."
    },
    "solution": {
      "title": "Complete Solution — Prepare Your Kubernetes Environment",
      "overview": "Verifies kubectl installation, API server reachability, available nodes, active kubeconfig context, and cluster namespaces.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Verify Kubernetes CLI installation",
          "commands": [
            "kubectl version"
          ],
          "explanation": "Displays client (and server) Kubernetes versions to confirm `kubectl` is installed and accessible.",
          "expectedOutput": "Client Version: v1.30.x\nServer Version: v1.30.x"
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Verify cluster information",
          "commands": [
            "kubectl cluster-info"
          ],
          "explanation": "Confirms connectivity to the Kubernetes control plane and core services like CoreDNS.",
          "expectedOutput": "Kubernetes control plane is running at https://..."
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Inspect cluster nodes",
          "commands": [
            "kubectl get nodes"
          ],
          "explanation": "Lists all control-plane and worker nodes along with their status and Kubernetes version.",
          "expectedOutput": "NAME            STATUS   ROLES           AGE   VERSION\ncontrol-plane   Ready    control-plane   ..."
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Verify the active context",
          "commands": [
            "kubectl config current-context"
          ],
          "explanation": "Displays the active kubeconfig context so commands target the intended cluster.",
          "expectedOutput": "novacart-cluster (or active context name)."
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Explore Kubernetes namespaces",
          "commands": [
            "kubectl get namespaces"
          ],
          "explanation": "Lists all logical partitions (namespaces) available inside the cluster.",
          "expectedOutput": "default, kube-system, kube-public, kube-node-lease."
        }
      ],
      "verificationSteps": [
        "All five discovery commands succeed cleanly.",
        "Cluster nodes show `Ready` and the active context is confirmed."
      ],
      "troubleshooting": [
        "Always check your active context before running mutating commands across multi-environment clusters."
      ]
    }
  },
  "kubernetes-assignment-02": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Kubernetes splits cluster responsibilities between management and workload execution. Which nodes run your pods?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Inspecting nodes and system pods reveals the Control Plane components alongside worker nodes, while labels organize resources."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Examine a node's details, create a dedicated development namespace, and apply key-value labels to group application objects."
    },
    "solution": {
      "title": "Complete Solution — Explore Kubernetes Architecture and Core Components",
      "overview": "Inspects worker nodes and `kube-system` components, creates the `development` namespace, deploys `novacart-backend` with `app=backend`, and retrieves it via selector.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Inspect cluster nodes",
          "commands": [
            "kubectl get nodes"
          ],
          "explanation": "Displays all nodes participating in the cluster and their Ready state.",
          "expectedOutput": "Table including `control-plane` and `worker-01`."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Examine a worker node",
          "commands": [
            "kubectl describe node worker-01"
          ],
          "explanation": "Shows detailed capacity, allocatable CPU/memory, conditions, addresses, and events for `worker-01`.",
          "expectedOutput": "Detailed description of node `worker-01`."
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Explore Control Plane components",
          "commands": [
            "kubectl get pods -n kube-system"
          ],
          "explanation": "Lists Kubernetes system Pods including `kube-apiserver`, `etcd`, scheduler, controller-manager, and CoreDNS.",
          "expectedOutput": "Pods running in `kube-system`."
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Inspect a Kubernetes component",
          "commands": [
            "kubectl describe pod kube-apiserver-control-plane -n kube-system"
          ],
          "explanation": "Shows detailed runtime configuration and status for the API server control-plane Pod.",
          "expectedOutput": "Full Pod spec and events for `kube-apiserver-control-plane`."
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Create a development namespace",
          "commands": [
            "kubectl create namespace development"
          ],
          "explanation": "Creates an isolated namespace for NovaCart development workloads.",
          "expectedOutput": "namespace/development created"
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Organize application resources using labels",
          "commands": [
            "kubectl run novacart-backend --image=nginx -n development --labels=app=backend",
            "kubectl get pods -n development -l app=backend"
          ],
          "explanation": "Creates a labeled Pod inside `development` and queries it back using the `-l` label selector.",
          "expectedOutput": "pod/novacart-backend created\nNAME               READY   STATUS    RESTARTS   AGE\nnovacart-backend   1/1     Running   0          ..."
        }
      ],
      "verificationSteps": [
        "Worker node and `kube-system` component were described successfully.",
        "`development` namespace exists with labeled `novacart-backend` Pod."
      ],
      "troubleshooting": [
        "Forgetting `-n kube-system` when inspecting system Pods returns NotFound because kubectl defaults to `default`.",
        "Make sure both the Pod creation and label query target `-n development`."
      ]
    }
  },
  "kubernetes-assignment-03": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "A standalone Pod is not recreated if it crashes. Which Kubernetes resource manages replicas and updates?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Deployments manage ReplicaSets so you can scale pod counts, perform rolling updates, and roll back revisions."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Inspect pod status and events when verifying availability, and check rollout history before reverting a deployment."
    },
    "solution": {
      "title": "Complete Solution — Deploy and Manage NovaCart Applications",
      "overview": "Runs a standalone Pod, creates and scales `novacart-deployment` to 3 replicas, performs a rolling update to `nginx:1.25`, and rolls back cleanly.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Create an application Pod",
          "commands": [
            "kubectl run novacart-web --image=nginx"
          ],
          "explanation": "Creates a single unmanaged Pod running Nginx.",
          "expectedOutput": "pod/novacart-web created"
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Inspect the application Pod",
          "commands": [
            "kubectl describe pod novacart-web"
          ],
          "explanation": "Displays detailed status, image, IP, and event history for `novacart-web`.",
          "expectedOutput": "Detailed description of `novacart-web`."
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Create an application Deployment",
          "commands": [
            "kubectl create deployment novacart-deployment --image=nginx"
          ],
          "explanation": "Creates a Deployment managing Pods through a ReplicaSet.",
          "expectedOutput": "deployment.apps/novacart-deployment created"
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Scale the application",
          "commands": [
            "kubectl scale deployment novacart-deployment --replicas=3"
          ],
          "explanation": "Updates the Deployment's desired replica count to 3.",
          "expectedOutput": "deployment.apps/novacart-deployment scaled"
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Verify application availability",
          "commands": [
            "kubectl get deployments"
          ],
          "explanation": "Verifies that all 3 replicas are ready and available.",
          "expectedOutput": "novacart-deployment   3/3   3   3"
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Perform an application update",
          "commands": [
            "kubectl set image deployment/novacart-deployment nginx=nginx:1.25",
            "kubectl rollout status deployment/novacart-deployment"
          ],
          "explanation": "Triggers a rolling update to `nginx:1.25` and monitors progress until complete.",
          "expectedOutput": "image updated\ndeployment \"novacart-deployment\" successfully rolled out"
        },
        {
          "taskId": "task-7",
          "title": "Task 7 — Roll back the application",
          "commands": [
            "kubectl rollout undo deployment/novacart-deployment",
            "kubectl rollout status deployment/novacart-deployment"
          ],
          "explanation": "Reverts to the previous Deployment revision and confirms all Pods are healthy.",
          "expectedOutput": "rolled back\ndeployment \"novacart-deployment\" successfully rolled out"
        }
      ],
      "verificationSteps": [
        "Deployment is scaled to 3/3 replicas.",
        "Both rollout update and undo completed successfully."
      ],
      "troubleshooting": [
        "Check container name in `set image`: for `create deployment`, Kubernetes names the container after the image (`nginx`)."
      ]
    }
  },
  "kubernetes-assignment-04": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Pod IP addresses change every time a pod restarts. How do other components reach an application reliably?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "A Service selects pods by their labels and provides a stable virtual IP and internal DNS name."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Verify that Service endpoints match your running pods before exposing traffic externally or inspecting Ingress rules."
    },
    "solution": {
      "title": "Complete Solution — Configure NovaCart Services and Networking",
      "overview": "Inspects Pod labels, exposes ClusterIP and NodePort Services, verifies backing endpoints, inspects CoreDNS and Ingress, and troubleshoots connectivity.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Inspect application labels",
          "commands": [
            "kubectl get pods --show-labels"
          ],
          "explanation": "Shows labels attached to every Pod so you can confirm Service selectors match.",
          "expectedOutput": "Pods table with `LABELS` column."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Create an internal application Service",
          "commands": [
            "kubectl expose deployment novacart-deployment --name=novacart-service --port=80 --type=ClusterIP"
          ],
          "explanation": "Creates a stable internal ClusterIP virtual IP routing port 80 traffic to `novacart-deployment` Pods.",
          "expectedOutput": "service/novacart-service exposed"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Verify Service endpoints",
          "commands": [
            "kubectl get endpoints novacart-service"
          ],
          "explanation": "Confirms the Service successfully matched active Pod IPs.",
          "expectedOutput": "NAME               ENDPOINTS\nnovacart-service   10.244.x.x:80,..."
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Expose the application externally",
          "commands": [
            "kubectl expose deployment novacart-deployment --name=novacart-frontend --port=80 --type=NodePort"
          ],
          "explanation": "Allocates a cluster-wide NodePort so external QA users can reach the app.",
          "expectedOutput": "service/novacart-frontend exposed"
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Explore Kubernetes DNS",
          "commands": [
            "kubectl get svc -n kube-system"
          ],
          "explanation": "Lists system Services including `kube-dns` (CoreDNS) enabling Service name discovery.",
          "expectedOutput": "`kube-dns` ClusterIP Service listed in `kube-system`."
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Inspect Ingress resources",
          "commands": [
            "kubectl get ingress"
          ],
          "explanation": "Lists HTTP routing Ingress objects configured in the namespace.",
          "expectedOutput": "Ingress table (or No resources found in default namespace)."
        },
        {
          "taskId": "task-7",
          "title": "Task 7 — Troubleshoot application connectivity",
          "commands": [
            "kubectl describe service novacart-service"
          ],
          "explanation": "Displays Selector, IP, Port, TargetPort, and Endpoints to pinpoint mismatched labels or missing Pods.",
          "expectedOutput": "Detailed description of `novacart-service`."
        }
      ],
      "verificationSteps": [
        "Both `novacart-service` (ClusterIP) and `novacart-frontend` (NodePort) exist.",
        "Endpoints and DNS Services were inspected."
      ],
      "troubleshooting": [
        "Empty Endpoints usually means the Service's label selector doesn't match any running Pod labels."
      ]
    }
  },
  "kubernetes-assignment-05": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Hardcoding environment settings or passwords inside container images makes builds inflexible. Where should config live?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "ConfigMaps store non-sensitive settings, Secrets hold credentials, and PersistentVolumeClaims request durable storage."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Verify both the ConfigMap and Secret exist before referencing them, and check that the storage claim is bound before mounting."
    },
    "solution": {
      "title": "Complete Solution — Configure NovaCart Application Settings and Storage",
      "overview": "Creates and inspects `novacart-config` ConfigMap, `novacart-secret` Secret, `novacart-storage` PVC, and mounts the PVC into `novacart-app`.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Create application configuration",
          "commands": [
            "kubectl create configmap novacart-config --from-literal=APP_ENV=production --from-literal=LOG_LEVEL=info"
          ],
          "explanation": "Stores non-sensitive configuration keys separately from the container image.",
          "expectedOutput": "configmap/novacart-config created"
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Verify application configuration",
          "commands": [
            "kubectl describe configmap novacart-config"
          ],
          "explanation": "Confirms the ConfigMap keys and values exist inside the cluster.",
          "expectedOutput": "Data section showing APP_ENV and LOG_LEVEL."
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Store application credentials",
          "commands": [
            "kubectl create secret generic novacart-secret --from-literal=DB_USER=admin --from-literal=DB_PASS=secret123"
          ],
          "explanation": "Stores database credentials in a Kubernetes Secret object.",
          "expectedOutput": "secret/novacart-secret created"
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Inspect application Secret",
          "commands": [
            "kubectl describe secret novacart-secret"
          ],
          "explanation": "Shows metadata, keys, and byte sizes without printing raw credential values.",
          "expectedOutput": "DB_PASS: 9 bytes, DB_USER: 5 bytes."
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Request persistent storage",
          "commands": [
            "kubectl create pvc novacart-storage --size=1Gi"
          ],
          "explanation": "Requests 1Gi of durable storage decoupled from any single Pod lifecycle.",
          "expectedOutput": "persistentvolumeclaim/novacart-storage created"
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Verify storage availability",
          "commands": [
            "kubectl describe pvc novacart-storage"
          ],
          "explanation": "Checks PVC binding status, capacity, and access modes.",
          "expectedOutput": "Status: Bound, Capacity: 1Gi."
        },
        {
          "taskId": "task-7",
          "title": "Task 7 — Mount storage into the application",
          "commands": [
            "kubectl run novacart-app --image=nginx --mount-pvc=novacart-storage:/data",
            "kubectl describe pod novacart-app"
          ],
          "explanation": "Mounts `novacart-storage` at `/data` inside `novacart-app` and verifies the mount via `describe`.",
          "expectedOutput": "pod/novacart-app created and Mounts section showing `/data`."
        }
      ],
      "verificationSteps": [
        "ConfigMap, Secret, and PVC all created and inspected.",
        "`novacart-app` mounts `novacart-storage` at `/data`."
      ],
      "troubleshooting": [
        "Always pass `generic` as the Secret type when creating key-value Secrets via `--from-literal`."
      ]
    }
  },
  "kubernetes-assignment-06": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "A running container isn't always ready to serve traffic. How does Kubernetes know when a pod is healthy?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Readiness and liveness probes check container health, resource requests/limits bound usage, and RBAC restricts permissions."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Pair a dedicated ServiceAccount with a least-privilege Role and RoleBinding rather than using the default account."
    },
    "solution": {
      "title": "Complete Solution — Improve NovaCart Reliability and Security",
      "overview": "Adds readiness/liveness probes, CPU/memory requests and limits, a dedicated ServiceAccount, a read-only `pod-reader` Role, and a RoleBinding.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Inspect application health",
          "commands": [
            "kubectl get pods"
          ],
          "explanation": "Displays Pod health, ready ratios, and restart counts.",
          "expectedOutput": "Pod list showing STATUS and RESTARTS."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Configure readiness checks",
          "commands": [
            "kubectl set probe deployment/novacart-deployment --readiness --get-url=http://:80/healthz"
          ],
          "explanation": "Removes unready Pods from Service traffic until `/healthz` returns healthy.",
          "expectedOutput": "deployment.apps/novacart-deployment probes updated"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Configure liveness checks",
          "commands": [
            "kubectl set probe deployment/novacart-deployment --liveness --get-url=http://:80/healthz"
          ],
          "explanation": "Automatically restarts containers whose `/healthz` endpoint stops responding.",
          "expectedOutput": "deployment.apps/novacart-deployment probes updated"
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Configure resource requests",
          "commands": [
            "kubectl set resources deployment/novacart-deployment --requests=cpu=100m,memory=128Mi"
          ],
          "explanation": "Guarantees minimum schedulable CPU and memory for each container.",
          "expectedOutput": "deployment.apps/novacart-deployment resource requirements updated"
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Set resource limits",
          "commands": [
            "kubectl set resources deployment/novacart-deployment --limits=cpu=500m,memory=256Mi"
          ],
          "explanation": "Prevents runaway containers from exhausting node CPU/RAM.",
          "expectedOutput": "deployment.apps/novacart-deployment resource requirements updated"
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Create an application ServiceAccount",
          "commands": [
            "kubectl create serviceaccount novacart-service-account"
          ],
          "explanation": "Provides a dedicated identity instead of sharing the default ServiceAccount.",
          "expectedOutput": "serviceaccount/novacart-service-account created"
        },
        {
          "taskId": "task-7",
          "title": "Task 7 — Create a restricted Role",
          "commands": [
            "kubectl create role pod-reader --verb=get,list,watch --resource=pods"
          ],
          "explanation": "Enforces least privilege by granting read-only access solely to Pods.",
          "expectedOutput": "role.rbac.authorization.k8s.io/pod-reader created"
        },
        {
          "taskId": "task-8",
          "title": "Task 8 — Bind permissions to the application",
          "commands": [
            "kubectl create rolebinding novacart-pod-reader --role=pod-reader --serviceaccount=default:novacart-service-account"
          ],
          "explanation": "Links the `pod-reader` Role to `novacart-service-account` in the `default` namespace.",
          "expectedOutput": "rolebinding.rbac.authorization.k8s.io/novacart-pod-reader created"
        }
      ],
      "verificationSteps": [
        "Both readiness and liveness probes are configured.",
        "CPU/memory requests and limits are applied.",
        "ServiceAccount, Role, and RoleBinding are created."
      ],
      "troubleshooting": [
        "Include the `<namespace>:<name>` format (`default:novacart-service-account`) when referencing `--serviceaccount`.",
        "Resource requests should always stay lower than or equal to limits."
      ]
    }
  },
  "kubernetes-assignment-07": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Helm is Kubernetes' package manager. Is its CLI available in your environment?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Helm provides a version command that displays the installed client version."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Check the Helm CLI version and distinguish between an installed client and a configured chart repository."
    },
    "solution": {
      "title": "Complete Solution — Prepare NovaCart for Production Deployment",
      "overview": "Installs and checks a Helm release, monitors Pod metrics, configures Horizontal Pod Autoscaling, and executes a production rolling update.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Verify Helm installation",
          "commands": [
            "helm version"
          ],
          "explanation": "Confirms the Helm CLI is available.",
          "expectedOutput": "version.BuildInfo{Version:\"v3.x.x\", ...}"
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Add a Helm chart repository",
          "commands": [
            "helm repo add bitnami https://charts.bitnami.com/bitnami"
          ],
          "explanation": "Registers the Bitnami repository so charts can be searched and installed.",
          "expectedOutput": "\"bitnami\" has been added to your repositories"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Search for an application chart",
          "commands": [
            "helm search repo nginx"
          ],
          "explanation": "Finds available Nginx charts in added repositories.",
          "expectedOutput": "bitnami/nginx ..."
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Install the application using Helm",
          "commands": [
            "helm install novacart-release bitnami/nginx"
          ],
          "explanation": "Deploys the `bitnami/nginx` chart as release `novacart-release`.",
          "expectedOutput": "NAME: novacart-release\nSTATUS: deployed"
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Inspect the Helm release",
          "commands": [
            "helm status novacart-release"
          ],
          "explanation": "Shows live status, revision, and namespace details for the release.",
          "expectedOutput": "STATUS: deployed"
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Inspect application resource usage",
          "commands": [
            "kubectl top pods"
          ],
          "explanation": "Reports live CPU and memory usage per Pod from Metrics Server.",
          "expectedOutput": "NAME   CPU(cores)   MEMORY(bytes)"
        },
        {
          "taskId": "task-7",
          "title": "Task 7 — Configure application autoscaling",
          "commands": [
            "kubectl autoscale deployment novacart-deployment --cpu-percent=70 --min=2 --max=6"
          ],
          "explanation": "Creates an HPA scaling `novacart-deployment` between 2 and 6 Pods targeting 70% CPU.",
          "expectedOutput": "horizontalpodautoscaler.autoscaling/novacart-deployment autoscaled"
        },
        {
          "taskId": "task-8",
          "title": "Task 8 — Verify autoscaling configuration",
          "commands": [
            "kubectl get hpa"
          ],
          "explanation": "Confirms HPA thresholds, current replicas, and min/max bounds.",
          "expectedOutput": "novacart-deployment   ...   70%   2   6   ..."
        },
        {
          "taskId": "task-9",
          "title": "Task 9 — Perform a rolling deployment",
          "commands": [
            "kubectl set image deployment/novacart-deployment nginx=nginx:1.26",
            "kubectl rollout status deployment/novacart-deployment"
          ],
          "explanation": "Rolls out `nginx:1.26` seamlessly and confirms healthy completion.",
          "expectedOutput": "deployment \"novacart-deployment\" successfully rolled out"
        }
      ],
      "verificationSteps": [
        "`novacart-release` Helm release reports `deployed`.",
        "HPA is active with target 70% CPU, min 2, max 6.",
        "Final rolling update to `nginx:1.26` succeeded."
      ],
      "troubleshooting": [
        "Run `helm repo add` before `helm search repo` or `helm install`.",
        "Ensure `novacart-release` is spelled exactly as requested."
      ]
    }
  }
};
