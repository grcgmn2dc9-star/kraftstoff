import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { ChevronRight, Download, Dumbbell, LogOut, Target } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Button, buttonClasses } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/session";
import { signOut } from "../../(auth)/actions";
import {
  DeleteAccountButton,
  DisplayNameForm,
  EffortScalePicker,
  LocalePicker,
  ModePicker,
  ThemePicker,
  UnitPicker,
  WaterGoalPicker,
} from "./settings-controls";
import { pageTitle } from "@/lib/page-title";
import { getReminderSettings } from "@/lib/reminders";
import { ReminderSettings } from "./reminder-settings";

export const generateMetadata = pageTitle("settings");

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
  const [{ email, profile }, t, tAuth, reminders] = await Promise.all([
    getCurrentUser(),
    getTranslations("settings"),
    getTranslations("auth"),
    getReminderSettings(),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("title")} />

      <Section title={t("profile")}>
        <Row label={t("displayName")}>
          <DisplayNameForm current={profile?.display_name ?? ""} />
        </Row>
      </Section>

      <Section title={t("nutrition")}>
        <Link href="/einstellungen/ziele" className="-m-1 flex items-center gap-3 rounded-xl p-1">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <Target size={20} aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-medium">{t("goalsLink")}</span>
            <span className="block text-xs text-muted">{t("goalsLinkHint")}</span>
          </span>
          <ChevronRight size={18} className="text-muted" aria-hidden />
        </Link>
        <Row label={t("waterGoal")}>
          <WaterGoalPicker current={profile?.water_goal_ml ?? 2500} />
        </Row>
      </Section>

      <Section title={t("training")}>
        <Row label={t("effortScale")}>
          <EffortScalePicker current={profile?.effort_scale ?? "rir"} />
          <p className="text-xs text-muted">{t("effortScaleHint")}</p>
        </Row>
        <Link href="/training/uebungen" className="-m-1 flex items-center gap-3 rounded-xl p-1">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <Dumbbell size={20} aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-medium">{t("exercisesLink")}</span>
            <span className="block text-xs text-muted">{t("exercisesLinkHint")}</span>
          </span>
          <ChevronRight size={18} className="text-muted" aria-hidden />
        </Link>
      </Section>

      <Section title={t("reminders")}>
        <ReminderSettings initial={reminders} />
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

      <Section title={t("data")}>
        <div className="flex flex-col gap-2">
          {/* Route-Handler liefert eine Datei – bewusst kein <Link> (kein Client-Routing) */}
          <a href="/einstellungen/export" download className={buttonClasses("secondary", "w-full")}>
            <Download size={18} aria-hidden />
            {t("export")}
          </a>
          <p className="text-xs text-muted">{t("exportHint")}</p>
        </div>
        <div className="flex flex-col gap-2">
          <DeleteAccountButton />
          <p className="text-xs text-muted">{t("deleteHint")}</p>
        </div>
      </Section>
    </div>
  );
}
