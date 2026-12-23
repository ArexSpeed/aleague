/**
 * Public Supabase settings used by auth. These are different from SUPABASE_URL /
 * SUPABASE_SERVICE_ROLE_KEY, which stay server-only and are used for data.
 * The names must be written literally: Next.js inlines NEXT_PUBLIC_* at build time.
 */
export function getSupabaseAuthEnv(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return { url, key };
}
