import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AuthUser = { id: string; email: string };

/** Thrown by requireOwner(). `status` mirrors HTTP: 401 = not signed in, 403 = signed in, not the owner. */
export class AuthError extends Error {
  constructor(
    public readonly status: 401 | 403,
    message: string,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

const normalize = (email: string | null | undefined) => email?.trim().toLowerCase() ?? "";

/** True only for OWNER_EMAIL. Without OWNER_EMAIL nobody is the owner (fails closed). */
export function isOwnerEmail(email: string | null | undefined): boolean {
  const owner = normalize(process.env.OWNER_EMAIL);
  return owner !== "" && normalize(email) === owner;
}

/**
 * The signed-in user for display (header, hiding buttons), or null.
 * Reads the verified token from the cookie, so it is cheap. Do NOT use it to allow a change:
 * use requireOwner() for that.
 */
export async function getCurrentUser(): Promise<AuthUser | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const { sub, email } = (data?.claims ?? {}) as { sub?: string; email?: string };
  if (!sub || !email) return null;
  return { id: sub, email };
}

/** Whether the current visitor is the owner. For hiding edit and simulation controls. */
export async function isOwner(): Promise<boolean> {
  const user = await getCurrentUser();
  return user !== null && isOwnerEmail(user.email);
}

/**
 * Call first in every server action that changes data. Asks Supabase Auth about the session
 * (not just the cookie), so a signed-out or revoked session is refused.
 * Throws AuthError(401) when nobody is signed in and AuthError(403) when it is not the owner.
 */
export async function requireOwner(): Promise<AuthUser> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  const user = data.user;
  if (error || !user?.email) throw new AuthError(401, "Sign in required");
  if (!isOwnerEmail(user.email)) throw new AuthError(403, "This account cannot change data");
  return { id: user.id, email: user.email };
}
