import { RegisterForm } from "../auth-forms";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("register");

export default function RegisterPage() {
  return <RegisterForm />;
}
