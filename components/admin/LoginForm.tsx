"use client";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Turnstile } from "@/components/ui/turnstile";
import { login } from "@/lib/admin/actions";

export function LoginForm() {
  const [token, setToken] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [error, action, busy] = useActionState(async (prev: string | null, form: FormData) => {
    const r = await login(prev, form);
    setToken("");
    setAttempt((a) => a + 1);
    return r;
  }, null);
  return (
    <form action={action} className="space-y-4">
      <div><label htmlFor="email" className="mb-1 block">Email</label><input id="email" name="email" type="email" autoComplete="username" required className="field" /></div>
      <div><label htmlFor="password" className="mb-1 block">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required className="field" /></div>
      <input type="hidden" name="turnstile" value={token} />
      <Turnstile lang="en" resetKey={attempt} onToken={setToken} />
      <p role="alert" className="text-danger">{error}</p>
      <Button type="submit" variant="solid" disabled={busy} className="w-full">{busy ? "Signing in" : "Sign in"}</Button>
    </form>
  );
}
