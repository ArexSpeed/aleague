"use client";

import { LogIn, LogOut, User } from "lucide-react";
import { useActionState, useState, useTransition } from "react";

import { signInAction, signOutAction, type SignInState } from "@/lib/auth/actions";
import { ThemeSwitch } from "@/components/layout/theme-switch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const INITIAL: SignInState = { ok: false, error: null, email: "" };

/**
 * Avatar button in the top bar + the profile dialog.
 * Guest: sign-in form. Owner: email, sign out. Both: theme switch.
 */
export function UserMenuDialog({ email, isOwner }: { email: string | null; isOwner: boolean }) {
  const [open, setOpen] = useState(false);

  const [state, formAction, signingIn] = useActionState(
    async (prev: SignInState, formData: FormData) => {
      const next = await signInAction(prev, formData);
      if (next.ok) setOpen(false);
      return next;
    },
    INITIAL,
  );
  const [signingOut, startSignOut] = useTransition();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <button
            type="button"
            title="Profile and settings"
            aria-label="Profile and settings"
            className={cn(
              "flex size-8 items-center justify-center rounded-full border-2 bg-shell-surface text-fg-muted transition-colors hover:border-fg",
              isOwner ? "border-positive" : "border-line",
            )}
          />
        }
      >
        <User className="size-4" aria-hidden />
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          {isOwner ? (
            <>
              <div className="flex items-center gap-2 pr-8">
                <DialogTitle>Account</DialogTitle>
                <Badge>Owner</Badge>
              </div>
              <DialogDescription className="break-all">{email}</DialogDescription>
            </>
          ) : (
            <>
              <DialogTitle>Sign in</DialogTitle>
              <DialogDescription>
                Anyone can browse. Simulating matches and editing data needs the owner account.
              </DialogDescription>
            </>
          )}
        </DialogHeader>

        {!isOwner && (
          <form action={formAction} className="grid gap-3">
            <label className="grid gap-1 text-xs font-medium">
              Email
              <Input
                name="email"
                type="email"
                autoComplete="email"
                required
                defaultValue={state.email}
              />
            </label>
            <label className="grid gap-1 text-xs font-medium">
              Password
              <Input name="password" type="password" autoComplete="current-password" required />
            </label>
            {state.error && (
              <p role="alert" className="text-destructive text-xs">
                {state.error}
              </p>
            )}
            <Button type="submit" disabled={signingIn}>
              <LogIn data-icon="inline-start" aria-hidden />
              {signingIn ? "Signing in…" : "Sign in"}
            </Button>
          </form>
        )}

        <div className="grid gap-1.5">
          <span className="text-muted-foreground text-xs font-medium">Theme</span>
          <ThemeSwitch />
        </div>

        {isOwner && (
          <Button
            type="button"
            variant="destructive"
            disabled={signingOut}
            onClick={() =>
              startSignOut(async () => {
                await signOutAction();
                setOpen(false);
              })
            }
          >
            <LogOut data-icon="inline-start" aria-hidden />
            Sign out
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}