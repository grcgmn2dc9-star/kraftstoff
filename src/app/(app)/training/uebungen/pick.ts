/** Auswahlmodus der Übungsliste: in eine Plan-Einheit oder ein laufendes Training einfügen. */
export type PickTarget = { kind: "tag" | "training"; id: string } | null;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parsePick(v: unknown): PickTarget {
  if (typeof v !== "string") return null;
  const [kind, id] = v.split(":");
  if ((kind === "tag" || kind === "training") && UUID.test(id ?? "")) return { kind, id };
  return null;
}
