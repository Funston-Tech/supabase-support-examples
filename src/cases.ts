export type EvidenceKind = "config" | "metrics" | "log";

export interface Evidence {
  kind: EvidenceKind;
  title: string;
  content: string;
}

export interface Diagnostic {
  title: string;
  detail: string;
  statement?: string;
}

export interface SupportCase {
  id: string;
  order: number;
  title: string;
  area: string;
  synthetic: true;
  symptom: string;
  evidence: Evidence[];
  diagnostics: Diagnostic[];
}

const modules = import.meta.glob("../support/cases/*.json", {
  eager: true,
  import: "default",
}) as Record<string, SupportCase>;

export const supportCases = Object.values(modules).sort(
  (left, right) => left.order - right.order,
);
