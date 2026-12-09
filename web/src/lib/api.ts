import type { AuthResponse, BatchResult, HistoryItem, PredictResult, Stats, User } from "./types";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");
const TOKEN_KEY = "bmp_auth_token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) window.localStorage.setItem(TOKEN_KEY, token);
  else window.localStorage.removeItem(TOKEN_KEY);
}

let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn;
}

async function parse<T>(res: Response, hadToken: boolean): Promise<T> {
  if (!res.ok) {
    if (res.status === 401 && hadToken) {
      setToken(null);
      onUnauthorized?.();
    }
    let detail = `Permintaan gagal (${res.status})`;
    try {
      const j = await res.json();
      if (typeof j.detail === "string") detail = j.detail;
      else if (Array.isArray(j.detail)) detail = j.detail.map((d: { loc?: string[]; msg: string }) => `${d.loc?.slice(1).join(".")}: ${d.msg}`).join("; ");
    } catch {}
    throw new Error(detail);
  }
  return res.json();
}

function request<T>(path: string, init: RequestInit = {}, auth = true): Promise<T> {
  const headers = new Headers(init.headers);
  const token = auth ? getToken() : null;
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(`${API_URL}${path}`, { ...init, headers }).then((r) => parse<T>(r, Boolean(token)));
}

export const api = {
  health: () => request<{ status: string; model: string; model_version: string; database: boolean }>("/health", {}, false),
  register: (email: string, password: string) =>
    request<AuthResponse>("/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) }, false),
  login: (email: string, password: string) =>
    request<AuthResponse>("/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) }, false),
  me: () => request<User>("/auth/me"),
  predict: (body: Record<string, string | number>) =>
    request<PredictResult>("/predict", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  batch: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return request<BatchResult>("/predict/batch", { method: "POST", body: fd });
  },
  history: (limit = 50) => request<{ enabled: boolean; items: HistoryItem[] }>(`/history?limit=${limit}`),
  stats: () => request<Stats>("/stats"),
};
