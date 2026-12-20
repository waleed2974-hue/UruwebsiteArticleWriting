import type { Metadata } from "next";
import { ApiKeys } from "@/components/admin/ApiKeys";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { apiStatus } from "@/lib/apiKeys";
import { redisClient } from "@/lib/redis";
import { requireAdminPage } from "@/lib/requireAdmin";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  await requireAdminPage();
  return (
    <>
      <h1 className="text-3xl font-semibold">Settings</h1>
      <ApiKeys
        status={await apiStatus()}
        fixed={[
          { name: "Cloudflare Turnstile", use: "The robot check. Optional for sign-in; visitors cannot comment without it.", on: Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && process.env.TURNSTILE_SECRET_KEY) },
          { name: "Upstash Redis", use: "Counts views and limits abuse. Without it, counts reset when the server restarts.", on: Boolean(redisClient()) },
          { name: "Cron secret", use: "Lets Vercel publish scheduled articles.", on: Boolean(process.env.CRON_SECRET) },
        ]}
      />
      <SettingsForm initial={await getSettings()} adsEnabled={process.env.NEXT_PUBLIC_ADS_ENABLED === "true"} envClient={process.env.NEXT_PUBLIC_ADSENSE_CLIENT ?? ""} />
    </>
  );
}
