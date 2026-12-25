import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getSupabaseAuthEnv } from "./env";

/**
 * Keeps the Supabase session fresh: refreshes the token when it is about to expire and writes
 * the new cookies to both the request (for the page) and the response (for the browser).
 * It never blocks a request. Who may do what is decided in lib/auth/owner.ts.
 */
export async function updateSession(request: NextRequest) {
  const env = getSupabaseAuthEnv();
  let response = NextResponse.next({ request });
  // No auth settings (e.g. a fresh clone): behave like the old no-op middleware.
  if (!env) return response;

  const supabase = createServerClient(env.url, env.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });

  // Do not put code between createServerClient and this call: it triggers the refresh.
  await supabase.auth.getClaims();

  return response;
}
