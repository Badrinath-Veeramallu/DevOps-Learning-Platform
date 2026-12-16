/**
 * Safe, deterministic virtual Kubernetes & Helm engine for the 7 NovaCart Assignments (47 tasks).
 * Zero child_process, exec, spawn, host kubectl/helm, or external cluster calls.
 */

const MAX_COMMAND_LENGTH = 300;
const FORBIDDEN_PATTERN = /&&|\|\||;|\||`|\$\(|<|>|\r|\n/;

function cloneState(state) {
  return JSON.parse(JSON.stringify(state || {}));
}

function ensureFlag(state, key) {
  if (!state.flags) state.flags = {};
  state.flags[key] = true;
}

function tokenizeCommand(raw) {
  if (typeof raw !== "string") return { error: "Command must be a string." };
  const trimmed = raw.trim();
  if (!trimmed) return { error: "Please enter a command." };
  if (trimmed.length > MAX_COMMAND_LENGTH) {
    return { error: `Command exceeds maximum length of ${MAX_COMMAND_LENGTH} characters.` };
  }
  if (FORBIDDEN_PATTERN.test(trimmed)) {
    return {
      error: "Chaining, pipes, redirection, subshells, and multi-line commands are disabled in this simulator.",
    };
  }
  const tokens = [];
  const regex = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let match;
  while ((match = regex.exec(trimmed)) !== null) {
    tokens.push(match[1] !== undefined ? match[1] : match[2] !== undefined ? match[2] : match[3]);
  }
  return { tokens, trimmed };
}

function parseArgs(tokens) {
  const positionals = [];
  const flags = {};
  const multiFlags = {};
  const valueFlags = new Set([
    "-n", "--namespace", "-l", "--selector", "--labels", "-o", "--output",
    "--image", "--replicas", "--name", "--port", "--target-port", "--type",
    "--from-literal", "--size", "--storage", "--mount-pvc", "--get-url",
    "--requests", "--limits", "--verb", "--resource", "--role", "--serviceaccount",
    "--cpu-percent", "--min", "--max", "--path",
  ]);

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.startsWith("--") && t.includes("=")) {
      const eq = t.indexOf("=");
      const k = t.slice(0, eq);
      const v = t.slice(eq + 1);
      flags[k] = v;
      if (!multiFlags[k]) multiFlags[k] = [];
      multiFlags[k].push(v);
    } else if (valueFlags.has(t)) {
      const v = tokens[i + 1] !== undefined ? tokens[++i] : "";
      flags[t] = v;
      if (!multiFlags[t]) multiFlags[t] = [];
      multiFlags[t].push(v);
    } else if (t.startsWith("-")) {
      flags[t] = true;
    } else {
      positionals.push(t);
    }
  }
  return { positionals, flags, multiFlags };
}

function normalizeResourceType(raw) {
  if (!raw) return "";
  const r = raw.toLowerCase();
  const map = {
    no: "nodes", node: "nodes", nodes: "nodes",
    ns: "namespaces", namespace: "namespaces", namespaces: "namespaces",
    po: "pods", pod: "pods", pods: "pods",
    deploy: "deployments", deployment: "deployments", deployments: "deployments",
    rs: "replicasets", replicaset: "replicasets", replicasets: "replicasets",
    svc: "services", service: "services", services: "services",
    ep: "endpoints", endpoint: "endpoints", endpoints: "endpoints",
    ing: "ingresses", ingress: "ingresses", ingresses: "ingresses",
    cm: "configmaps", configmap: "configmaps", configmaps: "configmaps",
    secret: "secrets", secrets: "secrets",
    pv: "persistentvolumes", persistentvolume: "persistentvolumes", persistentvolumes: "persistentvolumes",
    pvc: "persistentvolumeclaims", persistentvolumeclaim: "persistentvolumeclaims", persistentvolumeclaims: "persistentvolumeclaims",
    sa: "serviceaccounts", serviceaccount: "serviceaccounts", serviceaccounts: "serviceaccounts",
    role: "roles", roles: "roles",
    rolebinding: "rolebindings", rolebindings: "rolebindings",
    hpa: "hpa", horizontalpodautoscaler: "hpa", horizontalpodautoscalers: "hpa",
  };
  return map[r] || r;
}

function parseSelector(str) {
  if (!str || typeof str !== "string") return null;
  const out = {};
  for (const part of str.split(",")) {
    const [k, v] = part.split("=");
    if (k && v !== undefined) out[k.trim()] = v.trim();
  }
  return Object.keys(out).length ? out : null;
}

function matchesLabels(labels, selector) {
  if (!selector) return true;
  if (!labels) return false;
  return Object.entries(selector).every(([k, v]) => labels[k] === v);
}

function parseDeploymentTarget(positionals) {
  // Supports "deployment/novacart-deployment" or "deployment novacart-deployment"
  const first = positionals[0] || "";
  if (first.includes("/")) {
    const [kind, name] = first.split("/");
    return { kind: normalizeResourceType(kind), name };
  }
  return { kind: normalizeResourceType(first), name: positionals[1] || "" };
}

function formatLabels(labels) {
  const entries = Object.entries(labels || {});
  return entries.length ? entries.map(([k, v]) => `${k}=${v}`).join(",") : "<none>";
}

function getNs(flags) {
  return flags["-n"] || flags["--namespace"] || "default";
}

function computeEndpoints(state, svc) {
  const pods = (state.pods || []).filter(
    (p) => p.namespace === svc.namespace && p.status === "Running" && matchesLabels(p.labels, svc.selector)
  );
  return pods.map((p) => `${p.ip}:${svc.targetPort || svc.port}`);
}

function executeKubectlGet(state, positionals, flags) {
  const rawType = positionals[0];
  if (!rawType) return { ok: false, output: "You must specify the type of resource to get." };
  const rtype = normalizeResourceType(rawType);
  const nameFilter = positionals[1] || null;
  const allNs = Boolean(flags["-A"] || flags["--all-namespaces"]);
  const ns = getNs(flags);
  const selector = parseSelector(flags["-l"] || flags["--selector"]);
  const showLabels = Boolean(flags["--show-labels"]);

  if (rtype === "nodes") {
    ensureFlag(state, "listedNodes");
    const rows = (state.nodes || [])
      .filter((n) => !nameFilter || n.name === nameFilter)
      .map((n) => `${n.name.padEnd(16)} ${n.status.padEnd(8)} ${n.roles.padEnd(15)} ${n.age.padEnd(6)} ${n.version}`);
    return { ok: true, output: ["NAME             STATUS   ROLES           AGE    VERSION", ...rows].join("\n") };
  }

  if (rtype === "namespaces") {
    ensureFlag(state, "listedNamespaces");
    const rows = (state.namespaces || []).map((n) => `${n.padEnd(20)} Active   14d`);
    return { ok: true, output: ["NAME                 STATUS   AGE", ...rows].join("\n") };
  }

  if (rtype === "pods") {
    if (ns === "kube-system") ensureFlag(state, "listedKubeSystemPods");
    if (showLabels) ensureFlag(state, "shownPodLabels");
    if (ns === "development" && selector?.app === "backend") ensureFlag(state, "selectedBackendByLabel");
    ensureFlag(state, "listedPods");

    const list = (state.pods || []).filter(
      (p) =>
        (allNs || p.namespace === ns) &&
        (!nameFilter || p.name === nameFilter) &&
        matchesLabels(p.labels, selector)
    );
    if (list.length === 0) {
      return { ok: true, output: `No resources found in ${ns} namespace.` };
    }
    const header = showLabels
      ? "NAME                                    READY   STATUS    RESTARTS   AGE   LABELS"
      : "NAME                                    READY   STATUS    RESTARTS   AGE";
    const rows = list.map((p) => {
      const base = `${p.name.padEnd(39)} ${p.ready.padEnd(7)} ${p.status.padEnd(9)} ${String(p.restarts).padEnd(10)} 2m`;
      return showLabels ? `${base} ${formatLabels(p.labels)}` : base;
    });
    return { ok: true, output: [header, ...rows].join("\n") };
  }

  if (rtype === "deployments") {
    ensureFlag(state, "listedDeployments");
    const list = (state.deployments || []).filter(
      (d) => (allNs || d.namespace === ns) && (!nameFilter || d.name === nameFilter)
    );
    if (!list.length) return { ok: true, output: `No resources found in ${ns} namespace.` };
    const header = "NAME                  READY   UP-TO-DATE   AVAILABLE   AGE";
    const rows = list.map(
      (d) =>
        `${d.name.padEnd(21)} ${d.availableReplicas}/${d.replicas}     ${String(d.replicas).padEnd(12)} ${String(d.availableReplicas).padEnd(11)} 3m`
    );
    return { ok: true, output: [header, ...rows].join("\n") };
  }

  if (rtype === "services") {
    if (ns === "kube-system") ensureFlag(state, "inspectedDns");
    ensureFlag(state, "listedServices");
    const list = (state.services || []).filter(
      (s) => (allNs || s.namespace === ns) && (!nameFilter || s.name === nameFilter)
    );
    if (!list.length) return { ok: true, output: `No resources found in ${ns} namespace.` };
    const header = "NAME               TYPE        CLUSTER-IP     EXTERNAL-IP   PORT(S)        AGE";
    const rows = list.map((s) => {
      const portStr = s.nodePort ? `${s.port}:${s.nodePort}/TCP` : `${s.port}/TCP`;
      return `${s.name.padEnd(18)} ${s.type.padEnd(11)} ${s.clusterIP.padEnd(14)} <none>        ${portStr.padEnd(14)} 5m`;
    });
    return { ok: true, output: [header, ...rows].join("\n") };
  }

  if (rtype === "endpoints") {
    ensureFlag(state, "inspectedEndpoints");
    const list = (state.services || []).filter(
      (s) => (allNs || s.namespace === ns) && (!nameFilter || s.name === nameFilter)
    );
    if (!list.length) return { ok: true, output: `No resources found in ${ns} namespace.` };
    const header = "NAME               ENDPOINTS                        AGE";
    const rows = list.map((s) => {
      const eps = s.name === "kubernetes" ? ["192.168.49.2:6443"] : computeEndpoints(state, s);
      return `${s.name.padEnd(18)} ${(eps.join(",") || "<none>").padEnd(32)} 5m`;
    });
    return { ok: true, output: [header, ...rows].join("\n") };
  }

  if (rtype === "ingresses") {
    ensureFlag(state, "listedIngresses");
    const list = (state.ingresses || []).filter((i) => allNs || i.namespace === ns);
    if (!list.length) return { ok: true, output: `No resources found in ${ns} namespace.` };
    const header = "NAME               CLASS   HOSTS             ADDRESS        PORTS   AGE";
    const rows = list.map(
      (i) => `${i.name.padEnd(18)} ${i.className.padEnd(7)} ${i.hosts.join(",").padEnd(17)} ${i.address.padEnd(14)} ${i.ports.padEnd(7)} 5m`
    );
    return { ok: true, output: [header, ...rows].join("\n") };
  }

  if (rtype === "configmaps") {
    ensureFlag(state, "inspectedConfigMap");
    const list = (state.configMaps || []).filter((c) => c.namespace === ns && (!nameFilter || c.name === nameFilter));
    if (!list.length) return { ok: true, output: `No resources found in ${ns} namespace.` };
    const header = "NAME              DATA   AGE";
    const rows = list.map((c) => `${c.name.padEnd(17)} ${String(Object.keys(c.data || {}).length).padEnd(6)} 2m`);
    return { ok: true, output: [header, ...rows].join("\n") };
  }

  if (rtype === "secrets") {
    ensureFlag(state, "inspectedSecret");
    const list = (state.secrets || []).filter((s) => s.namespace === ns && (!nameFilter || s.name === nameFilter));
    if (!list.length) return { ok: true, output: `No resources found in ${ns} namespace.` };
    const header = "NAME              TYPE     DATA   AGE";
    const rows = list.map((s) => `${s.name.padEnd(17)} Opaque   ${String(Object.keys(s.data || {}).length).padEnd(6)} 2m`);
    return { ok: true, output: [header, ...rows].join("\n") };
  }

  if (rtype === "persistentvolumeclaims") {
    ensureFlag(state, "inspectedPvc");
    const list = (state.pvcs || []).filter((p) => p.namespace === ns && (!nameFilter || p.name === nameFilter));
    if (!list.length) return { ok: true, output: `No resources found in ${ns} namespace.` };
    const header = "NAME               STATUS   VOLUME           CAPACITY   ACCESS MODES   AGE";
    const rows = list.map(
      (p) => `${p.name.padEnd(18)} ${p.status.padEnd(8)} ${p.volume.padEnd(16)} ${p.capacity.padEnd(10)} ${p.accessModes.padEnd(14)} 2m`
    );
    return { ok: true, output: [header, ...rows].join("\n") };
  }

  if (rtype === "serviceaccounts") {
    const list = (state.serviceAccounts || []).filter((s) => s.namespace === ns);
    const header = "NAME                       SECRETS   AGE";
    const rows = list.map((s) => `${s.name.padEnd(26)} 0         2m`);
    return { ok: true, output: [header, ...rows].join("\n") };
  }

  if (rtype === "roles") {
    const list = (state.roles || []).filter((r) => r.namespace === ns);
    const header = "NAME         CREATED AT";
    const rows = list.map((r) => `${r.name.padEnd(12)} 2026-12-15T10:00:00Z`);
    return { ok: true, output: list.length ? [header, ...rows].join("\n") : `No resources found in ${ns} namespace.` };
  }

  if (rtype === "rolebindings") {
    const list = (state.roleBindings || []).filter((rb) => rb.namespace === ns);
    const header = "NAME                  ROLE              AGE";
    const rows = list.map((rb) => `${rb.name.padEnd(21)} Role/${rb.role.padEnd(12)} 2m`);
    return { ok: true, output: list.length ? [header, ...rows].join("\n") : `No resources found in ${ns} namespace.` };
  }

  if (rtype === "hpa") {
    ensureFlag(state, "inspectedHpa");
    const list = (state.hpas || []).filter((h) => h.namespace === ns && (!nameFilter || h.name === nameFilter));
    if (!list.length) return { ok: true, output: `No resources found in ${ns} namespace.` };
    const header = "NAME                  REFERENCE                        TARGETS   MINPODS   MAXPODS   REPLICAS   AGE";
    const rows = list.map(
      (h) =>
        `${h.name.padEnd(21)} Deployment/${h.target.padEnd(21)} 18%/${h.cpuPercent}%   ${String(h.min).padEnd(9)} ${String(h.max).padEnd(9)} ${String(h.min).padEnd(10)} 1m`
    );
    return { ok: true, output: [header, ...rows].join("\n") };
  }

  return { ok: false, output: `error: the server doesn't have a resource type "${rawType}"` };
}

function executeKubectlDescribe(state, positionals, flags) {
  const rtype = normalizeResourceType(positionals[0]);
  const name = positionals[1];
  const ns = getNs(flags);
  if (!rtype || !name) return { ok: false, output: "Usage: kubectl describe <resource> <name>" };

  if (rtype === "nodes") {
    const n = (state.nodes || []).find((x) => x.name === name);
    if (!n) return { ok: false, output: `Error from server (NotFound): nodes "${name}" not found` };
    ensureFlag(state, "describedNode");
    return {
      ok: true,
      output: `Name:               ${n.name}\nRoles:              ${n.roles}\nAddresses:          InternalIP: ${n.ip}\nConditions:\n  Ready             True   KubeletReady\nSystem Info:\n  Kubelet Version:  ${n.version}`,
    };
  }

  if (rtype === "pods") {
    const p = (state.pods || []).find((x) => x.name === name && x.namespace === ns);
    if (!p) return { ok: false, output: `Error from server (NotFound): pods "${name}" not found` };
    if (p.namespace === "kube-system") ensureFlag(state, "describedKubeSystemPod");
    if (p.name === "novacart-web") ensureFlag(state, "describedNovacartWeb");
    if (p.mountPvc) ensureFlag(state, "verifiedStorageMount");
    ensureFlag(state, "describedPod");
    const mountLine = p.mountPvc
      ? `\nMounts:\n  ${p.mountPath} from ${p.mountPvc} (rw)\nVolumes:\n  ${p.mountPvc}:\n    Type:       PersistentVolumeClaim\n    ClaimName:  ${p.mountPvc}`
      : "";
    return {
      ok: true,
      output: `Name:         ${p.name}\nNamespace:    ${p.namespace}\nNode:         ${p.node}\nLabels:       ${formatLabels(p.labels)}\nStatus:       ${p.status}\nIP:           ${p.ip}\nContainers:\n  app:\n    Image:    ${p.image}\n    Ready:    True\n    Restarts: ${p.restarts}${mountLine}`,
    };
  }

  if (rtype === "services") {
    const s = (state.services || []).find((x) => x.name === name && x.namespace === ns);
    if (!s) return { ok: false, output: `Error from server (NotFound): services "${name}" not found` };
    if (s.name === "novacart-service") {
      ensureFlag(state, "inspectedEndpoints");
      ensureFlag(state, "troubleshotService");
    }
    const eps = computeEndpoints(state, s);
    return {
      ok: true,
      output: `Name:              ${s.name}\nNamespace:         ${s.namespace}\nSelector:          ${formatLabels(s.selector)}\nType:              ${s.type}\nIP:                ${s.clusterIP}\nPort:              ${s.port}/TCP\nTargetPort:        ${s.targetPort}/TCP\nEndpoints:         ${eps.join(", ") || "<none>"}`,
    };
  }

  if (rtype === "configmaps") {
    const c = (state.configMaps || []).find((x) => x.name === name && x.namespace === ns);
    if (!c) return { ok: false, output: `Error from server (NotFound): configmaps "${name}" not found` };
    ensureFlag(state, "inspectedConfigMap");
    const dataLines = Object.entries(c.data || {}).map(([k, v]) => `${k}:\n----\n${v}`);
    return {
      ok: true,
      output: `Name:         ${c.name}\nNamespace:    ${c.namespace}\n\nData\n====\n${dataLines.join("\n")}`,
    };
  }

  if (rtype === "secrets") {
    const s = (state.secrets || []).find((x) => x.name === name && x.namespace === ns);
    if (!s) return { ok: false, output: `Error from server (NotFound): secrets "${name}" not found` };
    ensureFlag(state, "inspectedSecret");
    const dataLines = Object.entries(s.data || {}).map(
      ([k, v]) => `${k}:  ${String(v).length} bytes`
    );
    return {
      ok: true,
      output: `Name:         ${s.name}\nNamespace:    ${s.namespace}\nType:         Opaque\n\nData\n====\n${dataLines.join("\n")}`,
    };
  }

  if (rtype === "persistentvolumeclaims") {
    const p = (state.pvcs || []).find((x) => x.name === name && x.namespace === ns);
    if (!p) return { ok: false, output: `Error from server (NotFound): persistentvolumeclaims "${name}" not found` };
    ensureFlag(state, "inspectedPvc");
    return {
      ok: true,
      output: `Name:          ${p.name}\nNamespace:     ${p.namespace}\nStatus:        ${p.status}\nVolume:        ${p.volume}\nCapacity:      ${p.capacity}\nAccess Modes:  ${p.accessModes}`,
    };
  }

  if (rtype === "hpa") {
    const h = (state.hpas || []).find((x) => x.name === name && x.namespace === ns);
    if (!h) return { ok: false, output: `Error from server (NotFound): horizontalpodautoscalers "${name}" not found` };
    ensureFlag(state, "inspectedHpa");
    return {
      ok: true,
      output: `Name:                       ${h.name}\nReference:                  Deployment/${h.target}\nMetrics:                    18% / ${h.cpuPercent}%\nMin replicas:               ${h.min}\nMax replicas:               ${h.max}\nCurrent replicas:           ${h.min}`,
    };
  }

  return { ok: false, output: `Describe not supported for resource type "${rtype}".` };
}

function executeKubectl(state, tokens) {
  const sub = tokens[0];
  if (!sub) return { ok: false, output: "kubectl controls the Kubernetes cluster manager." };
  const { positionals, flags, multiFlags } = parseArgs(tokens.slice(1));
  const ns = getNs(flags);

  if (sub === "version") {
    ensureFlag(state, "checkedKubectlVersion");
    return {
      ok: true,
      output: "Client Version: v1.30.2\nKustomize Version: v5.0.4-0.20230601165947-6ce0bf390ce3\nServer Version: v1.30.2",
    };
  }

  if (sub === "cluster-info") {
    ensureFlag(state, "checkedClusterInfo");
    return {
      ok: true,
      output:
        "Kubernetes control plane is running at https://192.168.49.2:8443\nCoreDNS is running at https://192.168.49.2:8443/api/v1/namespaces/kube-system/services/kube-dns:dns/proxy",
    };
  }

  if (sub === "config") {
    if (positionals[0] === "current-context") {
      ensureFlag(state, "checkedCurrentContext");
      return { ok: true, output: state.currentContext || "novacart-cluster" };
    }
    return { ok: false, output: `Unsupported kubectl config subcommand: ${positionals[0] || ""}` };
  }

  if (sub === "get") return executeKubectlGet(state, positionals, flags);
  if (sub === "describe") return executeKubectlDescribe(state, positionals, flags);

  if (sub === "create") {
    const rtype = normalizeResourceType(positionals[0]);
    const name = positionals[1];

    if (rtype === "namespaces") {
      if (!name) return { ok: false, output: "error: name must be specified" };
      if (!state.namespaces.includes(name)) state.namespaces.push(name);
      return { ok: true, output: `namespace/${name} created` };
    }

    if (rtype === "deployments") {
      if (!name) return { ok: false, output: "error: deployment name is required" };
      const image = flags["--image"];
      if (!image) return { ok: false, output: "error: --image must be specified" };
      if (!state.deployments) state.deployments = [];
      if (state.deployments.some((d) => d.name === name && d.namespace === ns)) {
        return { ok: false, output: `Error from server (AlreadyExists): deployments.apps "${name}" already exists` };
      }
      state.deployments.push({
        name,
        namespace: ns,
        image,
        containerName: image.split(":")[0],
        replicas: 1,
        availableReplicas: 1,
        revision: 1,
        history: [{ revision: 1, image }],
        labels: { app: name },
        readinessProbe: null,
        livenessProbe: null,
        resources: { requests: null, limits: null },
      });
      state.pods.push({
        name: `${name}-7c9d5b-${Math.random().toString(36).slice(2, 7)}`,
        namespace: ns,
        image,
        status: "Running",
        ready: "1/1",
        restarts: 0,
        node: "worker-01",
        ip: `10.244.1.${state.pods.length + 15}`,
        labels: { app: name },
      });
      return { ok: true, output: `deployment.apps/${name} created` };
    }

    if (rtype === "configmaps") {
      if (!name) return { ok: false, output: "error: ConfigMap name is required" };
      const literals = multiFlags["--from-literal"] || [];
      const data = {};
      for (const item of literals) {
        const eq = item.indexOf("=");
        if (eq > 0) data[item.slice(0, eq)] = item.slice(eq + 1);
      }
      if (!Object.keys(data).length) {
        return { ok: false, output: "Provide configuration entries with --from-literal=KEY=VALUE." };
      }
      state.configMaps.push({ name, namespace: ns, data });
      return { ok: true, output: `configmap/${name} created` };
    }

    if (rtype === "secrets") {
      const secretType = name; // e.g. "generic"
      const secretName = positionals[2] || name;
      if (!secretName || (secretType === "generic" && !positionals[2])) {
        return { ok: false, output: "Usage: kubectl create secret generic <name> --from-literal=KEY=VAL" };
      }
      const literals = multiFlags["--from-literal"] || [];
      const data = {};
      for (const item of literals) {
        const eq = item.indexOf("=");
        if (eq > 0) data[item.slice(0, eq)] = item.slice(eq + 1);
      }
      if (!Object.keys(data).length) {
        return { ok: false, output: "Provide secret entries with --from-literal=KEY=VALUE." };
      }
      state.secrets.push({ name: secretName, namespace: ns, data });
      return { ok: true, output: `secret/${secretName} created` };
    }

    if (rtype === "persistentvolumeclaims") {
      if (!name) return { ok: false, output: "Usage: kubectl create pvc <name> --size=1Gi" };
      const size = flags["--size"] || flags["--storage"];
      if (!size) return { ok: false, output: "Specify requested storage with --size=1Gi." };
      state.pvcs.push({
        name,
        namespace: ns,
        status: "Bound",
        volume: "pv-novacart-01",
        capacity: size,
        accessModes: "RWO",
      });
      return { ok: true, output: `persistentvolumeclaim/${name} created` };
    }

    if (rtype === "serviceaccounts") {
      if (!name) return { ok: false, output: "error: ServiceAccount name required" };
      state.serviceAccounts.push({ name, namespace: ns });
      return { ok: true, output: `serviceaccount/${name} created` };
    }

    if (rtype === "roles") {
      if (!name) return { ok: false, output: "error: Role name required" };
      const verbs = String(flags["--verb"] || "").split(",").filter(Boolean);
      const resource = normalizeResourceType(flags["--resource"]);
      if (!verbs.length || !resource) {
        return { ok: false, output: "Specify --verb=get,list,watch and --resource=pods." };
      }
      state.roles.push({ name, namespace: ns, verbs, resource });
      return { ok: true, output: `role.rbac.authorization.k8s.io/${name} created` };
    }

    if (rtype === "rolebindings") {
      if (!name) return { ok: false, output: "error: RoleBinding name required" };
      const roleName = flags["--role"];
      const saRef = flags["--serviceaccount"] || "";
      const saName = saRef.includes(":") ? saRef.split(":")[1] : saRef;
      if (!roleName || !saName) {
        return { ok: false, output: "Specify --role=<role> and --serviceaccount=<ns>:<sa>." };
      }
      if (!(state.roles || []).some((r) => r.name === roleName)) {
        return { ok: false, output: `Error: Role "${roleName}" does not exist in namespace "${ns}".` };
      }
      if (!(state.serviceAccounts || []).some((s) => s.name === saName)) {
        return { ok: false, output: `Error: ServiceAccount "${saName}" does not exist.` };
      }
      state.roleBindings.push({ name, namespace: ns, role: roleName, serviceAccount: saName });
      return { ok: true, output: `rolebinding.rbac.authorization.k8s.io/${name} created` };
    }

    return { ok: false, output: `Unsupported kubectl create resource: ${positionals[0] || ""}` };
  }

  if (sub === "run") {
    const name = positionals[0];
    const image = flags["--image"];
    if (!name || !image) return { ok: false, output: "Usage: kubectl run <name> --image=<image>" };
    if (!state.namespaces.includes(ns)) {
      return { ok: false, output: `Error from server (NotFound): namespaces "${ns}" not found` };
    }
    const labels = parseSelector(flags["--labels"] || flags["-l"]) || { run: name };
    let mountPvc = null;
    let mountPath = null;
    if (flags["--mount-pvc"]) {
      const [pvcName, pathStr] = String(flags["--mount-pvc"]).split(":");
      const pvcExists = (state.pvcs || []).some((p) => p.name === pvcName && p.namespace === ns);
      if (!pvcExists) {
        return { ok: false, output: `Error: PersistentVolumeClaim "${pvcName}" not found in namespace "${ns}".` };
      }
      mountPvc = pvcName;
      mountPath = pathStr || "/data";
    }
    state.pods.push({
      name,
      namespace: ns,
      image,
      status: "Running",
      ready: "1/1",
      restarts: 0,
      node: "worker-01",
      ip: `10.244.1.${state.pods.length + 20}`,
      labels,
      mountPvc,
      mountPath,
    });
    return { ok: true, output: `pod/${name} created` };
  }

  if (sub === "scale") {
    const { kind, name } = parseDeploymentTarget(positionals);
    const replicas = Number(flags["--replicas"]);
    if (kind !== "deployments" || !name || !Number.isInteger(replicas) || replicas < 0) {
      return { ok: false, output: "Usage: kubectl scale deployment <name> --replicas=<count>" };
    }
    const d = (state.deployments || []).find((x) => x.name === name && x.namespace === ns);
    if (!d) return { ok: false, output: `Error from server (NotFound): deployments.apps "${name}" not found` };
    d.replicas = replicas;
    d.availableReplicas = replicas;
    const existingPods = state.pods.filter((p) => p.namespace === ns && p.labels?.app === name);
    for (let i = existingPods.length; i < replicas; i++) {
      state.pods.push({
        name: `${name}-7c9d5b-${Math.random().toString(36).slice(2, 7)}`,
        namespace: ns,
        image: d.image,
        status: "Running",
        ready: "1/1",
        restarts: 0,
        node: i % 2 === 0 ? "worker-01" : "worker-02",
        ip: `10.244.1.${state.pods.length + 20}`,
        labels: { ...d.labels },
      });
    }
    return { ok: true, output: `deployment.apps/${name} scaled` };
  }

  if (sub === "set") {
    const action = positionals[0];
    const { kind, name } = parseDeploymentTarget(positionals.slice(1));
    const d = (state.deployments || []).find((x) => x.name === name && x.namespace === ns);
    if (!d || kind !== "deployments") {
      return { ok: false, output: `Error from server (NotFound): deployments.apps "${name || ""}" not found` };
    }

    if (action === "image") {
      const imgAssign = positionals.slice(1).find((p) => p.includes("="));
      if (!imgAssign) return { ok: false, output: "Usage: kubectl set image deployment/<name> <container>=<image>" };
      const newImage = imgAssign.split("=")[1];
      d.image = newImage;
      d.revision = (d.revision || 1) + 1;
      d.history = [...(d.history || []), { revision: d.revision, image: newImage }];
      ensureFlag(state, "updatedDeploymentImage");
      return { ok: true, output: `deployment.apps/${d.name} image updated` };
    }

    if (action === "probe") {
      if (flags["--readiness"]) d.readinessProbe = flags["--get-url"] || "http://:80/healthz";
      if (flags["--liveness"]) d.livenessProbe = flags["--get-url"] || "http://:80/healthz";
      if (!flags["--readiness"] && !flags["--liveness"]) {
        return { ok: false, output: "Specify --readiness or --liveness." };
      }
      return { ok: true, output: `deployment.apps/${d.name} probes updated` };
    }

    if (action === "resources") {
      if (flags["--requests"]) d.resources.requests = flags["--requests"];
      if (flags["--limits"]) d.resources.limits = flags["--limits"];
      if (!flags["--requests"] && !flags["--limits"]) {
        return { ok: false, output: "Specify --requests and/or --limits." };
      }
      return { ok: true, output: `deployment.apps/${d.name} resource requirements updated` };
    }
  }

  if (sub === "rollout") {
    const action = positionals[0];
    const { kind, name } = parseDeploymentTarget(positionals.slice(1));
    const d = (state.deployments || []).find((x) => x.name === name && x.namespace === ns);
    if (!d || kind !== "deployments") {
      return { ok: false, output: `Error from server (NotFound): deployments.apps "${name || ""}" not found` };
    }
    if (action === "status") {
      if (state.flags?.updatedDeploymentImage) ensureFlag(state, "verifiedRolloutAfterUpdate");
      if (state.flags?.rolledBackDeployment) ensureFlag(state, "verifiedRolloutAfterUndo");
      return { ok: true, output: `deployment "${d.name}" successfully rolled out` };
    }
    if (action === "history") {
      const lines = (d.history || []).map((h) => `${h.revision}         image=${h.image}`);
      return { ok: true, output: [`REVISION  CHANGE-CAUSE`, ...lines].join("\n") };
    }
    if (action === "undo") {
      if ((d.history || []).length < 2) {
        return { ok: false, output: "No previous revision available to roll back to." };
      }
      const prev = d.history[d.history.length - 2];
      d.image = prev.image;
      d.revision += 1;
      d.history.push({ revision: d.revision, image: prev.image });
      ensureFlag(state, "rolledBackDeployment");
      return { ok: true, output: `deployment.apps/${d.name} rolled back` };
    }
  }

  if (sub === "expose") {
    const rtype = normalizeResourceType(positionals[0]);
    const targetName = positionals[1];
    const svcName = flags["--name"] || targetName;
    const svcType = flags["--type"] || "ClusterIP";
    const port = Number(flags["--port"] || 80);
    let selector = { app: targetName };
    if (rtype === "deployments") {
      const d = (state.deployments || []).find((x) => x.name === targetName && x.namespace === ns);
      if (!d) return { ok: false, output: `Error from server (NotFound): deployments.apps "${targetName}" not found` };
      selector = { ...d.labels };
    } else if (rtype === "pods") {
      const p = (state.pods || []).find((x) => x.name === targetName && x.namespace === ns);
      if (!p) return { ok: false, output: `Error from server (NotFound): pods "${targetName}" not found` };
      selector = { ...p.labels };
    }
    state.services.push({
      name: svcName,
      namespace: ns,
      type: svcType,
      clusterIP: `10.96.${10 + state.services.length}.42`,
      port,
      targetPort: Number(flags["--target-port"] || port),
      nodePort: svcType === "NodePort" ? 30080 : null,
      selector,
    });
    return { ok: true, output: `service/${svcName} exposed` };
  }

  if (sub === "top") {
    const rtype = normalizeResourceType(positionals[0]);
    if (rtype === "pods") {
      ensureFlag(state, "checkedTopPods");
      const list = (state.pods || []).filter((p) => p.namespace === ns);
      const header = "NAME                                    CPU(cores)   MEMORY(bytes)";
      const rows = list.map((p) => `${p.name.padEnd(39)} 12m          48Mi`);
      return { ok: true, output: [header, ...rows].join("\n") };
    }
    if (rtype === "nodes") {
      ensureFlag(state, "checkedTopNodes");
      const header = "NAME             CPU(cores)   CPU%   MEMORY(bytes)   MEMORY%";
      const rows = (state.nodes || []).map((n) => `${n.name.padEnd(16)} 145m         7%     980Mi           24%`);
      return { ok: true, output: [header, ...rows].join("\n") };
    }
  }

  if (sub === "autoscale") {
    const { kind, name } = parseDeploymentTarget(positionals);
    const d = (state.deployments || []).find((x) => x.name === name && x.namespace === ns);
    if (!d || kind !== "deployments") {
      return { ok: false, output: `Error from server (NotFound): deployments.apps "${name || ""}" not found` };
    }
    const cpuPercent = Number(flags["--cpu-percent"] || 80);
    const min = Number(flags["--min"] || 1);
    const max = Number(flags["--max"] || 5);
    state.hpas.push({ name: d.name, namespace: ns, target: d.name, cpuPercent, min, max });
    return { ok: true, output: `horizontalpodautoscaler.autoscaling/${d.name} autoscaled` };
  }

  return { ok: false, output: `kubectl: '${sub}' is not simulated in this environment.` };
}

function executeHelm(state, tokens) {
  const sub = tokens[0];
  if (sub === "version") {
    ensureFlag(state, "checkedHelmVersion");
    return { ok: true, output: 'version.BuildInfo{Version:"v3.15.2", GitCommit:"1a500d5625419a524fdae4b33de351cc4f58ec35", GoVersion:"go1.22.4"}' };
  }
  if (sub === "repo") {
    const action = tokens[1];
    if (action === "add" && tokens[2] && tokens[3]) {
      const [name, url] = [tokens[2], tokens[3]];
      if (!state.helmRepos.some((r) => r.name === name)) state.helmRepos.push({ name, url });
      return { ok: true, output: `"${name}" has been added to your repositories` };
    }
    if (action === "list") {
      if (!state.helmRepos.length) return { ok: false, output: "Error: no repositories to show" };
      const rows = state.helmRepos.map((r) => `${r.name.padEnd(12)} ${r.url}`);
      return { ok: true, output: ["NAME         URL", ...rows].join("\n") };
    }
  }
  if (sub === "search" && tokens[1] === "repo") {
    if (!state.helmRepos.length) return { ok: false, output: "Error: no repositories configured. Add a repo first." };
    ensureFlag(state, "searchedHelmChart");
    const repo = state.helmRepos[0].name;
    const term = tokens[2] || "nginx";
    return {
      ok: true,
      output: `NAME                  CHART VERSION   APP VERSION   DESCRIPTION\n${repo}/${term}          18.1.0          1.27.0        NGINX Open Source web server packaged by Bitnami`,
    };
  }
  if (sub === "install") {
    const releaseName = tokens[1];
    const chart = tokens[2];
    if (!releaseName || !chart) return { ok: false, output: "Usage: helm install <release-name> <chart>" };
    if (!state.helmRepos.length) return { ok: false, output: "Error: add a Helm repository before installing charts." };
    state.helmReleases.push({ name: releaseName, namespace: "default", revision: 1, status: "deployed", chart });
    return { ok: true, output: `NAME: ${releaseName}\nLAST DEPLOYED: Tue Dec 15 21:00:00 2026\nNAMESPACE: default\nSTATUS: deployed\nREVISION: 1` };
  }
  if (sub === "list" || sub === "ls") {
    ensureFlag(state, "inspectedHelmRelease");
    const header = "NAME               NAMESPACE   REVISION   STATUS     CHART";
    const rows = (state.helmReleases || []).map(
      (r) => `${r.name.padEnd(18)} ${r.namespace.padEnd(11)} ${String(r.revision).padEnd(10)} ${r.status.padEnd(10)} ${r.chart}`
    );
    return { ok: true, output: [header, ...rows].join("\n") };
  }
  if (sub === "status") {
    const releaseName = tokens[1];
    const rel = (state.helmReleases || []).find((r) => r.name === releaseName);
    if (!rel) return { ok: false, output: `Error: release: not found` };
    ensureFlag(state, "inspectedHelmRelease");
    return { ok: true, output: `NAME: ${rel.name}\nNAMESPACE: ${rel.namespace}\nSTATUS: ${rel.status}\nREVISION: ${rel.revision}` };
  }
  return { ok: false, output: `helm: unsupported subcommand '${sub || ""}'` };
}

function executeVirtualKubernetesCommand(assignmentId, prevState, rawCommand) {
  const state = cloneState(prevState);
  const parsed = tokenizeCommand(rawCommand);
  if (parsed.error) return { ok: false, output: parsed.error, state };

  const { tokens } = parsed;
  const cmd = tokens[0];
  if (cmd === "kubectl") {
    const res = executeKubectl(state, tokens.slice(1));
    return { ...res, state };
  }
  if (cmd === "helm") {
    const res = executeHelm(state, tokens.slice(1));
    return { ...res, state };
  }
  if (cmd === "pwd") {
    return { ok: true, output: `/home/devops/${state.cwd || "novacart"}`, state };
  }
  return {
    ok: false,
    output: `Command '${cmd}' is not supported here. Use 'kubectl' or 'helm'.`,
    state,
  };
}

function evaluateKubernetesAssignmentTasks(assignmentId, state) {
  const f = state?.flags || {};
  const ns = state?.namespaces || [];
  const pods = state?.pods || [];
  const deps = state?.deployments || [];
  const svcs = state?.services || [];
  const cms = state?.configMaps || [];
  const secs = state?.secrets || [];
  const pvcs = state?.pvcs || [];
  const sas = state?.serviceAccounts || [];
  const roles = state?.roles || [];
  const rbs = state?.roleBindings || [];
  const hpas = state?.hpas || [];
  const repos = state?.helmRepos || [];
  const rels = state?.helmReleases || [];

  let checks = [];

  if (assignmentId === "kubernetes-assignment-01") {
    checks = [
      ["task-1", Boolean(f.checkedKubectlVersion)],
      ["task-2", Boolean(f.checkedClusterInfo)],
      ["task-3", Boolean(f.listedNodes)],
      ["task-4", Boolean(f.checkedCurrentContext)],
      ["task-5", Boolean(f.listedNamespaces)],
    ];
  } else if (assignmentId === "kubernetes-assignment-02") {
    const backendPod = pods.find(
      (p) => p.name === "novacart-backend" && p.namespace === "development" && p.labels?.app === "backend"
    );
    checks = [
      ["task-1", Boolean(f.listedNodes)],
      ["task-2", Boolean(f.describedNode)],
      ["task-3", Boolean(f.listedKubeSystemPods)],
      ["task-4", Boolean(f.describedKubeSystemPod)],
      ["task-5", ns.includes("development")],
      ["task-6", Boolean(backendPod && f.selectedBackendByLabel)],
    ];
  } else if (assignmentId === "kubernetes-assignment-03") {
    const webPod = pods.find((p) => p.name === "novacart-web" && String(p.image).includes("nginx"));
    const dep = deps.find((d) => d.name === "novacart-deployment");
    checks = [
      ["task-1", Boolean(webPod)],
      ["task-2", Boolean(f.describedNovacartWeb)],
      ["task-3", Boolean(dep && String(dep.image).includes("nginx"))],
      ["task-4", Boolean(dep && dep.replicas === 3)],
      ["task-5", Boolean(dep && dep.availableReplicas === 3 && f.listedDeployments)],
      ["task-6", Boolean(dep && f.updatedDeploymentImage && f.verifiedRolloutAfterUpdate)],
      ["task-7", Boolean(dep && f.rolledBackDeployment && f.verifiedRolloutAfterUndo)],
    ];
  } else if (assignmentId === "kubernetes-assignment-04") {
    const clusterSvc = svcs.find((s) => s.name === "novacart-service" && s.type === "ClusterIP");
    const nodeSvc = svcs.find((s) => s.name === "novacart-frontend" && s.type === "NodePort");
    checks = [
      ["task-1", Boolean(f.shownPodLabels)],
      ["task-2", Boolean(clusterSvc)],
      ["task-3", Boolean(clusterSvc && f.inspectedEndpoints)],
      ["task-4", Boolean(nodeSvc)],
      ["task-5", Boolean(f.inspectedDns)],
      ["task-6", Boolean(f.listedIngresses)],
      ["task-7", Boolean(f.troubleshotService)],
    ];
  } else if (assignmentId === "kubernetes-assignment-05") {
    const cm = cms.find((c) => c.name === "novacart-config" && Object.keys(c.data || {}).length > 0);
    const sec = secs.find((s) => s.name === "novacart-secret" && Object.keys(s.data || {}).length > 0);
    const pvc = pvcs.find((p) => p.name === "novacart-storage" && p.status === "Bound");
    const mountedPod = pods.find((p) => p.mountPvc === "novacart-storage" && p.mountPath === "/data");
    checks = [
      ["task-1", Boolean(cm)],
      ["task-2", Boolean(cm && f.inspectedConfigMap)],
      ["task-3", Boolean(sec)],
      ["task-4", Boolean(sec && f.inspectedSecret)],
      ["task-5", Boolean(pvc)],
      ["task-6", Boolean(pvc && f.inspectedPvc)],
      ["task-7", Boolean(mountedPod && f.verifiedStorageMount)],
    ];
  } else if (assignmentId === "kubernetes-assignment-06") {
    const dep = deps.find((d) => d.name === "novacart-deployment");
    const sa = sas.find((s) => s.name === "novacart-service-account");
    const role = roles.find((r) => r.resource === "pods" && r.verbs.includes("get"));
    const rb = rbs.find((b) => b.serviceAccount === "novacart-service-account" && roles.some((r) => r.name === b.role));
    checks = [
      ["task-1", Boolean(f.listedPods || f.describedPod)],
      ["task-2", Boolean(dep && dep.readinessProbe)],
      ["task-3", Boolean(dep && dep.livenessProbe)],
      ["task-4", Boolean(dep && dep.resources?.requests && dep.resources.requests.includes("cpu") && dep.resources.requests.includes("memory"))],
      ["task-5", Boolean(dep && dep.resources?.limits && dep.resources.limits.includes("cpu") && dep.resources.limits.includes("memory"))],
      ["task-6", Boolean(sa)],
      ["task-7", Boolean(role)],
      ["task-8", Boolean(rb)],
    ];
  } else if (assignmentId === "kubernetes-assignment-07") {
    const rel = rels.find((r) => r.name === "novacart-release");
    const hpa = hpas.find((h) => h.target === "novacart-deployment");
    checks = [
      ["task-1", Boolean(f.checkedHelmVersion)],
      ["task-2", repos.length > 0],
      ["task-3", Boolean(f.searchedHelmChart)],
      ["task-4", Boolean(rel)],
      ["task-5", Boolean(rel && f.inspectedHelmRelease)],
      ["task-6", Boolean(f.checkedTopPods || f.checkedTopNodes)],
      ["task-7", Boolean(hpa)],
      ["task-8", Boolean(hpa && f.inspectedHpa)],
      ["task-9", Boolean(f.updatedDeploymentImage && f.verifiedRolloutAfterUpdate)],
    ];
  }

  const completedTaskIds = checks.filter(([, ok]) => ok).map(([id]) => id);
  const firstIncomplete = checks.find(([, ok]) => !ok);
  return {
    completedTaskIds,
    currentTaskId: firstIncomplete ? firstIncomplete[0] : checks[checks.length - 1]?.[0] || "task-1",
    isCompleted: checks.length > 0 && completedTaskIds.length === checks.length,
  };
}

module.exports = {
  executeVirtualKubernetesCommand,
  evaluateKubernetesAssignmentTasks,
};
