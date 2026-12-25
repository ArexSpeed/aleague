import { getCurrentUser, isOwnerEmail } from "@/lib/auth/owner";
import { UserMenuDialog } from "./user-menu-dialog";

/**
 * Reads the session cookie, which is runtime data, so render it inside <Suspense>
 * (the app uses cacheComponents). Use <UserMenuFallback /> as the fallback.
 */
export async function UserMenu() {
  const user = await getCurrentUser();
  return <UserMenuDialog email={user?.email ?? null} isOwner={!!user && isOwnerEmail(user.email)} />;
}

export function UserMenuFallback() {
  return <div className="size-8 rounded-full border-2 border-line bg-shell-surface" aria-hidden />;
}