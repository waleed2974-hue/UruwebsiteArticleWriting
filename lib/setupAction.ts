"use server";
import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { signIn } from "./auth";
import { allowLogin } from "./loginLimit";
import { createOwner, getOwner, MIN_PASSWORD, setupLinkOk } from "./owner";
import { clientIp } from "./request";

const input = z.object({ email: z.email().max(200), password: z.string(), again: z.string(), token: z.string().max(200) });

/** Open to visitors by design, so it needs the private link, works once, and shares the sign-in limit. */
export async function setupOwner(_prev: string | null, form: FormData): Promise<string | null> {
  if (await getOwner()) redirect("/login");
  const parsed = input.safeParse({ email: String(form.get("email") ?? "").trim().toLowerCase(), password: form.get("password"), again: form.get("again"), token: form.get("token") });
  if (!parsed.success) return "Enter a valid email and fill in both password boxes.";
  const { email, password, again, token } = parsed.data;
  if (password !== again) return "The two passwords are different. Type them again.";
  if (password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters for the password.`;
  if (Buffer.byteLength(password) > 72) return "Use a shorter password.";
  if (!setupLinkOk(token)) {
    if (!(await allowLogin(clientIp(await headers())))) return "Too many attempts. Wait 15 minutes, then try again.";
    return "This page only works from the private setup link. Open the full link again.";
  }
  if (!(await createOwner(email, await bcrypt.hash(password, 12)))) redirect("/login");
  try {
    await signIn("credentials", { email, password, turnstile: "", redirect: false });
  } catch (e) {
    if (!(e instanceof AuthError)) throw e;
    redirect("/login"); // For example when the robot check is on.
  }
  redirect("/");
}
