import axios, { type AxiosRequestConfig } from "axios";
import { store } from "@/store";
import { logout } from "@/store/authSlice";

const API_BASE = import.meta.env.VITE_API_URL || "/api/v1";

// Auth tokens are httpOnly cookies sent automatically by the browser. The
// readable csrf_* cookies must be echoed in X-CSRF-TOKEN on mutating requests
// (double-submit), which a cross-site attacker can't do.
const client = axios.create({
  baseURL: API_BASE,
  headers: { "Content-Type": "application/json" },
  withCredentials: true,
});

function readCookie(name: string): string | undefined {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match?.[1] !== undefined ? decodeURIComponent(match[1]) : undefined;
}

const SAFE_METHODS = ["get", "head", "options"];

client.interceptors.request.use((config) => {
  const method = (config.method || "get").toLowerCase();
  if (!SAFE_METHODS.includes(method)) {
    const csrf = readCookie("csrf_access_token");
    if (csrf) config.headers["X-CSRF-TOKEN"] = csrf;
  }
  return config;
});

// Concurrent 401s share a single refresh call
let refreshing: Promise<void> | null = null;

function refreshSession(): Promise<void> {
  if (!refreshing) {
    refreshing = axios
      .post(`${API_BASE}/auth/refresh`, null, {
        withCredentials: true,
        headers: { "X-CSRF-TOKEN": readCookie("csrf_refresh_token") ?? "" },
      })
      .then(() => undefined)
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

const NO_REFRESH_PATHS = ["/auth/login", "/auth/register", "/auth/refresh", "/auth/logout"];

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };
    const isAuthCall = NO_REFRESH_PATHS.some((p) => originalRequest?.url?.startsWith(p));

    if (error.response?.status === 401 && !originalRequest._retry && !isAuthCall) {
      originalRequest._retry = true;
      try {
        await refreshSession();
        // Re-read the new CSRF cookie set by the refresh
        delete originalRequest.headers?.["X-CSRF-TOKEN"];
        return client(originalRequest);
      } catch {
        if (store.getState().auth.isAuthenticated) store.dispatch(logout());
      }
    }
    return Promise.reject(error);
  }
);

export default client;
