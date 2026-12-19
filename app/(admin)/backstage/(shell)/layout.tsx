import type { ReactNode } from "react";
import { Shell } from "@/components/admin/Shell";
import { pendingCount } from "@/lib/queries";
import { requireAdminPage } from "@/lib/requireAdmin";

export default async function ShellLayout({ children }: { children: ReactNode }) {
  await requireAdminPage();
  return <Shell pending={await pendingCount()}>{children}</Shell>;
}
