import type { DependencyReport } from "@/lib/server/dependency-audit";

export const severityLabels = { low: "Niedrig", moderate: "Mittel", high: "Hoch", critical: "Kritisch" } as const;

/** "react@19.3.1" without its version; the "@" of a scope stays. */
export const packageName = (locked: string) => locked.replace(/(.)@[^@]*$/, "$1");

export type Finding = DependencyReport["findings"][number];
export interface AffectedPart {
  name: string;
  versions: string[];
  severity?: Finding["severity"];
  notes: { id: string; severity?: Finding["severity"] }[];
}

const order = ["low", "moderate", "high", "critical"];
const weight = (severity?: string) => (severity ? order.indexOf(severity) : -1);

/** The report lists advisories; people update parts. So the notes are gathered per part, the most serious part first. */
export function affectedParts(findings: readonly Finding[]): AffectedPart[] {
  const parts = new Map<string, AffectedPart>();
  for (const finding of findings)
    for (const locked of finding.packages) {
      const name = packageName(locked);
      const version = locked.slice(name.length + 1);
      const part = parts.get(name) ?? { name, versions: [], notes: [] };
      if (version && !part.versions.includes(version)) part.versions.push(version);
      if (!part.notes.some(note => note.id === finding.id))
        part.notes.push({ id: finding.id, severity: finding.severity });
      if (weight(finding.severity) > weight(part.severity)) part.severity = finding.severity;
      parts.set(name, part);
    }
  return [...parts.values()].sort((a, b) => weight(b.severity) - weight(a.severity) || a.name.localeCompare(b.name));
}

export const sourceOf = (id: string) => "https://osv.dev/vulnerability/" + encodeURIComponent(id);
