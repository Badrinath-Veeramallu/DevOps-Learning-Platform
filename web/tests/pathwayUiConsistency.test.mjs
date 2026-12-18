import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  KAGE_LEARNING_PATHS,
  resolveCicdLockedTarget,
  resolveTerraformLockMessage,
} from "../src/utils/pathwayUiHelpers.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pagesDir = path.resolve(__dirname, "../src/pages");

console.log("=== RUNNING WEB UI CONSISTENCY REGRESSION TESTS ===");

// 1. CI/CD locked-card prerequisite selection order
{
  // New learner (Git incomplete) must be sent to Git first
  const newLearner = resolveCicdLockedTarget({
    isGitDone: false,
    isLinuxDone: false,
    isDockerDone: false,
  });
  assert.equal(newLearner.targetLink, "/pathways/git");
  assert.match(newLearner.targetLabel, /Git Pathway/);

  // Completed Git, Linux incomplete -> Linux
  const afterGit = resolveCicdLockedTarget({
    isGitDone: true,
    isLinuxDone: false,
    isDockerDone: false,
  });
  assert.equal(afterGit.targetLink, "/pathways/linux");
  assert.match(afterGit.targetLabel, /Linux Pathway/);

  // Completed Git & Linux, Docker incomplete -> Docker
  const afterLinux = resolveCicdLockedTarget({
    isGitDone: true,
    isLinuxDone: true,
    isDockerDone: false,
  });
  assert.equal(afterLinux.targetLink, "/pathways/docker");
  assert.match(afterLinux.targetLabel, /Docker Pathway/);
}

// 2. Terraform dual & single prerequisite fallback messaging
{
  // Earlier pathway missing preserves dynamic lockReason
  const gitLocked = resolveTerraformLockMessage({
    lockReason: "Complete all Git modules first.",
    isGitDone: false,
    isLinuxDone: false,
    isDockerDone: false,
    isCicdDone: false,
    isAwsDone: false,
    isKubernetesDone: false,
  });
  assert.equal(gitLocked, "Complete all Git modules first.");

  // Earlier pathways done, both AWS and Kubernetes incomplete
  const bothMissing = resolveTerraformLockMessage({
    lockReason: "Complete all Kubernetes modules first.",
    isGitDone: true,
    isLinuxDone: true,
    isDockerDone: true,
    isCicdDone: true,
    isAwsDone: false,
    isKubernetesDone: false,
  });
  assert.equal(
    bothMissing,
    "Complete all 9 AWS modules and all 7 Kubernetes modules to unlock the Terraform pathway."
  );

  // Only AWS incomplete (Kubernetes complete)
  const onlyAws = resolveTerraformLockMessage({
    lockReason: "Complete all AWS modules to unlock the Terraform pathway.",
    isGitDone: true,
    isLinuxDone: true,
    isDockerDone: true,
    isCicdDone: true,
    isAwsDone: false,
    isKubernetesDone: true,
  });
  assert.equal(
    onlyAws,
    "Complete all 9 AWS modules to unlock the Terraform pathway."
  );

  // Only Kubernetes incomplete (AWS complete)
  const onlyK8s = resolveTerraformLockMessage({
    lockReason: "Complete all Kubernetes modules first.",
    isGitDone: true,
    isLinuxDone: true,
    isDockerDone: true,
    isCicdDone: true,
    isAwsDone: true,
    isKubernetesDone: false,
  });
  assert.equal(
    onlyK8s,
    "Complete all 7 Kubernetes modules to unlock the Terraform pathway."
  );

  // Null fallback when lockReason is unavailable
  const nullFallback = resolveTerraformLockMessage({ lockReason: null });
  assert.equal(
    nullFallback,
    "Complete all 9 AWS modules and all 7 Kubernetes modules to unlock the Terraform pathway."
  );
}

// 3. Kage landing page curriculum counts accuracy
{
  const byId = Object.fromEntries(KAGE_LEARNING_PATHS.map((p) => [p.id, p]));
  assert.equal(byId.git.modules, "7 Modules");
  assert.equal(byId.linux.modules, "6 Modules");
  assert.equal(byId.docker.modules, "7 Modules");
  assert.equal(byId.kubernetes.modules, "7 Modules");
  assert.equal(byId.cicd.modules, "7 Modules");
  assert.match(byId.iac.modules, /9 AWS/);
  assert.match(byId.iac.modules, /7 Terraform/);
  assert.match(byId.iac.modules, /16 Modules/);
}

// 4. Verify Web JSX pages consume these helpers (prevent drift)
{
  const cicdSrc = fs.readFileSync(path.join(pagesDir, "CicdPathwayPage.jsx"), "utf8");
  assert.match(cicdSrc, /resolveCicdLockedTarget/);

  const tfSrc = fs.readFileSync(path.join(pagesDir, "TerraformPathwayPage.jsx"), "utf8");
  assert.match(tfSrc, /resolveTerraformLockMessage/);

  const kageSrc = fs.readFileSync(path.join(pagesDir, "KagePage.jsx"), "utf8");
  assert.match(kageSrc, /KAGE_LEARNING_PATHS/);
}

console.log("=== ALL WEB UI CONSISTENCY REGRESSION TESTS PASSED! ===");
