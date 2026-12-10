import { NewPasswordForm } from "../../(auth)/auth-forms";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("newPassword");

export default async function NewPasswordPage({ searchParams }: PageProps<"/passwort-neu">) {
  const { willkommen } = await searchParams;
  return (
    <div className="mx-auto w-full max-w-sm pt-6">
      <NewPasswordForm welcome={willkommen === "1"} />
    </div>
  );
}
