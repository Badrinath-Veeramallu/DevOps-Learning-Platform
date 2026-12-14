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

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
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
  const url = `${API_BASE_URL}${endpoint}`;
  const token = tokenStorage.get();

  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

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

export const assignmentsAPI = {
  listGitAssignments: () =>
    request("/assignments/git", {
      method: "GET",
    }),

  getGitAssignment: (assignmentId) =>
    request(`/assignments/git/${encodeURIComponent(assignmentId)}`, {
      method: "GET",
    }),

  runCommand: (assignmentId, command, taskId) =>
    request(`/assignments/git/${encodeURIComponent(assignmentId)}/command`, {
      method: "POST",
      body: JSON.stringify(taskId ? { command, taskId } : { command }),
    }),

  submitEditor: (assignmentId, filePath, content) =>
    request(`/assignments/git/${encodeURIComponent(assignmentId)}/editor`, {
      method: "POST",
      body: JSON.stringify({ filePath, content }),
    }),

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

  resetAssignment: (assignmentId) =>
    request(`/assignments/git/${encodeURIComponent(assignmentId)}/reset`, {
      method: "POST",
    }),

  revealSolution: (assignmentId, taskId) =>
    request(`/assignments/git/${encodeURIComponent(assignmentId)}/tasks/${encodeURIComponent(taskId)}/solution`, {
      method: "POST",
    }),

  // Linux Practical Assignments
  listLinuxAssignments: () =>
    request("/assignments/linux", {
      method: "GET",
    }),

  getLinuxAssignment: (assignmentId) =>
    request(`/assignments/linux/${encodeURIComponent(assignmentId)}`, {
      method: "GET",
    }),

  runLinuxCommand: (assignmentId, command, taskId) =>
    request(`/assignments/linux/${encodeURIComponent(assignmentId)}/command`, {
      method: "POST",
      body: JSON.stringify(taskId ? { command, taskId } : { command }),
    }),

  submitLinuxEditor: (assignmentId, editorMode, filePath, content) =>
    request(`/assignments/linux/${encodeURIComponent(assignmentId)}/editor`, {
      method: "POST",
      body: JSON.stringify({ editorMode, filePath, content }),
    }),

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
    request(`/assignments/linux/${encodeURIComponent(assignmentId)}/reset`, {
      method: "POST",
    }),

  revealLinuxSolution: (assignmentId, taskId) =>
    request(`/assignments/linux/${encodeURIComponent(assignmentId)}/tasks/${encodeURIComponent(taskId)}/solution`, {
      method: "POST",
    }),

  // Docker Practical Assignments
  listDockerAssignments: () =>
    request("/assignments/docker", {
      method: "GET",
    }),

  getDockerAssignment: (assignmentId) =>
    request(`/assignments/docker/${encodeURIComponent(assignmentId)}`, {
      method: "GET",
    }),

  runDockerCommand: (assignmentId, command, taskId) =>
    request(`/assignments/docker/${encodeURIComponent(assignmentId)}/command`, {
      method: "POST",
      body: JSON.stringify(taskId ? { command, taskId } : { command }),
    }),

  submitDockerEditor: (assignmentId, filePath, content, secondaryFile, secondaryContent) =>
    request(`/assignments/docker/${encodeURIComponent(assignmentId)}/editor`, {
      method: "POST",
      body: JSON.stringify({ filePath, content, secondaryFile, secondaryContent }),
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
    request(`/assignments/docker/${encodeURIComponent(assignmentId)}/reset`, {
      method: "POST",
    }),

  revealDockerSolution: (assignmentId, taskId) =>
    request(`/assignments/docker/${encodeURIComponent(assignmentId)}/tasks/${encodeURIComponent(taskId)}/solution`, {
      method: "POST",
    }),
};

export const systemAPI = {
  warmup: () =>
    fetch(`${API_BASE_URL}/health`, { method: "GET" })
      .then((r) => r.json())
      .catch(() => null),
};
