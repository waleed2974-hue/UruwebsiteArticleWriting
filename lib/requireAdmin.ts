import "server-only";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { getOwner } from "./owner";

export class Unauthorized extends Error {
  status = 401;
  constructor() {
    super("401 Unauthorized");
  }
}

async function valid() {
  const email = (await auth())?.user?.email?.toLowerCase();
  return Boolean(email) && email === (await getOwner())?.email;
}

/** First line of every admin Server Action and Route Handler. */
export async function requireAdmin() {
  if (!(await valid())) throw new Unauthorized();
}

/** The same check for pages, which send the visitor to sign in instead of failing. */
export async function requireAdminPage() {
  if (!(await valid())) redirect("/login");
}
