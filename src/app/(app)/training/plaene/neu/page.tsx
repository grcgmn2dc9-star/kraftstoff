import { getTranslations } from "next-intl/server";
import { BackLink } from "@/components/back-link";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { SCHEDULE_MODES } from "@/lib/training/constants";
import { createPlan } from "../../actions";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("newPlan");

export default async function NewPlanPage() {
  const [t, tp] = await Promise.all([getTranslations("training"), getTranslations("training.plan")]);
  return (
    <div className="flex flex-col gap-4">
      <BackLink href="/training" />
      <h1 className="text-2xl font-bold tracking-tight">{tp("newTitle")}</h1>
      <Card>
        <form action={createPlan} className="flex flex-col gap-5">
          <Field label={tp("name")} htmlFor="plan-name">
            <Input id="plan-name" name="name" required maxLength={60} placeholder={tp("namePlaceholder")} autoComplete="off" />
          </Field>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-sm font-medium">{tp("mode")}</legend>
            {SCHEDULE_MODES.map((m, i) => (
              <label key={m} className="flex cursor-pointer gap-3 rounded-xl border border-border p-3 has-[:checked]:border-primary has-[:checked]:bg-primary-soft">
                <input type="radio" name="schedule_mode" value={m} defaultChecked={i === 0} className="mt-1 accent-[var(--color-primary)]" />
                <span>
                  <span className="block font-medium">{t(`modes.${m}`)}</span>
                  <span className="block text-sm text-muted">{t(`modeHints.${m}`)}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <Button type="submit">{tp("create")}</Button>
        </form>
      </Card>
    </div>
  );
}
