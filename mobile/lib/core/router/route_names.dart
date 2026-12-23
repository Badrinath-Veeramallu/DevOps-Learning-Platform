/// Centralized route path and name constants.
class RouteNames {
  RouteNames._();

  static const String splash = '/splash';
  static const String welcome = '/';
  static const String login = '/login';
  static const String register = '/register';
  static const String verifyOtp = '/verify-otp';
  static const String usernameSetup = '/username-setup';
  static const String dashboard = '/dashboard';
  static const String learningPaths = '/learning-paths';
  static const String arena = '/arena';
  static const String arenaPlayerProfile = '/arena/player/:userId';
  static const String quickBattleLobby = '/arena/quick-battle';
  static const String quickBattleMatch = '/arena/quick-battle/:battleId';
  static const String terminalBattleLobby = '/arena/terminal-battle';
  static const String terminalBattleMatch = '/arena/terminal-battle/:battleId';
  static const String incidentResponseLobby = '/arena/incident-response';
  static const String incidentResponseMatch =
      '/arena/incident-response/:battleId';
  static const String friends = '/friends';
  static const String friendProfile = '/friends/:identifier';
  static const String gitPathway = '/pathways/git';
  static const String gitModule = '/pathways/git/:moduleId';
  static const String linuxPathway = '/pathways/linux';
  static const String linuxModule = '/pathways/linux/:moduleId';
  static const String dockerPathway = '/pathways/docker';
  static const String dockerModule = '/pathways/docker/:moduleId';
  static const String cicdPathway = '/pathways/cicd';
  static const String cicdModule = '/pathways/cicd/:moduleId';
  static const String awsPathway = '/pathways/aws';
  static const String awsModule = '/pathways/aws/:moduleId';
  static const String kubernetesPathway = '/pathways/kubernetes';
  static const String kubernetesModule = '/pathways/kubernetes/:moduleId';
  static const String terraformPathway = '/pathways/terraform';
  static const String terraformModule = '/pathways/terraform/:moduleId';
  static const String gitQuiz = '/pathways/git/quiz';
  static const String linuxQuiz = '/pathways/linux/quiz';
  static const String dockerQuiz = '/pathways/docker/quiz';
  static const String gitAssignment = '/pathways/git/assignments/:assignmentId';
  static const String linuxAssignment =
      '/pathways/linux/assignments/:assignmentId';
  static const String dockerAssignment =
      '/pathways/docker/assignments/:assignmentId';
  static const String kubernetesAssignment =
      '/pathways/kubernetes/assignments/:assignmentId';
  static const String cicdAssignment =
      '/pathways/cicd/assignments/:assignmentId';
  static const String awsAssignment = '/pathways/aws/assignments/:assignmentId';
  static const String terraformAssignment =
      '/pathways/terraform/assignments/:assignmentId';
  static const String cicdQuiz = '/pathways/cicd/quiz';
  static const String awsQuiz = '/pathways/aws/quiz';
  static const String kubernetesQuiz = '/pathways/kubernetes/quiz';
  static const String terraformQuiz = '/pathways/terraform/quiz';
  static const String pathwayQuiz = '/pathways/:pathwayId/quiz';
  static const String pathwayAssignments = '/pathways/:pathwayId/assignments';
  static const String profile = '/profile';
  static const String lpHistory = '/learning-points/history';
  static const String notificationSettings = '/settings/notifications';
  static const String developerNotificationTest = '/settings/notifications/dev';
}
