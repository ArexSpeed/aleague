"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { isOwnerEmail } from "@/lib/auth/owner";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type SignInState = { ok: boolean; error: string | null; email: string };

// The arguments come from the browser: check their shape first.
const credentialsSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

/** Server action behind the sign-in form in the profile dialog. */
export async function signInAction(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim();
  const parsed = credentialsSchema.safeParse({ email, password: formData.get("password") });
  if (!parsed.success) return { ok: false, error: "Enter a valid email and password", email };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.user) return { ok: false, error: "Wrong email or password", email };

  // Only the owner may stay signed in, whatever other accounts exist in the project.
  if (!isOwnerEmail(data.user.email)) {
    await supabase.auth.signOut({ scope: "local" });
    return { ok: false, error: "This account has no access", email };
  }

  revalidatePath("/", "layout");
  return { ok: true, error: null, email };
}

export async function signOutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  // "local": end this session only, not the sessions in other apps of the shared project.
  await supabase.auth.signOut({ scope: "local" });
  revalidatePath("/", "layout");
}
