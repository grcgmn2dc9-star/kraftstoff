import { InviteOnly, RegisterForm } from "../auth-forms";
import { SIGNUP_OPEN } from "@/lib/auth/config";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("register");

export default function RegisterPage() {
  return SIGNUP_OPEN ? <RegisterForm /> : <InviteOnly />;
}
