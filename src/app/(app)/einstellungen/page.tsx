import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LogOut } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/session";
import { signOut } from "../../(auth)/actions";
import {
  DisplayNameForm,
  LocalePicker,
  ModePicker,
  ThemePicker,
  UnitPicker,
} from "./settings-controls";

export const metadata: Metadata = { title: "Einstellungen" };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted">{title}</h2>
      <Card className="flex flex-col gap-5">{children}</Card>
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium">{label}</p>
      {children}
    </div>
  );
}

export default async function SettingsPage() {
  const [{ email, profile }, t, tAuth] = await Promise.all([
    getCurrentUser(),
    getTranslations("settings"),
    getTranslations("auth"),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("title")} />

      <Section title={t("profile")}>
        <Row label={t("displayName")}>
          <DisplayNameForm current={profile?.display_name ?? ""} />
        </Row>
      </Section>

      <Section title={t("appearance")}>
        <Row label={t("theme")}>
          <ThemePicker current={profile?.theme ?? "kraftstoff"} />
        </Row>
        <Row label={t("mode")}>
          <ModePicker current={profile?.color_mode ?? "system"} />
        </Row>
      </Section>

      <Section title={t("general")}>
        <Row label={t("language")}>
          <LocalePicker current={profile?.locale ?? "de"} />
        </Row>
        <Row label={t("weightUnit")}>
          <UnitPicker current={profile?.weight_unit ?? "kg"} />
        </Row>
      </Section>

      <Section title={t("account")}>
        <p className="text-sm text-muted">{t("signedInAs", { email })}</p>
        <form action={signOut}>
          <Button type="submit" variant="danger" className="w-full">
            <LogOut size={18} aria-hidden />
            {tAuth("logout")}
          </Button>
        </form>
      </Section>
    </div>
  );
}
