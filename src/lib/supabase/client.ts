import { keyringClient, isConfigured } from '@/lib/keyring-auth'

// Returns the Keyring-backed auth client. Throws when unconfigured so the login
// page can show its "setup required" state (same contract as the old Supabase client).
export function createClient() {
  if (!isConfigured()) {
    throw new Error('Keyring auth is not configured (VITE_KEYRING_URL missing).')
  }
  return keyringClient
}
