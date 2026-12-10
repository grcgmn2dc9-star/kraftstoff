import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/page-header";
import { Placeholder } from "@/components/placeholder";

export default async function Page() {
  const t = await getTranslations("nav");
  return (
    <>
      <PageHeader title={t("nutrition")} />
      <Placeholder stage={1} />
    </>
  );
}
