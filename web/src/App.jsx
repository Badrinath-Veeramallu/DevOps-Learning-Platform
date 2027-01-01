import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { Navbar } from "./components/Navbar";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { AdminRoute } from "./components/AdminRoute";
import { Home } from "./pages/Home";
import { Login } from "./pages/Login";
import { Register } from "./pages/Register";
import { VerifyEmail } from "./pages/VerifyEmail";
import { ApkInvitationPage } from "./pages/ApkInvitationPage";
import { AdminInvitationsPage } from "./pages/AdminInvitationsPage";
import { Dashboard } from "./pages/Dashboard";
import { Profile } from "./pages/Profile";
import { FriendsPage } from "./pages/FriendsPage";
import { FriendProfilePage } from "./pages/FriendProfilePage";
import { ArenaPage } from "./pages/ArenaPage";
import { ArenaPlayerProfilePage } from "./pages/ArenaPlayerProfilePage";
import { PracticalAssignmentsPage } from "./pages/PracticalAssignmentsPage";
import { QuickBattlePage } from "./pages/QuickBattlePage";
import { TerminalBattlePage } from "./pages/TerminalBattlePage";
import { IncidentResponsePage } from "./pages/IncidentResponsePage";
import { PrivacyPolicyPage } from "./pages/PrivacyPolicyPage";
import { TermsOfServicePage } from "./pages/TermsOfServicePage";
import { BattleInvitationToast } from "./components/battle/BattleInvitationToast";
import { GitPathwayPage } from "./pages/GitPathwayPage";
import { GitModulePage } from "./pages/GitModulePage";
import { GitAssignmentPage } from "./pages/GitAssignmentPage";
import { LinuxPathwayPage } from "./pages/LinuxPathwayPage";
import { LinuxModulePage } from "./pages/LinuxModulePage";
import { LinuxAssignmentPage } from "./pages/LinuxAssignmentPage";
import { DockerPathwayPage } from "./pages/DockerPathwayPage";
import { DockerModulePage } from "./pages/DockerModulePage";
import { DockerAssignmentPage } from "./pages/DockerAssignmentPage";
import { CicdPathwayPage } from "./pages/CicdPathwayPage";
import { CicdModulePage } from "./pages/CicdModulePage";
import { CicdAssignmentPage } from "./pages/CicdAssignmentPage";
import { AwsPathwayPage } from "./pages/AwsPathwayPage";
import { AwsModulePage } from "./pages/AwsModulePage";
import { AwsAssignmentPage } from "./pages/AwsAssignmentPage";
import { KubernetesPathwayPage } from "./pages/KubernetesPathwayPage";
import { KubernetesModulePage } from "./pages/KubernetesModulePage";
import { KubernetesAssignmentPage } from "./pages/KubernetesAssignmentPage";
import { TerraformPathwayPage } from "./pages/TerraformPathwayPage";
import { TerraformModulePage } from "./pages/TerraformModulePage";
import { TerraformAssignmentPage } from "./pages/TerraformAssignmentPage";
import { PathwayQuizPage } from "./pages/PathwayQuizPage";
import "./App.css";
import "./styles/lesson-redesign.css";
import "./styles/responsive.css";

/**
 * Redirects legacy /pathway/:pathwayId/quiz to /pathways/:pathwayId/quiz
 * using the captured pathwayId parameter.
 */
function LegacyQuizRedirect() {
  const { pathwayId } = useParams();
  return <Navigate to={`/pathways/${pathwayId}/quiz`} replace />;
}

/**
 * Redirects legacy /pathway/:pathway/:moduleId to /pathways/:pathway/:moduleId
 */
function LegacyModuleRedirect({ pathway }) {
  const { moduleId } = useParams();
  return <Navigate to={`/pathways/${pathway}/${moduleId}`} replace />;
}

/**
 * Inner layout wrapper — hides the app Navbar on the root Kage landing page
 * (Kage has its own built-in navigation) but shows it on all application pages.
 */
function AppLayout() {
  const location = useLocation();
  const isKageLanding = location.pathname === "/";

  return (
    <div className={isKageLanding ? "app-layout-kage" : "app-layout"}>
      {!isKageLanding && <Navbar />}
      {!isKageLanding && <BattleInvitationToast />}
      <main className={isKageLanding ? "kage-main" : "main-content"}>
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/apk-invitation" element={<ApkInvitationPage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="/terms" element={<TermsOfServicePage />} />

          {/* Protected Routes */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/invitations"
            element={
              <AdminRoute>
                <AdminInvitationsPage />
              </AdminRoute>
            }
          />
          <Route
            path="/friends"
            element={
              <ProtectedRoute>
                <FriendsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/friends/:identifier"
            element={
              <ProtectedRoute>
                <FriendProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/arena"
            element={
              <ProtectedRoute>
                <ArenaPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/practical-assignments"
            element={
              <ProtectedRoute>
                <PracticalAssignmentsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/arena/player/:userId"
            element={
              <ProtectedRoute>
                <ArenaPlayerProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/arena/quick-battle"
            element={
              <ProtectedRoute>
                <QuickBattlePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/arena/quick-battle/:battleId"
            element={
              <ProtectedRoute>
                <QuickBattlePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/arena/terminal-battle"
            element={
              <ProtectedRoute>
                <TerminalBattlePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/arena/terminal-battle/:battleId"
            element={
              <ProtectedRoute>
                <TerminalBattlePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/arena/incident-response"
            element={
              <ProtectedRoute>
                <IncidentResponsePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/arena/incident-response/:battleId"
            element={
              <ProtectedRoute>
                <IncidentResponsePage />
              </ProtectedRoute>
            }
          />

          {/* Git & GitHub Learning Pathway Routes */}
          <Route
            path="/pathways/git"
            element={
              <ProtectedRoute>
                <GitPathwayPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pathways/git/:moduleId"
            element={
              <ProtectedRoute>
                <GitModulePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pathways/git/assignments/:assignmentId"
            element={
              <ProtectedRoute>
                <GitAssignmentPage />
              </ProtectedRoute>
            }
          />
          {/* Aliases for convenience */}
          <Route
            path="/pathway/git"
            element={<Navigate to="/pathways/git" replace />}
          />
          <Route
            path="/pathway/git/:moduleId"
            element={<Navigate to="/pathways/git" replace />}
          />

          {/* Linux Essentials Learning Pathway Routes */}
          <Route
            path="/pathways/linux"
            element={
              <ProtectedRoute>
                <LinuxPathwayPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pathways/linux/:moduleId"
            element={
              <ProtectedRoute>
                <LinuxModulePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pathways/linux/assignments/:assignmentId"
            element={
              <ProtectedRoute>
                <LinuxAssignmentPage />
              </ProtectedRoute>
            }
          />
          {/* Aliases for convenience */}
          <Route
            path="/pathway/linux"
            element={<Navigate to="/pathways/linux" replace />}
          />
          <Route
            path="/pathway/linux/:moduleId"
            element={<Navigate to="/pathways/linux" replace />}
          />

          {/* Docker & Container Engineering Learning Pathway Routes */}
          <Route
            path="/pathways/docker"
            element={
              <ProtectedRoute>
                <DockerPathwayPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pathways/docker/:moduleId"
            element={
              <ProtectedRoute>
                <DockerModulePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pathways/docker/assignments/:assignmentId"
            element={
              <ProtectedRoute>
                <DockerAssignmentPage />
              </ProtectedRoute>
            }
          />
          {/* Aliases for convenience */}
          <Route
            path="/pathway/docker"
            element={<Navigate to="/pathways/docker" replace />}
          />
          <Route
            path="/pathway/docker/:moduleId"
            element={<Navigate to="/pathways/docker" replace />}
          />

          {/* CI/CD & GitOps Delivery Learning Pathway Routes */}
          <Route
            path="/pathways/cicd"
            element={
              <ProtectedRoute>
                <CicdPathwayPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pathways/cicd/:moduleId"
            element={
              <ProtectedRoute>
                <CicdModulePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pathways/cicd/assignments/:assignmentId"
            element={
              <ProtectedRoute>
                <CicdAssignmentPage />
              </ProtectedRoute>
            }
          />
          {/* Aliases for convenience */}
          <Route
            path="/pathway/cicd"
            element={<Navigate to="/pathways/cicd" replace />}
          />
          <Route
            path="/pathway/cicd/:moduleId"
            element={<LegacyModuleRedirect pathway="cicd" />}
          />

          {/* AWS Essentials for Docker Learning Pathway Routes */}
          <Route
            path="/pathways/aws"
            element={
              <ProtectedRoute>
                <AwsPathwayPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pathways/aws/:moduleId"
            element={
              <ProtectedRoute>
                <AwsModulePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pathways/aws/assignments/:assignmentId"
            element={
              <ProtectedRoute>
                <AwsAssignmentPage />
              </ProtectedRoute>
            }
          />
          {/* Aliases for convenience */}
          <Route
            path="/pathway/aws"
            element={<Navigate to="/pathways/aws" replace />}
          />
          <Route
            path="/pathway/aws/:moduleId"
            element={<LegacyModuleRedirect pathway="aws" />}
          />

          {/* Kubernetes Learning Pathway Routes */}
          <Route
            path="/pathways/kubernetes"
            element={
              <ProtectedRoute>
                <KubernetesPathwayPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pathways/kubernetes/:moduleId"
            element={
              <ProtectedRoute>
                <KubernetesModulePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pathways/kubernetes/assignments/:assignmentId"
            element={
              <ProtectedRoute>
                <KubernetesAssignmentPage />
              </ProtectedRoute>
            }
          />
          {/* Aliases for convenience */}
          <Route
            path="/pathway/kubernetes"
            element={<Navigate to="/pathways/kubernetes" replace />}
          />
          <Route
            path="/pathway/kubernetes/:moduleId"
            element={<LegacyModuleRedirect pathway="kubernetes" />}
          />

          {/* Terraform (Infrastructure as Code) Learning Pathway Routes */}
          <Route
            path="/pathways/terraform"
            element={
              <ProtectedRoute>
                <TerraformPathwayPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pathways/terraform/:moduleId"
            element={
              <ProtectedRoute>
                <TerraformModulePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pathways/terraform/assignments/:assignmentId"
            element={
              <ProtectedRoute>
                <TerraformAssignmentPage />
              </ProtectedRoute>
            }
          />
          {/* Aliases for convenience */}
          <Route
            path="/pathway/terraform"
            element={<Navigate to="/pathways/terraform" replace />}
          />
          <Route
            path="/pathway/terraform/:moduleId"
            element={<LegacyModuleRedirect pathway="terraform" />}
          />

          {/* Final Pathway Quiz Routes */}
          <Route
            path="/pathways/git/quiz"
            element={
              <ProtectedRoute>
                <PathwayQuizPage pathwayId="git" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pathways/linux/quiz"
            element={
              <ProtectedRoute>
                <PathwayQuizPage pathwayId="linux" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pathways/docker/quiz"
            element={
              <ProtectedRoute>
                <PathwayQuizPage pathwayId="docker" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pathways/cicd/quiz"
            element={
              <ProtectedRoute>
                <PathwayQuizPage pathwayId="cicd" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pathways/aws/quiz"
            element={
              <ProtectedRoute>
                <PathwayQuizPage pathwayId="aws" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pathways/kubernetes/quiz"
            element={
              <ProtectedRoute>
                <PathwayQuizPage pathwayId="kubernetes" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pathways/terraform/quiz"
            element={
              <ProtectedRoute>
                <PathwayQuizPage pathwayId="terraform" />
              </ProtectedRoute>
            }
          />

          {/* Legacy Quiz Alias Redirect */}
          <Route
            path="/pathway/:pathwayId/quiz"
            element={<LegacyQuizRedirect />}
          />

          {/* Catch-all fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

function App() {
  return (
    <Router>
      <AuthProvider>
        <AppLayout />
      </AuthProvider>
    </Router>
  );
}

export default App;
