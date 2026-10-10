// Client for the django-allauth headless "browser" API, proxied at /_allauth (see next.config.ts).
import { ensureCsrfToken } from "@/lib/csrf";

const BASE = "/_allauth/browser/v1";

export type AuthFieldError = { message: string; code: string; param?: string };

export type AuthFlow = { id: string; is_pending?: boolean; provider?: { id: string; name: string } };

type AuthResponse = {
  status: number;
  data?: { flows?: AuthFlow[]; socialaccount?: { providers?: { id: string; name: string }[] } } & Record<
    string,
    unknown
  >;
  meta?: { is_authenticated?: boolean };
  errors?: AuthFieldError[];
};

export class AuthError extends Error {
  constructor(
    public status: number,
    public errors: AuthFieldError[],
  ) {
    super(errors[0]?.message ?? `Auth error ${status}`);
  }
}

async function request(method: string, path: string, body?: unknown): Promise<AuthResponse> {
  const csrfToken = await ensureCsrfToken();
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(csrfToken ? { "X-CSRFToken": csrfToken } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data: AuthResponse = await res.json().catch(() => ({ status: res.status }));
  // 401 is a normal answer here ("not logged in" / "logged out"), only 4xx validation errors throw.
  if (res.status >= 400 && res.status !== 401) {
    throw new AuthError(res.status, data.errors ?? [{ message: `Ошибка сервера (${res.status})`, code: "unknown" }]);
  }
  return data;
}

/**
 * allauth answers login/signup with a bare 409 when the browser already has a session
 * (e.g. an old login, or switching accounts). End that session and try once more.
 */
async function withFreshSession(path: string, body: unknown): Promise<AuthResponse> {
  try {
    return await request("POST", path, body);
  } catch (error) {
    if (!(error instanceof AuthError && error.status === 409)) throw error;
    await request("DELETE", "/auth/session");
    return request("POST", path, body);
  }
}

export const auth = {
  login: (email: string, password: string) => withFreshSession("/auth/login", { email, password }),
  signup: (email: string, username: string, password: string) =>
    withFreshSession("/auth/signup", { email, username, password }),
  logout: () => request("DELETE", "/auth/session"),
  requestPasswordReset: (email: string) => request("POST", "/auth/password/request", { email }),
  resetPassword: (key: string, password: string) =>
    request("POST", "/auth/password/reset", { key, password }),
  verifyEmail: (key: string) => request("POST", "/auth/email/verify", { key }),
  config: () => request("GET", "/config"),
  session: () => request("GET", "/auth/session"),
  /** Finish a social sign-up that allauth could not complete on its own (no email, taken email) */
  providerSignup: (email: string, username: string) =>
    request("POST", "/auth/provider/signup", { email, username }),
};

/**
 * Start "Sign in with <provider>": a real form POST (a navigation, not fetch), so the browser
 * follows the redirects to the provider and back to /auth/callback.
 */
export async function redirectToProvider(provider: string, process: "login" | "connect" = "login") {
  const csrfToken = (await ensureCsrfToken()) ?? "";
  const form = document.createElement("form");
  form.method = "POST";
  form.action = `${BASE}/auth/provider/redirect`;
  const fields = {
    provider,
    process,
    callback_url: `${window.location.origin}/auth/callback`,
    csrfmiddlewaretoken: csrfToken,
  };
  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
}
