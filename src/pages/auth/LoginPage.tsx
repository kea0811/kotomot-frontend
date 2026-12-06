import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { createClient } from '@/lib/supabase/client';
import { peekAuthNotice, clearAuthNotice } from '@/lib/keyring-auth';
import { pageVariants } from '@/lib/motion';
import { AlertCircle, Languages } from 'lucide-react';
import { AuthBrandPanel } from '@/components/auth/AuthBrandPanel';
import { GoogleButton } from '@/components/auth/GoogleButton';

export default function LoginPage() {
  // Why the last sign-in was refused, if it was (set by CallbackPage / api-client).
  const [error, setError] = useState<string | null>(peekAuthNotice);
  useEffect(() => clearAuthNotice(), []);
  const [authClient] = useState(() => {
    try {
      return createClient();
    } catch (err) {
      console.error('Auth configuration error:', err instanceof Error ? err.message : err);
      return null;
    }
  });
  const isConfigured = authClient !== null;

  return (
    <div className="flex min-h-screen w-full">
      {/* Brand panel (left) — always dark */}
      <AuthBrandPanel />

      {/* Sign-in panel (right) */}
      <motion.div
        variants={pageVariants}
        initial="initial"
        animate="animate"
        exit="exit"
        className="flex flex-1 items-center justify-center bg-background px-6 py-12 sm:px-14"
      >
        <div className="w-full max-w-[360px]">
          {!isConfigured ? (
            <div className="rounded-xl border border-warning/30 bg-warning/10 p-6">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
                <div>
                  <h3 className="font-semibold text-foreground">Setup required</h3>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Authentication is not configured (VITE_KEYRING_URL is missing).
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {/* Mobile logo (brand panel hidden on small screens) */}
              <div className="flex items-center gap-3 lg:hidden">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand">
                  <Languages className="h-5 w-5 text-brand-foreground" />
                </div>
                <span className="text-lg font-semibold tracking-tight text-foreground">Kotomot</span>
              </div>

              <div className="flex flex-col gap-2">
                <h2 className="text-2xl font-semibold tracking-tight text-foreground">
                  Welcome back
                </h2>
                <p className="text-sm text-muted-foreground">
                  Sign in with your Google account to continue.
                </p>
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-lg bg-destructive/10 p-3">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                  <p className="text-sm text-destructive">{error}</p>
                </div>
              )}

              <GoogleButton client={authClient} onError={(m) => setError(m || null)} />
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
