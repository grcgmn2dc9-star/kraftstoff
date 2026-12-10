import { ForgotPasswordForm } from "../auth-forms";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("forgotPassword");

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
