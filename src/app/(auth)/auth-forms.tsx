"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { SIGNUP_OPEN } from "@/lib/auth/config";
import {
  requestPasswordReset,
  signIn,
  signUp,
  updatePassword,
  type FormState,
} from "./actions";

const initial: FormState = {};

function ErrorMessage({ code }: { code?: string }) {
  const t = useTranslations("auth.errors");
  return code ? <Alert>{t(code)}</Alert> : null;
}

export function LoginForm({ initialError, deleted }: { initialError?: string; deleted?: boolean }) {
  const t = useTranslations("auth");
  const [state, action, pending] = useActionState(signIn, initial);
  return (
    <Card className="flex flex-col gap-5">
      <h1 className="text-xl font-semibold">{t("loginTitle")}</h1>
      <form action={action} className="flex flex-col gap-4">
        {deleted && !state.error && <Alert tone="success">{t("accountDeleted")}</Alert>}
        <ErrorMessage code={state.error ?? initialError} />
        <Field label={t("email")} htmlFor="email">
          <Input id="email" name="email" type="email" autoComplete="email" inputMode="email"
            required defaultValue={state.email} />
        </Field>
        <Field label={t("password")} htmlFor="password">
          <Input id="password" name="password" type="password" autoComplete="current-password" required />
        </Field>
        <Link href="/passwort-vergessen" className="-mt-1 self-end text-sm text-primary">
          {t("forgotLink")}
        </Link>
        <Button type="submit" disabled={pending}>{t("loginSubmit")}</Button>
      </form>
      {SIGNUP_OPEN ? (
        <p className="text-center text-sm text-muted">
          {t("noAccount")}{" "}
          <Link href="/registrieren" className="font-medium text-primary">{t("toRegister")}</Link>
        </p>
      ) : (
        <p className="text-center text-sm text-muted">{t("inviteOnlyShort")}</p>
      )}
    </Card>
  );
}

export function InviteOnly() {
  const t = useTranslations("auth");
  return (
    <Card className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">{t("inviteOnlyTitle")}</h1>
      <p className="text-sm text-muted">{t("inviteOnlyText")}</p>
      <Link href="/login" className="font-medium text-primary">{t("toLogin")}</Link>
    </Card>
  );
}

export function RegisterForm() {
  const t = useTranslations("auth");
  const [state, action, pending] = useActionState(signUp, initial);

  if (state.success) {
    return (
      <Card className="flex flex-col gap-3 text-center">
        <h1 className="text-xl font-semibold">{t("checkMailTitle")}</h1>
        <p className="text-muted">{t("checkMail")}</p>
        <p className="font-medium">{state.email}</p>
      </Card>
    );
  }

  return (
    <Card className="flex flex-col gap-5">
      <h1 className="text-xl font-semibold">{t("registerTitle")}</h1>
      <form action={action} className="flex flex-col gap-4">
        <ErrorMessage code={state.error} />
        <Field label={t("displayName")} htmlFor="displayName">
          <Input id="displayName" name="displayName" autoComplete="given-name" required maxLength={60} />
        </Field>
        <Field label={t("email")} htmlFor="email">
          <Input id="email" name="email" type="email" autoComplete="email" inputMode="email"
            required defaultValue={state.email} />
        </Field>
        <Field label={t("password")} htmlFor="password" hint={t("passwordHint")}>
          <Input id="password" name="password" type="password" autoComplete="new-password"
            required minLength={8} maxLength={72} />
        </Field>
        <Button type="submit" disabled={pending}>{t("registerSubmit")}</Button>
      </form>
      <p className="text-center text-sm text-muted">
        {t("hasAccount")}{" "}
        <Link href="/login" className="font-medium text-primary">{t("toLogin")}</Link>
      </p>
    </Card>
  );
}

export function ForgotPasswordForm() {
  const t = useTranslations("auth");
  const [state, action, pending] = useActionState(requestPasswordReset, initial);
  return (
    <Card className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">{t("forgotTitle")}</h1>
        <p className="text-sm text-muted">{t("forgotText")}</p>
      </div>
      {state.success ? (
        <Alert tone="success">{t("forgotSent")}</Alert>
      ) : (
        <form action={action} className="flex flex-col gap-4">
          <ErrorMessage code={state.error} />
          <Field label={t("email")} htmlFor="email">
            <Input id="email" name="email" type="email" autoComplete="email" inputMode="email" required />
          </Field>
          <Button type="submit" disabled={pending}>{t("forgotSubmit")}</Button>
        </form>
      )}
      <Link href="/login" className="text-center text-sm font-medium text-primary">{t("toLogin")}</Link>
    </Card>
  );
}

export function NewPasswordForm({ welcome = false }: { welcome?: boolean }) {
  const t = useTranslations("auth");
  const [state, action, pending] = useActionState(updatePassword, initial);
  return (
    <Card className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">{t(welcome ? "welcomeTitle" : "resetTitle")}</h1>
        {welcome && <p className="text-sm text-muted">{t("welcomeText")}</p>}
      </div>
      <form action={action} className="flex flex-col gap-4">
        <ErrorMessage code={state.error} />
        {welcome && (
          <Field label={t("displayName")} htmlFor="displayName">
            <Input id="displayName" name="displayName" autoComplete="given-name" required maxLength={60} />
          </Field>
        )}
        <Field label={t("newPassword")} htmlFor="password" hint={t("passwordHint")}>
          <Input id="password" name="password" type="password" autoComplete="new-password"
            required minLength={8} maxLength={72} />
        </Field>
        <Button type="submit" disabled={pending}>{t("resetSubmit")}</Button>
      </form>
    </Card>
  );
}
