/**
 * Safe, deterministic virtual Terraform CLI engine for all 7 Nexora Technologies Assignments.
 * Zero child_process, exec, spawn, host terraform CLI, or external network calls.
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

function executeTerraformCli(state, args, trimmed) {
  const sub = args[0];

  if (sub === "--version" || sub === "version" || sub === "-version") {
    ensureFlag(state, "checkedTfVersion");
    return { ok: true, output: "Terraform v1.9.5\non linux_amd64" };
  }

  if (sub === "init") {
    state.initialized = true;
    ensureFlag(state, "tfInit");
    return {
      ok: true,
      output:
        "Initializing the backend...\nInitializing provider plugins...\n- Finding hashicorp/aws versions matching \"~> 5.0\"...\n- Installing hashicorp/aws v5.65.0...\n\nTerraform has been successfully initialized!",
    };
  }

  if (sub === "fmt") {
    ensureFlag(state, "tfFmt");
    return { ok: true, output: "main.tf\nprovider.tf\nvariables.tf\noutputs.tf" };
  }

  if (sub === "validate") {
    if (!state.initialized) {
      return { ok: false, output: "Error: Initialization required. Please run `terraform init` first." };
    }
    ensureFlag(state, "tfValidate");
    return { ok: true, output: "Success! The configuration is valid." };
  }

  if (sub === "plan") {
    if (args.includes("-refresh-only")) {
      ensureFlag(state, "tfPlanRefreshOnly");
      return {
        ok: true,
        output:
          "aws_s3_bucket.nexora_assets: Refreshing state... [id=nexora-assets-bucket]\nNote: Objects have changed outside of Terraform (tags drifted).\n\nNo changes. Your infrastructure matches the configuration.",
      };
    }
    ensureFlag(state, "tfPlan");
    return {
      ok: true,
      output:
        "Terraform will perform the following actions:\n\n  # aws_s3_bucket.nexora_storage will be created\n  + resource \"aws_s3_bucket\" \"nexora_storage\" {\n      + bucket = \"nexora-app-storage\"\n    }\n\nPlan: 1 to add, 0 to change, 0 to destroy.",
    };
  }

  if (sub === "apply") {
    ensureFlag(state, "tfApply");
    if (!state.resources.some((r) => r.address === "aws_s3_bucket.nexora_storage")) {
      state.resources.push({
        address: "aws_s3_bucket.nexora_storage",
        id: "nexora-app-storage",
        arn: "arn:aws:s3:::nexora-app-storage",
      });
    }
    return {
      ok: true,
      output:
        "aws_s3_bucket.nexora_storage: Creating...\naws_s3_bucket.nexora_storage: Creation complete after 1s [id=nexora-app-storage]\n\nApply complete! Resources: 1 added, 0 changed, 0 destroyed.",
    };
  }

  if (sub === "destroy") {
    ensureFlag(state, "tfDestroy");
    state.resources = [];
    return {
      ok: true,
      output:
        "aws_s3_bucket.nexora_storage: Destroying... [id=nexora-app-storage]\naws_s3_bucket.nexora_storage: Destruction complete after 1s\n\nDestroy complete! Resources: 1 destroyed.",
    };
  }

  if (sub === "output") {
    ensureFlag(state, "tfOutput");
    return {
      ok: true,
      output:
        'bucket_arn = "arn:aws:s3:::nexora-app-storage"\nbucket_name = "nexora-app-storage"\nec2_public_ip = "54.120.10.25"',
    };
  }

  if (sub === "show") {
    ensureFlag(state, "tfShow");
    if (!state.resources.length) return { ok: true, output: "No state." };
    return {
      ok: true,
      output: state.resources
        .map((r) => `# ${r.address}:\nresource "${r.address.split(".")[0]}" "${r.address.split(".")[1]}" {\n  id  = "${r.id}"\n  arn = "${r.arn}"\n}`)
        .join("\n\n"),
    };
  }

  if (sub === "state") {
    const action = args[1];
    if (action === "list") {
      ensureFlag(state, "tfStateList");
      return { ok: true, output: state.resources.map((r) => r.address).join("\n") || "(empty state)" };
    }
    if (action === "show") {
      const addr = args[2];
      const res = state.resources.find((r) => r.address === addr);
      if (!res) return { ok: false, output: `No instance found for address "${addr || ""}".` };
      ensureFlag(state, "tfStateShow");
      return {
        ok: true,
        output: `# ${res.address}:\nresource "${res.address.split(".")[0]}" "${res.address.split(".")[1]}" {\n  id  = "${res.id}"\n  arn = "${res.arn}"\n}`,
      };
    }
  }

  if (sub === "import") {
    const addr = args[1];
    const id = args[2];
    if (!addr || !id) return { ok: false, output: "Usage: terraform import <address> <id>" };
    state.resources.push({ address: addr, id, arn: `arn:aws:s3:::${id}` });
    ensureFlag(state, "tfImport");
    return {
      ok: true,
      output: `${addr}: Importing from ID "${id}"...\n${addr}: Import prepared!\nImport successful!`,
    };
  }

  if (sub === "workspace") {
    const action = args[1];
    const name = args[2];
    if (!Array.isArray(state.workspaces)) state.workspaces = ["default"];
    if (action === "new" && name) {
      if (!state.workspaces.includes(name)) state.workspaces.push(name);
      state.currentWorkspace = name;
      ensureFlag(state, "wsNew");
      return { ok: true, output: `Created and switched to workspace "${name}"!` };
    }
    if (action === "list") {
      ensureFlag(state, "wsList");
      return {
        ok: true,
        output: state.workspaces.map((w) => (w === state.currentWorkspace ? `* ${w}` : `  ${w}`)).join("\n"),
      };
    }
    if (action === "select" && name) {
      if (!state.workspaces.includes(name)) return { ok: false, output: `Workspace "${name}" doesn't exist.` };
      state.currentWorkspace = name;
      ensureFlag(state, "wsSelect");
      return { ok: true, output: `Switched to workspace "${name}".` };
    }
    if (action === "show") {
      ensureFlag(state, "wsShow");
      return { ok: true, output: state.currentWorkspace || "default" };
    }
  }

  return { ok: false, output: `Unsupported terraform command '${trimmed}' in this simulator.` };
}

function executeVirtualTerraformCommand(assignmentId, prevState, rawCommand) {
  const state = cloneState(prevState);
  const parsed = tokenizeCommand(rawCommand);
  if (parsed.error) return { ok: false, output: parsed.error, state };

  const { tokens, trimmed } = parsed;
  const cmd = tokens[0];
  const args = tokens.slice(1);

  if (cmd === "mkdir") {
    const dir = args[0];
    if (!dir) return { ok: false, output: "mkdir: missing operand", state };
    if (!Array.isArray(state.dirs)) state.dirs = ["nexora"];
    if (!state.dirs.includes(dir)) state.dirs.push(dir);
    return { ok: true, output: `Created directory '${dir}'`, state };
  }

  if (cmd === "cd") {
    const dir = args[0] || "nexora";
    if (!Array.isArray(state.dirs)) state.dirs = ["nexora"];
    if (!state.dirs.includes(dir) && dir !== ".." && dir !== "~") {
      return { ok: false, output: `bash: cd: ${dir}: No such file or directory`, state };
    }
    state.cwd = dir === ".." || dir === "~" ? "nexora" : dir;
    return { ok: true, output: "", state };
  }

  if (cmd === "touch") {
    if (!args.length) return { ok: false, output: "touch: missing file operand", state };
    if (!state.files) state.files = {};
    for (const f of args) {
      if (state.files[f] === undefined) state.files[f] = "";
    }
    return { ok: true, output: `Created file(s): ${args.join(", ")}`, state };
  }

  if (cmd === "pwd") {
    return { ok: true, output: `/home/nexora/${state.cwd || "nexora"}`, state };
  }

  if (cmd === "terraform") {
    const res = executeTerraformCli(state, args, trimmed);
    return { ...res, state };
  }

  if (cmd === "aws") {
    if (args[0] === "configure") {
      ensureFlag(state, "awsConfigured");
      return { ok: true, output: "AWS credentials configured securely (via AWS CLI profile).", state };
    }
    if (args[0] === "sts" && args[1] === "get-caller-identity") {
      ensureFlag(state, "awsIdentityVerified");
      return { ok: true, output: '{ "Account": "123456789012", "Arn": "arn:aws:iam::123456789012:user/nexora-infra" }', state };
    }
    if (args[0] === "s3" && args[1] === "ls") {
      ensureFlag(state, "awsS3Listed");
      return { ok: true, output: "2026-12-15 22:45:00 nexora-app-storage", state };
    }
  }

  return { ok: false, output: `Unsupported command '${trimmed}' in this Terraform simulator.`, state };
}

function applyTerraformEditorSubmission(assignmentId, prevState, filePath, content, secondaryFile, secondaryContent) {
  const state = cloneState(prevState);
  if (!state.files) state.files = {};
  const text = typeof content === "string" ? content : "";

  if (assignmentId === "terraform-assignment-01" && filePath === "sample_s3.tf") {
    if (!text.includes("aws_s3_bucket") || !text.includes("bucket")) {
      return { ok: false, message: "Define a `resource \"aws_s3_bucket\"` block with a `bucket` argument." };
    }
    state.files[filePath] = text;
    ensureFlag(state, "savedSampleS3");
    return { ok: true, message: "Sample HCL S3 bucket configuration validated.", state };
  }

  if (assignmentId === "terraform-assignment-02" && filePath === "provider.tf") {
    if (!text.includes("hashicorp/aws") || !text.includes("provider") || !text.includes("region")) {
      return { ok: false, message: "Include `required_providers` (`hashicorp/aws`) and `provider \"aws\"` with `region`." };
    }
    state.files[filePath] = text;
    ensureFlag(state, "savedProviderTf");
    return { ok: true, message: "AWS provider configuration validated.", state };
  }

  if (assignmentId === "terraform-assignment-03" && filePath === "s3.tf") {
    if (!text.includes("aws_s3_bucket") || !text.includes("bucket")) {
      return { ok: false, message: "Define `resource \"aws_s3_bucket\"` in s3.tf." };
    }
    state.files[filePath] = text;
    ensureFlag(state, "savedS3Tf");
    return { ok: true, message: "s3.tf validated and saved.", state };
  }

  if (assignmentId === "terraform-assignment-03" && filePath === "data.tf") {
    if (!text.includes("data") || !text.includes("aws_caller_identity")) {
      return { ok: false, message: "Define `data \"aws_caller_identity\" \"current\" {}`." };
    }
    state.files[filePath] = text;
    ensureFlag(state, "savedDataTf");
    return { ok: true, message: "data.tf validated and saved.", state };
  }

  if (assignmentId === "terraform-assignment-03" && filePath === "compute.tf") {
    if (!text.includes("aws_security_group") || !text.includes("aws_instance")) {
      return { ok: false, message: "Define both `aws_security_group` and `aws_instance` referencing the Security Group ID." };
    }
    state.files[filePath] = text;
    ensureFlag(state, "savedComputeTf");
    return { ok: true, message: "Implicit dependency configuration validated.", state };
  }

  if (assignmentId === "terraform-assignment-04" && filePath === "variables.tf") {
    if (!text.includes("aws_region") || !text.includes("instance_count")) {
      return { ok: false, message: "Define both `variable \"aws_region\"` and `variable \"instance_count\"`." };
    }
    state.files[filePath] = text;
    ensureFlag(state, "savedVariablesTf");
    return { ok: true, message: "variables.tf validated and saved.", state };
  }

  if (assignmentId === "terraform-assignment-04" && filePath === "terraform.tfvars") {
    if (!text.includes("aws_region") || !text.includes("instance_count")) {
      return { ok: false, message: "Provide values for `aws_region` and `instance_count` in terraform.tfvars." };
    }
    state.files[filePath] = text;
    ensureFlag(state, "savedTfvars");
    return { ok: true, message: "terraform.tfvars validated and saved.", state };
  }

  if (assignmentId === "terraform-assignment-04" && filePath === "locals.tf") {
    if (!text.includes("locals") || !text.includes("project_name") || !text.includes("common_tags")) {
      return { ok: false, message: "Define `locals` with `project_name`, `environment`, and `common_tags`." };
    }
    state.files[filePath] = text;
    ensureFlag(state, "savedLocalsTf");
    return { ok: true, message: "locals.tf validated and saved.", state };
  }

  if (assignmentId === "terraform-assignment-04" && filePath === "conditional.tf") {
    if (!text.includes("?") || !text.includes(":") || !text.includes("t3.")) {
      return { ok: false, message: "Write a conditional expression (`? :`) selecting instance type based on environment." };
    }
    state.files[filePath] = text;
    ensureFlag(state, "savedConditionalTf");
    return { ok: true, message: "Conditional expression validated.", state };
  }

  if (assignmentId === "terraform-assignment-05" && filePath === "backend.tf") {
    if (!text.includes("backend") || !text.includes("s3") || !text.includes("encrypt")) {
      return { ok: false, message: "Configure `backend \"s3\"` with `bucket`, `key`, `region`, and `encrypt = true`." };
    }
    state.files[filePath] = text;
    ensureFlag(state, "savedBackendTf");
    return { ok: true, message: "S3 remote backend configuration validated.", state };
  }

  if (assignmentId === "terraform-assignment-06" && filePath === "modules/s3_bucket/main.tf") {
    if (!text.includes("aws_s3_bucket") || !text.includes("var.bucket_name")) {
      return { ok: false, message: "Define `aws_s3_bucket` using `var.bucket_name`." };
    }
    state.files[filePath] = text;
    ensureFlag(state, "savedModS3Main");
    return { ok: true, message: "Child module main.tf validated.", state };
  }

  if (assignmentId === "terraform-assignment-06" && filePath === "root_module.tf") {
    if (!text.includes("module") || !text.includes("./modules/s3_bucket") || !text.includes("bucket_name")) {
      return { ok: false, message: "Call `module` with `source = \"./modules/s3_bucket\"` and `bucket_name`." };
    }
    state.files[filePath] = text;
    ensureFlag(state, "savedRootModuleTf");
    return { ok: true, message: "Root module call validated.", state };
  }

  if (assignmentId === "terraform-assignment-06" && filePath === "modules/s3_bucket/outputs.tf") {
    if (!text.includes("output") || !text.includes("bucket_id")) {
      return { ok: false, message: "Define `output \"bucket_id\"` in modules/s3_bucket/outputs.tf." };
    }
    state.files[filePath] = text;
    ensureFlag(state, "savedModS3Outputs");
    return { ok: true, message: "Module outputs validated.", state };
  }

  if (assignmentId === "terraform-assignment-06" && filePath === "lifecycle.tf") {
    if (!text.includes("lifecycle") || !text.includes("create_before_destroy") || !text.includes("prevent_destroy") || !text.includes("ignore_changes")) {
      return { ok: false, message: "Include `create_before_destroy`, `prevent_destroy`, and `ignore_changes` in `lifecycle`." };
    }
    state.files[filePath] = text;
    ensureFlag(state, "savedLifecycleTf");
    return { ok: true, message: "Lifecycle rules validated.", state };
  }

  if (assignmentId === "terraform-assignment-07" && filePath === "provider.tf") {
    if (!text.includes("hashicorp/aws") || !text.includes("var.aws_region")) {
      return { ok: false, message: "Configure `hashicorp/aws` and `region = var.aws_region`." };
    }
    state.files[filePath] = text;
    ensureFlag(state, "savedProjProvider");
    return { ok: true, message: "Project provider.tf validated.", state };
  }

  if (assignmentId === "terraform-assignment-07" && filePath === "variables.tf") {
    const sec = typeof secondaryContent === "string" ? secondaryContent : "";
    if (!text.includes("aws_region") || !text.includes("bucket_name") || !sec.includes("aws_region") || !sec.includes("bucket_name")) {
      return { ok: false, message: "Define `aws_region` and `bucket_name` in both `variables.tf` and `terraform.tfvars`." };
    }
    state.files[filePath] = text;
    if (secondaryFile) state.files[secondaryFile] = sec;
    ensureFlag(state, "savedProjVars");
    return { ok: true, message: "Project variables.tf and terraform.tfvars validated.", state };
  }

  if (assignmentId === "terraform-assignment-07" && filePath === "main.tf") {
    if (!text.includes("aws_s3_bucket") || !text.includes("var.bucket_name") || !text.includes("tags")) {
      return { ok: false, message: "Define `aws_s3_bucket` using `var.bucket_name` and `tags`." };
    }
    state.files[filePath] = text;
    ensureFlag(state, "savedProjMain");
    return { ok: true, message: "Project main.tf validated.", state };
  }

  return { ok: false, message: "Unsupported file submission for this task." };
}

function applyTerraformKnowledgeAnswer(assignment, prevState, taskId, selectedOption) {
  const state = cloneState(prevState);
  const task = assignment.tasks.find((t) => t.id === taskId && t.type === "knowledge");
  if (!task) return { ok: false, message: "Knowledge task not found." };
  if (typeof selectedOption !== "number" || selectedOption !== task.correctOption) {
    return { ok: false, message: "Not quite right. Review the scenario and try again." };
  }
  ensureFlag(state, `knowledge_${taskId}`);
  return { ok: true, message: "Correct answer recorded.", state };
}

function evaluateTerraformAssignmentTasks(assignmentId, state) {
  const f = state?.flags || {};
  const files = state?.files || {};
  const dirs = state?.dirs || [];
  let checks = [];

  if (assignmentId === "terraform-assignment-01") {
    checks = [
      ["task-1", Boolean(f["knowledge_task-1"])],
      ["task-2", Boolean(f["knowledge_task-2"])],
      ["task-3", Boolean(f["knowledge_task-3"])],
      ["task-4", Boolean(f["knowledge_task-4"])],
      ["task-5", Boolean(f.savedSampleS3)],
    ];
  } else if (assignmentId === "terraform-assignment-02") {
    const hasStructure = ["main.tf", "provider.tf", "variables.tf", "outputs.tf", "terraform.tfvars", ".gitignore"].every(
      (name) => files[name] !== undefined
    );
    checks = [
      ["task-1", Boolean(f.checkedTfVersion)],
      ["task-2", Boolean(f.savedProviderTf)],
      ["task-3", Boolean(f.awsConfigured && f.awsIdentityVerified)],
      ["task-4", Boolean(hasStructure)],
      ["task-5", Boolean(f.tfInit)],
      ["task-6", Boolean(f.tfFmt && f.tfValidate)],
      ["task-7", Boolean(f.tfPlan && f.tfApply && f.tfDestroy)],
    ];
  } else if (assignmentId === "terraform-assignment-03") {
    checks = [
      ["task-1", Boolean(f["knowledge_task-1"])],
      ["task-2", Boolean(f.savedS3Tf)],
      ["task-3", Boolean(f.savedDataTf)],
      ["task-4", Boolean(f.savedComputeTf)],
      ["task-5", Boolean(f["knowledge_task-5"])],
      ["task-6", Boolean(f.tfStateList && f.tfStateShow && f.tfShow)],
    ];
  } else if (assignmentId === "terraform-assignment-04") {
    checks = [
      ["task-1", Boolean(f.savedVariablesTf)],
      ["task-2", Boolean(f["knowledge_task-2"])],
      ["task-3", Boolean(f.savedTfvars)],
      ["task-4", Boolean(f.tfOutput)],
      ["task-5", Boolean(f.savedLocalsTf)],
      ["task-6", Boolean(f.savedConditionalTf)],
    ];
  } else if (assignmentId === "terraform-assignment-05") {
    checks = [
      ["task-1", Boolean(f["knowledge_task-1"])],
      ["task-2", Boolean(f.tfStateList && f.tfShow)],
      ["task-3", Boolean(f["knowledge_task-3"])],
      ["task-4", Boolean(f.savedBackendTf)],
      ["task-5", Boolean(f["knowledge_task-5"])],
      ["task-6", Boolean(f.tfPlanRefreshOnly)],
      ["task-7", Boolean(f.tfImport)],
    ];
  } else if (assignmentId === "terraform-assignment-06") {
    checks = [
      ["task-1", Boolean(f["knowledge_task-1"])],
      ["task-2", Boolean(f.savedModS3Main)],
      ["task-3", Boolean(f.savedRootModuleTf)],
      ["task-4", Boolean(f.savedModS3Outputs)],
      ["task-5", Boolean(f.wsNew && f.wsList && f.wsSelect && f.wsShow)],
      ["task-6", Boolean(f.savedLifecycleTf)],
      ["task-7", Boolean(f["knowledge_task-7"])],
    ];
  } else if (assignmentId === "terraform-assignment-07") {
    const hasProjFiles = ["provider.tf", "variables.tf", "terraform.tfvars", "main.tf", "outputs.tf"].every(
      (name) => files[name] !== undefined
    );
    checks = [
      ["task-1", Boolean(dirs.includes("nexora-terraform-s3") && hasProjFiles)],
      ["task-2", Boolean(f.savedProjProvider)],
      ["task-3", Boolean(f.savedProjVars)],
      ["task-4", Boolean(f.savedProjMain)],
      ["task-5", Boolean(f.tfInit && f.tfFmt && f.tfValidate)],
      ["task-6", Boolean(f.tfPlan && f.tfApply && f.tfOutput && f.awsS3Listed)],
      ["task-7", Boolean(f.tfStateList && f.tfStateShow && f.tfDestroy)],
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
  executeVirtualTerraformCommand,
  applyTerraformEditorSubmission,
  applyTerraformKnowledgeAnswer,
  evaluateTerraformAssignmentTasks,
};
