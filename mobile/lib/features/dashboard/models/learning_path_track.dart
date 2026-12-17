/// Model representing a DevOps learning path track.
///
/// Matches the core paths defined in Web's `Dashboard.jsx`.
/// Authoritative progression: Git -> Linux -> Docker -> CI/CD -> AWS -> Kubernetes -> Terraform
class LearningPathTrack {
  final String id;
  final String title;
  final String level; // Foundational, Intermediate, Advanced
  final String modules;
  final String description;
  final bool hasPathway;

  const LearningPathTrack({
    required this.id,
    required this.title,
    required this.level,
    required this.modules,
    required this.description,
    this.hasPathway = false,
  });

  /// The core learning tracks in authoritative order (Git -> Linux -> Docker -> Kubernetes -> CI/CD -> AWS -> Terraform).
  static const List<LearningPathTrack> defaultTracks = [
    LearningPathTrack(
      id: 'git',
      title: 'Git & Collaborative Workflows',
      level: 'Foundational',
      modules: '7 Modules · Interactive Pathway',
      description: 'Version control strategies, GitOps branch patterns, interactive rebasing, merge conflict resolution, and commit workflows.',
      hasPathway: true,
    ),
    LearningPathTrack(
      id: 'linux',
      title: 'Linux Essentials',
      level: 'Foundational',
      modules: '6 Lessons · Interactive Pathway',
      description: 'File system navigation, permissions, process management, networking, package management, and shell scripting automation.',
      hasPathway: true,
    ),
    LearningPathTrack(
      id: 'docker',
      title: 'Docker & Container Engineering',
      level: 'Intermediate',
      modules: '7 Modules · Interactive Pathway',
      description: 'Container isolation, multi-stage Dockerfile architecture, layer caching, container networking, and security best practices.',
      hasPathway: true,
    ),
    LearningPathTrack(
      id: 'kubernetes',
      title: 'Kubernetes',
      level: 'Advanced',
      modules: '7 Lessons · Interactive Pathway',
      description: 'Learn Kubernetes from container orchestration fundamentals to deploying, managing, scaling and monitoring containerized applications.',
      hasPathway: true,
    ),
    LearningPathTrack(
      id: 'cicd',
      title: 'CI/CD & GitOps Delivery',
      level: 'Intermediate',
      modules: '7 Modules · Interactive Pathway',
      description: 'Automated deployment pipelines using GitHub Actions, container registries, test automation, and GitOps synchronization with Argo CD.',
      hasPathway: true,
    ),
    LearningPathTrack(
      id: 'aws',
      title: 'AWS Essentials for Docker',
      level: 'Advanced',
      modules: '9 Modules · Interactive Pathway',
      description: 'AWS cloud infrastructure, IAM security, EC2 container hosting, VPC networking, ECR image registry, ECS orchestration, CloudWatch monitoring, Amazon S3, and AWS Lambda.',
      hasPathway: true,
    ),
    LearningPathTrack(
      id: 'terraform',
      title: 'Terraform — Infrastructure as Code',
      level: 'Advanced',
      modules: '7 Lessons · Interactive Pathway',
      description: 'Infrastructure as Code: declarative HCL configurations, AWS provider setup, variables and outputs, state management, reusable modules, workspaces, and real-world deployment.',
      hasPathway: true,
    ),
  ];
}
