import type { Metadata } from "next";
import { NewPasswordForm } from "../../(auth)/auth-forms";

export const metadata: Metadata = { title: "Neues Passwort" };

export default function NewPasswordPage() {
  return (
    <div className="mx-auto w-full max-w-sm pt-6">
      <NewPasswordForm />
    </div>
  );
}
