"use client";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { setupOwner } from "@/lib/setupAction";

export function SetupForm() {
  const [email, setEmail] = useState("");
  // The private part follows the # in the address, which browsers never send to a server by themselves.
  const [error, action, busy] = useActionState(async (prev: string | null, form: FormData) => {
    form.set("token", location.hash.slice(1));
    return setupOwner(prev, form);
  }, null);
  return (
    <form action={action} className="space-y-4">
      <div><label htmlFor="email" className="mb-1 block">Email</label><input id="email" name="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className="field" /></div>
      <div><label htmlFor="password" className="mb-1 block">Password</label><input id="password" name="password" type="password" autoComplete="new-password" minLength={12} required aria-describedby="rule" className="field" /><p id="rule" className="mt-1 text-sm">At least 12 characters. Use one you have not used anywhere else.</p></div>
      <div><label htmlFor="again" className="mb-1 block">Type the password again</label><input id="again" name="again" type="password" autoComplete="new-password" minLength={12} required className="field" /></div>
      <p role="alert" className="text-danger">{error}</p>
      <Button type="submit" variant="solid" disabled={busy} className="w-full">{busy ? "Saving" : "Save and sign in"}</Button>
    </form>
  );
}
