import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SetupForm } from "@/components/admin/SetupForm";
import { getOwner } from "@/lib/owner";

export const metadata: Metadata = { title: "Set up your sign-in", referrer: "no-referrer" };
export const dynamic = "force-dynamic";

export default async function SetupPage() {
  if (await getOwner()) redirect("/login");
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4 py-8">
      <h1 className="mb-2 text-3xl font-semibold">Set up your sign-in</h1>
      <p className="mb-6">Choose the email and password you will use for this dashboard. You do this once.</p>
      <SetupForm />
    </main>
  );
}
