import { keyringClient, isConfigured } from '@/lib/keyring-auth'

if (!isConfigured()) {
  // eslint-disable-next-line no-console
  console.warn('[keyring] VITE_KEYRING_URL is not set — authentication will not work.')
}

// Authentication is now backed by Keyring (self-hosted Better Auth) instead of
// Supabase. This object exposes the same `.auth.*` surface the app already uses,
// so call sites are unchanged. (Demo/preview wrappers are bypassed for the trial.)
export const supabase = keyringClient
