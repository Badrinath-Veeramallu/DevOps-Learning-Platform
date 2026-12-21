/**
 * Pure UI helper functions for Web pathway locked cards and landing page module metadata.
 * Kept separate from React components to satisfy `react/only-export-components` and enable
 * direct Node regression testing.
 */

export function resolveCicdLockedTarget({
  isGitDone = false,
  isLinuxDone = false,
  isDockerDone = false,
} = {}) {
  if (!isGitDone) {
    return { targetLink: "/pathways/git", targetLabel: "Go to Git Pathway \u2192" };
  }
  if (!isLinuxDone) {
    return { targetLink: "/pathways/linux", targetLabel: "Go to Linux Pathway \u2192" };
  }
  if (!isDockerDone) {
    return { targetLink: "/pathways/docker", targetLabel: "Go to Docker Pathway \u2192" };
  }
  return { targetLink: "/pathways/git", targetLabel: "Go to Git Pathway \u2192" };
}

export function resolveTerraformLockMessage({
  lockReason = null,
  isGitDone = false,
  isLinuxDone = false,
  isDockerDone = false,
  isCicdDone = false,
  isAwsDone = false,
  isKubernetesDone = false,
} = {}) {
  const earlierMissing = !isGitDone || !isLinuxDone || !isDockerDone || !isCicdDone;
  if (earlierMissing && lockReason) {
    return lockReason;
  }
  if (!isAwsDone && !isKubernetesDone) {
    return "Complete all 9 AWS modules and all 7 Kubernetes modules to unlock the Terraform pathway.";
  }
  if (!isAwsDone) {
    return "Complete all 9 AWS modules to unlock the Terraform pathway.";
  }
  if (!isKubernetesDone) {
    return "Complete all 7 Kubernetes modules to unlock the Terraform pathway.";
  }
  return (
    lockReason ||
    "Complete all 9 AWS modules and all 7 Kubernetes modules to unlock the Terraform pathway."
  );
}

export const KAGE_LEARNING_PATHS = [
  {
    id: "git",
    title: "Git & Collaborative Workflows",
    level: "Foundational",
    modules: "7 Modules",
    description:
      "Version control strategies, GitOps branch patterns, interactive rebasing, merge conflict resolution, and commit workflows.",
  },
  {
    id: "linux",
    title: "Linux Essentials",
    level: "Foundational",
    modules: "6 Modules",
    description:
      "File system navigation, permissions, process management, networking, package management, and shell scripting automation.",
  },
  {
    id: "docker",
    title: "Docker & Container Engineering",
    level: "Intermediate",
    modules: "7 Modules",
    description:
      "Container isolation, multi-stage Dockerfile architecture, layer caching, container networking, and security best practices.",
  },
  {
    id: "kubernetes",
    title: "Kubernetes Cluster Architecture",
    level: "Advanced",
    modules: "7 Modules",
    description:
      "Workload orchestration: Deployments, StatefulSets, Services, Ingress controllers, ConfigMaps, and RBAC.",
  },
  {
    id: "cicd",
    title: "CI/CD & GitOps Delivery",
    level: "Intermediate",
    modules: "7 Modules",
    description:
      "Automated deployment pipelines using GitHub Actions, container registries, test automation, and GitOps synchronization.",
  },
  {
    id: "iac",
    title: "Cloud Infrastructure: AWS & Terraform",
    level: "Advanced",
    modules: "16 Modules (9 AWS · 7 Terraform)",
    description:
      "Cloud infrastructure and IaC across AWS Essentials (9 modules: IAM, EC2, VPC, ECR, ECS, CloudWatch, S3, Lambda) and Terraform (7 modules).",
  },
];
