/**
 * DevOps Learning Platform - API Client
 * Centralized HTTP service for backend communication.
 *
 * Security Note:
 * Tokens are stored in localStorage for Bearer authorization.
 * While practical for SPA architectures, localStorage can be accessible to XSS.
 * For highest security in production environments, HttpOnly cookies with CSRF tokens
 * can be used to prevent script access to the token.
 */

const DEV_DEFAULT_API_URL = "http://localhost:5000/api";
const PROD_DEFAULT_API_URL = "https://api.learnops.co.in/api";

function isLocalhostUrl(rawUrl) {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(
    String(rawUrl || "").trim()
  );
}

export function resolveApiBaseUrl() {
  const configured = String(import.meta.env.VITE_API_URL || "")
    .trim()
    .replace(/\/+$/, "");

  if (configured) {
    if (import.meta.env.PROD && isLocalhostUrl(configured)) {
      console.error(
        "[Config] Production build cannot use a localhost VITE_API_URL; falling back to production API."
      );
      return PROD_DEFAULT_API_URL;
    }
    return configured;
  }

  if (import.meta.env.PROD) {
    return PROD_DEFAULT_API_URL;
  }

  return DEV_DEFAULT_API_URL;
}

const API_BASE_URL = resolveApiBaseUrl();
const TOKEN_KEY = "devops_auth_token";

export const tokenStorage = {
  get: () => {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set: (token) => {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch (e) {
      console.error("Failed to store token", e);
    }
  },
  remove: () => {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch (e) {
      console.error("Failed to remove token", e);
    }
  },
};

/**
 * Universal request wrapper
 */
async function request(endpoint, options = {}) {
  if (!API_BASE_URL) {
    const error = new Error(
      "Production backend API URL (VITE_API_URL) is not configured."
    );
    error.status = 0;
    error.data = { code: "API_URL_NOT_CONFIGURED" };
    throw error;
  }
  const url = `${API_BASE_URL}${endpoint}`;
  const token = tokenStorage.get();

  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch (networkErr) {
    const error = new Error(
      import.meta.env.PROD
        ? "Unable to reach the backend server. It may be waking up, unavailable, or blocking this origin."
        : `Cannot reach the backend server at ${API_BASE_URL}. Please ensure the backend server is running.`
    );
    error.status = 0;
    error.data = { code: "NETWORK_ERROR", cause: networkErr?.message || "Failed to fetch" };
    throw error;
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    // If the token is expired or invalid (401), remove it
    if (
      response.status === 401 &&
      endpoint !== "/auth/login" &&
      endpoint !== "/auth/google"
    ) {
      tokenStorage.remove();
    }
    const error = new Error(data.message || `Request failed with status ${response.status}`);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export const authAPI = {
  register: (userData) =>
    request("/auth/register", {
      method: "POST",
      body: JSON.stringify(userData),
    }),

  login: (credentials) =>
    request("/auth/login", {
      method: "POST",
      body: JSON.stringify(credentials),
    }),

  googleLogin: (idToken) =>
    request("/auth/google", {
      method: "POST",
      body: JSON.stringify({ idToken }),
    }),

  getMe: () =>
    request("/auth/me", {
      method: "GET",
    }),

  logout: () =>
    request("/auth/logout", {
      method: "POST",
    }),

  verifyEmail: (data) =>
    request("/auth/verify-email", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  resendOtp: (data) =>
    request("/auth/resend-otp", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  updateProfile: (data) =>
    request("/auth/profile", {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  checkUsername: (username) =>
    request(`/auth/username-available?username=${encodeURIComponent(username)}`, {
      method: "GET",
    }),

  setUsername: (username) =>
    request("/auth/username", {
      method: "POST",
      body: JSON.stringify({ username }),
    }),

  getMode: () =>
    request("/auth/mode", {
      method: "GET",
    }),

  requestInviteOtp: (email) =>
    request("/auth/invite/request-otp", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),

  verifyInviteOtp: (email, otp) =>
    request("/auth/invite/verify-otp", {
      method: "POST",
      body: JSON.stringify({ email, otp }),
    }),

  completeInviteAuth: (data) =>
    request("/auth/invite/complete", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  redeemApkInvitation: (token) =>
    request("/auth/apk-invitations/redeem", {
      method: "POST",
      body: JSON.stringify({ token }),
    }),

  resolveApkDownloadUrl: (redeemResponse) => {
    const rawPath = String(redeemResponse?.downloadPath || "").trim();
    if (rawPath.startsWith("/")) {
      return `${API_BASE_URL}${rawPath}`;
    }
    return String(redeemResponse?.downloadUrl || "").trim();
  },

  getApprovedTesters: () =>
    request("/auth/approved-testers", {
      method: "GET",
    }),

  addApprovedTester: (email, notes = "") =>
    request("/auth/approved-testers", {
      method: "POST",
      body: JSON.stringify({ email, notes }),
    }),

  resendTesterInvitation: (email) =>
    request(`/auth/approved-testers/${encodeURIComponent(email)}/resend-invitation`, {
      method: "POST",
    }),
};

export const activityAPI = {
  getActivity: (tz = "UTC") =>
    request(`/activity?tz=${encodeURIComponent(tz)}`, {
      method: "GET",
    }),

  getStreak: (tz = "UTC") =>
    request(`/activity/streak?tz=${encodeURIComponent(tz)}`, {
      method: "GET",
    }),

  logActivity: ({ type, pathwayId = "git", stopSlug }) =>
    request("/activity/log", {
      method: "POST",
      body: JSON.stringify({ type, pathwayId, stopSlug }),
    }),
};

export const progressAPI = {
  getPathwaysStatus: () =>
    request("/progress/pathways/status", {
      method: "GET",
    }),

  getProgress: (pathwayId = "git") =>
    request(`/progress/${encodeURIComponent(pathwayId)}`, {
      method: "GET",
    }),

  toggleProgress: (pathwayId = "git", moduleId) =>
    request(`/progress/${encodeURIComponent(pathwayId)}/toggle`, {
      method: "POST",
      body: JSON.stringify({ moduleId }),
    }),
};

export const quizAPI = {
  getQuiz: (pathwayId = "git") =>
    request(`/quiz/${encodeURIComponent(pathwayId)}`, {
      method: "GET",
    }),

  submitQuiz: (pathwayId = "git", answers, attemptToken) =>
    request(`/quiz/${encodeURIComponent(pathwayId)}/submit`, {
      method: "POST",
      body: JSON.stringify(attemptToken ? { answers, attemptToken } : { answers }),
    }),

  getQuizStatus: (pathwayId = "git") =>
    request(`/quiz/${encodeURIComponent(pathwayId)}/status`, {
      method: "GET",
    }),

  getFastTrackQuiz: (pathwayId = "git") =>
    request(`/quiz/${encodeURIComponent(pathwayId)}/fast-track`, {
      method: "GET",
    }),

  submitFastTrackQuiz: (pathwayId = "git", answers, attemptToken) =>
    request(`/quiz/${encodeURIComponent(pathwayId)}/fast-track`, {
      method: "POST",
      body: JSON.stringify(attemptToken ? { answers, attemptToken } : { answers }),
    }),
};

export function formatAssignmentError(err, { pathwayId, assignmentId } = {}) {
  const status = err?.status;
  const errorCode = err?.data?.errorCode;
  const endpoint = assignmentId
    ? `/assignments/${pathwayId}/${assignmentId}`
    : `/assignments/${pathwayId || ""}`;

  if (import.meta.env.DEV) {
    console.error("[Assignments API Error]", {
      url: `${API_BASE_URL}${endpoint}`,
      pathwayId,
      assignmentId,
      status: status || "NETWORK_ERROR",
      errorCode: errorCode || null,
      message: err?.message,
    });
  }

  if (!status) {
    return "Cannot reach the learning platform server. Please verify the backend is running and try again.";
  }
  if (status === 400) {
    return err?.message || "Invalid assignment request.";
  }
  if (status === 401) {
    return "Your session has expired or you are not signed in. Please log in again.";
  }
  if (status === 403) {
    return err?.message || "Access to this assignment was denied.";
  }
  if (status === 404) {
    if (errorCode === "UNKNOWN_MODULE") {
      return `The "${pathwayId}" module does not have practical assignments configured yet.`;
    }
    if (errorCode === "UNKNOWN_ASSIGNMENT") {
      return `Assignment "${assignmentId}" was not found in the "${pathwayId}" module.`;
    }
    return err?.message || "Assignment or module endpoint not found (404).";
  }
  if (status >= 500) {
    return "The server encountered an error while loading this assignment. Please try again shortly.";
  }
  return err?.message || "Unable to load assignment.";
}

export const assignmentsAPI = {
  // Unified parameterized methods for all modules (git, linux, docker, kubernetes, future modules)
  listAssignments: (pathwayId) =>
    request(`/assignments/${encodeURIComponent(pathwayId)}`, {
      method: "GET",
    }),

  getAssignment: (pathwayId, assignmentId) =>
    request(
      `/assignments/${encodeURIComponent(pathwayId)}/${encodeURIComponent(assignmentId)}`,
      { method: "GET" }
    ),

  runAssignmentCommand: (pathwayId, assignmentId, command, taskId) =>
    request(
      `/assignments/${encodeURIComponent(pathwayId)}/${encodeURIComponent(assignmentId)}/command`,
      {
        method: "POST",
        body: JSON.stringify(taskId ? { command, taskId } : { command }),
      }
    ),

  submitAssignmentEditor: (pathwayId, assignmentId, payload) =>
    request(
      `/assignments/${encodeURIComponent(pathwayId)}/${encodeURIComponent(assignmentId)}/editor`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  submitAssignmentKnowledge: (pathwayId, assignmentId, taskId, selectedOption) =>
    request(
      `/assignments/${encodeURIComponent(pathwayId)}/${encodeURIComponent(assignmentId)}/knowledge`,
      {
        method: "POST",
        body: JSON.stringify({ taskId, selectedOption }),
      }
    ),

  resetAssignmentByPathway: (pathwayId, assignmentId) =>
    request(
      `/assignments/${encodeURIComponent(pathwayId)}/${encodeURIComponent(assignmentId)}/reset`,
      { method: "POST" }
    ),

  revealAssignmentSolution: (pathwayId, assignmentId, taskId) =>
    request(
      `/assignments/${encodeURIComponent(pathwayId)}/${encodeURIComponent(assignmentId)}/tasks/${encodeURIComponent(taskId)}/solution`,
      { method: "POST" }
    ),

  getAssignmentAssistance: (pathwayId, assignmentId) =>
    request(
      `/assignments/${encodeURIComponent(pathwayId)}/${encodeURIComponent(assignmentId)}/assistance`,
      { method: "GET" }
    ),

  unlockAssignmentAssistance: (pathwayId, assignmentId, tier) =>
    request(
      `/assignments/${encodeURIComponent(pathwayId)}/${encodeURIComponent(assignmentId)}/assistance/${encodeURIComponent(tier)}/unlock`,
      { method: "POST" }
    ),

  // Backward-compatible module aliases delegating to unified endpoints
  listGitAssignments: () => assignmentsAPI.listAssignments("git"),
  getGitAssignment: (assignmentId) => assignmentsAPI.getAssignment("git", assignmentId),
  runCommand: (assignmentId, command, taskId) =>
    assignmentsAPI.runAssignmentCommand("git", assignmentId, command, taskId),
  submitEditor: (assignmentId, filePath, content) =>
    assignmentsAPI.submitAssignmentEditor("git", assignmentId, { filePath, content }),
  submitPullRequest: (assignmentId, prData) =>
    request(`/assignments/git/${encodeURIComponent(assignmentId)}/pull-request`, {
      method: "POST",
      body: JSON.stringify(prData),
    }),
  submitCicdDecisions: (assignmentId, decisions) =>
    request(`/assignments/git/${encodeURIComponent(assignmentId)}/cicd-decisions`, {
      method: "POST",
      body: JSON.stringify({ decisions }),
    }),
  resetAssignment: (assignmentId) => assignmentsAPI.resetAssignmentByPathway("git", assignmentId),
  revealSolution: (assignmentId, taskId) =>
    assignmentsAPI.revealAssignmentSolution("git", assignmentId, taskId),

  listLinuxAssignments: () => assignmentsAPI.listAssignments("linux"),
  getLinuxAssignment: (assignmentId) => assignmentsAPI.getAssignment("linux", assignmentId),
  runLinuxCommand: (assignmentId, command, taskId) =>
    assignmentsAPI.runAssignmentCommand("linux", assignmentId, command, taskId),
  submitLinuxEditor: (assignmentId, editorMode, filePath, content) =>
    assignmentsAPI.submitAssignmentEditor("linux", assignmentId, { editorMode, filePath, content }),
  submitLinuxScript: (assignmentId, filePath, content) =>
    request(`/assignments/linux/${encodeURIComponent(assignmentId)}/script`, {
      method: "POST",
      body: JSON.stringify({ filePath, content }),
    }),
  submitLinuxNetworking: (assignmentId, answers) =>
    request(`/assignments/linux/${encodeURIComponent(assignmentId)}/networking-quiz`, {
      method: "POST",
      body: JSON.stringify({ answers }),
    }),
  resetLinuxAssignment: (assignmentId) =>
    assignmentsAPI.resetAssignmentByPathway("linux", assignmentId),
  revealLinuxSolution: (assignmentId, taskId) =>
    assignmentsAPI.revealAssignmentSolution("linux", assignmentId, taskId),

  listDockerAssignments: () => assignmentsAPI.listAssignments("docker"),
  getDockerAssignment: (assignmentId) => assignmentsAPI.getAssignment("docker", assignmentId),
  runDockerCommand: (assignmentId, command, taskId) =>
    assignmentsAPI.runAssignmentCommand("docker", assignmentId, command, taskId),
  submitDockerEditor: (assignmentId, filePath, content, secondaryFile, secondaryContent) =>
    assignmentsAPI.submitAssignmentEditor("docker", assignmentId, {
      filePath,
      content,
      secondaryFile,
      secondaryContent,
    }),
  submitDockerKnowledge: (assignmentId, taskId, selectedOption) =>
    request(`/assignments/docker/${encodeURIComponent(assignmentId)}/knowledge`, {
      method: "POST",
      body: JSON.stringify({ taskId, selectedOption }),
    }),
  submitDockerConfirm: (assignmentId, taskId, confirmed) =>
    request(`/assignments/docker/${encodeURIComponent(assignmentId)}/confirm`, {
      method: "POST",
      body: JSON.stringify({ taskId, confirmed }),
    }),
  resetDockerAssignment: (assignmentId) =>
    assignmentsAPI.resetAssignmentByPathway("docker", assignmentId),
  revealDockerSolution: (assignmentId, taskId) =>
    assignmentsAPI.revealAssignmentSolution("docker", assignmentId, taskId),

  listKubernetesAssignments: () => assignmentsAPI.listAssignments("kubernetes"),
  getKubernetesAssignment: (assignmentId) =>
    assignmentsAPI.getAssignment("kubernetes", assignmentId),
  runKubernetesCommand: (assignmentId, command, taskId) =>
    assignmentsAPI.runAssignmentCommand("kubernetes", assignmentId, command, taskId),
  resetKubernetesAssignment: (assignmentId) =>
    assignmentsAPI.resetAssignmentByPathway("kubernetes", assignmentId),
  revealKubernetesSolution: (assignmentId, taskId) =>
    assignmentsAPI.revealAssignmentSolution("kubernetes", assignmentId, taskId),
};

export const friendsAPI = {
  searchUsers: (q, page = 1, limit = 12) =>
    request(`/friends/search?q=${encodeURIComponent(q)}&page=${page}&limit=${limit}`, {
      method: "GET",
    }),

  getMyFriends: (q = "", page = 1, limit = 12) =>
    request(
      `/friends/me?page=${page}&limit=${limit}${q ? `&q=${encodeURIComponent(q)}` : ""}`,
      { method: "GET" }
    ),

  sendRequest: (payload) =>
    request("/friends/requests", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getReceivedRequests: (page = 1, limit = 12) =>
    request(`/friends/requests/received?page=${page}&limit=${limit}`, {
      method: "GET",
    }),

  getSentRequests: (page = 1, limit = 12) =>
    request(`/friends/requests/sent?page=${page}&limit=${limit}`, {
      method: "GET",
    }),

  acceptRequest: (requestId) =>
    request(`/friends/requests/${encodeURIComponent(requestId)}/accept`, {
      method: "PATCH",
    }),

  rejectRequest: (requestId) =>
    request(`/friends/requests/${encodeURIComponent(requestId)}/reject`, {
      method: "PATCH",
    }),

  cancelRequest: (requestId) =>
    request(`/friends/requests/${encodeURIComponent(requestId)}`, {
      method: "DELETE",
    }),

  removeFriend: (userId) =>
    request(`/friends/${encodeURIComponent(userId)}`, {
      method: "DELETE",
    }),

  blockUser: (userId) =>
    request(`/friends/block/${encodeURIComponent(userId)}`, {
      method: "POST",
    }),

  unblockUser: (userId) =>
    request(`/friends/block/${encodeURIComponent(userId)}`, {
      method: "DELETE",
    }),

  getBlockedUsers: (page = 1, limit = 12) =>
    request(`/friends/blocked?page=${page}&limit=${limit}`, {
      method: "GET",
    }),

  getPublicProfile: (identifier) =>
    request(`/friends/users/${encodeURIComponent(identifier)}`, {
      method: "GET",
    }),
};

export const arenaAPI = {
  getDashboard: (tz = "UTC") =>
    request(`/arena/dashboard?tz=${encodeURIComponent(tz)}`, {
      method: "GET",
    }),

  getLeaderboard: (period = "all", page = 1, limit = 20) =>
    request(
      `/arena/leaderboard?period=${encodeURIComponent(period)}&page=${page}&limit=${limit}`,
      { method: "GET" }
    ),

  getActivity: (page = 1, limit = 15) =>
    request(`/arena/activity?page=${page}&limit=${limit}`, {
      method: "GET",
    }),

  getProfile: (userId, tz = "UTC") =>
    request(`/arena/profile/${encodeURIComponent(userId)}?tz=${encodeURIComponent(tz)}`, {
      method: "GET",
    }),

  getAchievements: () =>
    request("/arena/achievements", {
      method: "GET",
    }),

  getLpHistory: (page = 1, limit = 20, type = "all") =>
    request(
      `/arena/lp-history?page=${page}&limit=${limit}${
        type === "earned" || type === "spent" ? `&type=${encodeURIComponent(type)}` : ""
      }`,
      { method: "GET" }
    ),
};

export const learningPointsAPI = {
  getWallet: () =>
    request("/learning-points/wallet", {
      method: "GET",
    }),

  getHistory: (page = 1, limit = 20, type = "all") =>
    request(
      `/learning-points/history?page=${page}&limit=${limit}${
        type === "earned" || type === "spent" ? `&type=${encodeURIComponent(type)}` : ""
      }`,
      { method: "GET" }
    ),
};

export function getBattleRoute(battleMode, battleId = "") {
  const suffix = battleId ? `/${battleId}` : "";
  if (battleMode === "incident_response") return `/arena/incident-response${suffix}`;
  if (battleMode === "terminal_battle") return `/arena/terminal-battle${suffix}`;
  return `/arena/quick-battle${suffix}`;
}

export const battleAPI = {
  getOpponents: (q = "") =>
    request(`/battles/opponents${q ? `?q=${encodeURIComponent(q)}` : ""}`, {
      method: "GET",
    }),

  sendInvitation: (opponentId, battleMode = "quick_battle") =>
    request("/battles/invitations", {
      method: "POST",
      body: JSON.stringify({ opponentId, battleMode }),
    }),

  getInvitations: () =>
    request("/battles/invitations", {
      method: "GET",
    }),

  acceptInvitation: (battleId) =>
    request(`/battles/invitations/${encodeURIComponent(battleId)}/accept`, {
      method: "PATCH",
    }),

  declineInvitation: (battleId) =>
    request(`/battles/invitations/${encodeURIComponent(battleId)}/decline`, {
      method: "PATCH",
    }),

  cancelInvitation: (battleId) =>
    request(`/battles/invitations/${encodeURIComponent(battleId)}`, {
      method: "DELETE",
    }),

  getActiveBattle: () =>
    request("/battles/active", {
      method: "GET",
    }),

  getBattle: (battleId) =>
    request(`/battles/${encodeURIComponent(battleId)}`, {
      method: "GET",
    }),

  submitAnswer: (battleId, questionId, selectedOption = null) =>
    request(`/battles/${encodeURIComponent(battleId)}/answer`, {
      method: "POST",
      body: JSON.stringify({ questionId, selectedOption }),
    }),

  executeTerminalCommand: (battleId, command) =>
    request(`/battles/${encodeURIComponent(battleId)}/terminal/exec`, {
      method: "POST",
      body: JSON.stringify({ command }),
    }),

  resetTerminalSession: (battleId) =>
    request(`/battles/${encodeURIComponent(battleId)}/terminal/reset`, {
      method: "POST",
    }),

  inspectIncidentPanel: (battleId, panelId) =>
    request(`/battles/${encodeURIComponent(battleId)}/incident/inspect`, {
      method: "POST",
      body: JSON.stringify({ panelId }),
    }),

  investigateIncidentProbe: (battleId, probeId) =>
    request(`/battles/${encodeURIComponent(battleId)}/incident/investigate`, {
      method: "POST",
      body: JSON.stringify({ probeId }),
    }),

  submitIncidentDiagnosis: (battleId, payload) =>
    request(`/battles/${encodeURIComponent(battleId)}/incident/diagnose`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  applyIncidentConfig: (battleId, configText) =>
    request(`/battles/${encodeURIComponent(battleId)}/incident/config`, {
      method: "POST",
      body: JSON.stringify({ configText }),
    }),

  applyIncidentAction: (battleId, actionId) =>
    request(`/battles/${encodeURIComponent(battleId)}/incident/action`, {
      method: "POST",
      body: JSON.stringify({ actionId }),
    }),

  verifyIncidentRecovery: (battleId) =>
    request(`/battles/${encodeURIComponent(battleId)}/incident/verify`, {
      method: "POST",
    }),

  getHistory: (filter = "all", page = 1, limit = 15) =>
    request(
      `/battles/history?filter=${encodeURIComponent(filter)}&page=${page}&limit=${limit}`,
      { method: "GET" }
    ),
};

export const systemAPI = {
  warmup: () =>
    API_BASE_URL
      ? fetch(`${API_BASE_URL}/health`, { method: "GET" })
          .then((r) => r.json())
          .catch(() => null)
      : Promise.resolve(null),
};
