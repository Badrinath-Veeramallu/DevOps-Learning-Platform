/**
 * Safe, deterministic virtual AWS CLI + CloudNova engine for all 9 AWS Assignments.
 * Zero child_process, exec, spawn, host AWS CLI, Docker, or external network calls.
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

function executeAwsCli(state, args, trimmed) {
  const svc = args[0];
  const action = args[1];

  if (svc === "--version") {
    ensureFlag(state, "checkedAwsVersion");
    return { ok: true, output: "aws-cli/2.17.30 Python/3.11.9 Linux/6.8.0 exe/x86_64" };
  }
  if (svc === "configure") {
    state.configured = true;
    ensureFlag(state, "configuredAwsCli");
    return {
      ok: true,
      output: "AWS Access Key ID [****************ABCD]: \nAWS Secret Access Key [****************WXYZ]: \nDefault region name [us-east-1]: us-east-1\nDefault output format [json]: json",
    };
  }
  if (svc === "sts" && action === "get-caller-identity") {
    ensureFlag(state, "verifiedAwsIdentity");
    return {
      ok: true,
      output: JSON.stringify({ UserId: "AIDAEXAMPLE12345", Account: "123456789012", Arn: "arn:aws:iam::123456789012:user/cloudnova-devops" }, null, 2),
    };
  }
  if (svc === "ec2") {
    if (action === "describe-availability-zones" || action === "describe-regions") {
      ensureFlag(state, "checkedRegionsAzs");
      return {
        ok: true,
        output: "us-east-1a (available)\nus-east-1b (available)\nus-east-1c (available)",
      };
    }
    if (action === "run-instances") {
      state.ec2Instances.push({ id: "i-0cloudnova01", type: "t3.micro", state: "running", publicIp: "54.120.10.25" });
      ensureFlag(state, "launchedEc2");
      return { ok: true, output: "Instance i-0cloudnova01 (t3.micro) launched in us-east-1a — PublicIP: 54.120.10.25" };
    }
    if (action === "create-vpc") {
      state.vpcs.push({ id: "vpc-cloudnova", cidr: "10.0.0.0/16" });
      ensureFlag(state, "createdVpc");
      return { ok: true, output: '{ "Vpc": { "VpcId": "vpc-cloudnova", "CidrBlock": "10.0.0.0/16" } }' };
    }
    if (action === "create-subnet") {
      if (trimmed.includes("10.0.1.0/24")) ensureFlag(state, "createdPublicSubnet");
      if (trimmed.includes("10.0.2.0/24")) ensureFlag(state, "createdPrivateSubnet");
      state.subnets.push(trimmed);
      return { ok: true, output: '{ "Subnet": { "State": "available" } }' };
    }
    if (action === "create-internet-gateway") {
      state.igws.push("igw-cloudnova");
      ensureFlag(state, "createdIgw");
      return { ok: true, output: '{ "InternetGateway": { "InternetGatewayId": "igw-cloudnova" } }' };
    }
    if (action === "attach-internet-gateway") {
      ensureFlag(state, "attachedIgw");
      return { ok: true, output: "Attached igw-cloudnova to vpc-cloudnova" };
    }
    if (action === "create-nat-gateway") {
      state.natGateways.push("nat-cloudnova");
      ensureFlag(state, "createdNat");
      return { ok: true, output: '{ "NatGateway": { "NatGatewayId": "nat-cloudnova", "State": "available" } }' };
    }
    if (action === "create-route") {
      if (trimmed.includes("igw")) ensureFlag(state, "configuredPublicRoute");
      if (trimmed.includes("nat")) ensureFlag(state, "configuredPrivateRoute");
      return { ok: true, output: '{ "Return": true }' };
    }
    if (action === "associate-route-table") {
      ensureFlag(state, "associatedPublicRoute");
      return { ok: true, output: '{ "AssociationId": "rtbassoc-01" }' };
    }
    if (action === "create-security-group") {
      state.securityGroups.push("cloudnova-web-sg");
      ensureFlag(state, "createdSg");
      return { ok: true, output: '{ "GroupId": "sg-0cloudnovaweb" }' };
    }
    if (action === "authorize-security-group-ingress") {
      if (trimmed.includes("22")) ensureFlag(state, "sgRule22");
      if (trimmed.includes("80")) ensureFlag(state, "sgRule80");
      if (trimmed.includes("443")) ensureFlag(state, "sgRule443");
      return { ok: true, output: '{ "Return": true }' };
    }
  }

  if (svc === "iam") {
    if (action === "create-group") {
      state.iamGroups.push("CloudNova-Developers");
      ensureFlag(state, "createdIamGroup");
      return { ok: true, output: '{ "Group": { "GroupName": "CloudNova-Developers" } }' };
    }
    if (action === "create-user") {
      state.iamUsers.push("dev-alex");
      ensureFlag(state, "createdIamUser");
      return { ok: true, output: '{ "User": { "UserName": "dev-alex" } }' };
    }
    if (action === "add-user-to-group") {
      ensureFlag(state, "addedUserToGroup");
      return { ok: true, output: "Added user to group CloudNova-Developers" };
    }
    if (action === "create-role") {
      state.iamRoles.push("cloudnova-ecs-role");
      ensureFlag(state, "createdIamRole");
      return { ok: true, output: '{ "Role": { "RoleName": "cloudnova-ecs-role" } }' };
    }
    if (action === "enable-mfa-device") {
      state.mfaEnabled.push("dev-alex");
      ensureFlag(state, "enabledMfa");
      return { ok: true, output: "MFA device enabled for IAM user" };
    }
  }

  if (svc === "ecr") {
    if (action === "create-repository") {
      state.ecrRepos.push("cloudnova-app");
      ensureFlag(state, "createdEcrRepo");
      return { ok: true, output: '{ "repository": { "repositoryName": "cloudnova-app", "repositoryUri": "123456789012.dkr.ecr.us-east-1.amazonaws.com/cloudnova-app" } }' };
    }
    if (action === "get-login-password") {
      ensureFlag(state, "ecrGotPassword");
      return { ok: true, output: "SIMULATED_ECR_LOGIN_TOKEN" };
    }
    if (action === "describe-images") {
      ensureFlag(state, "describedEcrImages");
      return { ok: true, output: '{ "imageDetails": [{ "repositoryName": "cloudnova-app", "imageTags": ["v1"] }] }' };
    }
  }

  if (svc === "ecs") {
    if (action === "create-cluster") {
      ensureFlag(state, "createdEcsCluster");
      return { ok: true, output: '{ "cluster": { "clusterName": "cloudnova-cluster", "status": "ACTIVE" } }' };
    }
    if (action === "register-task-definition") {
      ensureFlag(state, "registeredTaskDef");
      return { ok: true, output: '{ "taskDefinition": { "family": "cloudnova-task", "revision": 1, "cpu": "256", "memory": "512" } }' };
    }
    if (action === "create-service") {
      ensureFlag(state, "createdEcsService");
      return { ok: true, output: '{ "service": { "serviceName": "cloudnova-svc", "launchType": "FARGATE", "desiredCount": 2, "status": "ACTIVE" } }' };
    }
    if (action === "update-service") {
      ensureFlag(state, "scaledEcsService");
      return { ok: true, output: '{ "service": { "serviceName": "cloudnova-svc", "desiredCount": 4, "status": "ACTIVE" } }' };
    }
    if (action === "describe-tasks") {
      ensureFlag(state, "describedEcsTasks");
      return { ok: true, output: '{ "tasks": [{ "taskArn": "arn:aws:ecs:us-east-1:123456789012:task/cloudnova-cluster/a1b2c3", "lastStatus": "RUNNING", "healthStatus": "HEALTHY" }] }' };
    }
  }

  if (svc === "logs") {
    if (action === "describe-log-groups") {
      ensureFlag(state, "describedLogGroups");
      return { ok: true, output: '{ "logGroups": [{ "logGroupName": "/ecs/cloudnova-task" }, { "logGroupName": "/aws/lambda/cloudnova-image-processor" }] }' };
    }
    if (action === "get-log-events") {
      ensureFlag(state, "gotLogEvents");
      return { ok: true, output: "2026-12-15T22:00:00Z INFO Application started and healthy on port 3000" };
    }
  }

  if (svc === "cloudwatch" && action === "get-metric-statistics") {
    ensureFlag(state, "gotCwMetrics");
    return { ok: true, output: '{ "Label": "CPUUtilization", "Datapoints": [{ "Average": 24.5, "Unit": "Percent" }] }' };
  }

  if (svc === "s3") {
    if (action === "mb") {
      state.buckets.push("cloudnova-app-storage");
      ensureFlag(state, "createdS3Bucket");
      return { ok: true, output: "make_bucket: cloudnova-app-storage" };
    }
    if (action === "cp") {
      if (trimmed.includes("images/logo.png")) ensureFlag(state, "s3PrefixImages");
      if (trimmed.includes("documents/terms.pdf")) ensureFlag(state, "s3PrefixDocs");
      if (trimmed.includes("backups/db.sql")) ensureFlag(state, "s3PrefixBackups");
      if (trimmed.includes("profile.jpg s3://")) ensureFlag(state, "s3UploadedProfile");
      if (trimmed.includes("s3://cloudnova-app-storage/images/profile.jpg ./")) ensureFlag(state, "s3DownloadedProfile");
      return { ok: true, output: "upload/download completed" };
    }
    if (action === "ls") {
      ensureFlag(state, "s3ListedObjects");
      return { ok: true, output: "                           PRE backups/\n                           PRE documents/\n                           PRE images/" };
    }
    if (action === "website") {
      ensureFlag(state, "s3StaticWebsite");
      return { ok: true, output: "Configured static website hosting (index.html)" };
    }
  }

  if (svc === "s3api") {
    if (action === "put-bucket-versioning") {
      ensureFlag(state, "s3VersioningEnabled");
      return { ok: true, output: "Bucket versioning enabled" };
    }
    if (action === "put-bucket-lifecycle-configuration") {
      ensureFlag(state, "s3LifecycleConfigured");
      return { ok: true, output: "Lifecycle transition rule configured" };
    }
  }

  if (svc === "lambda") {
    if (action === "create-function") {
      state.lambdas.push("cloudnova-image-processor");
      ensureFlag(state, "createdLambda");
      return { ok: true, output: '{ "FunctionName": "cloudnova-image-processor", "Runtime": "python3.12", "State": "Active" }' };
    }
    if (action === "invoke") {
      ensureFlag(state, "invokedLambda");
      return { ok: true, output: '{ "StatusCode": 200, "ExecutedVersion": "$LATEST" }' };
    }
    if (action === "add-permission") {
      ensureFlag(state, "addedLambdaS3Trigger");
      return { ok: true, output: '{ "Statement": "s3.amazonaws.com granted lambda:InvokeFunction" }' };
    }
    if (action === "update-function-configuration") {
      ensureFlag(state, "updatedLambdaEnv");
      return { ok: true, output: '{ "FunctionName": "cloudnova-image-processor", "Environment": { "Variables": { "ENVIRONMENT": "production", "BUCKET_NAME": "cloudnova-app-storage" } } }' };
    }
  }

  return { ok: false, output: `Unsupported AWS CLI command '${trimmed}' in this simulator.` };
}

function executeVirtualAwsCommand(assignmentId, prevState, rawCommand) {
  const state = cloneState(prevState);
  const parsed = tokenizeCommand(rawCommand);
  if (parsed.error) return { ok: false, output: parsed.error, state };

  const { tokens, trimmed } = parsed;
  const cmd = tokens[0];
  const args = tokens.slice(1);

  if (cmd === "aws") {
    const res = executeAwsCli(state, args, trimmed);
    return { ...res, state };
  }
  if (cmd === "ssh") {
    ensureFlag(state, "sshConnected");
    return { ok: true, output: "Welcome to Ubuntu 24.04 LTS (GNU/Linux 6.8.0-1012-aws x86_64)\nubuntu@ip-10-0-1-25:~$", state };
  }
  if (cmd === "sudo") {
    if (trimmed.includes("apt update")) { ensureFlag(state, "aptUpdated"); return { ok: true, output: "Reading package lists... Done", state }; }
    if (trimmed.includes("apt install") && trimmed.includes("docker")) { ensureFlag(state, "dockerInstalled"); return { ok: true, output: "Setting up docker.io ... Done", state }; }
    if (trimmed.includes("systemctl enable docker")) { ensureFlag(state, "dockerEnabled"); return { ok: true, output: "Synchronizing state of docker.service... Created symlink.", state }; }
  }
  if (cmd === "docker") {
    const sub = args[0];
    if (sub === "--version") { ensureFlag(state, "checkedDockerVersion"); return { ok: true, output: "Docker version 27.3.1, build ce12230", state }; }
    if (sub === "pull") {
      if (trimmed.includes("nginx")) ensureFlag(state, "pulledNginx");
      if (trimmed.includes("ecr")) ensureFlag(state, "pulledEcrImage");
      return { ok: true, output: `Downloaded newer image for ${args[1] || "image"}`, state };
    }
    if (sub === "run") { ensureFlag(state, "ranCloudnovaWeb"); return { ok: true, output: "a1b2c3d4e5f6 (cloudnova-web listening on port 80)", state }; }
    if (sub === "ps") { ensureFlag(state, "listedContainers"); return { ok: true, output: "CONTAINER ID   IMAGE   STATUS         PORTS                NAMES\na1b2c3d4e5f6   nginx   Up 2 minutes   0.0.0.0:80->80/tcp   cloudnova-web", state }; }
    if (sub === "logs") { ensureFlag(state, "viewedContainerLogs"); return { ok: true, output: "/docker-entrypoint.sh: Configuration complete; ready for start up", state }; }
    if (sub === "stop") {
      if (state.flags?.startedWeb) ensureFlag(state, "stoppedWebSecond");
      else ensureFlag(state, "stoppedWebFirst");
      return { ok: true, output: args[1] || "cloudnova-web", state };
    }
    if (sub === "start") { ensureFlag(state, "startedWeb"); return { ok: true, output: args[1] || "cloudnova-web", state }; }
    if (sub === "rm") { ensureFlag(state, "removedWeb"); return { ok: true, output: args[1] || "cloudnova-web", state }; }
    if (sub === "login") { ensureFlag(state, "dockerLoggedInEcr"); return { ok: true, output: "Login Succeeded (ECR)", state }; }
    if (sub === "build") { ensureFlag(state, "builtDockerImage"); return { ok: true, output: `Successfully built ${args[args.indexOf("-t") + 1] || "image"}`, state }; }
    if (sub === "tag") { ensureFlag(state, "taggedEcrImage"); return { ok: true, output: `Tagged ${args[1]} as ${args[2]}`, state }; }
    if (sub === "push") { ensureFlag(state, "pushedEcrImage"); return { ok: true, output: `Pushed ${args[1]} to ECR`, state }; }
  }

  return { ok: false, output: `Unsupported command '${trimmed}' in this AWS simulator.`, state };
}

function applyAwsEditorSubmission(assignmentId, prevState, filePath, content) {
  const state = cloneState(prevState);
  if (!state.files) state.files = {};
  const text = typeof content === "string" ? content : "";

  if (assignmentId === "aws-assignment-02" && filePath === "iam-policy.json") {
    try {
      const parsed = JSON.parse(text);
      if (!parsed.Version || !Array.isArray(parsed.Statement) || !parsed.Statement.length) {
        return { ok: false, message: "Policy JSON must include Version and a non-empty Statement array." };
      }
      state.files[filePath] = text;
      ensureFlag(state, "savedIamPolicy");
      return { ok: true, message: "Least-privilege IAM policy JSON validated.", state };
    } catch {
      return { ok: false, message: "iam-policy.json must be valid JSON." };
    }
  }

  if (assignmentId === "aws-assignment-08" && filePath === "s3-bucket-policy.json") {
    try {
      const parsed = JSON.parse(text);
      if (!parsed.Version || !Array.isArray(parsed.Statement) || !text.includes("s3:GetObject")) {
        return { ok: false, message: "Bucket policy must be valid JSON with Version, Statement, and s3:GetObject." };
      }
      state.files[filePath] = text;
      ensureFlag(state, "savedS3Policy");
      return { ok: true, message: "S3 bucket policy JSON validated.", state };
    } catch {
      return { ok: false, message: "s3-bucket-policy.json must be valid JSON." };
    }
  }

  if (assignmentId === "aws-assignment-09" && filePath === "lambda_function.py") {
    if (!text.includes("def lambda_handler") || !text.includes("200")) {
      return { ok: false, message: "Define `def lambda_handler(event, context):` returning statusCode 200." };
    }
    state.files[filePath] = text;
    ensureFlag(state, "savedLambdaHandler");
    return { ok: true, message: "Python Lambda handler validated and saved.", state };
  }

  return { ok: false, message: "Unsupported file submission for this task." };
}

function applyAwsKnowledgeAnswer(assignment, prevState, taskId, selectedOption) {
  const state = cloneState(prevState);
  const task = assignment.tasks.find((t) => t.id === taskId && t.type === "knowledge");
  if (!task) return { ok: false, message: "Knowledge task not found." };
  if (typeof selectedOption !== "number" || selectedOption !== task.correctOption) {
    return { ok: false, message: "Not quite right. Review the scenario and try again." };
  }
  ensureFlag(state, `knowledge_${taskId}`);
  return { ok: true, message: "Correct answer recorded.", state };
}

function evaluateAwsAssignmentTasks(assignmentId, state) {
  const f = state?.flags || {};
  let checks = [];

  if (assignmentId === "aws-assignment-01") {
    checks = [
      ["task-1", Boolean(f["knowledge_task-1"])],
      ["task-2", Boolean(f.checkedRegionsAzs)],
      ["task-3", Boolean(f["knowledge_task-3"])],
      ["task-4", Boolean(f.checkedAwsVersion)],
      ["task-5", Boolean(f.configuredAwsCli)],
      ["task-6", Boolean(f.verifiedAwsIdentity)],
    ];
  } else if (assignmentId === "aws-assignment-02") {
    checks = [
      ["task-1", Boolean(f["knowledge_task-1"])],
      ["task-2", Boolean(f.createdIamGroup && f.createdIamUser && f.addedUserToGroup)],
      ["task-3", Boolean(f.savedIamPolicy)],
      ["task-4", Boolean(f.createdIamRole)],
      ["task-5", Boolean(f["knowledge_task-5"])],
      ["task-6", Boolean(f["knowledge_task-6"])],
      ["task-7", Boolean(f.enabledMfa)],
    ];
  } else if (assignmentId === "aws-assignment-03") {
    checks = [
      ["task-1", Boolean(f["knowledge_task-1"])],
      ["task-2", Boolean(f.launchedEc2)],
      ["task-3", Boolean(f.sshConnected)],
      ["task-4", Boolean(f.aptUpdated && f.dockerInstalled && f.dockerEnabled)],
      ["task-5", Boolean(f.checkedDockerVersion && f.pulledNginx)],
      ["task-6", Boolean(f.ranCloudnovaWeb && f.listedContainers && f.viewedContainerLogs)],
      ["task-7", Boolean(f.stoppedWebFirst && f.startedWeb && f.stoppedWebSecond && f.removedWeb)],
    ];
  } else if (assignmentId === "aws-assignment-04") {
    checks = [
      ["task-1", Boolean(f.createdVpc)],
      ["task-2", Boolean(f.createdPublicSubnet && f.createdPrivateSubnet)],
      ["task-3", Boolean(f.createdIgw && f.attachedIgw)],
      ["task-4", Boolean(f.configuredPublicRoute && f.associatedPublicRoute)],
      ["task-5", Boolean(f.createdNat && f.configuredPrivateRoute)],
      ["task-6", Boolean(f.createdSg && f.sgRule22 && f.sgRule80 && f.sgRule443)],
      ["task-7", Boolean(f["knowledge_task-7"])],
    ];
  } else if (assignmentId === "aws-assignment-05") {
    checks = [
      ["task-1", Boolean(f["knowledge_task-1"])],
      ["task-2", Boolean(f.createdEcrRepo)],
      ["task-3", Boolean(f.ecrGotPassword && f.dockerLoggedInEcr)],
      ["task-4", Boolean(f.builtDockerImage && f.taggedEcrImage)],
      ["task-5", Boolean(f.pushedEcrImage && f.describedEcrImages)],
      ["task-6", Boolean(f.pulledEcrImage)],
      ["task-7", Boolean(f["knowledge_task-7"])],
    ];
  } else if (assignmentId === "aws-assignment-06") {
    checks = [
      ["task-1", Boolean(f["knowledge_task-1"])],
      ["task-2", Boolean(f.createdEcsCluster)],
      ["task-3", Boolean(f.registeredTaskDef)],
      ["task-4", Boolean(f["knowledge_task-4"])],
      ["task-5", Boolean(f.createdEcsService)],
      ["task-6", Boolean(f.describedEcsTasks)],
      ["task-7", Boolean(f["knowledge_task-7"])],
    ];
  } else if (assignmentId === "aws-assignment-07") {
    checks = [
      ["task-1", Boolean(f.describedLogGroups)],
      ["task-2", Boolean(f.gotLogEvents && f.gotCwMetrics)],
      ["task-3", Boolean(f["knowledge_task-3"])],
      ["task-4", Boolean(f.scaledEcsService)],
      ["task-5", Boolean(f["knowledge_task-5"])],
      ["task-6", Boolean(f.describedEcsTasks && f.gotLogEvents)],
      ["task-7", Boolean(f.builtDockerImage && f.pushedEcrImage && f.describedEcsTasks && f.gotLogEvents)],
    ];
  } else if (assignmentId === "aws-assignment-08") {
    checks = [
      ["task-1", Boolean(f["knowledge_task-1"])],
      ["task-2", Boolean(f.createdS3Bucket)],
      ["task-3", Boolean(f.s3PrefixImages && f.s3PrefixDocs && f.s3PrefixBackups)],
      ["task-4", Boolean(f.s3UploadedProfile && f.s3DownloadedProfile && f.s3ListedObjects)],
      ["task-5", Boolean(f["knowledge_task-5"])],
      ["task-6", Boolean(f.savedS3Policy)],
      ["task-7", Boolean(f.s3VersioningEnabled && f.s3LifecycleConfigured && f.s3StaticWebsite)],
    ];
  } else if (assignmentId === "aws-assignment-09") {
    checks = [
      ["task-1", Boolean(f["knowledge_task-1"])],
      ["task-2", Boolean(f.createdLambda)],
      ["task-3", Boolean(f.savedLambdaHandler)],
      ["task-4", Boolean(f.invokedLambda)],
      ["task-5", Boolean(f.addedLambdaS3Trigger)],
      ["task-6", Boolean(f.updatedLambdaEnv && f.gotLogEvents)],
      ["task-7", Boolean(f["knowledge_task-7"])],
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
  executeVirtualAwsCommand,
  applyAwsEditorSubmission,
  applyAwsKnowledgeAnswer,
  evaluateAwsAssignmentTasks,
};
