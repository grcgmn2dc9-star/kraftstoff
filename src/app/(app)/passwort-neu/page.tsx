import { NewPasswordForm } from "../../(auth)/auth-forms";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("newPassword");

export default function NewPasswordPage() {
  return (
    <div className="mx-auto w-full max-w-sm pt-6">
      <NewPasswordForm />
    </div>
  );
}
