import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { PlanEditor } from "@/components/training/plan-editor";
import { getPlanFull } from "@/lib/training/data";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("plan");

export default async function PlanPage({ params }: PageProps<"/training/plaene/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const plan = await getPlanFull(id);
  if (!plan) notFound();
  return (
    <div className="flex flex-col gap-4">
      <BackLink href="/training" />
      <PlanEditor plan={plan} />
    </div>
  );
}
