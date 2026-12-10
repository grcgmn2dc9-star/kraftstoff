"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Trash2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { EQUIPMENT, EXERCISE_TYPES, MUSCLES } from "@/lib/training/constants";
import type { Exercise } from "@/lib/training/data";
import { deleteExercise, saveExercise, type ExerciseFormState } from "@/app/(app)/training/actions";
import { ConfirmButton } from "./confirm-button";

export function ExerciseForm({ exercise, back }: { exercise?: Exercise; back: string }) {
  const t = useTranslations("training");
  const tl = useTranslations("training.exerciseList");
  const router = useRouter();
  const [state, action, pending] = useActionState<ExerciseFormState, FormData>(saveExercise, {});
  const [primary, setPrimary] = useState<string>(exercise?.muscle_primary ?? "chest");
  const [secondary, setSecondary] = useState<string[]>(exercise?.muscles_secondary ?? []);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [, start] = useTransition();

  return (
    <form action={action} className="flex flex-col gap-4">
      {exercise && <input type="hidden" name="exerciseId" value={exercise.id} />}
      <input type="hidden" name="back" value={back} />
      <Field label={tl("name")} htmlFor="ex-name">
        <Input id="ex-name" name="name" defaultValue={exercise?.name} required maxLength={80} autoComplete="off" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={tl("type")} htmlFor="ex-type">
          <Select id="ex-type" name="type" defaultValue={exercise?.type ?? "strength"}>
            {EXERCISE_TYPES.map((x) => <option key={x} value={x}>{t(`types.${x}`)}</option>)}
          </Select>
        </Field>
        <Field label={tl("equipment")} htmlFor="ex-eq">
          <Select id="ex-eq" name="equipment" defaultValue={exercise?.equipment ?? "barbell"}>
            {EQUIPMENT.map((x) => <option key={x} value={x}>{t(`equipment.${x}`)}</option>)}
          </Select>
        </Field>
      </div>
      <Field label={tl("musclePrimary")} htmlFor="ex-muscle">
        <Select id="ex-muscle" name="muscle_primary" value={primary} onChange={(e) => setPrimary(e.target.value)}>
          {MUSCLES.map((x) => <option key={x} value={x}>{t(`muscles.${x}`)}</option>)}
        </Select>
      </Field>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-medium">{tl("musclesSecondary")}</legend>
        <div className="flex flex-wrap gap-2">
          {MUSCLES.filter((m) => m !== primary).map((m) => {
            const on = secondary.includes(m);
            return (
              <label key={m} className={cn(
                "cursor-pointer rounded-full px-3 py-1.5 text-sm font-medium transition",
                on ? "bg-primary text-primary-fg" : "bg-surface-2 text-muted",
              )}>
                <input type="checkbox" name="muscles_secondary" value={m} checked={on} className="sr-only"
                  onChange={() => setSecondary(on ? secondary.filter((x) => x !== m) : [...secondary, m])} />
                {t(`muscles.${m}`)}
              </label>
            );
          })}
        </div>
      </fieldset>
      {state.error && <Alert>{tl(`errors.${state.error}`)}</Alert>}
      {deleteError && <Alert>{deleteError}</Alert>}
      <div className="flex gap-2">
        {exercise && (
          <ConfirmButton title={tl("delete")} text={tl("deleteConfirm", { name: exercise.name })}
            confirmLabel={tl("delete")} ariaLabel={tl("delete")}
            action={async () => {
              const res = await deleteExercise(exercise.id);
              if (res.ok) {
                start(() => router.replace(back));
              } else {
                setDeleteError(res.error === "inUse" ? tl("inUse") : tl("errors.save"));
              }
            }}>
            <Trash2 size={18} />
          </ConfirmButton>
        )}
        <Button type="submit" className="flex-1" disabled={pending}>{tl("save")}</Button>
      </div>
    </form>
  );
}
