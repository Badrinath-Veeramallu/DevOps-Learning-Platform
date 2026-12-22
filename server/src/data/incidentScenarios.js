/**
 * Deep 5-Stage Incident Response Battle Scenarios
 * 5 complete, deeply interactive troubleshooting scenarios (Docker, Kubernetes, Linux, CI/CD, AWS).
 * Every scenario requires:
 *   1. INVESTIGATE: Collect evidence from interactive probes (relevant vs noisy probes with time cost).
 *   2. DIAGNOSE: Submit structured technical diagnosis (component, category, root cause, supporting evidence).
 *   3. TROUBLESHOOT: Edit the actual simulated configuration (YAML/INI/JSON) with backend validation.
 *   4. RECOVER: Execute operational recovery actions in the right sequence with real failure consequences.
 *   5. VERIFY: Run live verification checks to prove service availability before winning.
 */

const INCIDENT_SCENARIOS = [
  // =========================================================================
  // 0. DOCKER — Payment API Unable to Reach PostgreSQL Container (INC-101)
  // =========================================================================
  {
    id: "inc-docker-db-network",
    incidentCode: "INC-101",
    title: "Payment API Unable to Reach PostgreSQL Container",
    category: "Docker",
    severity: "SEV-1",
    affectedService: "payments-api",
    summary:
      "After a container host rebuild, payments-api returns HTTP 500 on all checkout requests while the PostgreSQL database container reports healthy.",
    impact: [
      "98.4% of checkout and payment authorization requests are failing.",
      "Customer carts are timing out at payment confirmation.",
      "Upstream API gateway is logging 503/500 spikes.",
    ],
    symptoms: [
      "Error rate surged to 98.4% immediately after container recreation.",
      "Response latency spiked to 3,120 ms due to connection timeouts.",
      "payments-api readiness probes fail while db-postgres stays Up (healthy).",
    ],
    objective:
      "Investigate running containers, logs, Docker networks, environment config, and PostgreSQL health to restore connectivity between payments-api and db-postgres.",
    initialHealth: "critical",
    initialMetrics: {
      cpuPct: 34,
      memoryPct: 48,
      requestRateRps: 142,
      errorRatePct: 98.4,
      availabilityPct: 1.6,
      latencyMs: 3120,
    },
    initialMetricsHistory: [
      { ts: "14:00", cpuPct: 24, memoryPct: 41, requestRateRps: 148, errorRatePct: 0.2, availabilityPct: 99.9, latencyMs: 45 },
      { ts: "14:01", cpuPct: 29, memoryPct: 44, requestRateRps: 145, errorRatePct: 48.0, availabilityPct: 52.0, latencyMs: 1450 },
      { ts: "14:02", cpuPct: 34, memoryPct: 48, requestRateRps: 142, errorRatePct: 98.4, availabilityPct: 1.6, latencyMs: 3120 },
    ],
    initialState: {
      configValid: false,
      networkRestored: false,
      verifiedHealthy: false,
    },
    investigationProbes: [
      {
        id: "probe_docker_ps",
        label: "Inspect Running Containers",
        actionLabel: "Inspect Running Containers",
        command: "docker ps -a",
        whyUseful: "Shows whether payments-api and db-postgres are running or crashed.",
        whatToLookFor: "Check STATUS for both payments-api and db-postgres.",
        nextGuidance: "Both containers are Up, though payments-api is unhealthy. Inspect Container Logs next to see why.",
        category: "Containers",
        timeCostSec: 3,
        isRelevant: true,
        summary: "payments-api is Up 42s (unhealthy); db-postgres and redis-cache are Up 18m (healthy).",
        details: {
          "payments-api": "Up 42s (unhealthy)",
          "db-postgres": "Up 18m (healthy)",
          "redis-cache": "Up 18m (healthy)",
        },
        log: { level: "INFO", component: "docker-ps", msg: "payments-api Up (unhealthy); db-postgres Up (healthy)" },
      },
      {
        id: "probe_docker_logs",
        label: "Inspect Container Logs",
        actionLabel: "Inspect Container Logs",
        command: "docker logs --tail 50 payments-api",
        whyUseful: "Reveals the exact database connection error thrown by payments-api.",
        whatToLookFor: "Look for getaddrinfo ENOTFOUND or ECONNREFUSED errors.",
        nextGuidance: "Logs show `getaddrinfo ENOTFOUND db-postgres`. Inspect Docker Networks to see why DNS fails.",
        termExplanation: "Docker's default `bridge` network does NOT support automatic container-name DNS; user-defined bridge networks do.",
        category: "Logs",
        timeCostSec: 4,
        isRelevant: true,
        summary: "payments-api logs: `pg-pool: getaddrinfo ENOTFOUND db-postgres` on every checkout request.",
        details: {
          error: "getaddrinfo ENOTFOUND db-postgres",
          healthcheck: "/healthz returning 503",
        },
        log: { level: "ERROR", component: "payments-api", msg: "pg-pool: getaddrinfo ENOTFOUND db-postgres" },
      },
      {
        id: "probe_docker_networks",
        label: "Inspect Docker Networks",
        actionLabel: "Inspect Docker Networks",
        command: "docker network ls && docker network inspect app-backend-net",
        whyUseful: "Checks which Docker bridge network each container is attached to.",
        whatToLookFor: "Verify whether payments-api and db-postgres share `app-backend-net`.",
        nextGuidance: "payments-api is on default `bridge` while db-postgres is on `app-backend-net`! Check Container Environment and PostgreSQL Health to confirm.",
        category: "Network",
        timeCostSec: 4,
        isRelevant: true,
        summary: "payments-api is attached to `bridge` (default), whereas db-postgres and redis-cache are on `app-backend-net`.",
        details: {
          "payments-api": "bridge (default - no embedded DNS)",
          "db-postgres": "app-backend-net (172.22.0.4)",
          "redis-cache": "app-backend-net (172.22.0.5)",
        },
        log: { level: "WARN", component: "docker-net", msg: "payments-api isolated on default bridge; missing from app-backend-net" },
      },
      {
        id: "probe_docker_env",
        label: "Inspect Container Environment",
        actionLabel: "Inspect Container Environment",
        command: "docker inspect --format '{{.Config.Env}}' payments-api",
        whyUseful: "Confirms whether DB_HOST and DB_PORT environment variables are configured properly.",
        whatToLookFor: "Verify DB_HOST=db-postgres and DB_PORT=5432.",
        nextGuidance: "DB_HOST=db-postgres is configured correctly — the hostname simply cannot resolve across separate networks.",
        category: "Configuration",
        timeCostSec: 3,
        isRelevant: true,
        summary: "Environment variables are valid: DB_HOST=db-postgres, DB_PORT=5432.",
        details: { DB_HOST: "db-postgres", DB_PORT: 5432, DB_NAME: "payments" },
        log: { level: "INFO", component: "docker-env", msg: "DB_HOST=db-postgres DB_PORT=5432 verified" },
      },
      {
        id: "probe_pg_health",
        label: "Inspect PostgreSQL Health",
        actionLabel: "Inspect PostgreSQL Health",
        command: "docker exec db-postgres pg_isready -U postgres",
        whyUseful: "Verifies whether PostgreSQL itself is accepting connections on port 5432.",
        whatToLookFor: "Confirm `accepting connections` status.",
        nextGuidance: "PostgreSQL is healthy and accepting connections! Submit your root-cause diagnosis in Stage 2.",
        category: "Dependencies",
        timeCostSec: 4,
        isRelevant: true,
        summary: "db-postgres:5432 - accepting connections (8/100 active connections, 0 errors).",
        details: { pg_isready: "accepting connections", port: 5432, activeConns: 8 },
        log: { level: "INFO", component: "db-postgres", msg: "pg_isready: accepting connections on 5432" },
      },
    ],
    requiredProbes: ["probe_docker_ps", "probe_docker_logs", "probe_docker_networks"],
    diagnosisOptions: {
      components: ["payments-api", "db-postgres", "redis-cache", "nginx-ingress"],
      categories: [
        "Network / DNS Isolation",
        "Resource Exhaustion (OOMKill)",
        "Database Crash",
        "Invalid Environment Variable",
      ],
      rootCauses: [
        {
          id: "rc_bridge_dns",
          label: "payments-api was started on default bridge instead of app-backend-net, breaking Docker DNS for db-postgres.",
        },
        {
          id: "rc_pg_down",
          label: "db-postgres crashed and is refusing connections on port 5432.",
        },
        {
          id: "rc_bad_env",
          label: "DB_HOST environment variable points to the wrong database name.",
        },
      ],
      correct: {
        affectedComponent: "payments-api",
        failureCategory: "Network / DNS Isolation",
        rootCauseId: "rc_bridge_dns",
        requiredEvidence: ["probe_docker_logs", "probe_docker_networks"],
      },
    },
    configEditor: {
      filename: "docker-compose.yml",
      language: "yaml",
      instructions:
        "Attach `payments-api` to `app-backend-net` under `networks:` in `docker-compose.yml` (replace `bridge`) so Docker embedded DNS resolves `db-postgres`.",
      initialContent: `services:
  payments-api:
    image: ghcr.io/devops/payments-api:v1.8
    networks:
      - bridge
    environment:
      DB_HOST: db-postgres
      DB_PORT: "5432"
networks:
  app-backend-net:
    driver: bridge`,
      validatorKey: "docker_network",
    },
    recoveryActions: [
      {
        id: "restart_only",
        label: "Restart payments-api Without Network Change",
        description: "Restart payments-api on the default bridge network.",
        requiresConfigFix: true,
        worsensOnUnfixedConfig: true,
      },
      {
        id: "recreate_with_network",
        label: "Recreate payments-api on app-backend-net",
        description: "Apply docker-compose.yml and attach payments-api to app-backend-net.",
        requiresConfigFix: true,
        completesRecovery: true,
      },
    ],
    verificationChecks: [
      { id: "v_net", label: "payments-api configured on app-backend-net", key: "configValid" },
      { id: "v_dns", label: "payments-api recreated & db-postgres DNS resolved", key: "networkRestored" },
      { id: "v_ok", label: "payments-api /healthz returning 200 OK", key: "verifiedHealthy" },
    ],
    initialLogs: [
      { ts: "14:02:11", level: "ERROR", component: "payments-api", msg: "pg-pool: getaddrinfo ENOTFOUND db-postgres" },
      { ts: "14:02:19", level: "WARN", component: "docker-health", msg: "Container payments-api failed /healthz check (503)" },
    ],
    initialTimeline: [
      { ts: "14:02:05", event: "payments-api container recreated on default bridge network" },
      { ts: "14:02:20", event: "Alertmanager triggered SEV-1 HighErrorRate on payments-api" },
    ],
    rootCauseSummary:
      "payments-api was recreated on Docker's default bridge network instead of app-backend-net, isolating it from Docker embedded DNS for db-postgres.",
    correctProcedure: [
      "Inspect running containers, container logs (ENOTFOUND db-postgres), and Docker networks.",
      "Diagnose Network / DNS Isolation on payments-api.",
      "Edit docker-compose.yml to attach payments-api to app-backend-net.",
      "Recreate payments-api and verify /healthz returns 200 OK.",
    ],
    whatYouLearned: {
      cause: "Docker's default bridge network does not provide automatic container-name DNS resolution.",
      evidenceUsed: "Container logs showed ENOTFOUND db-postgres while docker network inspect revealed payments-api was not on app-backend-net.",
      whyFixWorked: "Moving payments-api to app-backend-net enabled Docker embedded DNS to resolve db-postgres -> 172.22.0.4.",
      prevention: "Define shared user-defined networks declaratively in Docker Compose.",
    },
  },

  // =========================================================================
  // 1. DOCKER — Analytics Pipeline Degradation (OOMKilled Exit 137)
  // =========================================================================
  {
    id: "inc-docker-oom-restart",
    incidentCode: "INC-102",
    title: "Analytics Pipeline Degradation",
    category: "Docker",
    severity: "SEV-1",
    affectedService: "analytics-worker",
    summary:
      "The analytics processing service has started experiencing repeated container restarts. Incoming telemetry is accumulating, and the reporting service is receiving delayed data.",
    impact: [
      "Analytics processing is degraded across live dashboards.",
      "Kafka consumer lag is growing steadily.",
      "Downstream customer reports are delayed or unavailable.",
    ],
    symptoms: [
      "Memory utilization is pegged near 99.2% of the configured limit.",
      "Container restart count is climbing rapidly.",
      "Request and batch processing latency has spiked to 2,450 ms.",
    ],
    objective:
      "Investigate the pipeline outage, diagnose the root cause, repair the Docker Compose configuration, execute recovery, and verify stable telemetry processing.",
    initialHealth: "critical",
    initialMetrics: {
      cpuPct: 78,
      memoryPct: 99.2,
      requestRateRps: 64,
      errorRatePct: 74.0,
      availabilityPct: 26.0,
      latencyMs: 2450,
    },
    initialMetricsHistory: [
      { ts: "13:44", cpuPct: 36, memoryPct: 48.0, requestRateRps: 92, errorRatePct: 0.4, availabilityPct: 99.8, latencyMs: 92 },
      { ts: "13:45", cpuPct: 64, memoryPct: 94.5, requestRateRps: 74, errorRatePct: 42.0, availabilityPct: 58.0, latencyMs: 1480 },
      { ts: "13:46", cpuPct: 78, memoryPct: 99.2, requestRateRps: 64, errorRatePct: 74.0, availabilityPct: 26.0, latencyMs: 2450 },
    ],
    initialState: {
      configValid: false,
      workerRecreated: false,
      verifiedHealthy: false,
    },
    investigationProbes: [
      {
        id: "probe_container_status",
        label: "Container Status & Limits",
        actionLabel: "Inspect Container Status",
        command: "docker ps -a && docker inspect analytics-worker",
        whyUseful: "Shows whether the container is restarting, its exit code, and its cgroup memory ceiling.",
        whatToLookFor: "Look for Exit Code 137 (OOMKill) and compare peak memory against mem_limit.",
        nextGuidance: "The container is exiting with code 137 at 255.8Mi. Inspect Kernel & System Logs to confirm an OOMKill.",
        termExplanation: "Exit Code 137 means Linux killed the container process with SIGKILL because it exceeded its memory limit.",
        category: "Containers",
        timeCostSec: 4,
        isRelevant: true,
        summary: "analytics-worker is in a crash loop (Exit 137) at 255.8Mi / 256Mi memory limit (14 restarts).",
        details: {
          container: "analytics-worker",
          state: "Restarting (Exit Code 137 - SIGKILL)",
          restarts: 14,
          memLimit: "256m",
          peakMemory: "255.8Mi",
        },
        log: { level: "INFO", component: "probe", msg: "Inspected container status: analytics-worker Exit 137 at 255.8Mi/256Mi" },
      },
      {
        id: "probe_kernel_logs",
        label: "Kernel & System Logs",
        actionLabel: "Inspect Kernel Logs",
        command: "dmesg -T | grep -i oom",
        whyUseful: "Kernel logs record exact cgroup memory kill events.",
        whatToLookFor: "Look for total-vm size vs the 256m container limit.",
        nextGuidance: "Kernel OOMKill confirmed! Now inspect Application Telemetry Logs to see why memory spikes so high.",
        category: "Logs",
        timeCostSec: 4,
        isRelevant: true,
        summary: "Kernel OOM killer terminated Node worker process (total-vm: 512MB) inside memory cgroup.",
        details: {
          event: "Memory cgroup out of memory: Killed process 18 (node) total-vm:512MB",
          signal: "SIGKILL (137)",
        },
        log: { level: "ERROR", component: "kernel-oom", msg: "Memory cgroup out of memory: Killed process 18 (node) total-vm:512MB" },
      },
      {
        id: "probe_app_logs",
        label: "Application Telemetry Logs",
        actionLabel: "Inspect Application Logs",
        command: "docker logs --tail 50 analytics-worker",
        whyUseful: "Reveals batch sizes and heap allocation behavior inside the worker.",
        whatToLookFor: "Check BATCH_SIZE and backlog size.",
        nextGuidance: "You have collected enough evidence! Submit your root-cause diagnosis in Stage 2.",
        category: "Logs",
        timeCostSec: 4,
        isRelevant: true,
        summary: "Worker attempts to buffer BATCH_SIZE=5000 events per cycle, causing heap spikes above 420MB.",
        details: {
          backlog: "18,400 queued telemetry events",
          batchSize: 5000,
          heapSpike: "420MB+ per batch cycle",
        },
        log: { level: "WARN", component: "analytics-worker", msg: "Processing backlog 18,400 events with BATCH_SIZE=5000 (heap spike >420MB)" },
      },
      {
        id: "probe_kafka_deps",
        label: "Kafka & Downstream Dependencies",
        category: "Dependencies",
        timeCostSec: 5,
        isRelevant: true,
        summary: "kafka-broker is Up 4d (healthy, 14ms); reporting-api is degraded solely due to stale worker output.",
        details: {
          kafkaBroker: "Healthy (0 errors, 14ms)",
          reportingApi: "Degraded (waiting on analytics-worker)",
        },
        log: { level: "INFO", component: "deps-check", msg: "kafka-broker healthy; reporting-api waiting on analytics-worker" },
      },
      {
        id: "probe_dns_records",
        label: "Internal DNS & TLS Certificates",
        category: "Network",
        timeCostSec: 8,
        isRelevant: false,
        summary: "Internal DNS resolution and TLS certificates are valid and unaffected (no useful outage signal).",
        details: {
          dnsStatus: "OK (0.8ms)",
          tlsExpiry: "Valid for 142 days",
        },
        log: { level: "INFO", component: "net-probe", msg: "Checked DNS/TLS: no anomalies found (8s spent)" },
      },
    ],
    requiredProbes: ["probe_container_status", "probe_kernel_logs", "probe_app_logs"],
    diagnosisOptions: {
      components: ["analytics-worker", "kafka-broker", "reporting-api", "nginx-ingress"],
      categories: [
        "Resource Exhaustion (OOMKill)",
        "Network / DNS Isolation",
        "TLS Certificate Expiry",
        "Database Deadlock",
      ],
      rootCauses: [
        {
          id: "rc_oom_batch",
          label: "Container memory limit (256m) is below runtime heap needs and BATCH_SIZE=5000 spikes memory.",
        },
        {
          id: "rc_kafka_down",
          label: "Kafka broker crashed and is rejecting consumer group connections.",
        },
        {
          id: "rc_dns_fail",
          label: "analytics-worker cannot resolve kafka-broker DNS name.",
        },
      ],
      correct: {
        affectedComponent: "analytics-worker",
        failureCategory: "Resource Exhaustion (OOMKill)",
        rootCauseId: "rc_oom_batch",
        requiredEvidence: ["probe_container_status", "probe_kernel_logs"],
      },
    },
    configEditor: {
      filename: "docker-compose.yml",
      language: "yaml",
      instructions:
        "Raise analytics-worker memory limit to at least 1024m (or 1g) AND reduce BATCH_SIZE to <= 1000 so heap usage stays within bounds.",
      initialContent: `services:
  analytics-worker:
    image: ghcr.io/devops/analytics-worker:v2.1
    mem_limit: 256m
    restart: unless-stopped
    environment:
      KAFKA_BROKERS: kafka-broker:9092
      BATCH_SIZE: 5000
      NODE_OPTIONS: "--max-old-space-size=512"
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:9090/healthz"]
      interval: 15s`,
      validatorKey: "docker_oom",
    },
    recoveryActions: [
      {
        id: "restart_only",
        label: "Restart analytics-worker Container",
        description: "Restart the running container immediately without recreating from updated compose config.",
        requiresConfigFix: true,
        worsensOnUnfixedConfig: true,
      },
      {
        id: "recreate_worker",
        label: "Recreate analytics-worker with Updated Compose Config",
        description: "Apply the validated docker-compose.yml changes and recreate the container cleanly.",
        requiresConfigFix: true,
        completesRecovery: true,
      },
    ],
    verificationChecks: [
      { id: "v_cfg", label: "mem_limit >= 1024m and BATCH_SIZE <= 1000 applied", key: "configValid" },
      { id: "v_rec", label: "analytics-worker recreated cleanly (0 OOMKills)", key: "workerRecreated" },
      { id: "v_ver", label: "Health check & telemetry lag draining verified", key: "verifiedHealthy" },
    ],
    initialLogs: [
      { ts: "13:46:00", level: "ERROR", component: "docker-daemon", msg: "analytics-worker exited with code 137; restarting in 5s" },
      { ts: "13:46:04", level: "WARN", component: "reporting-api", msg: "Telemetry feed delayed by 4m 12s" },
    ],
    initialTimeline: [
      { ts: "13:45:10", event: "Deploy rel-309 updated analytics-worker configuration" },
      { ts: "13:46:00", event: "Alertmanager fired SEV-1 Analytics Pipeline Degradation" },
    ],
    rootCauseSummary:
      "Deploy rel-309 lowered mem_limit to 256m while NODE_OPTIONS (--max-old-space-size=512) and BATCH_SIZE=5000 caused heap spikes >420MB, triggering kernel OOMKills (Exit 137).",
    correctProcedure: [
      "Investigate container status, kernel OOM logs, and application batch logs.",
      "Diagnose Resource Exhaustion (OOMKill) on analytics-worker.",
      "Edit docker-compose.yml to set mem_limit >= 1024m (1g) and BATCH_SIZE <= 1000.",
      "Recreate analytics-worker with the updated configuration and run verification checks.",
    ],
    whatYouLearned: {
      cause: "Container memory cgroup limit (256m) was smaller than the Node heap ceiling and 5000-event batch buffers.",
      evidenceUsed: "Exit Code 137 in container status, cgroup OOM kill in kernel logs, and BATCH_SIZE=5000 heap spikes in app logs.",
      whyFixWorked: "Raising mem_limit to 1g+ and reducing BATCH_SIZE to <= 1000 prevented OOMKills while draining the Kafka backlog smoothly.",
      prevention: "Keep container mem_limit above --max-old-space-size + native overhead, and load-test batch sizes before production deploys.",
    },
  },

  // =========================================================================
  // 2. KUBERNETES — Service Selector Mismatch
  // =========================================================================
  {
    id: "inc-k8s-selector-mismatch",
    incidentCode: "INC-201",
    title: "Production Orders Service Returning 503 Zero Endpoints",
    category: "Kubernetes",
    severity: "SEV-1",
    affectedService: "orders-svc",
    summary:
      "All Ingress traffic to orders-svc returns 503 Service Temporarily Unavailable after a canary deployment update.",
    impact: [
      "100% of order placement and lookup requests return HTTP 503.",
      "Checkout webhooks are backing up in retry queues.",
    ],
    symptoms: [
      "Error rate is 100% at ingress-nginx.",
      "Pod CPU dropped to 12% because zero traffic reaches the pods.",
    ],
    objective:
      "Investigate pod labels and Kubernetes Service routing, diagnose why endpoints disappeared, fix the Service manifest, re-apply routing, and verify HTTP 200 recovery.",
    initialHealth: "critical",
    initialMetrics: {
      cpuPct: 12,
      memoryPct: 31,
      requestRateRps: 210,
      errorRatePct: 100.0,
      availabilityPct: 0.0,
      latencyMs: 1850,
    },
    initialMetricsHistory: [
      { ts: "10:11", cpuPct: 38, memoryPct: 39, requestRateRps: 205, errorRatePct: 0.1, availabilityPct: 99.9, latencyMs: 41 },
      { ts: "10:12", cpuPct: 15, memoryPct: 33, requestRateRps: 210, errorRatePct: 85.0, availabilityPct: 15.0, latencyMs: 1320 },
      { ts: "10:13", cpuPct: 12, memoryPct: 31, requestRateRps: 210, errorRatePct: 100.0, availabilityPct: 0.0, latencyMs: 1850 },
    ],
    initialState: {
      configValid: false,
      serviceApplied: false,
      verifiedHealthy: false,
    },
    investigationProbes: [
      {
        id: "probe_k8s_endpoints",
        label: "Inspect Endpoints",
        actionLabel: "Inspect Endpoints",
        command: "kubectl get endpoints orders-svc -n prod",
        whyUseful: "Checks whether the orders-svc Service has any active Pod IP endpoints registered.",
        whatToLookFor: "Look for <none> or missing Pod IP addresses.",
        nextGuidance: "Endpoints are <none>! Now Inspect Pods and Inspect Service to find out why pods aren't attached.",
        termExplanation: "Kubernetes Endpoints store the Pod IPs matched by a Service's selector; <none> causes immediate 503 errors.",
        category: "Network",
        timeCostSec: 4,
        isRelevant: true,
        summary: "Endpoints object orders-svc has <none> addresses (0 ready endpoints).",
        details: { service: "orders-svc", namespace: "prod", endpoints: "<none>" },
        log: { level: "WARN", component: "kube-proxy", msg: "EndpointSlice orders-svc-x9k2 has 0 ready endpoints (<none>)" },
      },
      {
        id: "probe_k8s_pods",
        label: "Inspect Pods",
        actionLabel: "Inspect Pods",
        command: "kubectl get pods -n prod",
        whyUseful: "Verifies whether orders-api pods are Running and passing Readiness probes.",
        whatToLookFor: "Check STATUS and READY columns for orders-api pods.",
        nextGuidance: "All 2 orders-api pods are Running (1/1 Ready). Inspect Service and Inspect Pod Labels to compare selectors.",
        category: "Pods",
        timeCostSec: 4,
        isRelevant: true,
        summary: "2/2 orders-api pods are Running (1/1 Ready) with 0 restarts.",
        details: { pods: "orders-api-7f9b8c-abc12, orders-api-7f9b8c-def34", ready: "1/1 Ready" },
        log: { level: "INFO", component: "kube-probe", msg: "2/2 orders-api pods Running (1/1 Ready)" },
      },
      {
        id: "probe_k8s_service",
        label: "Inspect Service",
        actionLabel: "Inspect Service",
        command: "kubectl describe svc orders-svc -n prod",
        whyUseful: "Reveals the exact label selector configured on orders-svc.",
        whatToLookFor: "Inspect the Selector field (app=orders-api, track=stable).",
        nextGuidance: "Service requires track=stable. Check Pod Labels to see if the new pods have that label.",
        category: "Service",
        timeCostSec: 4,
        isRelevant: true,
        summary: "Service orders-svc selector is { app: orders-api, track: stable } on port 80 -> 8080.",
        details: { name: "orders-svc", selector: "app=orders-api, track=stable", targetPort: 8080 },
        log: { level: "INFO", component: "kube-apiserver", msg: "Service orders-svc selector: app=orders-api, track=stable" },
      },
      {
        id: "probe_k8s_labels",
        label: "Inspect Pod Labels",
        actionLabel: "Inspect Pod Labels",
        command: "kubectl get pods -n prod --show-labels",
        whyUseful: "Shows the actual metadata.labels on the running orders-api pods.",
        whatToLookFor: "Compare pod labels against orders-svc spec.selector.",
        nextGuidance: "Pods carry app=orders-api, version=v2 — track=stable is missing! Submit your diagnosis in Stage 2.",
        category: "Pods",
        timeCostSec: 4,
        isRelevant: true,
        summary: "Running pods carry labels `app=orders-api, version=v2` (track=stable is absent).",
        details: { podLabels: "app=orders-api, version=v2", missingFromPods: "track=stable" },
        log: { level: "WARN", component: "kube-probe", msg: "Pod labels app=orders-api, version=v2 do not match track=stable" },
      },
      {
        id: "probe_k8s_deploy",
        label: "Inspect Deployment",
        actionLabel: "Inspect Deployment",
        command: "kubectl rollout history deployment/orders-api -n prod",
        whyUseful: "Shows recent canary deployment changes that altered Pod template labels.",
        whatToLookFor: "Check rev-18 canary label changes.",
        nextGuidance: "Canary rollout rev-18 removed track=stable from the Pod template.",
        category: "Deployment",
        timeCostSec: 4,
        isRelevant: true,
        summary: "Deployment rev-18 removed `track=stable` from pod template labels during canary update.",
        details: { revision: "rev-18", change: "Removed track=stable label from pod template" },
        log: { level: "INFO", component: "deployment-controller", msg: "rev-18 updated pod labels to version=v2" },
      },
    ],
    requiredProbes: ["probe_k8s_endpoints", "probe_k8s_pods", "probe_k8s_service", "probe_k8s_labels"],
    diagnosisOptions: {
      components: ["orders-svc", "orders-api pods", "ingress-nginx", "coredns"],
      categories: [
        "Service Discovery / Selector Mismatch",
        "ImagePullBackOff",
        "Node Disk Pressure",
        "OOMKill CrashLoop",
      ],
      rootCauses: [
        {
          id: "rc_selector",
          label: "Service orders-svc selector requires track=stable which is absent from running v2 pods.",
        },
        {
          id: "rc_crash",
          label: "orders-api pods are failing liveness probes and crashing.",
        },
        {
          id: "rc_coredns",
          label: "CoreDNS pods are down cluster-wide.",
        },
      ],
      correct: {
        affectedComponent: "orders-svc",
        failureCategory: "Service Discovery / Selector Mismatch",
        rootCauseId: "rc_selector",
        requiredEvidence: ["probe_k8s_pods", "probe_k8s_endpoints"],
      },
    },
    configEditor: {
      filename: "orders-service.yaml",
      language: "yaml",
      instructions:
        "Remove the stale `track: stable` selector from `spec.selector` so `orders-svc` selects `app: orders-api` pods.",
      initialContent: `apiVersion: v1
kind: Service
metadata:
  name: orders-svc
  namespace: prod
spec:
  type: ClusterIP
  selector:
    app: orders-api
    track: stable
  ports:
    - port: 80
      targetPort: 8080`,
      validatorKey: "k8s_selector",
    },
    recoveryActions: [
      {
        id: "delete_pods_only",
        label: "Delete & Recreate orders-api Pods",
        description: "Force-delete running orders-api pods without applying Service manifest.",
        requiresConfigFix: true,
        worsensOnUnfixedConfig: true,
      },
      {
        id: "apply_service_manifest",
        label: "Apply Updated orders-service.yaml & Sync Endpoints",
        description: "Apply the corrected Service selector to Kubernetes and populate EndpointSlices.",
        requiresConfigFix: true,
        completesRecovery: true,
      },
    ],
    verificationChecks: [
      { id: "v_sel", label: "orders-svc selector matches app: orders-api", key: "configValid" },
      { id: "v_ep", label: "EndpointSlice populated with 2 ready pods", key: "serviceApplied" },
      { id: "v_ing", label: "Ingress HTTP 200 traffic verified", key: "verifiedHealthy" },
    ],
    initialLogs: [
      { ts: "10:12:30", level: "ERROR", component: "ingress-nginx", msg: "503 Service Unavailable for prod/orders-svc" },
    ],
    initialTimeline: [
      { ts: "10:12:15", event: "Deployment rev-18 rolled out pods with version=v2" },
      { ts: "10:12:30", event: "orders-svc Endpoints dropped to <none>" },
    ],
    rootCauseSummary:
      "Deployment rev-18 removed the track=stable label from pods, leaving Service orders-svc with an unmatched selector and 0 endpoints.",
    correctProcedure: [
      "Inspect Pod labels and Service EndpointSlices.",
      "Diagnose Service Discovery / Selector Mismatch on orders-svc.",
      "Remove `track: stable` from `orders-service.yaml`.",
      "Apply the Service manifest and verify EndpointSlice + Ingress recovery.",
    ],
    whatYouLearned: {
      cause: "Kubernetes Services route strictly via label selectors; removing track=stable orphaned all pods.",
      evidenceUsed: "Pods showed 1/1 Ready while EndpointSlice had <none> addresses.",
      whyFixWorked: "Aligning spec.selector to app: orders-api immediately registered both pods.",
      prevention: "Validate Service selectors against Deployment pod templates in CI.",
    },
  },

  // =========================================================================
  // 3. LINUX — Disk Exhausted (/var/log) & Verbose Debug Config
  // =========================================================================
  {
    id: "inc-linux-disk-full",
    incidentCode: "INC-301",
    title: "Checkout API Failing Writes (100% Full /var Volume)",
    category: "Linux",
    severity: "SEV-1",
    affectedService: "checkout.service",
    summary:
      "checkout.service rejects transactions with ENOSPC: no space left on device while the systemd unit remains running.",
    impact: [
      "89.2% of checkout write transactions fail.",
      "Order write-ahead log (WAL) cannot persist new purchases.",
    ],
    symptoms: [
      "API returns HTTP 500 ENOSPC on order creation.",
      "Root filesystem / reports 100% usage.",
    ],
    objective:
      "Investigate disk consumption and service config, diagnose the runaway log growth, fix checkout.conf, reclaim disk space safely, and verify writes.",
    initialHealth: "critical",
    initialMetrics: {
      cpuPct: 41,
      memoryPct: 62,
      requestRateRps: 185,
      errorRatePct: 89.2,
      availabilityPct: 10.8,
      latencyMs: 1410,
    },
    initialMetricsHistory: [
      { ts: "08:12", cpuPct: 24, memoryPct: 49, requestRateRps: 190, errorRatePct: 0.1, availabilityPct: 99.9, latencyMs: 38 },
      { ts: "08:13", cpuPct: 33, memoryPct: 56, requestRateRps: 188, errorRatePct: 45.0, availabilityPct: 55.0, latencyMs: 760 },
      { ts: "08:14", cpuPct: 41, memoryPct: 62, requestRateRps: 185, errorRatePct: 89.2, availabilityPct: 10.8, latencyMs: 1410 },
    ],
    initialState: {
      configValid: false,
      diskRecovered: false,
      verifiedHealthy: false,
    },
    investigationProbes: [
      {
        id: "probe_df_du",
        label: "Filesystem & Disk Usage (df / du)",
        actionLabel: "Inspect Disk Usage",
        command: "df -h && du -sh /var/log/*",
        whyUseful: "Identifies which mounted filesystem is full and which file is consuming the space.",
        whatToLookFor: "Look for a volume at 100% and an oversized log file.",
        nextGuidance: "A 46.8 GB log file filled /. Inspect Systemd & Service Env Config to see why it grew unchecked.",
        termExplanation: "ENOSPC means 'No space left on device' — the process is alive, but disk writes fail.",
        category: "Storage",
        timeCostSec: 4,
        isRelevant: true,
        summary: "/dev/nvme0n1p1 mounted on / is 100% full; /var/log/checkout-debug.log is 46.8 GB.",
        details: { filesystem: "/dev/nvme0n1p1 (50GB)", used: "100% (0B free)", culprit: "/var/log/checkout-debug.log (46.8GB)" },
        log: { level: "CRITICAL", component: "node-exporter", msg: "Filesystem / is 100.0% full (/var/log/checkout-debug.log = 46.8GB)" },
      },
      {
        id: "probe_linux_logs",
        label: "Application & Journald Logs",
        category: "Logs",
        timeCostSec: 4,
        isRelevant: true,
        summary: "checkout.service failing WAL writes with ENOSPC while logging verbose DEBUG payloads.",
        details: { error: "ENOSPC: no space left on device, write '/var/lib/checkout/wal.log'" },
        log: { level: "ERROR", component: "checkout-service", msg: "ENOSPC: no space left on device, write '/var/lib/checkout/wal.log'" },
      },
      {
        id: "probe_systemd_cfg",
        label: "Systemd & Service Env Config",
        actionLabel: "Inspect Service Config",
        command: "cat /etc/checkout/checkout.conf",
        whyUseful: "Shows logging verbosity and rotation settings for checkout.service.",
        whatToLookFor: "Check LOG_LEVEL and LOG_ROTATE.",
        nextGuidance: "You have collected enough evidence! Proceed to Stage 2: Diagnose.",
        category: "Configuration",
        timeCostSec: 4,
        isRelevant: true,
        summary: "/etc/checkout/checkout.conf has LOG_LEVEL=DEBUG and LOG_ROTATE=disabled.",
        details: { configPath: "/etc/checkout/checkout.conf", logLevel: "DEBUG", logRotate: "disabled" },
        log: { level: "INFO", component: "systemd", msg: "Read /etc/checkout/checkout.conf: LOG_LEVEL=DEBUG, LOG_ROTATE=disabled" },
      },
      {
        id: "probe_cpu_irq",
        label: "CPU Steal & Interrupts",
        category: "System",
        timeCostSec: 7,
        isRelevant: false,
        summary: "CPU steal and hardware interrupts are normal (<1%).",
        details: { stealPct: "0.2%" },
        log: { level: "INFO", component: "sysstat", msg: "Checked CPU interrupts: normal (7s spent)" },
      },
    ],
    requiredProbes: ["probe_df_du", "probe_systemd_cfg"],
    diagnosisOptions: {
      components: ["checkout.service / /var/log", "postgresql.service", "nginx.service", "networkd"],
      categories: [
        "Storage Exhaustion (ENOSPC)",
        "Permission Denied",
        "Port Conflict",
        "CPU Starvation",
      ],
      rootCauses: [
        {
          id: "rc_debug_log_full",
          label: "LOG_LEVEL=DEBUG with LOG_ROTATE=disabled filled /var/log/checkout-debug.log to 100% disk.",
        },
        {
          id: "rc_db_lock",
          label: "Database connection pool deadlocked.",
        },
      ],
      correct: {
        affectedComponent: "checkout.service / /var/log",
        failureCategory: "Storage Exhaustion (ENOSPC)",
        rootCauseId: "rc_debug_log_full",
        requiredEvidence: ["probe_df_du", "probe_systemd_cfg"],
      },
    },
    configEditor: {
      filename: "/etc/checkout/checkout.conf",
      language: "ini",
      instructions:
        "Change `LOG_LEVEL=INFO` (or `WARN`) and `LOG_ROTATE=daily` so verbose debug logs stop filling the disk.",
      initialContent: `# Checkout Service Production Config
PORT=8080
WAL_DIR=/var/lib/checkout
LOG_FILE=/var/log/checkout-debug.log
LOG_LEVEL=DEBUG
LOG_ROTATE=disabled`,
      validatorKey: "linux_disk",
    },
    recoveryActions: [
      {
        id: "restart_only",
        label: "Restart checkout.service Only",
        description: "Restart systemd unit without truncating the 46.8 GB log file.",
        requiresConfigFix: true,
        worsensOnUnfixedConfig: true,
      },
      {
        id: "truncate_and_reload",
        label: "Truncate Oversized Log & Reload checkout.service",
        description: "Safely truncate /var/log/checkout-debug.log and reload checkout.service with INFO + daily logrotate.",
        requiresConfigFix: true,
        completesRecovery: true,
      },
    ],
    verificationChecks: [
      { id: "v_cfg", label: "LOG_LEVEL=INFO and LOG_ROTATE=daily configured", key: "configValid" },
      { id: "v_df", label: "Disk space reclaimed (<15% used) & service reloaded", key: "diskRecovered" },
      { id: "v_ok", label: "WAL writes and HTTP 200 checkout verified", key: "verifiedHealthy" },
    ],
    initialLogs: [
      { ts: "08:14:01", level: "ERROR", component: "checkout-service", msg: "ENOSPC: write '/var/lib/checkout/wal.log' failed" },
    ],
    initialTimeline: [
      { ts: "04:00:00", event: "LOG_LEVEL=DEBUG enabled in checkout.conf" },
      { ts: "08:14:01", event: "Disk hit 100% capacity" },
    ],
    rootCauseSummary:
      "LOG_LEVEL=DEBUG with LOG_ROTATE=disabled filled /var/log/checkout-debug.log to 46.8 GB (100% disk), causing ENOSPC write failures.",
    correctProcedure: [
      "Inspect disk usage (df/du) and /etc/checkout/checkout.conf.",
      "Diagnose Storage Exhaustion (ENOSPC).",
      "Update checkout.conf to LOG_LEVEL=INFO and LOG_ROTATE=daily.",
      "Truncate the oversized log, reload checkout.service, and verify WAL writes.",
    ],
    whatYouLearned: {
      cause: "Unrotated DEBUG logging exhausted the 50 GB root partition.",
      evidenceUsed: "df/du pinpointed /var/log/checkout-debug.log (46.8 GB) and checkout.conf showed LOG_LEVEL=DEBUG.",
      whyFixWorked: "Truncating freed space immediately while disabling DEBUG + enabling rotation prevented recurrence.",
      prevention: "Alert at 80% disk usage and enforce logrotate in base OS images.",
    },
  },

  // =========================================================================
  // 4. CI/CD — Broken Pipeline Gate & Missing Env Secret
  // =========================================================================
  {
    id: "inc-cicd-bad-env-deploy",
    incidentCode: "INC-402",
    title: "Production Web App Pointing to Localhost API After CI Deploy",
    category: "CI/CD",
    severity: "SEV-1",
    affectedService: "web-frontend",
    summary:
      "Users see Failed to fetch on login after CI/CD built and deployed the frontend bundle with missing production API configuration and skipped tests.",
    impact: [
      "94% of user login and API calls fail in production browsers.",
      "Backend API is healthy but receives no requests from build-884.",
    ],
    symptoms: [
      "Browser console reports VITE_API_URL is not configured.",
      "Synthetic login checks fail globally.",
    ],
    objective:
      "Investigate CI workflow and backend health, diagnose the pipeline misconfiguration, fix deploy.yml, trigger a clean rebuild, and verify synthetic login.",
    initialHealth: "critical",
    initialMetrics: {
      cpuPct: 14,
      memoryPct: 22,
      requestRateRps: 410,
      errorRatePct: 94.0,
      availabilityPct: 6.0,
      latencyMs: 2800,
    },
    initialMetricsHistory: [
      { ts: "16:09", cpuPct: 18, memoryPct: 24, requestRateRps: 405, errorRatePct: 0.1, availabilityPct: 99.9, latencyMs: 44 },
      { ts: "16:10", cpuPct: 14, memoryPct: 22, requestRateRps: 410, errorRatePct: 94.0, availabilityPct: 6.0, latencyMs: 2800 },
    ],
    initialState: {
      configValid: false,
      pipelineDeployed: false,
      verifiedHealthy: false,
    },
    investigationProbes: [
      {
        id: "probe_ci_logs",
        label: "CI/CD Build & Deploy Logs",
        actionLabel: "Inspect CI Logs",
        command: "gh run view build-884 --log",
        whyUseful: "Reveals build-time environment warnings and whether tests ran.",
        whatToLookFor: "Look for unset VITE_* variables and skipped jobs.",
        nextGuidance: "Build logs show VITE_API_URL was empty. Probe Backend API Health to confirm the API server itself is up.",
        termExplanation: "Vite inlines VITE_* variables at build time; if unset during CI build, the browser bundle cannot reach the API.",
        category: "Logs",
        timeCostSec: 4,
        isRelevant: true,
        summary: "build-884 ran `npm run build` with VITE_API_URL unset and skipped `test` stage.",
        details: { buildId: "build-884", warning: "VITE_API_URL empty during vite build", testStage: "bypassed" },
        log: { level: "ERROR", component: "ci-runner", msg: "VITE_API_URL unset during build-884; test stage was skipped" },
      },
      {
        id: "probe_backend_health",
        label: "Backend API Health Probe",
        actionLabel: "Probe Backend Health",
        command: "curl -i https://api.devops.example.com/api/health",
        whyUseful: "Confirms whether the backend is down or the frontend bundle is misconfigured.",
        whatToLookFor: "Check HTTP status code (200 OK vs 5xx).",
        nextGuidance: "Backend API is healthy (200 OK). Proceed to Stage 2: Diagnose.",
        category: "Dependencies",
        timeCostSec: 4,
        isRelevant: true,
        summary: "https://api.devops.example.com/api/health returns 200 OK (22ms).",
        details: { endpoint: "https://api.devops.example.com/api", status: "200 OK (0% errors)" },
        log: { level: "INFO", component: "synthetics", msg: "Backend API healthy at https://api.devops.example.com/api" },
      },
      {
        id: "probe_cdn_cache",
        label: "CDN Edge Cache Headers",
        category: "Network",
        timeCostSec: 7,
        isRelevant: false,
        summary: "CDN edge nodes are serving valid compressed assets with 200 OK.",
        details: { cacheHitRate: "98.4%" },
        log: { level: "INFO", component: "cdn-probe", msg: "CDN edge cache healthy (7s spent)" },
      },
    ],
    requiredProbes: ["probe_ci_logs", "probe_backend_health"],
    diagnosisOptions: {
      components: ["web-frontend CI pipeline", "backend-api", "mongodb-atlas", "cdn-dns"],
      categories: [
        "CI/CD Configuration & Build Env",
        "Database Outage",
        "Container OOMKill",
        "Security Group Block",
      ],
      rootCauses: [
        {
          id: "rc_vite_env_gate",
          label: "deploy.yml omitted VITE_API_URL=https://api.devops.example.com/api and removed the test gate.",
        },
        {
          id: "rc_backend_down",
          label: "backend-api server crashed on port 5000.",
        },
      ],
      correct: {
        affectedComponent: "web-frontend CI pipeline",
        failureCategory: "CI/CD Configuration & Build Env",
        rootCauseId: "rc_vite_env_gate",
        requiredEvidence: ["probe_ci_logs", "probe_backend_health"],
      },
    },
    configEditor: {
      filename: ".github/workflows/deploy.yml",
      language: "yaml",
      instructions:
        "Set `VITE_API_URL: https://api.devops.example.com/api` in build env AND add `test` to `deploy_prod` `needs` (e.g., `needs: [test, build]`).",
      initialContent: `jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - run: npm test
  build:
    runs-on: ubuntu-latest
    env:
      VITE_API_URL: ""
    steps:
      - run: npm run build
  deploy_prod:
    needs: [build]
    runs-on: ubuntu-latest`,
      validatorKey: "cicd_env",
    },
    recoveryActions: [
      {
        id: "purge_cdn_only",
        label: "Purge CDN Cache Only",
        description: "Invalidate CDN edge cache without rebuilding the bundle.",
        requiresConfigFix: true,
        worsensOnUnfixedConfig: true,
      },
      {
        id: "run_pipeline_deploy",
        label: "Trigger Clean CI/CD Rebuild & Deploy",
        description: "Run test -> build (with production VITE_API_URL) -> deploy_prod.",
        requiresConfigFix: true,
        completesRecovery: true,
      },
    ],
    verificationChecks: [
      { id: "v_cfg", label: "VITE_API_URL and test gate restored in deploy.yml", key: "configValid" },
      { id: "v_dep", label: "build-885 compiled and deployed cleanly", key: "pipelineDeployed" },
      { id: "v_ok", label: "Synthetic login probe passing (200 OK)", key: "verifiedHealthy" },
    ],
    initialLogs: [
      { ts: "16:10:42", level: "ERROR", component: "web-bundle", msg: "VITE_API_URL is not configured for production build" },
    ],
    initialTimeline: [
      { ts: "16:10:05", event: "build-884 compiled without VITE_API_URL" },
    ],
    rootCauseSummary:
      "deploy.yml built the Vite bundle with an empty VITE_API_URL and bypassed the test gate.",
    correctProcedure: [
      "Inspect CI logs and verify backend API health.",
      "Diagnose CI/CD Configuration & Build Env issue.",
      "Fix .github/workflows/deploy.yml with VITE_API_URL and `needs: [test, build]`.",
      "Trigger a clean rebuild/deploy and verify synthetic login.",
    ],
    whatYouLearned: {
      cause: "Vite bakes VITE_* env vars into static assets at build time; an empty secret broke production API calls.",
      evidenceUsed: "CI logs showed empty VITE_API_URL while backend health probe returned 200 OK.",
      whyFixWorked: "Restoring VITE_API_URL and rebuilding produced a valid bundle.",
      prevention: "Validate required production build env vars in CI before running `vite build`.",
    },
  },

  // =========================================================================
  // 5. AWS — ALB Security Group Rule Failure
  // =========================================================================
  {
    id: "inc-aws-alb-sg",
    incidentCode: "INC-501",
    title: "AWS ALB Returning 502/504 — All ECS Targets Unhealthy",
    category: "AWS",
    severity: "SEV-1",
    affectedService: "prod-web-alb",
    summary:
      "Application Load Balancer marks all 3 ECS tasks unhealthy after a Security Group modification.",
    impact: [
      "All public HTTPS traffic through prod-web-alb receives 502 Bad Gateway.",
      "3/3 ECS tasks are running but receive zero requests.",
    ],
    symptoms: [
      "ALB health checks time out on port 8080.",
      "ECS task CPU dropped to 8%.",
    ],
    objective:
      "Investigate ALB target health and VPC security groups, diagnose the blocked traffic path, repair ecs-security-group.json, sync ALB targets, and verify 3/3 Healthy.",
    initialHealth: "critical",
    initialMetrics: {
      cpuPct: 8,
      memoryPct: 35,
      requestRateRps: 275,
      errorRatePct: 100.0,
      availabilityPct: 0.0,
      latencyMs: 5000,
    },
    initialMetricsHistory: [
      { ts: "12:19", cpuPct: 33, memoryPct: 38, requestRateRps: 270, errorRatePct: 0.0, availabilityPct: 100.0, latencyMs: 41 },
      { ts: "12:20", cpuPct: 12, memoryPct: 36, requestRateRps: 275, errorRatePct: 70.0, availabilityPct: 30.0, latencyMs: 3200 },
      { ts: "12:21", cpuPct: 8, memoryPct: 35, requestRateRps: 275, errorRatePct: 100.0, availabilityPct: 0.0, latencyMs: 5000 },
    ],
    initialState: {
      configValid: false,
      targetsSynced: false,
      verifiedHealthy: false,
    },
    investigationProbes: [
      {
        id: "probe_alb_tg",
        label: "Target Group Health",
        actionLabel: "Inspect Target Group Health",
        command: "aws elbv2 describe-target-health --target-group-arn ecs-web-tg",
        whyUseful: "Shows whether ECS targets are registered and why the ALB marks them unhealthy.",
        whatToLookFor: "Look for RequestTimedOut and the health-check port.",
        nextGuidance: "Targets are timing out on port 8080. Inspect Security Group Rules next to check firewall ingress.",
        termExplanation: "An AWS Security Group acts as a virtual firewall; if the health-check port isn't allowed from the ALB's SG, targets fail.",
        category: "Load Balancer",
        timeCostSec: 4,
        isRelevant: true,
        summary: "0/3 targets healthy in ecs-web-tg: all ECS tasks fail health checks with RequestTimedOut on port 8080.",
        details: { targetGroup: "ecs-web-tg", healthyCount: "0/3", reason: "RequestTimedOut on port 8080" },
        log: { level: "ERROR", component: "aws-elbv2", msg: "0/3 targets healthy in ecs-web-tg: RequestTimedOut on port 8080" },
      },
      {
        id: "probe_vpc_sg",
        label: "Security Group Rules",
        actionLabel: "Inspect Security Group Rules",
        command: "aws ec2 describe-security-groups --group-ids sg-ecs-tasks",
        whyUseful: "Displays inbound ports and source security groups allowed on ECS tasks.",
        whatToLookFor: "Check whether TCP 8080 from sg-alb-public is permitted.",
        nextGuidance: "Port 8080 ingress from sg-alb-public is missing! You can inspect ALB Health Check Config or submit your diagnosis in Stage 2.",
        category: "Network",
        timeCostSec: 4,
        isRelevant: true,
        summary: "sg-ecs-tasks only allows inbound port 9000 from 10.0.0.0/8 instead of TCP 8080 from sg-alb-public.",
        details: { albSg: "sg-alb-public", ecsSg: "sg-ecs-tasks", currentIngress: "port 9000 (wrong port)" },
        log: { level: "WARN", component: "aws-ec2", msg: "sg-ecs-tasks missing TCP 8080 ingress from sg-alb-public" },
      },
      {
        id: "probe_alb_hc",
        label: "ALB Health Check Configuration",
        actionLabel: "Inspect ALB Health Checks",
        command: "aws elbv2 describe-target-groups --names ecs-web-tg",
        whyUseful: "Verifies the ALB health-check protocol, port, and path match the ECS container.",
        whatToLookFor: "Confirm HealthCheckPort (8080) and HealthCheckPath (/api/health).",
        nextGuidance: "ALB health-check config matches /api/health:8080 — the issue is network reachability, not path mismatch.",
        category: "Configuration",
        timeCostSec: 4,
        isRelevant: true,
        summary: "Target group ecs-web-tg probes HTTP GET /api/health on traffic port 8080 (Matcher: 200).",
        details: { protocol: "HTTP", port: "8080", path: "/api/health", matcher: "200" },
        log: { level: "INFO", component: "aws-elbv2", msg: "HealthCheck config verified: HTTP :8080 /api/health (200)" },
      },
      {
        id: "probe_ecs_tasks",
        label: "ECS Task Status",
        actionLabel: "Inspect ECS Tasks",
        command: "aws ecs describe-tasks --cluster prod --tasks ecs-task-01",
        whyUseful: "Checks whether the ECS containers themselves are crashing or running normally.",
        whatToLookFor: "Check lastStatus (RUNNING) and container port mappings (8080).",
        nextGuidance: "All 3 ECS tasks are RUNNING cleanly on port 8080 — the container process is healthy.",
        category: "Compute",
        timeCostSec: 4,
        isRelevant: true,
        summary: "3/3 ECS tasks are RUNNING on port 8080 with 0 container restarts and 8% CPU.",
        details: { desired: 3, running: 3, containerPort: 8080, restarts: 0 },
        log: { level: "INFO", component: "aws-ecs", msg: "3/3 ECS tasks RUNNING on port 8080 (0 restarts)" },
      },
      {
        id: "probe_app_logs",
        label: "Application Logs",
        actionLabel: "Inspect Application Logs",
        command: "aws logs tail /ecs/prod-web-api --since 10m",
        whyUseful: "Checks whether the app is receiving health-check requests or throwing errors.",
        whatToLookFor: "Look for incoming /api/health requests from the ALB.",
        nextGuidance: "Application logs show zero incoming /api/health requests — ALB probes are being dropped at the network/SG layer.",
        category: "Logs",
        timeCostSec: 4,
        isRelevant: true,
        summary: "App listening on 0.0.0.0:8080, but zero /api/health requests are reaching the containers.",
        details: { listening: "0.0.0.0:8080", healthRequestsSeen: 0, errors: 0 },
        log: { level: "WARN", component: "app-logs", msg: "No /api/health traffic reaching ECS tasks on port 8080" },
      },
    ],
    requiredProbes: ["probe_alb_tg", "probe_vpc_sg"],
    diagnosisOptions: {
      components: ["sg-ecs-tasks / prod-web-alb", "rds-postgres", "route53-dns", "s3-bucket"],
      categories: [
        "Network / Security Group Block",
        "IAM AccessDenied",
        "Container OOMKill",
        "Disk Full",
      ],
      rootCauses: [
        {
          id: "rc_sg_8080",
          label: "sg-ecs-tasks blocks TCP 8080 from sg-alb-public, causing ALB health checks to time out.",
        },
        {
          id: "rc_rds_fail",
          label: "RDS PostgreSQL failed over and closed connections.",
        },
      ],
      correct: {
        affectedComponent: "sg-ecs-tasks / prod-web-alb",
        failureCategory: "Network / Security Group Block",
        rootCauseId: "rc_sg_8080",
        requiredEvidence: ["probe_alb_tg", "probe_vpc_sg"],
      },
    },
    configEditor: {
      filename: "ecs-security-group.json",
      language: "json",
      instructions:
        'Update `ecs-security-group.json` so `fromPort` and `toPort` are `8080` and `sourceSecurityGroup` is `"sg-alb-public"` (never `"0.0.0.0/0"`).',
      initialContent: `{
  "securityGroupId": "sg-ecs-tasks",
  "ingressRules": [
    {
      "protocol": "tcp",
      "fromPort": 9000,
      "toPort": 9000,
      "sourceSecurityGroup": "10.0.0.0/8"
    }
  ]
}`,
      validatorKey: "aws_sg",
    },
    recoveryActions: [
      {
        id: "replace_ecs_tasks_only",
        label: "Replace ECS Tasks Without Applying SG",
        description: "Force new ECS deployment without updating sg-ecs-tasks.",
        requiresConfigFix: true,
        worsensOnUnfixedConfig: true,
      },
      {
        id: "apply_sg_and_recheck",
        label: "Apply Security Group Rule & Re-register ALB Targets",
        description: "Update sg-ecs-tasks ingress and trigger ALB health check re-evaluation.",
        requiresConfigFix: true,
        completesRecovery: true,
      },
    ],
    verificationChecks: [
      { id: "v_sg", label: "sg-ecs-tasks allows TCP 8080 from sg-alb-public", key: "configValid" },
      { id: "v_tg", label: "3/3 ECS targets Healthy in ecs-web-tg", key: "targetsSynced" },
      { id: "v_ok", label: "ALB returning HTTP 200 (0% 502s)", key: "verifiedHealthy" },
    ],
    initialLogs: [
      { ts: "12:21:00", level: "ERROR", component: "aws-elbv2", msg: "All targets in ecs-web-tg are unhealthy; returning 502 Bad Gateway" },
    ],
    initialTimeline: [
      { ts: "12:20:10", event: "Security Group sg-ecs-tasks modified" },
      { ts: "12:21:00", event: "ALB marked 3/3 ECS targets unhealthy" },
    ],
    rootCauseSummary:
      "sg-ecs-tasks only permitted port 9000 from 10.0.0.0/8, blocking ALB health checks on port 8080 from sg-alb-public.",
    correctProcedure: [
      "Inspect ALB target group timeouts and VPC Security Group rules.",
      "Diagnose Network / Security Group Block.",
      "Edit ecs-security-group.json to allow TCP 8080 from sg-alb-public.",
      "Apply the rule, re-check ALB targets, and verify 3/3 Healthy.",
    ],
    whatYouLearned: {
      cause: "Incorrect Security Group port/source blocked ALB health checks on port 8080.",
      evidenceUsed: "ALB logs reported RequestTimedOut on 8080 while sg-ecs-tasks only allowed port 9000.",
      whyFixWorked: "Scoping TCP 8080 ingress strictly to sg-alb-public restored health checks securely.",
      prevention: "Manage Security Groups via Terraform/IaC with drift detection.",
    },
  },

  // =========================================================================
  // 6. KUBERNETES — ImagePullBackOff (Progressive 5-Step Guided Investigation)
  // =========================================================================
  {
    id: "inc-k8s-imagepullbackoff",
    incidentCode: "INC-202",
    title: "Authentication Pods Failing to Start (ImagePullBackOff)",
    category: "Kubernetes",
    severity: "SEV-1",
    affectedService: "auth-service",
    summary:
      "Your authentication pods are failing to start after a rolling update. Two replicas cannot boot while one remaining pod is overloaded with all login traffic.",
    impact: [
      "62.5% of login and token refresh requests are failing or timing out.",
      "Remaining healthy replica is saturated at 86% CPU.",
    ],
    symptoms: [
      "2 of 3 replicas are not becoming Ready.",
      "Response latency jumped to 1,940 ms.",
    ],
    objective:
      "Investigate why the new authentication pods cannot start, compare with the previous working deployment, fix the deployment image, recover all 3 replicas, and verify health.",
    initialHealth: "critical",
    initialMetrics: {
      cpuPct: 86,
      memoryPct: 72,
      requestRateRps: 320,
      errorRatePct: 62.5,
      availabilityPct: 37.5,
      latencyMs: 1940,
    },
    initialMetricsHistory: [
      { ts: "09:49", cpuPct: 31, memoryPct: 45, requestRateRps: 310, errorRatePct: 0.1, availabilityPct: 99.9, latencyMs: 42 },
      { ts: "09:50", cpuPct: 68, memoryPct: 61, requestRateRps: 318, errorRatePct: 35.0, availabilityPct: 65.0, latencyMs: 980 },
      { ts: "09:51", cpuPct: 86, memoryPct: 72, requestRateRps: 320, errorRatePct: 62.5, availabilityPct: 37.5, latencyMs: 1940 },
    ],
    initialState: {
      configValid: false,
      deploymentApplied: false,
      verifiedHealthy: false,
    },
    investigationProbes: [
      {
        id: "probe_k8s_get_pods",
        label: "Inspect Pod Status",
        actionLabel: "Inspect Pods",
        command: "kubectl get pods -n prod",
        whyUseful: "Shows all auth-service pods and which ones are failing to become Ready.",
        whatToLookFor: "Look at the STATUS column for pods that are not Running.",
        nextGuidance: "The pods are not becoming ready (ImagePullBackOff). Inspect their events using `kubectl describe pod` to understand why.",
        termExplanation: "ImagePullBackOff means Kubernetes cannot successfully pull the container image from the registry and is backing off retries.",
        category: "Pods",
        timeCostSec: 3,
        isRelevant: true,
        summary: "auth-service-8a2f-22bb and 33cc are in ImagePullBackOff / ErrImagePull; 1 old pod is Running (1/1).",
        details: {
          "auth-service-6c9d-11aa": "1/1 Running (older ReplicaSet)",
          "auth-service-8a2f-22bb": "0/1 ImagePullBackOff",
          "auth-service-8a2f-33cc": "0/1 ErrImagePull",
        },
        log: { level: "WARN", component: "kube-probe", msg: "kubectl get pods: 2 pods in ImagePullBackOff/ErrImagePull" },
      },
      {
        id: "probe_k8s_describe_pod",
        label: "Examine Pod Events",
        actionLabel: "Inspect Pod Events",
        command: "kubectl describe pod auth-service-8a2f-22bb -n prod",
        whyUseful: "Pod Events show kubelet's exact reason for failing to pull or start the container.",
        whatToLookFor: "Look at the Events table for Failed / ErrImagePull messages.",
        nextGuidance: "The events indicate an image-pull problem (manifest unknown). Check container logs or inspect the Deployment image configuration.",
        category: "Events",
        timeCostSec: 4,
        isRelevant: true,
        summary: "Kubelet event: Failed to pull image 'ghcr.io/devops/auth:v2.4.99-typo': manifest unknown (404).",
        details: {
          eventType: "Warning Failed",
          reason: "ErrImagePull / ImagePullBackOff",
          message: "rpc error: manifest for ghcr.io/devops/auth:v2.4.99-typo not found",
        },
        log: { level: "ERROR", component: "kubelet", msg: "Failed to pull ghcr.io/devops/auth:v2.4.99-typo: manifest unknown" },
      },
      {
        id: "probe_k8s_logs",
        label: "Inspect Container Logs",
        actionLabel: "Check Container Logs",
        command: "kubectl logs auth-service-8a2f-22bb -n prod",
        whyUseful: "Checks whether the application process started and logged any startup errors.",
        whatToLookFor: "Notice if the container has ever started.",
        nextGuidance: "Application logs are unavailable because the container never started (image pull failed before container creation). Focus on Deployment configuration and history.",
        termExplanation: "A container cannot produce application logs if Kubernetes fails to pull its image first.",
        category: "Logs",
        timeCostSec: 3,
        isRelevant: true,
        summary: "Container logs unavailable: container 'auth' in pod auth-service-8a2f-22bb is waiting to start (ImagePullBackOff).",
        details: {
          stdout: "<unavailable — container has never started>",
          guidance: "Use kubectl describe pod events and Deployment YAML instead.",
        },
        log: { level: "INFO", component: "kubectl-logs", msg: "Container logs unavailable (waiting to start: ImagePullBackOff)" },
      },
      {
        id: "probe_k8s_deploy_cfg",
        label: "Inspect Deployment Configuration",
        actionLabel: "Inspect Deployment YAML",
        command: "kubectl get deployment auth-service -n prod -o yaml",
        whyUseful: "Shows the exact container image and tag currently configured in the Deployment.",
        whatToLookFor: "Check spec.template.spec.containers[0].image.",
        nextGuidance: "Compare the current image tag with the previous deployment using Deployment History.",
        category: "Configuration",
        timeCostSec: 4,
        isRelevant: true,
        summary: "Deployment currently specifies `image: ghcr.io/devops/auth:v2.4.99-typo`.",
        details: {
          deployment: "auth-service",
          configuredImage: "ghcr.io/devops/auth:v2.4.99-typo",
          replicas: 3,
        },
        log: { level: "INFO", component: "kube-apiserver", msg: "Deployment auth-service image is ghcr.io/devops/auth:v2.4.99-typo" },
      },
      {
        id: "probe_k8s_rollout_hist",
        label: "Compare Deployment History",
        actionLabel: "Check Rollout History",
        command: "kubectl rollout history deployment/auth-service -n prod",
        whyUseful: "Lets you compare the broken revision against the last known working image tag.",
        whatToLookFor: "Find the previous healthy revision and its image tag.",
        nextGuidance: "You have collected enough evidence! Submit your root-cause diagnosis in Stage 2.",
        category: "History",
        timeCostSec: 4,
        isRelevant: true,
        summary: "Revision 41 used `ghcr.io/devops/auth:v2.4.8` (Healthy); Revision 42 introduced `v2.4.99-typo` (Failed).",
        details: {
          "rev-41": "ghcr.io/devops/auth:v2.4.8 (Healthy)",
          "rev-42": "ghcr.io/devops/auth:v2.4.99-typo (Current - Failed)",
        },
        log: { level: "INFO", component: "deployment-controller", msg: "Rollout history: rev-41=v2.4.8 (Healthy), rev-42=v2.4.99-typo (Failed)" },
      },
    ],
    requiredProbes: ["probe_k8s_get_pods", "probe_k8s_describe_pod", "probe_k8s_deploy_cfg", "probe_k8s_rollout_hist"],
    diagnosisOptions: {
      components: ["auth-service Deployment", "coredns", "ingress-nginx", "worker-node-02"],
      categories: [
        "ImagePullBackOff / Invalid Image Tag",
        "Service Selector Mismatch",
        "Container OOMKill",
        "Disk Space Exhaustion",
      ],
      rootCauses: [
        {
          id: "rc_image_typo",
          label: "Deployment rev-42 references non-existent image tag v2.4.99-typo instead of verified tag v2.4.8.",
        },
        {
          id: "rc_node_full",
          label: "Worker node ran out of disk space and cannot schedule pods.",
        },
      ],
      correct: {
        affectedComponent: "auth-service Deployment",
        failureCategory: "ImagePullBackOff / Invalid Image Tag",
        rootCauseId: "rc_image_typo",
        requiredEvidence: ["probe_k8s_get_pods", "probe_k8s_describe_pod"],
      },
    },
    configEditor: {
      filename: "auth-deployment.yaml",
      language: "yaml",
      instructions:
        "Update the container `image` in `auth-deployment.yaml` from `ghcr.io/devops/auth:v2.4.99-typo` back to the verified working tag `ghcr.io/devops/auth:v2.4.8`.",
      initialContent: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: auth-service
  namespace: prod
spec:
  replicas: 3
  template:
    spec:
      containers:
        - name: auth
          image: ghcr.io/devops/auth:v2.4.99-typo
          ports:
            - containerPort: 8080`,
      validatorKey: "k8s_image_tag",
    },
    recoveryActions: [
      {
        id: "delete_failing_pods_only",
        label: "Delete Failing Pods Without Applying Deployment",
        description: "Delete ImagePullBackOff pods while Deployment still points to v2.4.99-typo.",
        requiresConfigFix: true,
        worsensOnUnfixedConfig: true,
      },
      {
        id: "apply_deployment_rollout",
        label: "Apply auth-deployment.yaml & Roll Out v2.4.8",
        description: "Apply the corrected Deployment manifest so Kubernetes pulls v2.4.8 and scales to 3/3 Ready.",
        requiresConfigFix: true,
        completesRecovery: true,
      },
    ],
    verificationChecks: [
      { id: "v_img", label: "auth-deployment.yaml uses verified image v2.4.8", key: "configValid" },
      { id: "v_roll", label: "Rollout completed (3/3 auth-service pods Ready)", key: "deploymentApplied" },
      { id: "v_ok", label: "Login traffic latency & error rate normalized", key: "verifiedHealthy" },
    ],
    initialLogs: [
      { ts: "09:50:12", level: "ERROR", component: "kubelet", msg: "Failed to pull ghcr.io/devops/auth:v2.4.99-typo: manifest unknown" },
    ],
    initialTimeline: [
      { ts: "09:50:00", event: "Deployment rev-42 triggered with tag v2.4.99-typo" },
      { ts: "09:50:30", event: "2/3 pods entered ImagePullBackOff" },
    ],
    rootCauseSummary:
      "Revision 42 configured non-existent image tag v2.4.99-typo, causing ImagePullBackOff on new pods and saturating the single old v2.4.8 pod.",
    correctProcedure: [
      "Run `kubectl get pods` and `kubectl describe pod` to observe ImagePullBackOff and manifest 404 events.",
      "Confirm container logs are unavailable because the container never started.",
      "Inspect Deployment YAML and rollout history to find last working tag `v2.4.8`.",
      "Update `auth-deployment.yaml` to `v2.4.8`, apply the rollout, and verify 3/3 Ready pods.",
    ],
    whatYouLearned: {
      cause: "An invalid image tag typo prevented kubelet from pulling the container image.",
      evidenceUsed: "kubectl describe pod events showed manifest unknown, while rollout history revealed v2.4.8 was healthy.",
      whyFixWorked: "Restoring v2.4.8 allowed kubelet to pull the image and bring 3/3 replicas Ready.",
      prevention: "Verify image digests exist in the registry during CI before updating Kubernetes manifests.",
    },
  },
];

function getIncidentById(scenarioId) {
  return INCIDENT_SCENARIOS.find((s) => s.id === scenarioId) || null;
}

function selectIncidentScenario(excludeIds = []) {
  const excluded = new Set((excludeIds || []).filter(Boolean));
  const candidates = INCIDENT_SCENARIOS.filter((s) => !excluded.has(s.id));
  const pool = candidates.length > 0 ? candidates : INCIDENT_SCENARIOS;
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx];
}

function sanitizeIncidentForClient(scenario, includeSolution = false) {
  if (!scenario) return null;
  const base = {
    challengeId: scenario.id,
    incidentCode: scenario.incidentCode,
    title: scenario.title,
    category: scenario.category,
    severity: scenario.severity,
    affectedService: scenario.affectedService,
    description: scenario.summary,
    impact: scenario.impact || [],
    symptoms: scenario.symptoms || [],
    objective: scenario.objective || "",
    investigationProbes: (scenario.investigationProbes || []).map((p) => ({
      id: p.id,
      label: p.label,
      description: p.whyUseful || p.description || "",
      actionLabel: p.actionLabel || `Run ${p.label}`,
      command: p.command || "",
      whyUseful: p.whyUseful || "",
      whatToLookFor: p.whatToLookFor || "",
      termExplanation: p.termExplanation || "",
      category: p.category,
      timeCostSec: p.timeCostSec || 4,
    })),
    diagnosisOptions: scenario.diagnosisOptions
      ? {
          components: scenario.diagnosisOptions.components || [],
          categories: scenario.diagnosisOptions.categories || [],
          rootCauses: scenario.diagnosisOptions.rootCauses || [],
        }
      : null,
    configEditor: scenario.configEditor
      ? {
          filename: scenario.configEditor.filename,
          language: scenario.configEditor.language,
          instructions: scenario.configEditor.instructions,
          initialContent: scenario.configEditor.initialContent,
        }
      : null,
    recoveryActions: (scenario.recoveryActions || []).map((a) => ({
      id: a.id,
      label: a.label,
      description: a.description,
    })),
    verificationChecks: (scenario.verificationChecks || []).map((v) => ({
      id: v.id,
      label: v.label,
    })),
    maxScore: 100,
  };

  if (includeSolution) {
    base.rootCauseSummary = scenario.rootCauseSummary;
    base.correctProcedure = scenario.correctProcedure;
    base.whatYouLearned = scenario.whatYouLearned || null;
  }

  return base;
}

module.exports = {
  INCIDENT_SCENARIOS,
  getIncidentById,
  selectIncidentScenario,
  sanitizeIncidentForClient,
};
