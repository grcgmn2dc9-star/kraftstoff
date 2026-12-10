import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/logo";

export default async function AuthLayout({ children }: LayoutProps<"/">) {
  const t = await getTranslations("app");
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-8 px-5 py-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <Logo size={56} />
        <div>
          <p className="text-2xl font-bold tracking-tight">{t("name")}</p>
          <p className="text-sm text-muted">{t("tagline")}</p>
        </div>
      </div>
      {children}
    </main>
  );
}
