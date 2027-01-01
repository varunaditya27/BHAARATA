"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { ArrowUpRight, Check, Eye, EyeOff, LoaderCircle, LogOut, UserRound, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

type Mode = "signin" | "signup" | "reset";

export function AuthModal({ initialUser, enabled }: { initialUser: User | null; enabled: boolean }) {
  const router = useRouter();
  const supabase = useMemo(() => enabled ? createClient() : null, [enabled]);
  const [user, setUser] = useState<User | null>(initialUser);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [redirectTo, setRedirectTo] = useState("/");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("auth") !== "required") return;

    const requestedPath = params.get("next");
    const safePath =
      requestedPath && requestedPath.startsWith("/") && !requestedPath.startsWith("//")
        ? requestedPath
        : "/";
    setRedirectTo(safePath);
    setOpen(true);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, [supabase]);

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setMessage(null);
      setPassword("");
    }
  }

  function switchMode(next: Mode) {
    setMode(next);
    setMessage(null);
    setPassword("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage(null);

    try {
      if (!supabase) throw new Error("Authentication is not configured yet.");
      const normalizedEmail = email.trim().toLowerCase();

      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        if (error) throw error;
        setOpen(false);
        router.replace(redirectTo);
        router.refresh();
        return;
      }

      if (mode === "signup") {
        if (password.length < 8) throw new Error("Choose a password with at least 8 characters.");
        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: {
            data: { full_name: name.trim() },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirectTo)}`,
          },
        });
        if (error) throw error;

        if (data.session) {
          setOpen(false);
          router.replace(redirectTo);
          router.refresh();
        } else {
          setMessage({ kind: "success", text: "Account created. Check your inbox for the confirmation link, then return here to log in." });
          setMode("signin");
          setPassword("");
        }
        return;
      }

      const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
        redirectTo: `${window.location.origin}/auth/callback?next=/auth/reset-password`,
      });
      if (error) throw error;
      setMessage({ kind: "success", text: "If an account exists for that address, a password-reset link is on its way." });
    } catch (error) {
      setMessage({
        kind: "error",
        text: error instanceof Error ? error.message : "Something went wrong. Please try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    if (!supabase) return;
    setBusy(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      setUser(null);
      router.refresh();
    } catch (error) {
      setMessage({
        kind: "error",
        text: error instanceof Error ? error.message : "Could not sign out. Please try again.",
      });
      setOpen(true);
    } finally {
      setBusy(false);
    }
  }

  if (!enabled || !supabase) return null;

  const displayName = user?.user_metadata?.full_name?.trim() || user?.user_metadata?.name?.trim() || user?.email?.split("@")[0] || "Account";

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      {user ? (
        <div className="flex items-center gap-2">
          <div
            className="flex h-9 items-center gap-2 border border-border bg-paper-raised px-2.5 text-ink"
            title={user.email ?? undefined}
            aria-label={`Signed in as ${displayName}`}
          >
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-territory-selected/50 font-display text-[10px] leading-none text-territory-selected">
              {displayName.charAt(0).toUpperCase()}
            </span>
            <span className="max-w-24 truncate font-mono text-[10px] text-ink sm:max-w-32">
              {displayName.split(" ")[0]}
            </span>
          </div>
          <button
            type="button"
            onClick={signOut}
            disabled={busy}
            aria-label="Sign out"
            title="Sign out"
            className="flex h-9 w-9 items-center justify-center border border-border text-ink-muted transition-colors hover:border-territory-selected hover:text-ink disabled:opacity-50"
          >
            {busy ? <LoaderCircle size={15} className="animate-spin" /> : <LogOut size={15} />}
          </button>
        </div>
      ) : (
        <Dialog.Trigger asChild>
          <button
            type="button"
            className="flex h-9 items-center gap-2 border border-ink/25 px-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ink transition-colors hover:border-territory-selected hover:bg-territory-selected/5"
          >
            <UserRound size={14} strokeWidth={1.7} />
            <span className="hidden sm:inline">Sign in</span>
          </button>
        </Dialog.Trigger>
      )}

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-ink/55 backdrop-blur-[3px] data-[state=open]:animate-[bh-overlay-in_180ms_ease-out]" />
        <Dialog.Content
          onOpenAutoFocus={(event) => event.preventDefault()}
          className="fixed left-1/2 top-1/2 z-[71] w-[calc(100%-2rem)] max-w-[440px] -translate-x-1/2 -translate-y-1/2 border border-border bg-paper p-6 text-ink shadow-2xl sm:p-8"
        >
          <div className="mb-7 flex items-start justify-between gap-4">
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-territory-selected">BHĀRATA · YOUR ATLAS</p>
              <Dialog.Title className="mt-2 font-display text-3xl leading-tight">
                {mode === "signin" ? "Welcome back." : mode === "signup" ? "Create an account." : "Reset your password."}
              </Dialog.Title>
              <Dialog.Description className="mt-2 max-w-[32ch] text-sm leading-relaxed text-ink-muted">
                {mode === "signin"
                  ? "Sign in to continue your journey through the historical record."
                  : mode === "signup"
                    ? "A place for your explorations of the subcontinent's past."
                    : "We'll send you a secure link to choose a new password."}
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label="Close"
              className="flex h-9 w-9 shrink-0 items-center justify-center border border-border text-ink-muted transition-colors hover:border-ink hover:text-ink"
            >
              <X size={16} />
            </Dialog.Close>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" && (
              <label className="block">
                <span className="mb-2 block font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted">Your name</span>
                <input
                  type="text"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={80}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="How should we address you?"
                  className="h-12 w-full border border-border bg-paper-raised px-3 font-sans text-sm text-ink outline-none transition-colors placeholder:text-ink-soft focus:border-territory-selected"
                />
              </label>
            )}
            <label className="block">
              <span className="mb-2 block font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted">Email address</span>
              <input
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="h-12 w-full border border-border bg-paper-raised px-3 font-sans text-sm text-ink outline-none transition-colors placeholder:text-ink-soft focus:border-territory-selected"
              />
            </label>

            {mode !== "reset" && (
              <label className="block">
                <span className="mb-2 block font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted">Password</span>
                <span className="relative block">
                  <input
                    type={showPassword ? "text" : "password"}
                    autoComplete={mode === "signin" ? "current-password" : "new-password"}
                    required
                    minLength={8}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="At least 8 characters"
                    className="h-12 w-full border border-border bg-paper-raised px-3 pr-12 font-sans text-sm text-ink outline-none transition-colors placeholder:text-ink-soft focus:border-territory-selected"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-ink-muted hover:text-ink"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </span>
              </label>
            )}

            {message && (
              <p role="status" aria-live="polite" className={`border px-3 py-2 text-xs leading-relaxed ${message.kind === "error" ? "border-red-800/30 bg-red-950/5 text-red-800" : "border-territory-selected/30 bg-territory-selected/5 text-ink"}`}>
                {message.kind === "success" && <Check size={13} className="mr-1 inline" />}
                {message.text}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="group flex h-12 w-full items-center justify-between bg-ink px-4 font-mono text-[10px] uppercase tracking-[0.14em] text-paper transition-colors hover:bg-territory-selected disabled:cursor-wait disabled:opacity-60"
            >
              <span>{busy ? "Please wait…" : mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}</span>
              {busy ? <LoaderCircle size={15} className="animate-spin" /> : <ArrowUpRight size={15} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />}
            </button>
          </form>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-border pt-4 font-mono text-[10px] uppercase tracking-[0.08em]">
            {mode === "signin" ? (
              <>
                <button type="button" onClick={() => switchMode("reset")} className="text-ink-muted underline decoration-border underline-offset-4 hover:text-ink">Forgot password?</button>
                <button type="button" onClick={() => switchMode("signup")} className="text-territory-selected hover:underline">Create an account ↗</button>
              </>
            ) : (
              <button type="button" onClick={() => switchMode("signin")} className="text-ink-muted underline decoration-border underline-offset-4 hover:text-ink">← Back to sign in</button>
            )}
          </div>
          <p className="mt-5 text-[10px] leading-relaxed text-ink-soft">
            Your account is managed securely by Supabase. Your password is never stored by BHĀRATA.
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
