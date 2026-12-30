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

// 2. Terraform dual & single prerequisite fallback messaging (unified across all locked cards)
{
  const expectedMessage = "Complete the Git modules to unlock this module.";

  const gitLocked = resolveTerraformLockMessage({
    lockReason: expectedMessage,
    isGitDone: false,
    isLinuxDone: false,
    isDockerDone: false,
    isCicdDone: false,
    isAwsDone: false,
    isKubernetesDone: false,
  });
  assert.equal(gitLocked, expectedMessage);

  const bothMissing = resolveTerraformLockMessage({
    lockReason: expectedMessage,
    isGitDone: true,
    isLinuxDone: true,
    isDockerDone: true,
    isCicdDone: true,
    isAwsDone: false,
    isKubernetesDone: false,
  });
  assert.equal(bothMissing, expectedMessage);

  const onlyAws = resolveTerraformLockMessage({
    lockReason: expectedMessage,
    isGitDone: true,
    isLinuxDone: true,
    isDockerDone: true,
    isCicdDone: true,
    isAwsDone: false,
    isKubernetesDone: true,
  });
  assert.equal(onlyAws, expectedMessage);

  const onlyK8s = resolveTerraformLockMessage({
    lockReason: expectedMessage,
    isGitDone: true,
    isLinuxDone: true,
    isDockerDone: true,
    isCicdDone: true,
    isAwsDone: true,
    isKubernetesDone: false,
  });
  assert.equal(onlyK8s, expectedMessage);

  const nullFallback = resolveTerraformLockMessage({ lockReason: null });
  assert.equal(nullFallback, expectedMessage);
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
