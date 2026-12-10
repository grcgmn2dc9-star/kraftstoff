import { LoginForm } from "../auth-forms";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("login");

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { fehler, geloescht } = await searchParams;
  return <LoginForm initialError={fehler === "link" ? "link" : undefined} deleted={geloescht === "1"} />;
}
