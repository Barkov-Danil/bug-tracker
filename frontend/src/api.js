const BASE = import.meta.env.VITE_API_URL || "/api";

export function getAccessToken() {
  return localStorage.getItem("accessToken");
}

export function getRefreshToken() {
  return localStorage.getItem("refreshToken");
}

export function setTokens(access, refresh) {
  if (access) {
    localStorage.setItem("accessToken", access);
  } else {
    localStorage.removeItem("accessToken");
  }
  if (refresh) {
    localStorage.setItem("refreshToken", refresh);
  } else {
    localStorage.removeItem("refreshToken");
  }
}

export function isLoggedIn() {
  return !!getAccessToken();
}

async function request(path, options, isRetry) {
  if (!options) options = {};
  if (!isRetry) isRetry = false;

  const token = getAccessToken();
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = "Bearer " + token;

  const res = await fetch(BASE + path, Object.assign({}, options, { headers: headers }));

  if (res.status === 401 && !isRetry) {
    const rt = getRefreshToken();
    if (rt) {
      try {
        const r = await fetch(BASE + "/auth/refresh", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken: rt }),
        });
        if (r.ok) {
          const data = await r.json();
          setTokens(data.accessToken, data.refreshToken);
          return request(path, options, true);
        }
      } catch (e) {}
    }
    setTokens(null, null);
    throw new Error("Сессия истекла. Войдите снова.");
  }

  if (!res.ok) {
    let message = "Ошибка " + res.status;
    try {
      const body = await res.json();
      if (body.message) message = body.message;
      else if (body.error) message = body.error;
      if (body.details) message = Object.values(body.details).join(", ");
    } catch (e) {}
    throw new Error(message);
  }

  const text = await res.text();
  try {
    return text ? JSON.parse(text) : null;
  } catch (e) {
    return text;
  }
}

export const api = {
  register: function (data) {
    return request("/auth/register", { method: "POST", body: JSON.stringify(data) });
  },
  login: function (email, password) {
    return request("/auth/login", { method: "POST", body: JSON.stringify({ email: email, password: password }) });
  },
  logout: function (refreshToken) {
    return request("/auth/logout", { method: "POST", body: JSON.stringify({ refreshToken: refreshToken }) });
  },

  getProjects: function () {
    return request("/projects");
  },
  createProject: function (data) {
    return request("/projects", { method: "POST", body: JSON.stringify(data) });
  },
  inviteMember: function (projectId, data) {
    return request("/projects/" + projectId + "/members", { method: "POST", body: JSON.stringify(data) });
  },
  leaveProject: function (projectId) {
    return request("/projects/" + projectId + "/members/me", { method: "DELETE" });
  },
  closeProject: function (projectId) {
    return request("/projects/" + projectId + "/close", { method: "PATCH" });
  },

  getTickets: function (projectId) {
    return request("/tickets/projects/" + projectId);
  },
  createTicket: function (projectId, data) {
    return request("/tickets/projects/" + projectId, { method: "POST", body: JSON.stringify(data) });
  },
  takeTicket: function (ticketId) {
    return request("/tickets/" + ticketId + "/take", { method: "PATCH" });
  },
  closeTicket: function (ticketId) {
    return request("/tickets/" + ticketId + "/close", { method: "PATCH" });
  },
    markAllNotificationsRead: function () {
    return request("/notifications/read-all", { method: "PATCH" });
  },
  updateDeadline: function (ticketId, deadline) {
    return request("/tickets/" + ticketId + "/deadline", { method: "PATCH", body: JSON.stringify({ deadline: deadline }) });
  },
    getProjectMembers: function (projectId) {
    return request("/projects/" + projectId + "/members");
  },
  getTicketDetails: function (ticketId) {
    return request("/tickets/" + ticketId);
  },
  getComments: function (ticketId) {
    return request("/tickets/" + ticketId + "/comments");
  },
  addComment: function (ticketId, text) {
    return request("/tickets/" + ticketId + "/comments", { method: "POST", body: JSON.stringify({ text: text }) });
  },
  createFix: function (ticketId, data) {
    return request("/tickets/" + ticketId + "/fixes", { method: "POST", body: JSON.stringify(data) });
  },
  reviewFix: function (ticketId, fixId, status) {
    return request("/tickets/" + ticketId + "/fixes/" + fixId + "/status", { method: "PATCH", body: JSON.stringify({ status: status }) });
  },

  createDeadlineRequest: function (ticketId, data) {
    return request("/tickets/" + ticketId + "/deadline-requests", { method: "POST", body: JSON.stringify(data) });
  },
  getPendingDeadlineRequests: function (projectId) {
    return request("/projects/" + projectId + "/deadline-requests/pending");
  },
  reviewDeadlineRequest: function (requestId, data) {
    return request("/deadline-requests/" + requestId + "/review", { method: "PATCH", body: JSON.stringify(data) });
  },

  getNotifications: function () {
    return request("/notifications");
  },
};
