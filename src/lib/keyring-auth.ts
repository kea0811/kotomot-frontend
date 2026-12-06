/**
 * Keyring-backed auth client that mimics the subset of the Supabase auth API
 * this app uses, so existing call sites keep working unchanged. Sessions are
 * bearer tokens (Keyring runs the Better Auth `bearer` plugin); the token is
 * sent to Keyring via Authorization and to the koto API the same way Supabase's
 * access_token was. Cross-origin, so no cookies are involved.
 */

const KEYRING_URL = (import.meta.env.VITE_KEYRING_URL || '').replace(/\/+$/, '');
const PROJECT = import.meta.env.VITE_KEYRING_PROJECT || 'kotomot';
const TOKEN_KEY = 'kotomot_keyring_token';
const USER_KEY = 'kotomot_keyring_user';

export function isConfigured(): boolean {
  return Boolean(KEYRING_URL);
}

/**
 * A one-time message for the login page, e.g. why the API refused a sign-in.
 * Kept in sessionStorage (not the URL) so it can't be spoofed via a link.
 * Who may sign in is decided by the API (ALLOWED_EMAIL_DOMAINS), not here.
 */
const NOTICE_KEY = 'kotomot_auth_notice';
/** Marks a sign-in started from THIS tab, so /auth/callback can refuse unsolicited tokens. */
const OAUTH_PENDING_KEY = 'kotomot_oauth_pending';
const OAUTH_PENDING_MAX_AGE_MS = 15 * 60 * 1000;
const DEMO_MARKER_KEY = 'kotomot_demo';
export function setAuthNotice(message: string) {
  try {
    sessionStorage.setItem(NOTICE_KEY, message);
  } catch {
    /* storage blocked */
  }
}
export function peekAuthNotice(): string | null {
  try {
    return sessionStorage.getItem(NOTICE_KEY);
  } catch {
    return null;
  }
}
export function clearAuthNotice() {
  try {
    sessionStorage.removeItem(NOTICE_KEY);
  } catch {
    /* storage blocked */
  }
}

export interface SupaUser {
  id: string;
  email: string;
  user_metadata: { name?: string; full_name?: string; avatar_url?: string };
  app_metadata: Record<string, unknown>;
  aud: string;
  role: string;
  created_at: string;
}
export interface SupaSession {
  access_token: string;
  token_type: 'bearer';
  user: SupaUser;
}

type AuthError = { message: string } | null;
type Listener = (event: string, session: SupaSession | null) => void;
const listeners = new Set<Listener>();
function emit(event: string, session: SupaSession | null) {
  listeners.forEach((l) => {
    try {
      l(event, session);
    } catch {
      /* listener threw — ignore */
    }
  });
}

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}
function cachedUser(): SupaUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as SupaUser) : null;
  } catch {
    return null;
  }
}
function persist(token: string, user: SupaUser) {
  try {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    /* storage blocked */
  }
}
function clearStored() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch {
    /* storage blocked */
  }
}

function mapUser(u: Record<string, unknown>): SupaUser {
  const name = (u.name as string) || undefined;
  return {
    id: String(u.id ?? ''),
    email: String(u.email ?? ''),
    user_metadata: { name, full_name: name, avatar_url: (u.image as string) || undefined },
    app_metadata: {},
    aud: 'authenticated',
    role: 'authenticated',
    created_at: (u.createdAt as string) || new Date().toISOString(),
  };
}

function headers(): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json', 'x-keyring-project': PROJECT };
  const t = getToken();
  if (t) h.Authorization = `Bearer ${t}`;
  return h;
}

function sessionFromCache(): SupaSession | null {
  const t = getToken();
  const u = cachedUser();
  if (!t || !u) return null;
  return { access_token: t, token_type: 'bearer', user: u };
}

/** Live check against Keyring; refreshes the cached user, returns null if invalid. */
async function fetchSession(): Promise<SupaSession | null> {
  const t = getToken();
  if (!t || !KEYRING_URL) return null;
  try {
    const res = await fetch(`${KEYRING_URL}/api/auth/get-session`, { headers: headers() });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.user) return null;
    const user = mapUser(data.user);
    persist(t, user);
    return { access_token: t, token_type: 'bearer', user };
  } catch {
    return null;
  }
}

/** Revoke the session at Keyring (best effort) and forget it locally. */
async function revokeAndClear() {
  try {
    if (KEYRING_URL && getToken()) {
      await fetch(`${KEYRING_URL}/api/auth/sign-out`, { method: 'POST', headers: headers() });
    }
  } catch {
    /* best effort */
  }
  clearStored();
}

const auth = {
  /**
   * Start an OAuth (social) sign-in — mirrors Supabase's signInWithOAuth.
   * OAuth is a redirect flow, so we do a top-level navigation to Keyring's
   * first-party `oauth-start` (which sets the OAuth state cookie on the Keyring
   * domain, then bounces to the provider). Keyring returns the browser to
   * `redirectTo` with the bearer token in the URL fragment, which the callback
   * page applies via `completeOAuthRedirect()`.
   */
  async signInWithOAuth({
    provider,
    options,
  }: {
    provider: string;
    options?: { redirectTo?: string };
  }) {
    if (!KEYRING_URL) {
      return { data: { provider, url: null }, error: { message: 'Auth is not configured (VITE_KEYRING_URL missing).' } as AuthError };
    }
    const redirectTo = options?.redirectTo || `${window.location.origin}/auth/callback`;
    try {
      sessionStorage.setItem(OAUTH_PENDING_KEY, String(Date.now()));
    } catch {
      /* storage blocked: the callback will refuse, which fails safe */
    }
    const target =
      `${KEYRING_URL}/api/keyring/oauth-start` +
      `?provider=${encodeURIComponent(provider)}` +
      `&project=${encodeURIComponent(PROJECT)}` +
      `&next=${encodeURIComponent(redirectTo)}`;
    window.location.href = target;
    return { data: { provider, url: target }, error: null };
  },

  async signOut() {
    await revokeAndClear();
    emit('SIGNED_OUT', null);
    return { error: null };
  },

  async getSession() {
    return { data: { session: sessionFromCache() }, error: null };
  },

  async getUser() {
    const user = cachedUser();
    return { data: { user }, error: user ? null : { message: 'Not authenticated' } };
  },

  onAuthStateChange(cb: Listener) {
    listeners.add(cb);
    // Fire current (cached) state immediately, then self-heal in the background:
    // if the token is no longer valid, clear it and notify.
    const initial = sessionFromCache();
    setTimeout(() => cb(initial ? 'SIGNED_IN' : 'SIGNED_OUT', initial), 0);
    if (initial) {
      fetchSession().then((valid) => {
        if (!valid && getToken()) {
          clearStored();
          emit('SIGNED_OUT', null);
        }
      });
    }
    return { data: { subscription: { unsubscribe: () => listeners.delete(cb) } } };
  },

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async updateUser(_payload: { data?: Record<string, unknown> }) {
    // Identity (name/email/avatar) comes from the Google account, so there's
    // nothing to write back — just refresh the cached user.
    try {
      const session = await fetchSession();
      return { data: { user: session?.user ?? null }, error: null };
    } catch (e) {
      return { data: { user: null }, error: { message: e instanceof Error ? e.message : 'Update failed' } };
    }
  },
};

/**
 * Finish an OAuth sign-in. Call this on the `/auth/callback` page: it reads the
 * `#kr_token` / `#kr_error` fragment Keyring's bridge appended, stores the token,
 * loads the user, emits SIGNED_IN, and strips the fragment from the URL.
 * Returns an error object on failure, or null on success.
 */
let oauthCompletion: Promise<AuthError> | null = null;

export function completeOAuthRedirect(): Promise<AuthError> {
  // Memoize: this is a ONE-SHOT read that strips the fragment. React StrictMode
  // (dev) double-invokes effects, so a second call would read the now-empty hash
  // and wrongly report "no token". Returning the same promise makes both callers
  // see the real result.
  if (!oauthCompletion) oauthCompletion = runOAuthCompletion();
  return oauthCompletion;
}

async function runOAuthCompletion(): Promise<AuthError> {
  if (typeof window === 'undefined') return { message: 'No browser context' };
  const raw = window.location.hash.replace(/^#/, '');
  const params = new URLSearchParams(raw);
  const err = params.get('kr_error');
  const token = params.get('kr_token');
  // Always strip the fragment so the token never lingers in the address bar/history.
  try {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  } catch {
    /* ignore */
  }
  // Only accept a callback for a sign-in this tab actually started (defeats
  // login-CSRF links that plant someone else's session). One-time use.
  let startedAt = 0;
  try {
    startedAt = Number(sessionStorage.getItem(OAUTH_PENDING_KEY) || 0);
    sessionStorage.removeItem(OAUTH_PENDING_KEY);
  } catch {
    /* storage blocked */
  }
  if (!startedAt || Date.now() - startedAt > OAUTH_PENDING_MAX_AGE_MS) {
    return { message: 'This sign-in link was not started from this browser. Please sign in again.' };
  }
  // Never echo provider error text from the URL: show a fixed message.
  if (err) return { message: 'Google sign-in failed. Please try again.' };
  if (!token) return { message: 'No sign-in token was returned.' };
  try {
    localStorage.setItem(TOKEN_KEY, token);
    // A real session supersedes any stale demo marker.
    localStorage.removeItem(DEMO_MARKER_KEY);
  } catch {
    /* storage blocked */
  }
  const session = await fetchSession();
  if (!session) {
    clearStored();
    return { message: 'The sign-in token was rejected. Please try again.' };
  }
  emit('SIGNED_IN', session);
  return null;
}

/** A Supabase-shaped client backed by Keyring. */
export const keyringClient = { auth };
