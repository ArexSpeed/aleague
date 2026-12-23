import { createBrowserClient } from "@supabase/ssr";

import { getSupabaseAuthEnv } from "./env";

/** Supabase client for Client Components (the sign-in form, Google button). */
export function createSupabaseBrowserClient() {
  const env = getSupabaseAuthEnv();
  if (!env)
    throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  return createBrowserClient(env.url, env.key);
}
