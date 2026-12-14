/**
 * Safe, deterministic virtual Docker engine for the 7 Docker Practical Assignments.
 * Zero child_process, exec, spawn, host Docker daemon, or external network access.
 */

const MAX_COMMAND_LENGTH = 300;
const FORBIDDEN_PATTERN = /&&|\|\||;|\||`|\$\((?!pwd\))|<|>|\r|\n/;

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

function ensureImage(state, repo, tag = "latest", id = null) {
  if (!Array.isArray(state.images)) state.images = [];
  const existing = state.images.find((i) => i.repo === repo && i.tag === tag);
  if (existing) return existing;
  const img = {
    repo,
    tag,
    id: id || Math.random().toString(16).slice(2, 14),
    size: repo === "hello-world" ? "13.3kB" : repo === "nginx" ? "187MB" : repo.includes("mysql") ? "586MB" : "1.1GB",
  };
  state.images.push(img);
  return img;
}

function parseRepoTag(ref) {
  if (!ref) return { repo: "", tag: "latest" };
  const lastSlash = ref.lastIndexOf("/");
  const lastColon = ref.lastIndexOf(":");
  if (lastColon > lastSlash) {
    return { repo: ref.slice(0, lastColon), tag: ref.slice(lastColon + 1) || "latest" };
  }
  return { repo: ref, tag: "latest" };
}

function findContainer(state, nameOrId) {
  if (!Array.isArray(state.containers)) state.containers = [];
  return state.containers.find((c) => c.name === nameOrId || c.id === nameOrId || c.id.startsWith(nameOrId));
}

function formatImagesTable(images) {
  const header = "REPOSITORY                 TAG       IMAGE ID       SIZE";
  if (!images || images.length === 0) return header;
  const rows = images.map(
    (img) =>
      `${img.repo.padEnd(26)} ${img.tag.padEnd(9)} ${String(img.id).slice(0, 12).padEnd(14)} ${img.size || "142MB"}`
  );
  return [header, ...rows].join("\n");
}

function formatPsTable(containers, includeAll) {
  const header = "CONTAINER ID   IMAGE                  STATUS         PORTS                    NAMES";
  const list = (containers || []).filter((c) => includeAll || c.status === "Up");
  if (list.length === 0) return header;
  const rows = list.map((c) => {
    const statusText = c.status === "Up" ? "Up 2 minutes" : "Exited (0) 10s ago";
    const portsText = c.ports ? `0.0.0.0:${c.ports}->tcp` : "";
    return `${String(c.id).slice(0, 12).padEnd(14)} ${c.image.padEnd(22)} ${statusText.padEnd(14)} ${portsText.padEnd(24)} ${c.name}`;
  });
  return [header, ...rows].join("\n");
}

function executeDockerRun(state, args) {
  let detached = false;
  let name = null;
  let ports = null;
  let volume = null;
  let network = null;
  const envVars = [];
  let imageRef = null;

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "-d" || a === "--detach") {
      detached = true;
    } else if (a === "-p" || a === "--publish") {
      ports = args[++i] || null;
    } else if (a === "--name") {
      name = args[++i] || null;
    } else if (a.startsWith("--name=")) {
      name = a.slice(7);
    } else if (a === "-v" || a === "--volume") {
      volume = args[++i] || null;
    } else if (a === "-e" || a === "--env") {
      envVars.push(args[++i] || "");
    } else if (a === "--network" || a === "--net") {
      network = args[++i] || null;
    } else if (a.startsWith("-")) {
      // ignore harmless flags like -it, --rm
    } else if (!imageRef) {
      imageRef = a;
    }
  }

  if (!imageRef) {
    return { ok: false, output: "docker: 'run' requires at least 1 argument.\nUsage: docker run [OPTIONS] IMAGE" };
  }

  const { repo, tag } = parseRepoTag(imageRef);

  if (repo === "hello-world") {
    ensureImage(state, "hello-world", tag, "d2c94e258dcb");
    ensureFlag(state, "ranHelloWorld");
    return {
      ok: true,
      output:
        "Unable to find image 'hello-world:latest' locally\nlatest: Pulling from library/hello-world\nStatus: Downloaded newer image for hello-world:latest\n\nHello from Docker!\nThis message shows that your installation appears to be working correctly.",
    };
  }

  ensureImage(state, repo, tag);

  if (!Array.isArray(state.containers)) state.containers = [];
  const containerName = name || `${repo.replace(/[^a-z0-9]/gi, "-")}-${state.containers.length + 1}`;
  if (state.containers.some((c) => c.name === containerName)) {
    return {
      ok: false,
      output: `docker: Error response from daemon: Conflict. The container name "/${containerName}" is already in use.`,
    };
  }

  if (network && !(state.networks || []).includes(network)) {
    return {
      ok: false,
      output: `docker: Error response from daemon: network ${network} not found.`,
    };
  }

  const cid = Math.random().toString(16).slice(2, 14);
  state.containers.push({
    id: cid,
    name: containerName,
    image: imageRef,
    status: "Up",
    ports,
    volume,
    network: network || "bridge",
    env: envVars,
    detached,
  });

  // Track specific assignment milestones
  if (containerName === "cloudnova-web" && repo === "nginx" && ports === "8080:80" && detached) {
    ensureFlag(state, "ranCloudnovaWeb");
  }
  if (containerName === "cloudnova-container" && repo === "cloudnova-app" && ports === "3000:3000" && detached) {
    ensureFlag(state, "ranCloudnovaContainer");
  }
  if (
    containerName === "cloudnova-database" &&
    repo === "mysql" &&
    volume === "cloudnova-data:/var/lib/mysql" &&
    envVars.some((e) => e.startsWith("MYSQL_ROOT_PASSWORD="))
  ) {
    ensureFlag(state, "ranCloudnovaDb");
  }
  if (
    containerName === "cloudnova-dev" &&
    repo === "node" &&
    ports === "3000:3000" &&
    volume &&
    (volume.includes(":/app") || volume.includes("./:/app"))
  ) {
    ensureFlag(state, "ranCloudnovaDev");
  }
  if (containerName === "cloudnova-backend" && network === "cloudnova-network" && repo === "nginx") {
    ensureFlag(state, "ranCloudnovaBackend");
  }
  if (containerName === "cloudnova-frontend" && network === "cloudnova-network" && repo === "nginx") {
    ensureFlag(state, "ranCloudnovaFrontend");
  }
  if (
    containerName === "cloudnova-production" &&
    ports === "3000:3000" &&
    repo.includes("cloudnova-app") &&
    (tag === "v1" || tag === "latest")
  ) {
    ensureFlag(state, "ranCloudnovaProd");
  }
  if (containerName === "cloudnova-test" && ports === "3000:3000" && repo === "cloudnova-app" && tag === "v1") {
    ensureFlag(state, "ranCloudnovaTest");
  }

  return {
    ok: true,
    output: detached
      ? `${cid}a1b2c3d4e5f6`
      : `Container ${containerName} started from ${imageRef}.`,
  };
}

function executeDockerCommand(state, args) {
  const sub = args[0];
  if (!sub) {
    return { ok: false, output: "Usage: docker [OPTIONS] COMMAND" };
  }

  if (sub === "--version" || sub === "-v") {
    ensureFlag(state, "checkedDockerVersionFlag");
    return { ok: true, output: "Docker version 27.3.1, build ce12230" };
  }

  if (sub === "version") {
    ensureFlag(state, "checkedDockerVersionCmd");
    return {
      ok: true,
      output:
        "Client: Docker Engine - Community\n Version:           27.3.1\n OS/Arch:           linux/amd64\n\nServer: Docker Engine - Community\n Engine:\n  Version:          27.3.1\n  OS/Arch:          linux/amd64",
    };
  }

  if (sub === "info") {
    ensureFlag(state, "checkedDockerInfo");
    const running = (state.containers || []).filter((c) => c.status === "Up").length;
    return {
      ok: true,
      output: `Client: Docker Engine - Community\n Version: 27.3.1\nServer:\n Containers: ${(state.containers || []).length}\n  Running: ${running}\n Images: ${(state.images || []).length}\n Storage Driver: overlay2\n Operating System: Docker Desktop (Simulated)\n Architecture: x86_64`,
    };
  }

  if (sub === "pull") {
    const ref = args[1];
    if (!ref) return { ok: false, output: "docker: 'pull' requires 1 argument." };
    const { repo, tag } = parseRepoTag(ref);
    ensureImage(state, repo, tag);
    if (repo === "nginx") ensureFlag(state, "pulledNginx");
    if (repo.includes("cloudnova-app") && tag === "v1") ensureFlag(state, "pulledCloudnovaV1");
    if (repo.includes("cloudnova-app") && tag === "latest") ensureFlag(state, "pulledCloudnovaLatest");
    return {
      ok: true,
      output: `${tag}: Pulling from ${repo.includes("/") ? repo : "library/" + repo}\nDigest: sha256:9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08\nStatus: Downloaded newer image for ${repo}:${tag}`,
    };
  }

  if (sub === "images" || (sub === "image" && args[1] === "ls")) {
    ensureFlag(state, "listedImages");
    return { ok: true, output: formatImagesTable(state.images) };
  }

  if (sub === "run") {
    return executeDockerRun(state, args.slice(1));
  }

  if (sub === "ps") {
    const includeAll = args.includes("-a") || args.includes("--all");
    if (includeAll) ensureFlag(state, "listedAllContainers");
    else ensureFlag(state, "listedRunningContainers");
    return { ok: true, output: formatPsTable(state.containers, includeAll) };
  }

  if (sub === "logs") {
    const target = args[1];
    if (!target) return { ok: false, output: "docker: 'logs' requires 1 argument." };
    const c = findContainer(state, target);
    if (!c) return { ok: false, output: `Error response from daemon: No such container: ${target}` };
    if (c.name === "cloudnova-web") ensureFlag(state, "viewedWebLogs");
    return {
      ok: true,
      output:
        c.image.startsWith("nginx")
          ? `/docker-entrypoint.sh: Configuration complete; ready for start up\n172.17.0.1 - - "GET / HTTP/1.1" 200 615`
          : `CloudNova container ${c.name} listening and healthy.`,
    };
  }

  if (sub === "stop") {
    const target = args[1];
    if (!target) return { ok: false, output: "docker: 'stop' requires 1 argument." };
    const c = findContainer(state, target);
    if (!c) return { ok: false, output: `Error response from daemon: No such container: ${target}` };
    c.status = "Exited";
    if (c.name === "cloudnova-web") {
      if (state.flags?.startedWebOnce) ensureFlag(state, "stoppedWebSecond");
      else ensureFlag(state, "stoppedWebFirst");
    }
    return { ok: true, output: target };
  }

  if (sub === "start") {
    const target = args[1];
    if (!target) return { ok: false, output: "docker: 'start' requires 1 argument." };
    const c = findContainer(state, target);
    if (!c) return { ok: false, output: `Error response from daemon: No such container: ${target}` };
    c.status = "Up";
    if (c.name === "cloudnova-web" && state.flags?.stoppedWebFirst) {
      ensureFlag(state, "startedWebOnce");
    }
    return { ok: true, output: target };
  }

  if (sub === "rm") {
    const target = args[1];
    if (!target) return { ok: false, output: "docker: 'rm' requires 1 argument." };
    const c = findContainer(state, target);
    if (!c) return { ok: false, output: `Error response from daemon: No such container: ${target}` };
    if (c.status === "Up") {
      return {
        ok: false,
        output: `Error response from daemon: You cannot remove a running container ${c.name}. Stop the container before attempting removal.`,
      };
    }
    state.containers = state.containers.filter((x) => x.name !== c.name);
    if (c.name === "cloudnova-web") ensureFlag(state, "removedWeb");
    return { ok: true, output: target };
  }

  if (sub === "build") {
    let tagRef = null;
    for (let i = 1; i < args.length; i++) {
      if (args[i] === "-t" || args[i] === "--tag") tagRef = args[++i] || null;
    }
    if (!tagRef) return { ok: false, output: "Please provide an image tag with -t <name>." };
    const { repo, tag } = parseRepoTag(tagRef);
    ensureImage(state, repo, tag);
    if (repo === "cloudnova-app" && tag === "latest") ensureFlag(state, "builtCloudnovaLatest");
    if (repo === "cloudnova-app" && tag === "v2") ensureFlag(state, "builtCloudnovaV2");
    if (repo === "cloudnova-app" && tag === "v1") ensureFlag(state, "builtCloudnovaV1");
    return {
      ok: true,
      output: `[+] Building 1.8s (9/9) FINISHED\n => [1/5] FROM docker.io/library/node:20\n => [2/5] WORKDIR /app\n => [3/5] COPY package*.json ./\n => [4/5] RUN npm install\n => [5/5] COPY . .\n => naming to docker.io/library/${repo}:${tag}`,
    };
  }

  if (sub === "volume") {
    const action = args[1];
    if (!Array.isArray(state.volumes)) state.volumes = [];
    if (action === "create") {
      const vname = args[2];
      if (!vname) return { ok: false, output: "docker volume create requires a volume name." };
      if (!state.volumes.includes(vname)) state.volumes.push(vname);
      if (vname === "cloudnova-data") ensureFlag(state, "createdCloudnovaVolume");
      return { ok: true, output: vname };
    }
    if (action === "ls") {
      ensureFlag(state, "listedVolumes");
      const header = "DRIVER    VOLUME NAME";
      const rows = state.volumes.map((v) => `local     ${v}`);
      return { ok: true, output: [header, ...rows].join("\n") };
    }
    return { ok: false, output: `Unsupported docker volume subcommand: ${action || ""}` };
  }

  if (sub === "network") {
    const action = args[1];
    if (!Array.isArray(state.networks)) state.networks = ["bridge", "host", "none"];
    if (action === "ls") {
      ensureFlag(state, "listedNetworks");
      const header = "NETWORK ID     NAME                DRIVER    SCOPE";
      const rows = state.networks.map((n, i) => `a1b2c3d4e50${i}   ${n.padEnd(19)} ${n === "host" || n === "none" ? n.padEnd(9) : "bridge   "} local`);
      return { ok: true, output: [header, ...rows].join("\n") };
    }
    if (action === "create") {
      const nname = args[2];
      if (!nname) return { ok: false, output: "docker network create requires a network name." };
      if (!state.networks.includes(nname)) state.networks.push(nname);
      if (nname === "cloudnova-network") ensureFlag(state, "createdCloudnovaNetwork");
      return { ok: true, output: `e8f7d6c5b4a3928170` };
    }
    if (action === "inspect") {
      const nname = args[2];
      if (!nname || !state.networks.includes(nname)) {
        return { ok: false, output: `Error: No such network: ${nname || ""}` };
      }
      if (nname === "cloudnova-network") ensureFlag(state, "inspectedCloudnovaNetwork");
      const attached = (state.containers || []).filter((c) => c.network === nname);
      return {
        ok: true,
        output: JSON.stringify(
          [
            {
              Name: nname,
              Driver: "bridge",
              Containers: Object.fromEntries(attached.map((c) => [c.id, { Name: c.name, IPv4Address: "172.18.0.2/16" }])),
            },
          ],
          null,
          2
        ),
      };
    }
    return { ok: false, output: `Unsupported docker network subcommand: ${action || ""}` };
  }

  if (sub === "compose") {
    const action = args[1];
    if (action === "up") {
      ensureFlag(state, "composeUp");
      if (!Array.isArray(state.volumes)) state.volumes = [];
      if (!state.volumes.includes("db-data")) state.volumes.push("db-data");
      ensureImage(state, "nginx", "latest");
      ensureImage(state, "mysql", "8");
      if (!findContainer(state, "cloudnova-compose-web-1")) {
        state.containers.push({ id: "c100web00001", name: "cloudnova-compose-web-1", image: "nginx", status: "Up", ports: "8080:80", network: "cloudnova-compose_default" });
      }
      if (!findContainer(state, "cloudnova-compose-db-1")) {
        state.containers.push({ id: "c100db000002", name: "cloudnova-compose-db-1", image: "mysql:8", status: "Up", ports: null, network: "cloudnova-compose_default" });
      }
      return {
        ok: true,
        output:
          "[+] Running 3/3\n ✔ Network cloudnova-compose_default  Created\n ✔ Volume \"cloudnova-compose_db-data\"  Created\n ✔ Container cloudnova-compose-web-1  Started\n ✔ Container cloudnova-compose-db-1   Started",
      };
    }
    if (action === "ps") {
      ensureFlag(state, "composePs");
      return {
        ok: true,
        output:
          "NAME                      IMAGE     SERVICE   STATUS\ncloudnova-compose-web-1   nginx     web       Up 1 minute (0.0.0.0:8080->80/tcp)\ncloudnova-compose-db-1    mysql:8   db        Up 1 minute",
      };
    }
    if (action === "logs") {
      ensureFlag(state, "composeLogs");
      return {
        ok: true,
        output:
          "web-1 | /docker-entrypoint.sh: ready for start up\ndb-1  | [Note] [Server] mysqld: ready for connections.",
      };
    }
    if (action === "down") {
      ensureFlag(state, "composeDown");
      state.containers = (state.containers || []).filter((c) => !c.name.startsWith("cloudnova-compose-"));
      return {
        ok: true,
        output:
          "[+] Running 3/3\n ✔ Container cloudnova-compose-web-1  Removed\n ✔ Container cloudnova-compose-db-1   Removed\n ✔ Network cloudnova-compose_default  Removed\n(Named volume db-data retained.)",
      };
    }
    return { ok: false, output: `Unsupported docker compose subcommand: ${action || ""}` };
  }

  if (sub === "login") {
    state.loggedInUser = "demo-user";
    ensureFlag(state, "dockerLoggedIn");
    return {
      ok: true,
      output: "Login Succeeded (simulated Docker Hub session — no real credentials used).",
    };
  }

  if (sub === "tag") {
    const src = args[1];
    const dest = args[2];
    if (!src || !dest) return { ok: false, output: "docker tag requires SOURCE_IMAGE TARGET_IMAGE." };
    const { repo, tag } = parseRepoTag(dest);
    ensureImage(state, repo, tag);
    if (repo.includes("cloudnova-app") && tag === "v1") ensureFlag(state, "taggedCloudnovaV1");
    return { ok: true, output: `Tagged ${src} as ${dest}` };
  }

  if (sub === "push") {
    const ref = args[1];
    if (!ref) return { ok: false, output: "docker push requires an image name." };
    const { repo, tag } = parseRepoTag(ref);
    if (repo.includes("cloudnova-app") && tag === "v1") ensureFlag(state, "pushedCloudnovaV1");
    return {
      ok: true,
      output: `The push refers to repository [docker.io/${repo}]\n${tag}: digest: sha256:4a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b size: 1582`,
    };
  }

  return { ok: false, output: `docker: '${sub}' is not recognized in this simulator.` };
}

function executeGitCommand(state, args) {
  if (!state.git) {
    state.git = { initialized: false, staged: false, committed: false, branch: "master", remoteUrl: null, pushed: false };
  }
  const sub = args[0];
  if (sub === "init") {
    state.git.initialized = true;
    return { ok: true, output: "Initialized empty Git repository in ~/cloudnova-app/.git/" };
  }
  if (!state.git.initialized) {
    return { ok: false, output: "fatal: not a git repository (or any of the parent directories): .git" };
  }
  if (sub === "add") {
    state.git.staged = true;
    return { ok: true, output: "Staged all changes." };
  }
  if (sub === "commit") {
    if (!state.git.staged) return { ok: false, output: "nothing to commit (stage files first with git add .)" };
    state.git.committed = true;
    return { ok: true, output: `[${state.git.branch} 7f3a91c] Prepare CloudNova application for Docker deployment` };
  }
  if (sub === "branch") {
    if (args.includes("-M") && args.includes("main")) {
      state.git.branch = "main";
      return { ok: true, output: "Renamed current branch to main." };
    }
    return { ok: true, output: `* ${state.git.branch}` };
  }
  if (sub === "remote") {
    if (args[1] === "add" && args[2] === "origin" && args[3]) {
      state.git.remoteUrl = args[3];
      return { ok: true, output: `Added remote origin -> ${args[3]}` };
    }
    return { ok: true, output: state.git.remoteUrl ? `origin\t${state.git.remoteUrl}` : "" };
  }
  if (sub === "push") {
    if (!state.git.remoteUrl) return { ok: false, output: "fatal: No configured push destination." };
    state.git.pushed = true;
    return { ok: true, output: `To ${state.git.remoteUrl}\n * [new branch] main -> main` };
  }
  return { ok: false, output: `git: '${sub}' is not simulated here.` };
}

function executeVirtualDockerCommand(assignmentId, prevState, rawCommand) {
  const state = cloneState(prevState);
  const parsed = tokenizeCommand(rawCommand);
  if (parsed.error) return { ok: false, output: parsed.error, state };

  const { tokens } = parsed;
  const cmd = tokens[0];
  const args = tokens.slice(1);

  if (cmd === "mkdir") {
    const dir = args[0];
    if (!dir) return { ok: false, output: "mkdir: missing operand", state };
    if (!Array.isArray(state.dirs)) state.dirs = ["~"];
    if (!state.dirs.includes(dir)) state.dirs.push(dir);
    return { ok: true, output: `Created directory '${dir}'`, state };
  }

  if (cmd === "cd") {
    const dir = args[0] || "~";
    if (dir === "~" || dir === "..") {
      state.cwd = "~";
      return { ok: true, output: "", state };
    }
    if ((state.dirs || []).includes(dir)) {
      state.cwd = `~/${dir}`;
      return { ok: true, output: "", state };
    }
    return { ok: false, output: `bash: cd: ${dir}: No such file or directory`, state };
  }

  if (cmd === "touch") {
    if (!args.length) return { ok: false, output: "touch: missing file operand", state };
    if (!state.files) state.files = {};
    for (const f of args) {
      if (state.files[f] === undefined) state.files[f] = "";
    }
    return { ok: true, output: `Created file(s): ${args.join(", ")}`, state };
  }

  if (cmd === "ls") {
    const files = Object.keys(state.files || {});
    const dirs = (state.dirs || []).filter((d) => d !== "~");
    return { ok: true, output: [...dirs, ...files].join("  ") || "(empty)", state };
  }

  if (cmd === "pwd") {
    return { ok: true, output: state.cwd === "~" ? "/home/developer" : `/home/developer/${state.cwd.replace(/^~\//, "")}`, state };
  }

  if (cmd === "docker") {
    const res = executeDockerCommand(state, args);
    return { ...res, state };
  }

  if (cmd === "git") {
    const res = executeGitCommand(state, args);
    return { ...res, state };
  }

  return { ok: false, output: `Command '${cmd}' is not supported in this simulated Docker terminal.`, state };
}

function applyDockerEditorSubmission(assignmentId, prevState, filePath, content, secondaryFile, secondaryContent) {
  const state = cloneState(prevState);
  if (!state.files) state.files = {};
  const text = typeof content === "string" ? content : "";

  if (assignmentId === "docker-assignment-03" && filePath === "server.js") {
    const pkgText = typeof secondaryContent === "string" ? secondaryContent : "";
    if (!text.includes("http") || !text.includes("3000") || !text.includes("Welcome to CloudNova Portal!")) {
      return {
        ok: false,
        message: "server.js must create an HTTP server listening on port 3000 returning 'Welcome to CloudNova Portal!'.",
      };
    }
    try {
      const pkg = JSON.parse(pkgText);
      if (!pkg.scripts || !String(pkg.scripts.start || "").includes("node server.js")) {
        return { ok: false, message: 'package.json must include scripts.start running "node server.js".' };
      }
    } catch {
      return { ok: false, message: "package.json must be valid JSON." };
    }
    state.files["server.js"] = text;
    state.files["package.json"] = pkgText;
    ensureFlag(state, "savedNodeApp");
    return { ok: true, message: "Saved and validated server.js and package.json.", state };
  }

  if (assignmentId === "docker-assignment-03" && filePath === "Dockerfile") {
    const upper = text.toUpperCase();
    const required = ["FROM", "WORKDIR", "COPY", "RUN", "EXPOSE", "CMD"];
    const missing = required.filter((k) => !upper.includes(k));
    if (missing.length > 0) {
      return { ok: false, message: `Dockerfile is missing required instructions: ${missing.join(", ")}.` };
    }
    if (!text.includes("node:20") || !text.includes("3000")) {
      return { ok: false, message: "Use base image node:20 and EXPOSE port 3000." };
    }
    state.files["Dockerfile"] = text;
    ensureFlag(state, "savedDockerfile");
    return { ok: true, message: "Dockerfile validated and saved.", state };
  }

  if (assignmentId === "docker-assignment-05" && filePath === "compose.yaml") {
    if (!text.includes("services:") || !text.includes("web:") || !text.includes("db:") || !text.includes("nginx") || !text.includes("mysql:8") || !text.includes("volumes:")) {
      return {
        ok: false,
        message: "compose.yaml must define services web (nginx) and db (mysql:8) with top-level volumes.",
      };
    }
    state.files["compose.yaml"] = text;
    ensureFlag(state, "savedComposeYaml");
    return { ok: true, message: "compose.yaml validated and saved.", state };
  }

  if (assignmentId === "docker-assignment-05" && filePath === "compose-depends.yaml") {
    if (!text.includes("backend:") || !text.includes("depends_on:") || !text.includes("db")) {
      return {
        ok: false,
        message: "compose-depends.yaml must define backend with depends_on referencing db.",
      };
    }
    state.files["compose-depends.yaml"] = text;
    ensureFlag(state, "savedComposeDepends");
    return { ok: true, message: "Dependency configuration validated and saved.", state };
  }

  if (assignmentId === "docker-assignment-06" && filePath === ".dockerignore") {
    const required = ["node_modules", ".git", ".env", "*.log"];
    const missing = required.filter((line) => !text.includes(line));
    if (missing.length > 0) {
      return { ok: false, message: `.dockerignore is missing: ${missing.join(", ")}.` };
    }
    state.files[".dockerignore"] = text;
    ensureFlag(state, "savedDockerignore");
    return { ok: true, message: ".dockerignore validated and saved.", state };
  }

  if (assignmentId === "docker-assignment-07" && filePath === ".github/workflows/docker-build.yml") {
    if (
      text.includes("docker/login-action@v3") &&
      text.includes("DOCKERHUB_USERNAME") &&
      text.includes("DOCKERHUB_TOKEN") &&
      text.includes("push: true")
    ) {
      state.files[".github/workflows/docker-build.yml"] = text;
      ensureFlag(state, "savedWorkflowBase");
      ensureFlag(state, "savedWorkflowPublish");
      return { ok: true, message: "GitHub Actions publish workflow validated with Secrets.", state };
    }
    if (
      text.includes("push") &&
      text.includes("pull_request") &&
      text.includes("actions/checkout@v4") &&
      text.includes("docker/setup-buildx-action@v3") &&
      text.includes("docker/build-push-action@v6")
    ) {
      state.files[".github/workflows/docker-build.yml"] = text;
      ensureFlag(state, "savedWorkflowBase");
      return { ok: true, message: "GitHub Actions build workflow validated and saved.", state };
    }
    return {
      ok: false,
      message:
        "Workflow must configure push/pull_request triggers, checkout@v4, setup-buildx-action@v3, and build-push-action@v6 (and login-action@v3 + secrets + push: true for Task 5).",
    };
  }

  return { ok: false, message: "Unsupported editor submission for this task." };
}

function applyDockerKnowledgeAnswer(assignment, prevState, taskId, selectedOption) {
  const state = cloneState(prevState);
  const task = assignment.tasks.find((t) => t.id === taskId && t.type === "knowledge");
  if (!task) return { ok: false, message: "Knowledge task not found." };
  if (typeof selectedOption !== "number" || selectedOption !== task.correctOption) {
    return { ok: false, message: "Not quite right. Review the hints and try again." };
  }
  ensureFlag(state, `knowledge_${taskId}`);
  return { ok: true, message: "Correct answer recorded.", state };
}

function applyDockerConfirm(assignment, prevState, taskId, confirmed) {
  const state = cloneState(prevState);
  const task = assignment.tasks.find((t) => t.id === taskId && t.type === "confirm");
  if (!task) return { ok: false, message: "Confirmation task not found." };
  if (!confirmed) {
    return { ok: false, message: "Please check the confirmation box before continuing." };
  }
  ensureFlag(state, `confirm_${taskId}`);
  return { ok: true, message: "Confirmation recorded.", state };
}

function evaluateDockerAssignmentTasks(assignmentId, state) {
  const f = state?.flags || {};
  const files = state?.files || {};
  const dirs = state?.dirs || [];
  const git = state?.git || {};
  let checks = [];

  if (assignmentId === "docker-assignment-01") {
    checks = [
      ["task-1", Boolean(f["knowledge_task-1"])],
      ["task-2", Boolean(f["knowledge_task-2"])],
      ["task-3", Boolean(f["knowledge_task-3"])],
      ["task-4", Boolean(f["confirm_task-4"])],
      ["task-5", Boolean(f.checkedDockerVersionFlag && f.checkedDockerInfo)],
      ["task-6", Boolean(f.ranHelloWorld)],
    ];
  } else if (assignmentId === "docker-assignment-02") {
    checks = [
      ["task-1", Boolean(f.checkedDockerVersionCmd)],
      ["task-2", Boolean(f.pulledNginx)],
      ["task-3", Boolean(f.listedImages)],
      ["task-4", Boolean(f.ranCloudnovaWeb)],
      ["task-5", Boolean(f.listedRunningContainers && f.listedAllContainers)],
      ["task-6", Boolean(f.viewedWebLogs && f.stoppedWebFirst && f.startedWebOnce && f.stoppedWebSecond && f.removedWeb)],
    ];
  } else if (assignmentId === "docker-assignment-03") {
    checks = [
      ["task-1", Boolean(dirs.includes("cloudnova-app") && files["server.js"] !== undefined && files["package.json"] !== undefined && files["Dockerfile"] !== undefined)],
      ["task-2", Boolean(f.savedNodeApp)],
      ["task-3", Boolean(f.savedDockerfile)],
      ["task-4", Boolean(f.builtCloudnovaLatest)],
      ["task-5", Boolean(f.ranCloudnovaContainer)],
      ["task-6", Boolean(f.builtCloudnovaV2 && f.listedImages)],
    ];
  } else if (assignmentId === "docker-assignment-04") {
    checks = [
      ["task-1", Boolean(f.createdCloudnovaVolume && f.listedVolumes)],
      ["task-2", Boolean(f.ranCloudnovaDb)],
      ["task-3", Boolean(dirs.includes("cloudnova-project") && f.ranCloudnovaDev)],
      ["task-4", Boolean(f.listedNetworks)],
      ["task-5", Boolean(f.createdCloudnovaNetwork)],
      ["task-6", Boolean(f.ranCloudnovaBackend && f.ranCloudnovaFrontend && f.inspectedCloudnovaNetwork)],
    ];
  } else if (assignmentId === "docker-assignment-05") {
    checks = [
      ["task-1", Boolean(f["knowledge_task-1"])],
      ["task-2", Boolean(dirs.includes("cloudnova-compose") && files["compose.yaml"] !== undefined)],
      ["task-3", Boolean(f.savedComposeYaml)],
      ["task-4", Boolean(f.composeUp)],
      ["task-5", Boolean(f.composePs && f.composeLogs && f.composeDown && f.listedVolumes)],
      ["task-6", Boolean(f.savedComposeDepends)],
    ];
  } else if (assignmentId === "docker-assignment-06") {
    checks = [
      ["task-1", Boolean(f["knowledge_task-1"])],
      ["task-2", Boolean(f["confirm_task-2"])],
      ["task-3", Boolean(f.dockerLoggedIn)],
      ["task-4", Boolean(f.taggedCloudnovaV1 && f.listedImages)],
      ["task-5", Boolean(f.pushedCloudnovaV1 && f.pulledCloudnovaV1 && f.ranCloudnovaProd)],
      ["task-6", Boolean(f.savedDockerignore)],
    ];
  } else if (assignmentId === "docker-assignment-07") {
    checks = [
      ["task-1", Boolean(f["knowledge_task-1"])],
      ["task-2", Boolean(git.initialized && git.committed && git.branch === "main" && git.pushed)],
      ["task-3", Boolean(f.builtCloudnovaV1 && f.ranCloudnovaTest)],
      ["task-4", Boolean(f.savedWorkflowBase)],
      ["task-5", Boolean(f.savedWorkflowPublish)],
      ["task-6", Boolean(f.pulledCloudnovaLatest && f.ranCloudnovaProd)],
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
  executeVirtualDockerCommand,
  applyDockerEditorSubmission,
  applyDockerKnowledgeAnswer,
  applyDockerConfirm,
  evaluateDockerAssignmentTasks,
};
