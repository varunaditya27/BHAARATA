"use client";

import { ArrowUpRight, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < 8) return setError("Choose a password with at least 8 characters.");
    if (password !== confirm) return setError("The passwords do not match.");
    setBusy(true);
    setError("");
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      await supabase.auth.signOut();
      router.replace("/?password_updated=1");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not update your password. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-[65vh] max-w-[520px] items-center px-5 py-16">
      <section className="w-full border border-border bg-paper p-7 sm:p-9">
        <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-territory-selected">BHĀRATA · ACCOUNT ACCESS</p>
        <h1 className="mt-3 font-display text-4xl text-ink">Choose a new password.</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-muted">Set a new password for your BHĀRATA account.</p>
        <form onSubmit={submit} className="mt-7 space-y-4">
          <label className="block text-xs text-ink-muted">
            New password
            <input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} className="mt-2 h-12 w-full border border-border bg-paper-raised px-3 text-sm text-ink outline-none focus:border-territory-selected" />
          </label>
          <label className="block text-xs text-ink-muted">
            Confirm password
            <input required minLength={8} type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} className="mt-2 h-12 w-full border border-border bg-paper-raised px-3 text-sm text-ink outline-none focus:border-territory-selected" />
          </label>
          {error && <p role="alert" className="border border-red-800/30 bg-red-950/5 px-3 py-2 text-xs text-red-800">{error}</p>}
          <button disabled={busy} className="flex h-12 w-full items-center justify-between bg-ink px-4 font-mono text-[10px] uppercase tracking-[0.14em] text-paper transition-colors hover:bg-territory-selected disabled:opacity-60">
            Update password {busy ? <LoaderCircle size={15} className="animate-spin" /> : <ArrowUpRight size={15} />}
          </button>
        </form>
        <Link href="/" className="mt-5 inline-block font-mono text-[10px] uppercase tracking-wider text-ink-muted underline underline-offset-4">Return to the atlas</Link>
      </section>
    </main>
  );
}
