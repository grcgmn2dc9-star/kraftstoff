import type { Metadata } from "next";
import { RegisterForm } from "../auth-forms";

export const metadata: Metadata = { title: "Registrieren" };

export default function RegisterPage() {
  return <RegisterForm />;
}
