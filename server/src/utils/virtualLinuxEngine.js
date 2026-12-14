/**
 * Deterministic Virtual Linux Engine
 *
 * Pure state-driven Linux simulator covering Assignments 01–06.
 * Zero OS shell execution, zero child_process, zero real filesystem/network/SSH access.
 */

const { getLinuxAssignmentById } = require("../data/linuxAssignments");

const MAX_COMMAND_LENGTH = 300;
const FORBIDDEN_PATTERN = /(&&|\|\||[;|`<>]|\$\()/;

function tokenizeCommand(rawInput) {
  if (typeof rawInput !== "string") {
    return { error: "Command must be a string." };
  }
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { error: "Please enter a command." };
  }
  if (trimmed.length > MAX_COMMAND_LENGTH) {
    return { error: `Command exceeds maximum allowed length of ${MAX_COMMAND_LENGTH} characters.` };
  }
  if (trimmed.includes("\n") || trimmed.includes("\r")) {
    return { error: "Execute one command at a time. Multi-line commands are not allowed." };
  }
  if (FORBIDDEN_PATTERN.test(trimmed)) {
    return {
      error: "Execute one command at a time. Command chaining, pipes, and redirections are not permitted.",
    };
  }

  const tokens = [];
  let cur = "";
  let q = null;
  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i];
    if (q) {
      if (ch === q) q = null;
      else cur += ch;
    } else if (ch === '"' || ch === "'") {
      q = ch;
    } else if (/\s/.test(ch)) {
      if (cur.length > 0) {
        tokens.push(cur);
        cur = "";
      }
    } else {
      cur += ch;
    }
  }
  if (q) return { error: "Syntax error: unterminated quote in command." };
  if (cur.length > 0) tokens.push(cur);
  return { tokens, raw: trimmed };
}

function cloneState(s) {
  return JSON.parse(JSON.stringify(s));
}

function resolvePath(cwd, target) {
  if (!target) return cwd;
  if (target.startsWith("/")) {
    return normalizePosixPath(target);
  }
  return normalizePosixPath(`${cwd}/${target}`);
}

function normalizePosixPath(p) {
  const parts = p.split("/").filter(Boolean);
  const stack = [];
  for (const part of parts) {
    if (part === ".") continue;
    if (part === "..") stack.pop();
    else stack.push(part);
  }
  return "/" + stack.join("/");
}

function modeToRwx(mode) {
  const map = {
    "0": "---",
    "1": "--x",
    "2": "-w-",
    "3": "-wx",
    "4": "r--",
    "5": "r-x",
    "6": "rw-",
    "7": "rwx",
  };
  const m = String(mode || "644").padStart(3, "0").slice(-3);
  return `-${map[m[0]] || "---"}${map[m[1]] || "---"}${map[m[2]] || "---"}`;
}

function evaluateLinuxAssignmentTasks(assignmentId, state) {
  const assignment = getLinuxAssignmentById(assignmentId);
  if (!assignment || !state) {
    return { completedTaskIds: [], currentTaskId: null, isCompleted: false };
  }
  const f = state.flags || {};
  const completed = [];

  if (assignmentId === "linux-assignment-01") {
    if (f.enteredCloudnova && f.ranPwd) completed.push("task-1");
    if (state.dirs?.includes("/home/student/cloudnova/logs/archive") && state.files?.["/home/student/cloudnova/config/app.env"] !== undefined) {
      completed.push("task-2");
    }
    if (state.files?.["/home/student/cloudnova/logs/archive/app.env.bak"] !== undefined && state.files?.["/home/student/cloudnova/config/settings.txt"] !== undefined && state.files?.["/home/student/cloudnova/temp/draft.txt"] === undefined) {
      completed.push("task-3");
    }
    if (f.ranCatLog && f.ranHeadLog && f.ranLessLog) completed.push("task-4");
    if (f.ranGrepI && f.ranGrepR) completed.push("task-5");
    if (
      state.files?.["/home/student/cloudnova/old-notes.txt"] === undefined &&
      !state.dirs?.includes("/home/student/cloudnova/temp") &&
      f.ranLsLa
    ) {
      completed.push("task-6");
    }
  } else if (assignmentId === "linux-assignment-02") {
    const deploy = state.filesMeta?.["deploy.sh"] || {};
    const notes = state.filesMeta?.["notes.txt"] || {};
    if (f.ranWhoami && f.ranId) completed.push("task-1");
    if (f.ranLsL) completed.push("task-2");
    if (deploy.mode === "755" && notes.mode === "644") completed.push("task-3");
    if (deploy.symbolicExecuted) completed.push("task-4");
    if (deploy.owner === "student" && deploy.group === "developers") completed.push("task-5");
    if (f.ranSudoAptUpdate) completed.push("task-6");
  } else if (assignmentId === "linux-assignment-03") {
    const nginx = state.services?.nginx || {};
    const pid2450Alive = (state.processes || []).some((p) => p.pid === 2450);
    if (f.ranPsAux && f.ranTop) completed.push("task-1");
    if (!pid2450Alive) completed.push("task-2");
    if (f.ranSystemctlStatus) completed.push("task-3");
    if (nginx.active && nginx.restarted) completed.push("task-4");
    if (nginx.enabled) completed.push("task-5");
    if (f.ranJournal && f.ranJournalN20 && f.ranJournalF) completed.push("task-6");
  } else if (assignmentId === "linux-assignment-04") {
    if (state.networkingQuizPassed) completed.push("task-1");
    if (f.ranPing) completed.push("task-2");
    if (f.ranCurl && f.ranCurlI) completed.push("task-3");
    if (f.ranSsTuln && f.ranSudoSsTulpn) completed.push("task-4");
    if (state.sshKeyGenerated) completed.push("task-5");
    if (state.sshKeyCopied && state.sshConnected) completed.push("task-6");
  } else if (assignmentId === "linux-assignment-05") {
    if (f.ranOsRelease) completed.push("task-1");
    if (state.aptUpdated && state.aptInstalled?.includes("nginx") && state.aptUpgraded) completed.push("task-2");
    if (state.dnfInstalled?.includes("nginx") && state.dnfUpdated && state.dnfRemoved?.includes("nginx")) completed.push("task-3");
    if (state.nanoSaved) completed.push("task-4");
    if (state.vimSaved) completed.push("task-5");
    if (f.ranCatAppConf) completed.push("task-6");
  } else if (assignmentId === "linux-assignment-06") {
    if (state.scripts?.["hello.sh"]?.valid) completed.push("task-1");
    if (f.chmodHello && f.ranHello) completed.push("task-2");
    if (state.scripts?.["greet.sh"]?.valid) completed.push("task-3");
    if (state.scripts?.["check_file.sh"]?.valid) completed.push("task-4");
    if (state.scripts?.["loop.sh"]?.valid) completed.push("task-5");
    if (
      state.scripts?.["backup.sh"]?.valid &&
      Array.isArray(state.backups) &&
      state.backups.length > 0
    ) {
      completed.push("task-6");
    }
  }

  const nextIncomplete = assignment.tasks.find((t) => !completed.includes(t.id));
  return {
    completedTaskIds: completed,
    currentTaskId: nextIncomplete ? nextIncomplete.id : assignment.tasks[assignment.tasks.length - 1].id,
    isCompleted: completed.length === assignment.tasks.length,
  };
}

function executeVirtualLinuxCommand(assignmentId, prevState, rawCommand) {
  const parsed = tokenizeCommand(rawCommand);
  if (parsed.error) return { ok: false, output: parsed.error, state: prevState };

  const { tokens } = parsed;
  const cmd = tokens[0];
  const state = cloneState(prevState);
  state.flags = state.flags || {};

  if (assignmentId === "linux-assignment-01") return handleA01(state, cmd, tokens);
  if (assignmentId === "linux-assignment-02") return handleA02(state, cmd, tokens);
  if (assignmentId === "linux-assignment-03") return handleA03(state, cmd, tokens);
  if (assignmentId === "linux-assignment-04") return handleA04(state, cmd, tokens);
  if (assignmentId === "linux-assignment-05") return handleA05(state, cmd, tokens);
  if (assignmentId === "linux-assignment-06") return handleA06(state, cmd, tokens);

  return { ok: false, output: `Unknown Linux assignment: ${assignmentId}`, state: prevState };
}

function handleA01(state, cmd, tokens) {
  if (cmd === "cd") {
    const dest = resolvePath(state.cwd, tokens[1] || "/home/student");
    if (!state.dirs.includes(dest)) {
      return { ok: false, output: `bash: cd: ${tokens[1]}: No such file or directory`, state };
    }
    state.cwd = dest;
    if (dest === "/home/student/cloudnova") state.flags.enteredCloudnova = true;
    return { ok: true, output: `Current directory: ${dest}`, state };
  }
  if (cmd === "pwd") {
    if (state.cwd === "/home/student/cloudnova") state.flags.ranPwd = true;
    return { ok: true, output: state.cwd, state };
  }
  if (cmd === "mkdir") {
    const hasP = tokens.includes("-p");
    const targets = tokens.slice(1).filter((t) => !t.startsWith("-"));
    if (targets.length === 0) return { ok: false, output: "mkdir: missing operand", state };
    for (const t of targets) {
      const full = resolvePath(state.cwd, t);
      const parts = full.split("/").filter(Boolean);
      if (hasP) {
        let acc = "";
        for (const p of parts) {
          acc += "/" + p;
          if (!state.dirs.includes(acc)) state.dirs.push(acc);
        }
      } else {
        const parent = "/" + parts.slice(0, -1).join("/");
        if (!state.dirs.includes(parent)) {
          return { ok: false, output: `mkdir: cannot create directory '${t}': No such file or directory (use -p)`, state };
        }
        if (!state.dirs.includes(full)) state.dirs.push(full);
      }
    }
    return { ok: true, output: `Created director${targets.length > 1 ? "ies" : "y"}: ${targets.join(", ")}`, state };
  }
  if (cmd === "touch") {
    const target = tokens[1];
    if (!target) return { ok: false, output: "touch: missing file operand", state };
    const full = resolvePath(state.cwd, target);
    const parent = full.slice(0, full.lastIndexOf("/")) || "/";
    if (!state.dirs.includes(parent)) {
      return { ok: false, output: `touch: cannot touch '${target}': No such file or directory`, state };
    }
    if (state.files[full] === undefined) state.files[full] = "";
    return { ok: true, output: `Created file ${target}`, state };
  }
  if (cmd === "cp") {
    const src = resolvePath(state.cwd, tokens[1]);
    const dst = resolvePath(state.cwd, tokens[2]);
    if (!tokens[1] || !tokens[2]) return { ok: false, output: "cp: missing file operand", state };
    if (state.files[src] === undefined) return { ok: false, output: `cp: cannot stat '${tokens[1]}': No such file or directory`, state };
    state.files[dst] = state.files[src];
    return { ok: true, output: `Copied '${tokens[1]}' -> '${tokens[2]}'`, state };
  }
  if (cmd === "mv") {
    const src = resolvePath(state.cwd, tokens[1]);
    const dst = resolvePath(state.cwd, tokens[2]);
    if (!tokens[1] || !tokens[2]) return { ok: false, output: "mv: missing file operand", state };
    if (state.files[src] === undefined) return { ok: false, output: `mv: cannot stat '${tokens[1]}': No such file or directory`, state };
    state.files[dst] = state.files[src];
    delete state.files[src];
    return { ok: true, output: `Moved '${tokens[1]}' -> '${tokens[2]}'`, state };
  }
  if (cmd === "cat") {
    const full = resolvePath(state.cwd, tokens[1]);
    if (state.files[full] === undefined) return { ok: false, output: `cat: ${tokens[1]}: No such file or directory`, state };
    if (full.endsWith("logs/app.log")) state.flags.ranCatLog = true;
    return { ok: true, output: state.files[full] || "(empty file)", state };
  }
  if (cmd === "head") {
    let linesCount = 10;
    let fileArg = tokens[1];
    if (tokens[1] === "-n" && tokens[2]) {
      linesCount = parseInt(tokens[2], 10) || 5;
      fileArg = tokens[3];
    }
    const full = resolvePath(state.cwd, fileArg);
    if (state.files[full] === undefined) return { ok: false, output: `head: cannot open '${fileArg}'`, state };
    if (full.endsWith("logs/app.log") && linesCount <= 5) state.flags.ranHeadLog = true;
    return { ok: true, output: state.files[full].split("\n").slice(0, linesCount).join("\n"), state };
  }
  if (cmd === "less") {
    const full = resolvePath(state.cwd, tokens[1]);
    if (state.files[full] === undefined) return { ok: false, output: `${tokens[1]}: No such file or directory`, state };
    if (full.endsWith("logs/app.log")) state.flags.ranLessLog = true;
    return { ok: true, output: `[Simulated less pager — press q to quit]\n${state.files[full]}\n(END)`, state };
  }
  if (cmd === "grep") {
    const hasI = tokens.includes("-i");
    const hasR = tokens.includes("-r") || tokens.includes("-R");
    const positional = tokens.slice(1).filter((t) => !t.startsWith("-"));
    const pattern = positional[0];
    const target = positional[1];
    if (!pattern || !target) return { ok: false, output: "usage: grep [-i] [-r] <pattern> <path>", state };
    const full = resolvePath(state.cwd, target);
    const matches = [];
    if (hasR) {
      const prefix = full.endsWith("/") ? full : full + "/";
      for (const [path, content] of Object.entries(state.files)) {
        if (path.startsWith(prefix) || path === full) {
          for (const line of content.split("\n")) {
            if (line.toLowerCase().includes(pattern.toLowerCase())) {
              matches.push(`${path}:${line}`);
            }
          }
        }
      }
      if (target.includes("logs") && pattern.toLowerCase() === "error") state.flags.ranGrepR = true;
    } else {
      if (state.files[full] === undefined) return { ok: false, output: `grep: ${target}: No such file or directory`, state };
      for (const line of state.files[full].split("\n")) {
        const hit = hasI
          ? line.toLowerCase().includes(pattern.toLowerCase())
          : line.includes(pattern);
        if (hit) matches.push(line);
      }
      if (hasI && full.endsWith("logs/app.log") && pattern.toLowerCase() === "error") state.flags.ranGrepI = true;
    }
    return { ok: true, output: matches.length ? matches.join("\n") : "(no matches found)", state };
  }
  if (cmd === "rm") {
    const hasR = tokens.includes("-r") || tokens.includes("-rf");
    const target = tokens.slice(1).find((t) => !t.startsWith("-"));
    if (!target) return { ok: false, output: "rm: missing operand", state };
    const full = resolvePath(state.cwd, target);
    if (state.files[full] !== undefined) {
      delete state.files[full];
      return { ok: true, output: `Removed file '${target}'`, state };
    }
    if (state.dirs.includes(full)) {
      if (!hasR) return { ok: false, output: `rm: cannot remove '${target}': Is a directory (use -r)`, state };
      const prefix = full + "/";
      state.dirs = state.dirs.filter((d) => d !== full && !d.startsWith(prefix));
      for (const f of Object.keys(state.files)) {
        if (f.startsWith(prefix)) delete state.files[f];
      }
      return { ok: true, output: `Removed directory '${target}'`, state };
    }
    return { ok: false, output: `rm: cannot remove '${target}': No such file or directory`, state };
  }
  if (cmd === "ls") {
    const showAll = tokens.some((t) => t.startsWith("-") && t.includes("a"));
    const longFmt = tokens.some((t) => t.startsWith("-") && t.includes("l"));
    const dir = state.cwd === "/" ? "/" : state.cwd + "/";
    const items = new Set();
    for (const d of state.dirs) {
      if (d.startsWith(dir) && d !== state.cwd) {
        items.add(d.slice(dir.length).split("/")[0] + "/");
      }
    }
    for (const f of Object.keys(state.files)) {
      if (f.startsWith(dir)) {
        items.add(f.slice(dir.length).split("/")[0]);
      }
    }
    if (showAll && longFmt) state.flags.ranLsLa = true;
    const list = [...items].sort();
    if (showAll) list.unshift(".", "..");
    if (longFmt) {
      return {
        ok: true,
        output: list.map((name) => `${name.endsWith("/") ? "drwxr-xr-x" : "-rw-r--r--"} 1 student student 4096 Dec 14 09:00 ${name}`).join("\n"),
        state,
      };
    }
    return { ok: true, output: list.join("  "), state };
  }
  return { ok: false, output: `bash: ${cmd}: command not supported in this simulated lab`, state };
}

function handleA02(state, cmd, tokens) {
  if (cmd === "whoami") {
    state.flags.ranWhoami = true;
    return { ok: true, output: state.user, state };
  }
  if (cmd === "id") {
    state.flags.ranId = true;
    return { ok: true, output: "uid=1000(student) gid=1000(student) groups=1000(student),1001(developers),27(sudo)", state };
  }
  if (cmd === "ls") {
    if (tokens.some((t) => t.startsWith("-") && t.includes("l"))) state.flags.ranLsL = true;
    const lines = Object.entries(state.filesMeta).map(
      ([name, m]) => `${modeToRwx(m.mode)} 1 ${m.owner} ${m.group} 256 Dec 14 10:00 ${name}`
    );
    return { ok: true, output: lines.join("\n"), state };
  }
  if (cmd === "chmod") {
    const mode = tokens[1];
    const file = tokens[2];
    if (!mode || !file || !state.filesMeta[file]) {
      return { ok: false, output: `chmod: cannot access '${file || ""}': No such file or directory`, state };
    }
    if (/^[0-7]{3}$/.test(mode)) {
      state.filesMeta[file].mode = mode;
      return { ok: true, output: `Updated permissions of '${file}' to ${mode} (${modeToRwx(mode)})`, state };
    }
    if (mode === "u+x") {
      const m = state.filesMeta[file];
      const ownerDigit = parseInt(m.mode[0], 10) | 1;
      m.mode = `${ownerDigit}${m.mode[1]}${m.mode[2]}`;
      m.symbolicExecuted = true;
      return { ok: true, output: `Added owner execute permission to '${file}' (${modeToRwx(m.mode)})`, state };
    }
    return { ok: false, output: `chmod: invalid mode '${mode}'. Try numeric (e.g. 755, 644) or u+x.`, state };
  }
  if (cmd === "sudo" && tokens[1] === "chown") {
    const spec = tokens[2];
    const file = tokens[3];
    if (!spec || !spec.includes(":") || !file || !state.filesMeta[file]) {
      return { ok: false, output: "usage: sudo chown <user>:<group> <file>", state };
    }
    const [owner, group] = spec.split(":");
    state.filesMeta[file].owner = owner;
    state.filesMeta[file].group = group;
    return { ok: true, output: `Changed ownership of '${file}' to ${owner}:${group}`, state };
  }
  if (cmd === "sudo" && tokens[1] === "apt" && tokens[2] === "update") {
    state.flags.ranSudoAptUpdate = true;
    return { ok: true, output: "Hit:1 http://archive.ubuntu.com/ubuntu noble InRelease\nReading package lists... Done\nSimulated APT index updated.", state };
  }
  return { ok: false, output: `bash: ${cmd}: command not supported in this permissions lab`, state };
}

function handleA03(state, cmd, tokens) {
  if (cmd === "ps" && tokens[1] === "aux") {
    state.flags.ranPsAux = true;
    const rows = [
      "USER       PID %CPU %MEM COMMAND",
      ...state.processes.map((p) => `${p.user.padEnd(10)} ${String(p.pid).padStart(3)} ${p.cpu.padStart(4)} ${p.mem.padStart(4)} ${p.cmd}`),
    ];
    return { ok: true, output: rows.join("\n"), state };
  }
  if (cmd === "top") {
    state.flags.ranTop = true;
    const rows = state.processes.map((p) => `  PID ${p.pid}  CPU ${p.cpu}%  MEM ${p.mem}%  ${p.cmd}`);
    return { ok: true, output: `[Simulated top snapshot]\n${rows.join("\n")}`, state };
  }
  if (cmd === "kill") {
    const pidArg = tokens[1] === "-9" ? tokens[2] : tokens[1];
    const pid = parseInt(pidArg, 10);
    const idx = state.processes.findIndex((p) => p.pid === pid);
    if (idx === -1) return { ok: false, output: `bash: kill: (${pidArg || ""}) - No such process`, state };
    if (pid === 1) return { ok: false, output: "kill: permission denied (cannot terminate init)", state };
    state.processes.splice(idx, 1);
    return { ok: true, output: `Terminated process ${pid}${tokens[1] === "-9" ? " (SIGKILL)" : " (SIGTERM)"}`, state };
  }
  if (cmd === "systemctl") {
    const action = tokens[1];
    const svcName = tokens[2];
    const svc = state.services[svcName];
    if (!svc) return { ok: false, output: `Unit ${svcName || ""}.service could not be found.`, state };
    if (action === "status") {
      state.flags.ranSystemctlStatus = true;
      return {
        ok: true,
        output: `● ${svcName}.service - A high performance web server\n   Loaded: loaded (${svc.enabled ? "enabled" : "disabled"})\n   Active: ${svc.active ? "active (running)" : "inactive (dead)"}`,
        state,
      };
    }
    if (action === "start") {
      svc.active = true;
      svc.logs.push("Dec 14 09:20:00 cloudnova systemd[1]: Started A high performance web server.");
      return { ok: true, output: `Started ${svcName}.service`, state };
    }
    if (action === "restart") {
      svc.active = true;
      svc.restarted = true;
      svc.logs.push("Dec 14 09:21:00 cloudnova systemd[1]: Restarted A high performance web server.");
      return { ok: true, output: `Restarted ${svcName}.service`, state };
    }
    if (action === "enable") {
      svc.enabled = true;
      return { ok: true, output: `Created symlink /etc/systemd/system/multi-user.target.wants/${svcName}.service.`, state };
    }
    return { ok: false, output: `systemctl: unsupported action '${action}'`, state };
  }
  if (cmd === "journalctl" && tokens[1] === "-u" && tokens[2]) {
    const svc = state.services[tokens[2]];
    if (!svc) return { ok: false, output: `-- No entries for ${tokens[2]} --`, state };
    state.flags.ranJournal = true;
    if (tokens.includes("-n") && tokens.includes("20")) state.flags.ranJournalN20 = true;
    if (tokens.includes("-f")) state.flags.ranJournalF = true;
    return {
      ok: true,
      output: `${svc.logs.join("\n")}${tokens.includes("-f") ? "\n[Simulated live log tail complete]" : ""}`,
      state,
    };
  }
  return { ok: false, output: `bash: ${cmd}: command not supported in this processes lab`, state };
}

function handleA04(state, cmd, tokens) {
  if (cmd === "ping" && tokens.includes("-c") && tokens.includes("4")) {
    const host = tokens[tokens.length - 1];
    state.flags.ranPing = true;
    return {
      ok: true,
      output: `PING ${host} (142.250.190.78) 56(84) bytes of data.\n64 bytes from ${host}: icmp_seq=1 ttl=57 time=12.4 ms\n64 bytes from ${host}: icmp_seq=2 ttl=57 time=11.9 ms\n64 bytes from ${host}: icmp_seq=3 ttl=57 time=12.1 ms\n64 bytes from ${host}: icmp_seq=4 ttl=57 time=12.0 ms\n--- ${host} ping statistics ---\n4 packets transmitted, 4 received, 0% packet loss`,
      state,
    };
  }
  if (cmd === "curl") {
    const headerOnly = tokens.includes("-I");
    const url = tokens.find((t) => t.startsWith("http"));
    if (!url) return { ok: false, output: "curl: try specifying a URL such as http://192.168.1.50", state };
    if (headerOnly) {
      state.flags.ranCurlI = true;
      return { ok: true, output: "HTTP/1.1 200 OK\nServer: nginx/1.24.0\nContent-Type: text/html; charset=UTF-8", state };
    }
    state.flags.ranCurl = true;
    return { ok: true, output: "<!DOCTYPE html><html><body><h1>CloudNova App</h1></body></html>", state };
  }
  if (cmd === "ss" && tokens[1] === "-tuln") {
    state.flags.ranSsTuln = true;
    return {
      ok: true,
      output: "Netid State  Local Address:Port\ntcp   LISTEN 0.0.0.0:22\ntcp   LISTEN 0.0.0.0:80\ntcp   LISTEN 0.0.0.0:443\ntcp   LISTEN 127.0.0.1:3000",
      state,
    };
  }
  if (cmd === "sudo" && tokens[1] === "ss" && tokens[2] === "-tulpn") {
    state.flags.ranSudoSsTulpn = true;
    return {
      ok: true,
      output: 'Netid State  Local Address:Port Process\ntcp   LISTEN 0.0.0.0:22         users:(("sshd",pid=512))\ntcp   LISTEN 0.0.0.0:80         users:(("nginx",pid=814))\ntcp   LISTEN 0.0.0.0:443        users:(("nginx",pid=814))\ntcp   LISTEN 127.0.0.1:3000     users:(("node",pid=1024))',
      state,
    };
  }
  if (cmd === "ssh-keygen" && tokens.includes("-t") && tokens.includes("ed25519")) {
    state.sshKeyGenerated = true;
    return {
      ok: true,
      output: "Generating public/private ed25519 key pair.\nYour identification has been saved in /home/student/.ssh/id_ed25519\nYour public key has been saved in /home/student/.ssh/id_ed25519.pub",
      state,
    };
  }
  if (cmd === "ssh-copy-id") {
    if (!state.sshKeyGenerated) {
      return { ok: false, output: "ssh-copy-id: ERROR: No identities found. Generate an Ed25519 key pair first.", state };
    }
    const target = tokens[1];
    if (target !== "student@192.168.1.50") {
      return { ok: false, output: "usage: ssh-copy-id student@192.168.1.50", state };
    }
    state.sshKeyCopied = true;
    return { ok: true, output: "Number of key(s) added: 1\nNow try logging into the machine with ssh student@192.168.1.50.", state };
  }
  if (cmd === "ssh") {
    const target = tokens[1];
    if (target !== "student@192.168.1.50") {
      return { ok: false, output: `ssh: Could not resolve hostname ${target || ""}`, state };
    }
    state.sshConnected = true;
    return {
      ok: true,
      output: state.sshKeyCopied
        ? "Authenticated with public key (ed25519).\nWelcome to CloudNova Server (192.168.1.50)!"
        : "Connected to student@192.168.1.50 (simulated password session).",
      state,
    };
  }
  return { ok: false, output: `bash: ${cmd}: command not supported in this networking lab`, state };
}

function handleA05(state, cmd, tokens) {
  if (cmd === "cat" && tokens[1] === "/etc/os-release") {
    state.flags.ranOsRelease = true;
    return { ok: true, output: state.osRelease, state };
  }
  if (cmd === "cat" && tokens[1] === "app.conf") {
    state.flags.ranCatAppConf = true;
    return { ok: true, output: state.files["app.conf"] || "(empty file)", state };
  }
  if (cmd === "sudo" && tokens[1] === "apt") {
    const sub = tokens[2];
    if (sub === "update") {
      state.aptUpdated = true;
      return { ok: true, output: "Hit:1 http://archive.ubuntu.com/ubuntu noble InRelease\nReading package lists... Done", state };
    }
    if (sub === "install" && tokens[3]) {
      if (!state.aptInstalled.includes(tokens[3])) state.aptInstalled.push(tokens[3]);
      return { ok: true, output: `Setting up ${tokens[3]} (simulated APT install)... Done.`, state };
    }
    if (sub === "upgrade") {
      state.aptUpgraded = true;
      return { ok: true, output: "All simulated packages upgraded successfully.", state };
    }
  }
  if (cmd === "sudo" && tokens[1] === "dnf") {
    const sub = tokens[2];
    if (sub === "install" && tokens[3]) {
      if (!state.dnfInstalled.includes(tokens[3])) state.dnfInstalled.push(tokens[3]);
      return { ok: true, output: `Installed: ${tokens[3]} (simulated DNF environment)`, state };
    }
    if (sub === "update") {
      state.dnfUpdated = true;
      return { ok: true, output: "Simulated DNF packages updated.", state };
    }
    if (sub === "remove" && tokens[3]) {
      if (!state.dnfRemoved.includes(tokens[3])) state.dnfRemoved.push(tokens[3]);
      return { ok: true, output: `Removed: ${tokens[3]} (simulated DNF environment)`, state };
    }
  }
  if (cmd === "nano" || cmd === "vim") {
    return {
      ok: true,
      output: `Use the simulated ${cmd === "nano" ? "Nano" : "Vim"} editor cell below to edit and save ${tokens[1] || "app.conf"}.`,
      state,
    };
  }
  return { ok: false, output: `bash: ${cmd}: command not supported in this package management lab`, state };
}

function handleA06(state, cmd, tokens) {
  if (cmd === "chmod" && tokens[1] === "+x" && tokens[2]) {
    if (!state.scripts?.[tokens[2]]) {
      return { ok: false, output: `chmod: cannot access '${tokens[2]}': Create the script first`, state };
    }
    state.fileModes[tokens[2]] = "755";
    if (tokens[2] === "hello.sh") state.flags.chmodHello = true;
    return { ok: true, output: `Added execute permission to ${tokens[2]}`, state };
  }
  if (cmd === "./hello.sh") {
    if (state.fileModes["hello.sh"] !== "755") {
      return { ok: false, output: "bash: ./hello.sh: Permission denied (run chmod +x hello.sh first)", state };
    }
    state.flags.ranHello = true;
    return { ok: true, output: state.scripts["hello.sh"]?.output || "Hello, CloudNova!", state };
  }
  return { ok: false, output: `bash: ${cmd}: command not supported in this scripting terminal`, state };
}

function applyLinuxEditorSubmission(assignmentId, prevState, editorMode, filePath, content) {
  const state = cloneState(prevState);
  if (assignmentId !== "linux-assignment-05" || filePath !== "app.conf") {
    return { ok: false, message: "Unsupported editor file.", state: prevState };
  }
  if (typeof content !== "string" || !content.trim()) {
    return { ok: false, message: "app.conf cannot be empty.", state: prevState };
  }
  if (editorMode === "nano") {
    const ok = content.includes("APP_NAME=CloudNova") && content.includes("PORT=3000") && content.includes("ENV=production");
    if (!ok) {
      return { ok: false, message: "app.conf must include APP_NAME=CloudNova, PORT=3000, and ENV=production.", state: prevState };
    }
    state.files["app.conf"] = content;
    state.nanoSaved = true;
    return { ok: true, message: "Saved app.conf in simulated Nano (Ctrl+O, Ctrl+X).", state };
  }
  if (editorMode === "vim") {
    if (!content.includes("LOG_LEVEL=info")) {
      return { ok: false, message: "Add LOG_LEVEL=info to app.conf before saving with :wq.", state: prevState };
    }
    state.files["app.conf"] = content;
    state.vimSaved = true;
    return { ok: true, message: "Wrote and quit app.conf in simulated Vim (:wq).", state };
  }
  return { ok: false, message: "Unsupported editor mode.", state: prevState };
}

function applyLinuxScriptSubmission(assignmentId, prevState, filePath, scriptContent) {
  const state = cloneState(prevState);
  if (assignmentId !== "linux-assignment-06") {
    return { ok: false, message: "Script validation is only for Linux Assignment 06.", state: prevState };
  }
  const src = typeof scriptContent === "string" ? scriptContent : "";
  if (!src.trim().startsWith("#!/bin/bash")) {
    return { ok: false, message: "Script must start with the Bash shebang `#!/bin/bash`.", state: prevState };
  }

  let output = "";
  if (filePath === "hello.sh") {
    if (!/\becho\b/.test(src)) {
      return { ok: false, message: "hello.sh must use `echo` to display a greeting.", state: prevState };
    }
    const m = src.match(/echo\s+["']?([^"'\n]+)["']?/);
    output = m ? m[1] : "Hello, CloudNova!";
  } else if (filePath === "greet.sh") {
    if (!/^\s*[A-Za-z_][A-Za-z0-9_]*=/.test(src.replace("#!/bin/bash", "")) || !src.includes("$1")) {
      return { ok: false, message: "greet.sh must assign a variable and reference `$1`.", state: prevState };
    }
    output = "Simulated run with arg 'Developer': Hello Developer from CloudNova!";
  } else if (filePath === "check_file.sh") {
    if (!/\bif\b/.test(src) || !/\belse\b/.test(src) || !/\bfi\b/.test(src) || !/(-f|-d)/.test(src)) {
      return { ok: false, message: "check_file.sh must include `if`, `else`, `fi`, and a `-f` or `-d` existence test.", state: prevState };
    }
    output = "Simulated check: target exists (exit 0).";
  } else if (filePath === "loop.sh") {
    if (!/\bfor\b/.test(src) || !/\bdo\b/.test(src) || !/\bdone\b/.test(src)) {
      return { ok: false, message: "loop.sh must include a `for ... do ... done` loop.", state: prevState };
    }
    output = "web\napi\ndb";
  } else if (filePath === "backup.sh") {
    if (!/date/.test(src) || !/mkdir/.test(src) || !/cp/.test(src) || !/backups/.test(src)) {
      return { ok: false, message: "backup.sh must generate a timestamp with `date`, create a directory under `$HOME/backups` with `mkdir`, and copy files with `cp`.", state: prevState };
    }
    const stamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
    const destDir = `/home/student/backups/my-project-${stamp}`;
    state.backups = state.backups || [];
    state.backups.push({ path: destDir, files: ["README.txt"], createdAt: new Date().toISOString() });
    state.fileModes["backup.sh"] = "755";
    output = `Backup created at ${destDir}\nCopied: my-project/README.txt`;
  } else {
    return { ok: false, message: `Unsupported script '${filePath}'.`, state: prevState };
  }

  state.scripts = state.scripts || {};
  state.scripts[filePath] = { content: src, valid: true, output };
  return { ok: true, message: `${filePath} validated and executed safely.`, output, state };
}

function applyLinuxNetworkingQuiz(assignmentId, prevState, answers) {
  const assignment = getLinuxAssignmentById(assignmentId);
  if (assignmentId !== "linux-assignment-04" || !assignment) {
    return { ok: false, message: "Networking knowledge task is only for Assignment 04.", state: prevState };
  }
  const task1 = assignment.tasks.find((t) => t.id === "task-1");
  const wrong = [];
  for (const q of task1.questions) {
    if (answers?.[q.id] !== q.correctOption) wrong.push(q.prompt);
  }
  if (wrong.length > 0) {
    return { ok: false, message: "One or more networking answers are incorrect. Review IP, ports, and DNS concepts.", state: prevState };
  }
  const state = cloneState(prevState);
  state.networkingAnswers = answers;
  state.networkingQuizPassed = true;
  return { ok: true, message: "All networking knowledge checks passed.", state };
}

module.exports = {
  tokenizeCommand,
  executeVirtualLinuxCommand,
  evaluateLinuxAssignmentTasks,
  applyLinuxEditorSubmission,
  applyLinuxScriptSubmission,
  applyLinuxNetworkingQuiz,
};
