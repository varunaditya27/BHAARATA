"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { ArrowUpRight, Check, Eye, EyeOff, LoaderCircle, LogOut, UserRound, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

type Mode = "signin" | "signup" | "reset";

export function AuthModal({ initialUser, enabled }: { initialUser: User | null; enabled: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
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
    if (searchParams.get("auth") !== "required") return;

    const requestedPath = searchParams.get("next");
    const safePath =
      requestedPath && requestedPath.startsWith("/") && !requestedPath.startsWith("//")
        ? requestedPath
        : "/";
    setRedirectTo(safePath);
    setMode("signin");
    setMessage(null);
    setOpen(true);
  }, [searchParams]);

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
  const passwordScore = [password.length >= 8, /[A-Z]/.test(password) && /[a-z]/.test(password), /\\d/.test(password), /[^A-Za-z0-9]/.test(password)].filter(Boolean).length;
  const passwordStrength = passwordScore <= 1 ? "Getting started" : passwordScore === 2 ? "Fair" : passwordScore === 3 ? "Good" : "Strong";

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
            <span className="max-w-24 truncate font-sans text-xs font-medium text-ink sm:max-w-32">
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
            className="flex h-9 items-center gap-2 border border-ink/25 px-3 font-sans text-xs font-semibold text-ink transition-colors hover:border-territory-selected hover:bg-territory-selected/5"
          >
            <UserRound size={14} strokeWidth={1.7} />
            <span className="hidden sm:inline">Sign in</span>
          </button>
        </Dialog.Trigger>
      )}

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-ink/70 backdrop-blur-md data-[state=open]:animate-[bh-overlay-in_220ms_ease-out]" />
        <Dialog.Content
          onOpenAutoFocus={(event) => event.preventDefault()}
          className="fixed left-1/2 top-1/2 z-[71] max-h-[calc(100dvh-2rem)] w-[calc(100%-1.5rem)] max-w-[760px] -translate-x-1/2 -translate-y-1/2 overflow-y-auto border border-ink/20 bg-paper text-ink shadow-[0_28px_90px_rgba(0,0,0,0.38)] focus:outline-none sm:w-[calc(100%-3rem)]"
        >
          <div className="grid min-h-[500px] md:grid-cols-[0.88fr_1.12fr]">
            <aside className="relative isolate flex min-h-[150px] flex-col justify-between overflow-hidden bg-ink p-6 text-paper sm:p-8 md:min-h-full">
              <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 opacity-[0.16]">
                <svg viewBox="0 0 360 520" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
                  <defs>
                    <pattern id="bh-auth-grid" width="28" height="28" patternUnits="userSpaceOnUse">
                      <path d="M 28 0 L 0 0 0 28" fill="none" stroke="currentColor" strokeWidth="0.7" />
                    </pattern>
                  </defs>
                  <rect width="360" height="520" fill="url(#bh-auth-grid)" />
                  <path d="M-30 390 C65 330 92 430 166 350 S260 260 390 300" fill="none" stroke="#86d3ec" strokeWidth="1.2" />
                  <path d="M-20 410 C75 350 102 450 176 370 S270 280 400 320" fill="none" stroke="#86d3ec" strokeWidth="0.7" />
                  <circle cx="235" cy="175" r="82" fill="none" stroke="#86d3ec" strokeWidth="0.8" />
                  <circle cx="235" cy="175" r="58" fill="none" stroke="#86d3ec" strokeWidth="0.8" />
                  <path d="M235 70V280M130 175H340" stroke="#86d3ec" strokeWidth="0.7" />
                  <path d="M235 160L247 175L235 190L223 175Z" fill="#d42b12" stroke="#d42b12" />
                  <path d="M-30 390 C65 330 92 430 166 350 S260 260 390 300" fill="none" stroke="#86d3ec" strokeWidth="2" strokeDasharray="18 420" strokeLinecap="round">
                    <animate attributeName="stroke-dashoffset" values="438;0" dur="9s" repeatCount="indefinite" />
                  </path>
                  <circle cx="235" cy="175" r="7" fill="none" stroke="#d42b12" strokeWidth="1.2">
                    <animate attributeName="r" values="7;15;7" dur="3.8s" repeatCount="indefinite" />
                    <animate attributeName="opacity" values="0.75;0;0.75" dur="3.8s" repeatCount="indefinite" />
                  </circle>
                </svg>
              </div>
              <div className="flex items-center justify-between gap-3">
                <p className="font-sans text-[10px] font-semibold uppercase tracking-[0.16em] text-water">BHĀRATA / ACCOUNT</p>
                <span className="h-2 w-2 rotate-45 bg-territory" aria-hidden />
              </div>
              <div className="mt-7 md:mt-0">
                <p className="font-sans text-[10px] font-medium uppercase tracking-[0.14em] text-paper/65">An atlas of the subcontinent</p>
                <p className="mt-3 max-w-[13ch] font-display text-[2.45rem] leading-[0.98] tracking-[-0.035em] sm:text-[2.8rem]">
                  History,<br />held in place.
                </p>
                <p className="mt-4 max-w-[27ch] text-xs leading-[1.8] text-paper/65">
                  Follow kingdoms, people and events across a thousand years of a changing world.
                </p>
              </div>
              <div className="mt-7 flex items-end justify-between border-t border-paper/20 pt-3 md:mt-10">
                <span className="font-sans text-[10px] font-medium uppercase tracking-[0.12em] text-paper/65">600–1700 CE</span>
                <span className="font-sans text-[10px] tabular-nums text-paper/65">BH · 01 / 17</span>
              </div>
            </aside>

            <section className="relative p-5 sm:p-8 md:p-10">
              <div className="mb-8 flex items-start justify-between gap-4">
                <div>
                  <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.12em] text-territory-selected">
                    {mode === "signin" ? "Good to have you back" : mode === "signup" ? "Begin your record" : "Account recovery"}
                  </p>
                  <Dialog.Title className="mt-2 font-display text-[2rem] leading-[1.05] tracking-[-0.035em] sm:text-[2.35rem]">
                    {mode === "signin" ? "Sign in." : mode === "signup" ? "Join BHĀRATA." : "Find your way back."}
                  </Dialog.Title>
                  <Dialog.Description className="mt-2 max-w-[34ch] text-[13px] leading-relaxed text-ink-muted">
                    {mode === "signin"
                      ? "Your window into the historical atlas is waiting."
                      : mode === "signup"
                        ? "Create an account to continue exploring the historical record."
                        : "We'll send a secure link to the email address on your account."}
                  </Dialog.Description>
                </div>
                <Dialog.Close
                  aria-label="Close"
                  className="flex h-9 w-9 shrink-0 items-center justify-center border border-border bg-paper-raised text-ink-muted transition-colors hover:border-territory-selected hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-territory-selected"
                >
                  <X size={16} />
                </Dialog.Close>
              </div>

              <form onSubmit={handleSubmit} className="space-y-[18px]">
                {mode === "signup" && (
                  <label className="block">
                    <span className="mb-2 block font-sans text-xs font-semibold tracking-wide text-ink">Your name</span>
                    <input
                      type="text"
                      autoFocus
                      autoComplete="name"
                      required
                      minLength={2}
                      maxLength={80}
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder="How should we address you?"
                      className="h-[50px] w-full border border-border bg-paper-raised px-3.5 font-sans text-sm text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink-soft/80 focus:border-territory-selected focus:ring-2 focus:ring-territory-selected/10"
                    />
                  </label>
                )}
                <label className="block">
                  <span className="mb-2 block font-sans text-xs font-semibold tracking-wide text-ink">Email address</span>
                  <input
                    type="email"
                    autoFocus={mode !== "signup"}
                    autoComplete="email"
                    required
                    maxLength={254}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    className="h-[50px] w-full border border-border bg-paper-raised px-3.5 font-sans text-sm text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink-soft/80 focus:border-territory-selected focus:ring-2 focus:ring-territory-selected/10"
                  />
                </label>

                {mode !== "reset" && (
                  <label className="block">
                    <span className="mb-2 block font-sans text-xs font-semibold tracking-wide text-ink">Password</span>
                    <span className="relative block">
                      <input
                        type={showPassword ? "text" : "password"}
                        autoComplete={mode === "signin" ? "current-password" : "new-password"}
                        required
                        minLength={8}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        placeholder="At least 8 characters"
                        className="h-[50px] w-full border border-border bg-paper-raised px-3.5 pr-12 font-sans text-sm text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink-soft/80 focus:border-territory-selected focus:ring-2 focus:ring-territory-selected/10"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        onClick={() => setShowPassword((value) => !value)}
                        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-ink-muted transition-colors hover:text-territory-selected focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-territory-selected"
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </span>
                    {mode === "signup" && password.length > 0 && (
                      <div className="mt-2.5" aria-live="polite">
                        <div className="flex gap-1" aria-label={`Password strength: ${passwordStrength}`}>
                          {[0, 1, 2, 3].map((step) => (
                            <span key={step} className={`h-1 flex-1 transition-colors ${step < passwordScore ? passwordScore < 2 ? "bg-territory-selected" : passwordScore < 4 ? "bg-water-deep" : "bg-ink" : "bg-border"}`} />
                          ))}
                        </div>
                        <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-ink-muted">
                          <span>{passwordStrength}</span>
                          <span>Mix letters, numbers and symbols</span>
                        </div>
                      </div>
                    )}
                  </label>
                )}

                {message && (
                  <p role="status" aria-live="polite" className={`border px-3.5 py-3 text-xs leading-relaxed ${message.kind === "error" ? "border-red-800/30 bg-red-950/5 text-red-800" : "border-territory-selected/30 bg-territory-selected/5 text-ink"}`}>
                    {message.kind === "success" && <Check size={13} className="mr-1 inline" />}
                    {message.text}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="group flex h-[52px] w-full items-center justify-between bg-ink px-4 font-sans text-sm font-semibold tracking-wide text-paper transition-colors hover:bg-territory-selected focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-territory-selected disabled:cursor-wait disabled:opacity-60"
                >
                  <span>{busy ? "Please wait…" : mode === "signin" ? "Enter the atlas" : mode === "signup" ? "Create account" : "Send reset link"}</span>
                  {busy ? <LoaderCircle size={15} className="animate-spin" /> : <ArrowUpRight size={16} className="transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />}
                </button>
              </form>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-x-3 gap-y-3 border-t border-border pt-4 font-sans text-xs font-medium">
                {mode === "signin" ? (
                  <>
                    <button type="button" onClick={() => switchMode("reset")} className="text-ink-muted underline decoration-border underline-offset-4 transition-colors hover:text-ink">Forgot password?</button>
                    <button type="button" onClick={() => switchMode("signup")} className="text-territory-selected transition-colors hover:underline">Create an account ↗</button>
                  </>
                ) : (
                  <button type="button" onClick={() => switchMode("signin")} className="text-ink-muted underline decoration-border underline-offset-4 transition-colors hover:text-ink">← Back to sign in</button>
                )}
              </div>
              <p className="mt-5 text-xs leading-relaxed text-ink-muted">
                Your account keeps your place in the atlas. Authentication is securely managed by Supabase.
              </p>
            </section>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
