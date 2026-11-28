const API_URL = import.meta.env.PROD
  ? "/api"
  : import.meta.env.VITE_API_URL || "http://localhost:4000/api";
let accessToken = "";
let refreshPromise = null;

export function setAccessToken(token) {
  accessToken = token || "";
}

async function withSessionLock(action) {
  if (navigator.locks)
    return navigator.locks.request("money-sync-auth", action);
  return action();
}

async function parseResponse(res) {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(body.message || "Request failed");
    error.status = res.status;
    error.body = body;
    throw error;
  }
  return body;
}

export async function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = withSessionLock(async () => {
      const res = await fetch(`${API_URL}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "money-sync",
        },
      });
      const data = await parseResponse(res);
      setAccessToken(data.token);
      return data;
    }).finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

export async function logoutSession() {
  return withSessionLock(async () => {
    const res = await fetch(`${API_URL}/auth/logout`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "money-sync",
      },
    });
    return parseResponse(res);
  });
}

export async function api(path, options = {}) {
  const isPublic =
    path === "/auth/login" ||
    path === "/auth/register" ||
    path === "/auth/forgot-password" ||
    path.startsWith("/auth/reset-password/");
  const send = () =>
    fetch(`${API_URL}${path}`, {
      ...options,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "money-sync",
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...options.headers,
      },
    });
  let res = await send();
  if (res.status === 401 && !isPublic) {
    try {
      await refreshAccessToken();
    } catch (error) {
      if (error.status === 401) {
        setAccessToken("");
        window.dispatchEvent(new Event("auth:expired"));
      }
      throw error;
    }
    res = await send();
  }
  return parseResponse(res);
}
