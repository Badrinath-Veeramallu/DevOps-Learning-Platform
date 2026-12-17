const path = require("path").posix;

const HOME_DIR = "/home/player";
const MAX_COMMAND_LENGTH = 300;
const MAX_COMMANDS_PER_SESSION = 150;
const MAX_FILE_SIZE = 16384;
const MAX_DIR_DEPTH = 12;
const MAX_NODES = 200;
const MAX_OUTPUT_LENGTH = 8192;

const SUPPORTED_COMMANDS = [
  "pwd", "ls", "cd", "mkdir", "touch", "cat", "echo", "cp", "mv", "rm",
  "find", "head", "tail", "wc", "grep", "sort", "uniq", "chmod", "stat",
  "help", "clear",
];

function cloneFsTree(fsTree) {
  return JSON.parse(JSON.stringify(fsTree || {}));
}

function resolveVfsPath(cwd, rawInput = ".") {
  let target = String(rawInput || ".").trim();
  if (!target || target === "~") return HOME_DIR;
  if (target.startsWith("~/")) {
    target = `${HOME_DIR}/${target.slice(2)}`;
  }
  const normalized = target.startsWith("/")
    ? path.normalize(target)
    : path.resolve(cwd || HOME_DIR, target);

  // Strip trailing slash except root "/"
  if (normalized.length > 1 && normalized.endsWith("/")) {
    return normalized.slice(0, -1);
  }
  return normalized;
}

function getDepth(vfsPath) {
  if (vfsPath === "/") return 0;
  return vfsPath.split("/").filter(Boolean).length;
}

function getParentDir(vfsPath) {
  if (vfsPath === "/") return "/";
  const idx = vfsPath.lastIndexOf("/");
  return idx <= 0 ? "/" : vfsPath.slice(0, idx);
}

function getBaseName(vfsPath) {
  if (vfsPath === "/") return "/";
  const idx = vfsPath.lastIndexOf("/");
  return vfsPath.slice(idx + 1);
}

function listChildren(fsTree, dirPath) {
  const prefix = dirPath === "/" ? "/" : `${dirPath}/`;
  const children = [];
  for (const [k, node] of Object.entries(fsTree)) {
    if (k === dirPath) continue;
    if (k.startsWith(prefix)) {
      const rest = k.slice(prefix.length);
      if (rest && !rest.includes("/")) {
        children.push({ path: k, name: rest, node });
      }
    }
  }
  children.sort((a, b) => a.name.localeCompare(b.name));
  return children;
}

function modeToRwx(mode = "644", type = "file") {
  const map = {
    "0": "---", "1": "--x", "2": "-w-", "3": "-wx",
    "4": "r--", "5": "r-x", "6": "rw-", "7": "rwx",
  };
  const m = String(mode).padStart(3, "0").slice(-3);
  const prefix = type === "dir" ? "d" : "-";
  return `${prefix}${map[m[0]] || "---"}${map[m[1]] || "---"}${map[m[2]] || "---"}`;
}

function tokenizeSegment(segment) {
  const tokens = [];
  let cur = "";
  let quote = null;
  for (let i = 0; i < segment.length; i += 1) {
    const ch = segment[i];
    if (quote) {
      if (ch === "\\" && quote === '"' && i + 1 < segment.length) {
        cur += segment[i + 1];
        i += 1;
      } else if (ch === quote) {
        quote = null;
      } else {
        cur += ch;
      }
    } else if (ch === "'" || ch === '"') {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (cur.length > 0) {
        tokens.push(cur);
        cur = "";
      }
    } else if (ch === ">" && segment[i + 1] === ">") {
      if (cur.length > 0) {
        tokens.push(cur);
        cur = "";
      }
      tokens.push(">>");
      i += 1;
    } else if (ch === ">") {
      if (cur.length > 0) {
        tokens.push(cur);
        cur = "";
      }
      tokens.push(">");
    } else {
      cur += ch;
    }
  }
  if (quote) {
    throw new Error("Syntax error: unterminated quote.");
  }
  if (cur.length > 0) tokens.push(cur);
  return tokens;
}

function splitPipeline(cmdStr) {
  const parts = [];
  let cur = "";
  let quote = null;
  for (let i = 0; i < cmdStr.length; i += 1) {
    const ch = cmdStr[i];
    if (quote) {
      if (ch === quote) quote = null;
      cur += ch;
    } else if (ch === "'" || ch === '"') {
      quote = ch;
      cur += ch;
    } else if (ch === "|") {
      parts.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function splitChainedCommands(input) {
  const parts = [];
  let cur = "";
  let quote = null;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (quote) {
      if (ch === quote) quote = null;
      cur += ch;
    } else if (ch === "'" || ch === '"') {
      quote = ch;
      cur += ch;
    } else if ((ch === "&" && input[i + 1] === "&") || ch === ";") {
      parts.push(cur.trim());
      cur = "";
      if (ch === "&") i += 1;
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function ensureNodeQuota(fsTree) {
  if (Object.keys(fsTree).length >= MAX_NODES) {
    throw new Error(`Filesystem node limit (${MAX_NODES}) reached.`);
  }
}

function writeVfsFile(fsTree, filePath, content, append = false) {
  if (getDepth(filePath) > MAX_DIR_DEPTH) {
    throw new Error(`Path depth exceeds limit (${MAX_DIR_DEPTH}).`);
  }
  const parent = getParentDir(filePath);
  if (!fsTree[parent] || fsTree[parent].type !== "dir") {
    throw new Error(`No such directory: ${parent}`);
  }
  const existing = fsTree[filePath];
  if (existing && existing.type === "dir") {
    throw new Error(`Is a directory: ${filePath}`);
  }
  const nextContent = append && existing ? `${existing.content || ""}${content}` : content;
  if (Buffer.byteLength(nextContent, "utf8") > MAX_FILE_SIZE) {
    throw new Error(`File size limit (${MAX_FILE_SIZE} bytes) exceeded.`);
  }
  if (!existing) ensureNodeQuota(fsTree);
  fsTree[filePath] = {
    type: "file",
    mode: existing?.mode || "644",
    content: nextContent,
  };
}

function executeSingleStage(stageStr, state, stdinText) {
  const rawTokens = tokenizeSegment(stageStr);
  if (rawTokens.length === 0) return { stdout: "", exitCode: 0 };

  // Extract > or >> redirection at end
  let redirectMode = null;
  let redirectTarget = null;
  const tokens = [];
  for (let i = 0; i < rawTokens.length; i += 1) {
    if ((rawTokens[i] === ">" || rawTokens[i] === ">>") && i + 1 < rawTokens.length) {
      redirectMode = rawTokens[i];
      redirectTarget = rawTokens[i + 1];
      i += 1;
    } else if (rawTokens[i] === ">" || rawTokens[i] === ">>") {
      return { stdout: "", stderr: "Syntax error: expected filename after redirection.", exitCode: 2 };
    } else {
      tokens.push(rawTokens[i]);
    }
  }

  const cmd = tokens[0];
  const args = tokens.slice(1);
  const { fsTree } = state;

  const finish = (stdout = "", stderr = "", exitCode = 0, extra = {}) => {
    if (exitCode === 0 && redirectMode && redirectTarget) {
      try {
        const destPath = resolveVfsPath(state.cwd, redirectTarget);
        writeVfsFile(fsTree, destPath, stdout, redirectMode === ">>");
        return { stdout: "", stderr, exitCode: 0, ...extra };
      } catch (err) {
        return { stdout: "", stderr: err.message, exitCode: 1 };
      }
    }
    return { stdout, stderr, exitCode, ...extra };
  };

  switch (cmd) {
    case "help":
      return finish(
        `Supported commands:\n${SUPPORTED_COMMANDS.join(", ")}\nSupports pipes (|) and redirection (> / >>).`,
        ""
      );

    case "clear":
      return finish("", "", 0, { clearTerminal: true });

    case "pwd":
      return finish(`${state.cwd}\n`);

    case "cd": {
      const target = resolveVfsPath(state.cwd, args[0] || HOME_DIR);
      const node = fsTree[target];
      if (!node) return finish("", `bash: cd: ${args[0] || "~"}: No such file or directory`, 1);
      if (node.type !== "dir") return finish("", `bash: cd: ${args[0]}: Not a directory`, 1);
      state.cwd = target;
      return finish("");
    }

    case "ls": {
      const flags = args.filter((a) => a.startsWith("-")).join("");
      const longFmt = flags.includes("l");
      const showAll = flags.includes("a");
      const paths = args.filter((a) => !a.startsWith("-"));
      const targetArg = paths[0] || ".";
      const target = resolveVfsPath(state.cwd, targetArg);
      const node = fsTree[target];
      if (!node) return finish("", `ls: cannot access '${targetArg}': No such file or directory`, 2);

      if (node.type === "file") {
        const line = longFmt
          ? `${modeToRwx(node.mode, "file")} 1 player devops ${(node.content || "").length} ${getBaseName(target)}`
          : getBaseName(target);
        return finish(`${line}\n`);
      }

      const entries = listChildren(fsTree, target);
      if (longFmt) {
        const lines = [];
        if (showAll) {
          lines.push("drwxr-xr-x 2 player devops 0 .");
          lines.push("drwxr-xr-x 2 player devops 0 ..");
        }
        for (const e of entries) {
          const size = e.node.type === "dir" ? 4096 : (e.node.content || "").length;
          lines.push(`${modeToRwx(e.node.mode, e.node.type)} 1 player devops ${size} ${e.name}`);
        }
        return finish(lines.length ? `${lines.join("\n")}\n` : "");
      }
      const names = entries.map((e) => (e.node.type === "dir" ? `${e.name}/` : e.name));
      if (showAll) names.unshift(".", "..");
      return finish(names.length ? `${names.join("  ")}\n` : "");
    }

    case "mkdir": {
      const recursive = args.includes("-p");
      const targets = args.filter((a) => !a.startsWith("-"));
      if (targets.length === 0) return finish("", "mkdir: missing operand", 1);
      for (const raw of targets) {
        const abs = resolveVfsPath(state.cwd, raw);
        if (getDepth(abs) > MAX_DIR_DEPTH) {
          return finish("", `mkdir: path depth exceeds limit (${MAX_DIR_DEPTH})`, 1);
        }
        if (recursive) {
          const segments = abs.split("/").filter(Boolean);
          let cur = "";
          for (const seg of segments) {
            cur += `/${seg}`;
            if (!fsTree[cur]) {
              ensureNodeQuota(fsTree);
              fsTree[cur] = { type: "dir", mode: "755" };
            } else if (fsTree[cur].type !== "dir") {
              return finish("", `mkdir: cannot create directory '${raw}': File exists`, 1);
            }
          }
        } else {
          if (fsTree[abs]) return finish("", `mkdir: cannot create directory '${raw}': File exists`, 1);
          const parent = getParentDir(abs);
          if (!fsTree[parent] || fsTree[parent].type !== "dir") {
            return finish("", `mkdir: cannot create directory '${raw}': No such file or directory`, 1);
          }
          ensureNodeQuota(fsTree);
          fsTree[abs] = { type: "dir", mode: "755" };
        }
      }
      return finish("");
    }

    case "touch": {
      const targets = args.filter((a) => !a.startsWith("-"));
      if (targets.length === 0) return finish("", "touch: missing file operand", 1);
      for (const raw of targets) {
        const abs = resolveVfsPath(state.cwd, raw);
        if (getDepth(abs) > MAX_DIR_DEPTH) {
          return finish("", `touch: path depth exceeds limit (${MAX_DIR_DEPTH})`, 1);
        }
        if (!fsTree[abs]) {
          const parent = getParentDir(abs);
          if (!fsTree[parent] || fsTree[parent].type !== "dir") {
            return finish("", `touch: cannot touch '${raw}': No such file or directory`, 1);
          }
          ensureNodeQuota(fsTree);
          fsTree[abs] = { type: "file", mode: "644", content: "" };
        }
      }
      return finish("");
    }

    case "echo": {
      const text = args.join(" ");
      return finish(`${text}\n`);
    }

    case "cat": {
      const targets = args.filter((a) => !a.startsWith("-"));
      if (targets.length === 0) {
        return stdinText !== null ? finish(stdinText) : finish("", "cat: missing file operand", 1);
      }
      let out = "";
      for (const raw of targets) {
        const abs = resolveVfsPath(state.cwd, raw);
        const node = fsTree[abs];
        if (!node) return finish("", `cat: ${raw}: No such file or directory`, 1);
        if (node.type === "dir") return finish("", `cat: ${raw}: Is a directory`, 1);
        out += node.content || "";
      }
      return finish(out);
    }

    case "cp": {
      const recursive = args.includes("-r") || args.includes("-R") || args.includes("-rf");
      const paths = args.filter((a) => !a.startsWith("-"));
      if (paths.length < 2) return finish("", "cp: missing file operand", 1);
      const src = resolveVfsPath(state.cwd, paths[0]);
      let dest = resolveVfsPath(state.cwd, paths[1]);
      const srcNode = fsTree[src];
      if (!srcNode) return finish("", `cp: cannot stat '${paths[0]}': No such file or directory`, 1);
      if (fsTree[dest] && fsTree[dest].type === "dir") {
        dest = resolveVfsPath(dest, getBaseName(src));
      }
      if (srcNode.type === "file") {
        writeVfsFile(fsTree, dest, srcNode.content || "", false);
        fsTree[dest].mode = srcNode.mode || "644";
        return finish("");
      }
      if (!recursive) return finish("", `cp: -r not specified; omitting directory '${paths[0]}'`, 1);
      const prefix = `${src}/`;
      ensureNodeQuota(fsTree);
      fsTree[dest] = { type: "dir", mode: srcNode.mode || "755" };
      for (const [k, v] of Object.entries(fsTree)) {
        if (k.startsWith(prefix)) {
          const rel = k.slice(prefix.length);
          const targetKey = `${dest}/${rel}`;
          ensureNodeQuota(fsTree);
          fsTree[targetKey] = { ...v };
        }
      }
      return finish("");
    }

    case "mv": {
      const paths = args.filter((a) => !a.startsWith("-"));
      if (paths.length < 2) return finish("", "mv: missing file operand", 1);
      const src = resolveVfsPath(state.cwd, paths[0]);
      let dest = resolveVfsPath(state.cwd, paths[1]);
      const srcNode = fsTree[src];
      if (!srcNode) return finish("", `mv: cannot stat '${paths[0]}': No such file or directory`, 1);
      if (fsTree[dest] && fsTree[dest].type === "dir") {
        dest = resolveVfsPath(dest, getBaseName(src));
      }
      const destParent = getParentDir(dest);
      if (!fsTree[destParent] || fsTree[destParent].type !== "dir") {
        return finish("", `mv: cannot move '${paths[0]}' to '${paths[1]}': No such file or directory`, 1);
      }
      if (srcNode.type === "file") {
        fsTree[dest] = { ...srcNode };
        delete fsTree[src];
        return finish("");
      }
      const prefix = `${src}/`;
      const moves = [[src, dest]];
      for (const k of Object.keys(fsTree)) {
        if (k.startsWith(prefix)) {
          moves.push([k, `${dest}/${k.slice(prefix.length)}`]);
        }
      }
      for (const [oldK, newK] of moves) {
        fsTree[newK] = { ...fsTree[oldK] };
        delete fsTree[oldK];
      }
      return finish("");
    }

    case "rm": {
      const recursive = args.some((a) => a.startsWith("-") && (a.includes("r") || a.includes("R")));
      const force = args.some((a) => a.startsWith("-") && a.includes("f"));
      const targets = args.filter((a) => !a.startsWith("-"));
      if (targets.length === 0) return finish("", "rm: missing operand", 1);
      for (const raw of targets) {
        const abs = resolveVfsPath(state.cwd, raw);
        if (abs === "/" || abs === "/home" || abs === HOME_DIR) {
          return finish("", `rm: cannot remove '${raw}': Permission denied`, 1);
        }
        const node = fsTree[abs];
        if (!node) {
          if (force) continue;
          return finish("", `rm: cannot remove '${raw}': No such file or directory`, 1);
        }
        if (node.type === "dir" && !recursive) {
          return finish("", `rm: cannot remove '${raw}': Is a directory`, 1);
        }
        const prefix = `${abs}/`;
        for (const k of Object.keys(fsTree)) {
          if (k === abs || k.startsWith(prefix)) {
            delete fsTree[k];
          }
        }
      }
      return finish("");
    }

    case "find": {
      let startRaw = ".";
      let namePattern = null;
      for (let i = 0; i < args.length; i += 1) {
        if (args[i] === "-name" && i + 1 < args.length) {
          namePattern = args[i + 1];
          i += 1;
        } else if (!args[i].startsWith("-")) {
          startRaw = args[i];
        }
      }
      const startAbs = resolveVfsPath(state.cwd, startRaw);
      if (!fsTree[startAbs]) {
        return finish("", `find: '${startRaw}': No such file or directory`, 1);
      }
      const regex = namePattern
        ? new RegExp(`^${namePattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".")}$`)
        : null;
      const prefix = startAbs === "/" ? "/" : `${startAbs}/`;
      const matches = Object.keys(fsTree)
        .filter((k) => k === startAbs || k.startsWith(prefix))
        .filter((k) => !regex || regex.test(getBaseName(k)))
        .sort();
      return finish(matches.length ? `${matches.join("\n")}\n` : "");
    }

    case "head":
    case "tail": {
      let count = 10;
      const paths = [];
      for (let i = 0; i < args.length; i += 1) {
        if (args[i] === "-n" && i + 1 < args.length) {
          count = Math.max(0, parseInt(args[i + 1], 10) || 10);
          i += 1;
        } else if (/^-\d+$/.test(args[i])) {
          count = Math.max(0, parseInt(args[i].slice(1), 10) || 10);
        } else {
          paths.push(args[i]);
        }
      }
      let content = stdinText || "";
      if (paths.length > 0) {
        const abs = resolveVfsPath(state.cwd, paths[0]);
        const node = fsTree[abs];
        if (!node) return finish("", `${cmd}: cannot open '${paths[0]}': No such file or directory`, 1);
        if (node.type === "dir") return finish("", `${cmd}: error reading '${paths[0]}': Is a directory`, 1);
        content = node.content || "";
      }
      const lines = content.split("\n");
      if (lines[lines.length - 1] === "") lines.pop();
      const sliced = cmd === "head" ? lines.slice(0, count) : lines.slice(-count);
      return finish(sliced.length ? `${sliced.join("\n")}\n` : "");
    }

    case "wc": {
      const flags = args.filter((a) => a.startsWith("-")).join("");
      const paths = args.filter((a) => !a.startsWith("-"));
      let content = stdinText || "";
      let label = "";
      if (paths.length > 0) {
        const abs = resolveVfsPath(state.cwd, paths[0]);
        const node = fsTree[abs];
        if (!node) return finish("", `wc: ${paths[0]}: No such file or directory`, 1);
        if (node.type === "dir") return finish("", `wc: ${paths[0]}: Is a directory`, 1);
        content = node.content || "";
        label = ` ${paths[0]}`;
      }
      const lines = (content.match(/\n/g) || []).length;
      const words = content.trim() ? content.trim().split(/\s+/).length : 0;
      const bytes = Buffer.byteLength(content, "utf8");
      if (flags.includes("l")) return finish(`${lines}${label}\n`);
      if (flags.includes("w")) return finish(`${words}${label}\n`);
      if (flags.includes("c")) return finish(`${bytes}${label}\n`);
      return finish(`${lines} ${words} ${bytes}${label}\n`);
    }

    case "grep": {
      const flags = args.filter((a) => a.startsWith("-")).join("");
      const pos = args.filter((a) => !a.startsWith("-"));
      if (pos.length === 0) return finish("", "grep: missing pattern", 2);
      const pattern = pos[0];
      const fileArg = pos[1];
      let content = stdinText;
      if (fileArg) {
        const abs = resolveVfsPath(state.cwd, fileArg);
        const node = fsTree[abs];
        if (!node) return finish("", `grep: ${fileArg}: No such file or directory`, 2);
        if (node.type === "dir") return finish("", `grep: ${fileArg}: Is a directory`, 2);
        content = node.content || "";
      } else if (content === null) {
        return finish("", "grep: missing file operand", 2);
      }

      const ignoreCase = flags.includes("i");
      const invert = flags.includes("v");
      const showNums = flags.includes("n");
      const countOnly = flags.includes("c");
      const re = new RegExp(pattern, ignoreCase ? "i" : "");
      const lines = content.split("\n");
      if (lines[lines.length - 1] === "") lines.pop();

      const matched = [];
      lines.forEach((line, idx) => {
        const hit = re.test(line);
        if ((hit && !invert) || (!hit && invert)) {
          matched.push(showNums ? `${idx + 1}:${line}` : line);
        }
      });
      if (countOnly) return finish(`${matched.length}\n`);
      return finish(matched.length ? `${matched.join("\n")}\n` : "");
    }

    case "sort": {
      const flags = args.filter((a) => a.startsWith("-")).join("");
      const pos = args.filter((a) => !a.startsWith("-"));
      let content = stdinText;
      if (pos[0]) {
        const abs = resolveVfsPath(state.cwd, pos[0]);
        const node = fsTree[abs];
        if (!node) return finish("", `sort: cannot read: ${pos[0]}: No such file or directory`, 2);
        content = node.content || "";
      } else if (content === null) {
        return finish("", "sort: missing file operand", 2);
      }
      const lines = content.split("\n");
      if (lines[lines.length - 1] === "") lines.pop();
      lines.sort();
      if (flags.includes("r")) lines.reverse();
      const out = flags.includes("u") ? [...new Set(lines)] : lines;
      return finish(out.length ? `${out.join("\n")}\n` : "");
    }

    case "uniq": {
      const flags = args.filter((a) => a.startsWith("-")).join("");
      const pos = args.filter((a) => !a.startsWith("-"));
      let content = stdinText;
      if (pos[0]) {
        const abs = resolveVfsPath(state.cwd, pos[0]);
        const node = fsTree[abs];
        if (!node) return finish("", `uniq: ${pos[0]}: No such file or directory`, 1);
        content = node.content || "";
      } else if (content === null) {
        return finish("", "uniq: missing file operand", 1);
      }
      const lines = content.split("\n");
      if (lines[lines.length - 1] === "") lines.pop();
      const countMode = flags.includes("c");
      const result = [];
      for (let i = 0; i < lines.length; i += 1) {
        let count = 1;
        while (i + 1 < lines.length && lines[i + 1] === lines[i]) {
          count += 1;
          i += 1;
        }
        result.push(countMode ? `${String(count).padStart(4, " ")} ${lines[i]}` : lines[i]);
      }
      return finish(result.length ? `${result.join("\n")}\n` : "");
    }

    case "chmod": {
      if (args.length < 2) return finish("", "chmod: missing operand", 1);
      const modeArg = args[0];
      const targets = args.slice(1);
      for (const raw of targets) {
        const abs = resolveVfsPath(state.cwd, raw);
        const node = fsTree[abs];
        if (!node) return finish("", `chmod: cannot access '${raw}': No such file or directory`, 1);
        if (/^[0-7]{3}$/.test(modeArg)) {
          node.mode = modeArg;
        } else if (modeArg === "+x" || modeArg === "a+x" || modeArg === "u+x") {
          const cur = (node.mode || "644").split("").map((d) => parseInt(d, 10));
          if (modeArg === "u+x") cur[0] |= 1;
          else {
            cur[0] |= 1;
            cur[1] |= 1;
            cur[2] |= 1;
          }
          node.mode = cur.join("");
        } else {
          return finish("", `chmod: invalid mode: '${modeArg}'`, 1);
        }
      }
      return finish("");
    }

    case "stat": {
      if (args.length === 0) return finish("", "stat: missing operand", 1);
      const abs = resolveVfsPath(state.cwd, args[0]);
      const node = fsTree[abs];
      if (!node) return finish("", `stat: cannot stat '${args[0]}': No such file or directory`, 1);
      const size = node.type === "dir" ? 4096 : (node.content || "").length;
      return finish(
        `  File: ${abs}\n  Type: ${node.type === "dir" ? "directory" : "regular file"}\n  Size: ${size}\nAccess: (0${node.mode || "644"}/${modeToRwx(node.mode, node.type)})\n`
      );
    }

    default:
      return finish("", `bash: ${cmd}: command not found (type 'help' for supported commands)`, 127);
  }
}

function executeVirtualCommand({ fsTree, cwd, rawCommand, commandsExecuted = 0 }) {
  const command = String(rawCommand || "").trim();
  if (!command) {
    return {
      fsTree,
      cwd: cwd || HOME_DIR,
      output: "",
      exitCode: 0,
      clearTerminal: false,
      executedIncrement: 0,
    };
  }

  if (command.length > MAX_COMMAND_LENGTH) {
    throw new Error(`Command exceeds maximum length of ${MAX_COMMAND_LENGTH} characters.`);
  }
  if (commandsExecuted >= MAX_COMMANDS_PER_SESSION) {
    throw new Error(`Maximum command limit (${MAX_COMMANDS_PER_SESSION}) reached for this battle.`);
  }

  const nextFs = cloneFsTree(fsTree);
  const state = { fsTree: nextFs, cwd: cwd || HOME_DIR };
  const chained = splitChainedCommands(command);
  let combinedOut = "";
  let lastExitCode = 0;
  let clearTerminal = false;

  for (const chainCmd of chained) {
    const stages = splitPipeline(chainCmd);
    let pipeData = null;
    for (const stage of stages) {
      const res = executeSingleStage(stage, state, pipeData);
      if (res.clearTerminal) clearTerminal = true;
      if (res.exitCode !== 0) {
        lastExitCode = res.exitCode;
        combinedOut += res.stderr || res.stdout || "";
        pipeData = null;
        break;
      }
      lastExitCode = 0;
      pipeData = res.stdout;
    }
    if (lastExitCode === 0 && pipeData) {
      combinedOut += pipeData;
    }
    if (lastExitCode !== 0) break;
  }

  if (combinedOut.length > MAX_OUTPUT_LENGTH) {
    combinedOut = `${combinedOut.slice(0, MAX_OUTPUT_LENGTH)}\n... [output truncated]`;
  }

  return {
    fsTree: state.fsTree,
    cwd: state.cwd,
    output: combinedOut.replace(/\n$/, ""),
    exitCode: lastExitCode,
    clearTerminal,
    executedIncrement: 1,
  };
}

module.exports = {
  HOME_DIR,
  MAX_COMMAND_LENGTH,
  MAX_COMMANDS_PER_SESSION,
  MAX_FILE_SIZE,
  MAX_DIR_DEPTH,
  MAX_NODES,
  MAX_OUTPUT_LENGTH,
  SUPPORTED_COMMANDS,
  cloneFsTree,
  executeVirtualCommand,
};
