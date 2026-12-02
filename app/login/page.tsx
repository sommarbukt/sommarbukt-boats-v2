"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getErrorMessage } from "@/lib/utils";
import Button from "@/components/ui/button";
import { List, Row } from "@/components/ui/list";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw new Error("Anmeldung fehlgeschlagen. Bitte E-Mail und Passwort prüfen.");
      router.push("/");
      router.refresh();
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={signIn} className="mx-auto flex h-full w-full max-w-md flex-col justify-center gap-6 px-8">
      <div className="mb-4 flex flex-col items-center gap-4 text-center">
        <img src="/brand/logo-icon.svg" alt="" className="h-20 w-20" />
        <div>
          <h1 className="text-[34px] font-extrabold tracking-[-0.03em]">Sommarbukt Boote</h1>
          <p className="mt-1 text-[17px] text-ink-2">Team-Login</p>
        </div>
      </div>
      <List>
        <Row label="E-Mail" htmlFor="l-mail">
          <input id="l-mail" className="row-input" type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} />
        </Row>
        <Row label="Passwort" htmlFor="l-pass">
          <input id="l-pass" className="row-input" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />
        </Row>
      </List>
      {error && <p className="text-center text-[16px] text-danger" role="alert">{error}</p>}
      <Button type="submit" size="lg" disabled={busy || !email || !password}>{busy ? "Anmelden…" : "Anmelden"}</Button>
    </form>
  );
}
