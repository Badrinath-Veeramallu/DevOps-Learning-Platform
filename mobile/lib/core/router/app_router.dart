import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../features/arena/screens/arena_hub_screen.dart';
import '../../features/arena/screens/incident_response_screen.dart';
import '../../features/arena/screens/quick_battle_screen.dart';
import '../../features/arena/screens/terminal_battle_screen.dart';
import '../../features/assignments/screens/assignment_overview_screen.dart';
import '../../features/assignments/screens/pathway_assignments_screen.dart';
import '../../features/auth/screens/login_screen.dart';
import '../../features/auth/screens/register_screen.dart';
import '../../features/auth/screens/username_onboarding_screen.dart';
import '../../features/auth/screens/verify_otp_screen.dart';
import '../../features/dashboard/screens/dashboard_screen.dart';
import '../../features/dashboard/screens/learning_paths_screen.dart';
import '../../features/friends/screens/friend_profile_screen.dart';
import '../../features/friends/screens/friends_screen.dart';
import '../../features/notifications/screens/developer_notification_test_screen.dart';
import '../../features/notifications/screens/notification_preferences_screen.dart';
import '../../features/module/screens/aws_module_screen.dart';
import '../../features/module/screens/docker_module_screen.dart';
import '../../features/module/screens/git_module_screen.dart';
import '../../features/module/screens/cicd_module_screen.dart';
import '../../features/module/screens/kubernetes_module_screen.dart';
import '../../features/module/screens/linux_module_screen.dart';
import '../../features/module/screens/terraform_module_screen.dart';
import '../../features/onboarding/screens/splash_screen.dart';
import '../../features/onboarding/screens/welcome_screen.dart';
import '../../features/pathway/screens/aws_pathway_screen.dart';
import '../../features/pathway/screens/docker_pathway_screen.dart';
import '../../features/pathway/screens/git_pathway_screen.dart';
import '../../features/pathway/screens/cicd_pathway_screen.dart';
import '../../features/pathway/screens/kubernetes_pathway_screen.dart';
import '../../features/pathway/screens/linux_pathway_screen.dart';
import '../../features/pathway/screens/terraform_pathway_screen.dart';
import '../../features/profile/screens/profile_screen.dart';
import '../../features/learning_points/screens/lp_history_screen.dart';
import '../../features/quiz/screens/pathway_quiz_screen.dart';
import '../../providers/auth_provider.dart';
import 'route_names.dart';

/// Centralized GoRouter navigation configuration.
///
/// Supports:
/// - Android system back button navigation
/// - Parameter passing (e.g. `?email=user@example.com` for OTP verification)
/// - Authentication guards (redirecting unauthenticated users away from dashboard)
class AppRouter {
  AppRouter._();

  static CustomTransitionPage<void> _buildFadeSlidePage({
    required GoRouterState state,
    required Widget child,
  }) {
    return CustomTransitionPage<void>(
      key: state.pageKey,
      transitionDuration: const Duration(milliseconds: 380),
      reverseTransitionDuration: const Duration(milliseconds: 280),
      child: child,
      transitionsBuilder: (context, animation, secondaryAnimation, child) {
        final curved = CurvedAnimation(
          parent: animation,
          curve: Curves.easeOutCubic,
        );
        return FadeTransition(
          opacity: curved,
          child: SlideTransition(
            position: Tween<Offset>(
              begin: const Offset(0, 0.03),
              end: Offset.zero,
            ).animate(curved),
            child: child,
          ),
        );
      },
    );
  }

  static GoRouter createRouter(
    AuthProvider authProvider, {
    ValueListenable<bool>? introCompleted,
    VoidCallback? onIntroComplete,
  }) {
    final refreshListenable = introCompleted != null
        ? Listenable.merge([authProvider, introCompleted])
        : authProvider;

    return GoRouter(
      initialLocation: RouteNames.splash,
      refreshListenable: refreshListenable,
      redirect: (BuildContext context, GoRouterState state) {
        final isInitialized = authProvider.isInitialized;
        final isIntroDone = introCompleted?.value ?? true;
        final isAuthenticated = authProvider.isAuthenticated;
        final location = state.matchedLocation;

        debugPrint(
          '[AppRouter] redirect check: location=$location, isInit=$isInitialized, isIntroDone=$isIntroDone, isAuth=$isAuthenticated, user=${authProvider.user?.name}',
        );

        // 1. While auth status is being checked or intro animation is playing, stay on Splash
        if (!isInitialized || !isIntroDone) {
          if (location != RouteNames.splash) {
            return RouteNames.splash;
          }
          return null;
        }

        // 2. Once initialized and intro animation completed, redirect away from Splash
        if (location == RouteNames.splash) {
          return isAuthenticated ? RouteNames.dashboard : RouteNames.welcome;
        }

        // 3. If authenticated user attempts to access welcome/login/register, send to dashboard
        final isAuthRoute =
            location == RouteNames.welcome ||
            location == RouteNames.login ||
            location == RouteNames.register;

        if (isAuthenticated && isAuthRoute) {
          debugPrint('[AppRouter] redirecting authenticated user to dashboard');
          return RouteNames.dashboard;
        }

        // 4. If unauthenticated user tries to access protected routes, send to login
        final isProtectedRoute =
            location == RouteNames.dashboard ||
            location == RouteNames.learningPaths ||
            location == RouteNames.gitPathway ||
            location.startsWith('/pathways/git') ||
            location == RouteNames.dockerPathway ||
            location.startsWith('/pathways/docker') ||
            location == RouteNames.linuxPathway ||
            location.startsWith('/pathways/linux') ||
            location == RouteNames.cicdPathway ||
            location.startsWith('/pathways/cicd') ||
            location == RouteNames.awsPathway ||
            location.startsWith('/pathways/aws') ||
            location == RouteNames.kubernetesPathway ||
            location.startsWith('/pathways/kubernetes') ||
            location == RouteNames.terraformPathway ||
            location.startsWith('/pathways/terraform') ||
            location.startsWith('/pathways/') ||
            location == RouteNames.profile ||
            location == RouteNames.lpHistory ||
            location == RouteNames.usernameSetup ||
            location == RouteNames.arena ||
            location.startsWith('/arena/') ||
            location == RouteNames.friends ||
            location.startsWith('/friends/') ||
            location == RouteNames.notificationSettings ||
            location == RouteNames.developerNotificationTest;

        if (!isAuthenticated && isProtectedRoute) {
          debugPrint(
            '[AppRouter] redirecting unauthenticated user away from $location to login',
          );
          return RouteNames.login;
        }

        // 5. Enforce one-time username claim before entering social Arena or Friends
        final hasUsername = authProvider.user?.hasUsername == true;
        final isSocialRoute =
            location == RouteNames.arena ||
            location.startsWith('/arena/') ||
            location == RouteNames.friends ||
            location.startsWith('/friends/');
        if (isAuthenticated && isSocialRoute && !hasUsername) {
          return RouteNames.usernameSetup;
        }
        if (isAuthenticated &&
            location == RouteNames.usernameSetup &&
            hasUsername) {
          return RouteNames.dashboard;
        }

        return null;
      },
      routes: <RouteBase>[
        GoRoute(
          path: RouteNames.splash,
          name: 'splash',
          builder: (BuildContext context, GoRouterState state) {
            return SplashScreen(onAnimationComplete: onIntroComplete);
          },
        ),
        GoRoute(
          path: RouteNames.welcome,
          name: 'welcome',
          pageBuilder: (BuildContext context, GoRouterState state) {
            return _buildFadeSlidePage(
              state: state,
              child: const WelcomeScreen(),
            );
          },
        ),
        GoRoute(
          path: RouteNames.login,
          name: 'login',
          pageBuilder: (BuildContext context, GoRouterState state) {
            return _buildFadeSlidePage(
              state: state,
              child: const LoginScreen(),
            );
          },
        ),
        GoRoute(
          path: RouteNames.register,
          name: 'register',
          pageBuilder: (BuildContext context, GoRouterState state) {
            return _buildFadeSlidePage(
              state: state,
              child: const RegisterScreen(),
            );
          },
        ),
        GoRoute(
          path: RouteNames.verifyOtp,
          name: 'verifyOtp',
          builder: (BuildContext context, GoRouterState state) {
            final email = state.uri.queryParameters['email'] ?? '';
            return VerifyOtpScreen(email: email);
          },
        ),
        GoRoute(
          path: RouteNames.usernameSetup,
          name: 'usernameSetup',
          builder: (BuildContext context, GoRouterState state) {
            return const UsernameOnboardingScreen();
          },
        ),
        GoRoute(
          path: RouteNames.arena,
          name: 'arena',
          builder: (BuildContext context, GoRouterState state) {
            return const ArenaHubScreen();
          },
        ),
        GoRoute(
          path: RouteNames.arenaPlayerProfile,
          name: 'arenaPlayerProfile',
          builder: (BuildContext context, GoRouterState state) {
            final userId = state.pathParameters['userId'] ?? '';
            return FriendProfileScreen(
              identifier: userId,
              isArenaProfile: true,
            );
          },
        ),
        GoRoute(
          path: RouteNames.quickBattleLobby,
          name: 'quickBattleLobby',
          builder: (BuildContext context, GoRouterState state) {
            return const QuickBattleScreen();
          },
        ),
        GoRoute(
          path: RouteNames.quickBattleMatch,
          name: 'quickBattleMatch',
          builder: (BuildContext context, GoRouterState state) {
            final battleId = state.pathParameters['battleId'] ?? '';
            return QuickBattleScreen(battleId: battleId);
          },
        ),
        GoRoute(
          path: RouteNames.terminalBattleLobby,
          name: 'terminalBattleLobby',
          builder: (BuildContext context, GoRouterState state) {
            return const TerminalBattleScreen();
          },
        ),
        GoRoute(
          path: RouteNames.terminalBattleMatch,
          name: 'terminalBattleMatch',
          builder: (BuildContext context, GoRouterState state) {
            final battleId = state.pathParameters['battleId'] ?? '';
            return TerminalBattleScreen(battleId: battleId);
          },
        ),
        GoRoute(
          path: RouteNames.incidentResponseLobby,
          name: 'incidentResponseLobby',
          builder: (BuildContext context, GoRouterState state) {
            return const IncidentResponseScreen();
          },
        ),
        GoRoute(
          path: RouteNames.incidentResponseMatch,
          name: 'incidentResponseMatch',
          builder: (BuildContext context, GoRouterState state) {
            final battleId = state.pathParameters['battleId'] ?? '';
            return IncidentResponseScreen(battleId: battleId);
          },
        ),
        GoRoute(
          path: RouteNames.friends,
          name: 'friends',
          builder: (BuildContext context, GoRouterState state) {
            return const FriendsScreen();
          },
        ),
        GoRoute(
          path: RouteNames.friendProfile,
          name: 'friendProfile',
          builder: (BuildContext context, GoRouterState state) {
            final identifier = state.pathParameters['identifier'] ?? '';
            return FriendProfileScreen(identifier: identifier);
          },
        ),
        GoRoute(
          path: RouteNames.dashboard,
          name: 'dashboard',
          pageBuilder: (BuildContext context, GoRouterState state) {
            return _buildFadeSlidePage(
              state: state,
              child: const DashboardScreen(),
            );
          },
        ),
        GoRoute(
          path: RouteNames.learningPaths,
          name: 'learningPaths',
          builder: (BuildContext context, GoRouterState state) {
            return const LearningPathsScreen();
          },
        ),

        // =====================================================================
        // QUIZ ROUTES MUST BE REGISTERED BEFORE :moduleId TO PREVENT SHADOWING!
        // =====================================================================
        GoRoute(
          path: RouteNames.gitQuiz,
          name: 'gitQuiz',
          builder: (BuildContext context, GoRouterState state) {
            final isFastTrack =
                state.uri.queryParameters['fastTrack'] == 'true';
            return PathwayQuizScreen(
              pathwayId: 'git',
              isFastTrack: isFastTrack,
            );
          },
        ),
        GoRoute(
          path: RouteNames.linuxQuiz,
          name: 'linuxQuiz',
          builder: (BuildContext context, GoRouterState state) {
            final isFastTrack =
                state.uri.queryParameters['fastTrack'] == 'true';
            return PathwayQuizScreen(
              pathwayId: 'linux',
              isFastTrack: isFastTrack,
            );
          },
        ),
        GoRoute(
          path: RouteNames.dockerQuiz,
          name: 'dockerQuiz',
          builder: (BuildContext context, GoRouterState state) {
            final isFastTrack =
                state.uri.queryParameters['fastTrack'] == 'true';
            return PathwayQuizScreen(
              pathwayId: 'docker',
              isFastTrack: isFastTrack,
            );
          },
        ),
        GoRoute(
          path: RouteNames.cicdQuiz,
          name: 'cicdQuiz',
          builder: (BuildContext context, GoRouterState state) {
            final isFastTrack =
                state.uri.queryParameters['fastTrack'] == 'true';
            return PathwayQuizScreen(
              pathwayId: 'cicd',
              isFastTrack: isFastTrack,
            );
          },
        ),
        GoRoute(
          path: RouteNames.awsQuiz,
          name: 'awsQuiz',
          builder: (BuildContext context, GoRouterState state) {
            final isFastTrack =
                state.uri.queryParameters['fastTrack'] == 'true';
            return PathwayQuizScreen(
              pathwayId: 'aws',
              isFastTrack: isFastTrack,
            );
          },
        ),
        GoRoute(
          path: RouteNames.kubernetesQuiz,
          name: 'kubernetesQuiz',
          builder: (BuildContext context, GoRouterState state) {
            final isFastTrack =
                state.uri.queryParameters['fastTrack'] == 'true';
            return PathwayQuizScreen(
              pathwayId: 'kubernetes',
              isFastTrack: isFastTrack,
            );
          },
        ),
        GoRoute(
          path: RouteNames.terraformQuiz,
          name: 'terraformQuiz',
          builder: (BuildContext context, GoRouterState state) {
            final isFastTrack =
                state.uri.queryParameters['fastTrack'] == 'true';
            return PathwayQuizScreen(
              pathwayId: 'terraform',
              isFastTrack: isFastTrack,
            );
          },
        ),
        GoRoute(
          path: RouteNames.pathwayQuiz,
          name: 'pathwayQuiz',
          builder: (BuildContext context, GoRouterState state) {
            final pathwayId = state.pathParameters['pathwayId'] ?? 'git';
            final isFastTrack =
                state.uri.queryParameters['fastTrack'] == 'true';
            return PathwayQuizScreen(
              pathwayId: pathwayId,
              isFastTrack: isFastTrack,
            );
          },
        ),

        // =====================================================================
        // PATHWAY ASSIGNMENTS LIST ROUTE
        // =====================================================================
        GoRoute(
          path: RouteNames.pathwayAssignments,
          name: 'pathwayAssignments',
          builder: (BuildContext context, GoRouterState state) {
            final pathwayId = state.pathParameters['pathwayId'] ?? 'git';
            return PathwayAssignmentsScreen(pathwayId: pathwayId);
          },
        ),

        // =====================================================================
        // ASSIGNMENT ROUTES MUST BE REGISTERED BEFORE :moduleId!
        // =====================================================================
        GoRoute(
          path: RouteNames.gitAssignment,
          name: 'gitAssignment',
          builder: (BuildContext context, GoRouterState state) {
            final assignmentId = state.pathParameters['assignmentId'] ?? '';
            return AssignmentOverviewScreen(
              pathwayId: 'git',
              assignmentId: assignmentId,
            );
          },
        ),
        GoRoute(
          path: RouteNames.linuxAssignment,
          name: 'linuxAssignment',
          builder: (BuildContext context, GoRouterState state) {
            final assignmentId = state.pathParameters['assignmentId'] ?? '';
            return AssignmentOverviewScreen(
              pathwayId: 'linux',
              assignmentId: assignmentId,
            );
          },
        ),
        GoRoute(
          path: RouteNames.dockerAssignment,
          name: 'dockerAssignment',
          builder: (BuildContext context, GoRouterState state) {
            final assignmentId = state.pathParameters['assignmentId'] ?? '';
            return AssignmentOverviewScreen(
              pathwayId: 'docker',
              assignmentId: assignmentId,
            );
          },
        ),
        GoRoute(
          path: RouteNames.kubernetesAssignment,
          name: 'kubernetesAssignment',
          builder: (BuildContext context, GoRouterState state) {
            final assignmentId = state.pathParameters['assignmentId'] ?? '';
            return AssignmentOverviewScreen(
              pathwayId: 'kubernetes',
              assignmentId: assignmentId,
            );
          },
        ),
        GoRoute(
          path: RouteNames.cicdAssignment,
          name: 'cicdAssignment',
          builder: (BuildContext context, GoRouterState state) {
            final assignmentId = state.pathParameters['assignmentId'] ?? '';
            return AssignmentOverviewScreen(
              pathwayId: 'cicd',
              assignmentId: assignmentId,
            );
          },
        ),
        GoRoute(
          path: RouteNames.awsAssignment,
          name: 'awsAssignment',
          builder: (BuildContext context, GoRouterState state) {
            final assignmentId = state.pathParameters['assignmentId'] ?? '';
            return AssignmentOverviewScreen(
              pathwayId: 'aws',
              assignmentId: assignmentId,
            );
          },
        ),
        GoRoute(
          path: RouteNames.terraformAssignment,
          name: 'terraformAssignment',
          builder: (BuildContext context, GoRouterState state) {
            final assignmentId = state.pathParameters['assignmentId'] ?? '';
            return AssignmentOverviewScreen(
              pathwayId: 'terraform',
              assignmentId: assignmentId,
            );
          },
        ),

        // =====================================================================
        // PATHWAY & MODULE ROUTES
        // =====================================================================
        GoRoute(
          path: RouteNames.gitPathway,
          name: 'gitPathway',
          builder: (BuildContext context, GoRouterState state) {
            return const GitPathwayScreen();
          },
        ),
        GoRoute(
          path: RouteNames.gitModule,
          name: 'gitModule',
          builder: (BuildContext context, GoRouterState state) {
            final moduleId = state.pathParameters['moduleId'] ?? '';
            return GitModuleScreen(moduleId: moduleId);
          },
        ),
        GoRoute(
          path: RouteNames.dockerPathway,
          name: 'dockerPathway',
          builder: (BuildContext context, GoRouterState state) {
            return const DockerPathwayScreen();
          },
        ),
        GoRoute(
          path: RouteNames.dockerModule,
          name: 'dockerModule',
          builder: (BuildContext context, GoRouterState state) {
            final moduleId = state.pathParameters['moduleId'] ?? '';
            return DockerModuleScreen(moduleId: moduleId);
          },
        ),
        GoRoute(
          path: RouteNames.linuxPathway,
          name: 'linuxPathway',
          builder: (BuildContext context, GoRouterState state) {
            return const LinuxPathwayScreen();
          },
        ),
        GoRoute(
          path: RouteNames.linuxModule,
          name: 'linuxModule',
          builder: (BuildContext context, GoRouterState state) {
            final moduleId = state.pathParameters['moduleId'] ?? '';
            return LinuxModuleScreen(moduleId: moduleId);
          },
        ),
        GoRoute(
          path: RouteNames.cicdPathway,
          name: 'cicdPathway',
          builder: (BuildContext context, GoRouterState state) {
            return const CicdPathwayScreen();
          },
        ),
        GoRoute(
          path: RouteNames.cicdModule,
          name: 'cicdModule',
          builder: (BuildContext context, GoRouterState state) {
            final moduleId = state.pathParameters['moduleId'] ?? '';
            return CicdModuleScreen(moduleId: moduleId);
          },
        ),
        GoRoute(
          path: RouteNames.awsPathway,
          name: 'awsPathway',
          builder: (BuildContext context, GoRouterState state) {
            return const AwsPathwayScreen();
          },
        ),
        GoRoute(
          path: RouteNames.awsModule,
          name: 'awsModule',
          builder: (BuildContext context, GoRouterState state) {
            final moduleId = state.pathParameters['moduleId'] ?? '';
            return AwsModuleScreen(moduleId: moduleId);
          },
        ),
        GoRoute(
          path: RouteNames.kubernetesPathway,
          name: 'kubernetesPathway',
          builder: (BuildContext context, GoRouterState state) {
            return const KubernetesPathwayScreen();
          },
        ),
        GoRoute(
          path: RouteNames.kubernetesModule,
          name: 'kubernetesModule',
          builder: (BuildContext context, GoRouterState state) {
            final moduleId = state.pathParameters['moduleId'] ?? '';
            return KubernetesModuleScreen(moduleId: moduleId);
          },
        ),
        GoRoute(
          path: RouteNames.terraformPathway,
          name: 'terraformPathway',
          builder: (BuildContext context, GoRouterState state) {
            return const TerraformPathwayScreen();
          },
        ),
        GoRoute(
          path: RouteNames.terraformModule,
          name: 'terraformModule',
          builder: (BuildContext context, GoRouterState state) {
            final moduleId = state.pathParameters['moduleId'] ?? '';
            return TerraformModuleScreen(moduleId: moduleId);
          },
        ),

        GoRoute(
          path: RouteNames.profile,
          name: 'profile',
          builder: (BuildContext context, GoRouterState state) {
            return const ProfileScreen();
          },
        ),
        GoRoute(
          path: RouteNames.lpHistory,
          name: 'lpHistory',
          builder: (BuildContext context, GoRouterState state) {
            return const LpHistoryScreen();
          },
        ),
        GoRoute(
          path: RouteNames.notificationSettings,
          name: 'notificationSettings',
          builder: (BuildContext context, GoRouterState state) {
            return const NotificationPreferencesScreen();
          },
        ),
        GoRoute(
          path: RouteNames.developerNotificationTest,
          name: 'developerNotificationTest',
          builder: (BuildContext context, GoRouterState state) {
            return const DeveloperNotificationTestScreen();
          },
        ),
      ],
    );
  }
}
