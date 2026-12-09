const BASE = "/api";

function getToken() {
  return localStorage.getItem("token");
}

export function setToken(token) {
  if (token) localStorage.setItem("token", token);
  else localStorage.removeItem("token");
}

export function isLoggedIn() {
  return !!getToken();
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${BASE}${path}`, { ...options, headers });

  if (res.status === 401) {
    setToken(null);
    throw new Error("Сессия истекла. Войдите снова.");
  }

  if (!res.ok) {
    let message = `Ошибка ${res.status}`;
    try {
      const body = await res.json();
      if (body.message) message = body.message;
      else if (body.error) message = body.error;
      if (body.details) message = Object.values(body.details).join(", ");
    } catch {}
    throw new Error(message);
  }

  const text = await res.text();
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return text;
  }
}

export const api = {
  login: (email, password) =>
    request("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  register: (data) =>
    request("/auth/register", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  getProjects: () => request("/projects"),

  createProject: (data) =>
    request("/projects", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  getTickets: (projectId) =>
    request(`/tickets/projects/${projectId}`),

  createTicket: (projectId, data) =>
    request(`/tickets/projects/${projectId}`, {
      method: "POST",
      body: JSON.stringify(data),
    }),

  takeTicket: (ticketId) =>
    request(`/tickets/${ticketId}/take`, { method: "PATCH" }),

  createFix: (ticketId, data) =>
    request(`/tickets/${ticketId}/fixes`, {
      method: "POST",
      body: JSON.stringify(data),
    }),
};