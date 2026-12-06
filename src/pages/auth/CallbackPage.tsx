import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { completeOAuthRedirect, setAuthNotice } from '@/lib/keyring-auth';
import { authenticatedFetch } from '@/lib/utils/api-client';

/**
 * OAuth landing page. Keyring redirects here with the bearer token in the URL
 * fragment; completeOAuthRedirect() stores it and loads the user. We then ask
 * the API whether this account may use this deployment (GET /auth/me) before
 * entering the app. If not, authenticatedFetch signs out and sends the browser
 * to /login with the API's reason.
 */
export default function CallbackPage() {
  const navigate = useNavigate();

  useEffect(() => {
    let mounted = true;
    (async () => {
      const err = await completeOAuthRedirect();
      if (!mounted) return;
      if (err) {
        setAuthNotice(err.message);
        navigate('/login', { replace: true });
        return;
      }
      const res = await authenticatedFetch('/api/auth/me').catch(() => null);
      if (!mounted) return;
      // 401/403: authenticatedFetch is already redirecting to /login.
      if (res && (res.status === 401 || res.status === 403)) return;
      navigate('/projects', { replace: true });
    })();
    return () => {
      mounted = false;
    };
  }, [navigate]);

  return (
    <div className="flex h-screen w-screen flex-col items-center justify-center gap-3 bg-background px-6 text-center">
      <Loader2 className="h-6 w-6 animate-spin text-brand" />
      <p className="text-sm text-muted-foreground">Completing sign-in…</p>
    </div>
  );
}
