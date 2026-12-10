import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";

export async function BackLink({ href, label }: { href: string; label?: string }) {
  const t = await getTranslations("common");
  return (
    <Link href={href} className="-ml-1 mb-2 inline-flex items-center gap-0.5 text-sm font-medium text-primary">
      <ChevronLeft size={18} aria-hidden />
      {label ?? t("back")}
    </Link>
  );
}
