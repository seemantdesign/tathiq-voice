import { copy } from "@/copy/en";
import { checkSummary } from "./checks";
import {
  documentDetails,
  documentHeading,
  documentPeriodLabel,
  textHeading,
} from "./people-labels";
import type { Finding, FlowState, GroupBy, Person } from "./types";

// The declaration, built by code from the saved lines and never by the AI. The screen,
// the PDF, print and the copied text all come from buildDocument(), so they always match.

const { declaration, finding: words } = copy;

export type Detail = { text: string; warning?: boolean };

export type DocumentItem = {
  id: string;
  condition: string;
  status: string | null;
  details: Detail[];
};

export type DocumentGroup = { title: string; items: DocumentItem[] };

export type DocumentPerson = {
  id: string;
  heading: string;
  details: string[];
  groups: DocumentGroup[];
  // The closing check's "no" and "not sure" answers, as sentences. Empty if none.
  checks: Detail[];
};

export type DeclarationDocument = {
  isoDate: string;
  date: string;
  groupBy: GroupBy;
  people: DocumentPerson[];
};

// "When · operation · hospital stay · medicines", then anything else that was said.
// On the review screen a missing detail is plain; in the declaration it's a warning.
export function findingDetails(
  finding: Finding,
  where: "review" | "document" | "text",
): Detail[] {
  const warning = (review: string, document: string, text: string): Detail =>
    where === "review"
      ? { text: review }
      : { text: where === "document" ? document : text, warning: true };
  const details: (Detail | null)[] = [
    finding.when
      ? { text: finding.when }
      : finding.whenUnsure
        ? warning(
            words.whenUnsure,
            words.whenUnsureWarning,
            words.whenUnsureText,
          )
        : null,
    finding.procedure ? { text: finding.procedure } : null,
    finding.hospitalised === "yes"
      ? {
          text: finding.stayLength
            ? words.stayedFor(finding.stayLength)
            : words.stayed,
        }
      : finding.hospitalised === "unsure"
        ? warning(
            words.stayUnsure,
            words.stayUnsureWarning,
            words.stayUnsureText,
          )
        : null,
    finding.medication ? { text: finding.medication } : null,
    finding.notes ? { text: finding.notes } : null,
  ];
  return details.filter((detail): detail is Detail => detail !== null);
}

export const statusLabel = (finding: Finding) =>
  finding.status ? words.statuses[finding.status] : null;

// By type, a line can sit under more than one heading, because forms ask about each.
const TYPES = [
  {
    title: declaration.types.ongoing,
    test: (f: Finding) =>
      f.status === "ongoing" ||
      (Boolean(f.medication) && f.status !== "recovered"),
  },
  {
    title: declaration.types.operations,
    test: (f: Finding) => Boolean(f.procedure),
  },
  {
    title: declaration.types.hospital,
    test: (f: Finding) =>
      f.hospitalised === "yes" || f.hospitalised === "unsure",
  },
  {
    title: declaration.types.awaited,
    test: (f: Finding) => f.status === "awaited",
  },
];

// Lines in life order: period by period, then as they were recorded.
function linesOf(person: Person, findings: Finding[]) {
  return person.periods.flatMap(({ key }) =>
    findings.filter((f) => f.personId === person.id && f.periodKey === key),
  );
}

export function groupLines(
  person: Person,
  findings: Finding[],
  groupBy: GroupBy,
): { title: string; findings: Finding[] }[] {
  if (groupBy === "period") {
    return person.periods
      .map((period) => ({
        title: documentPeriodLabel(period),
        findings: findings.filter(
          (f) => f.personId === person.id && f.periodKey === period.key,
        ),
      }))
      .filter((group) => group.findings.length);
  }
  const lines = linesOf(person, findings);
  return [
    ...TYPES.map(({ title, test }) => ({
      title,
      findings: lines.filter(test),
    })),
    {
      title: declaration.types.past,
      findings: lines.filter((f) => !TYPES.some(({ test }) => test(f))),
    },
  ].filter((group) => group.findings.length);
}

const listOf = (items: string[]) => items.join(", ");

// "Answered no: High blood pressure, Diabetes", then any "not sure" as a warning.
export function checkLines(state: FlowState, person: Person): Detail[] {
  const { none, unsure } = checkSummary(state, person.id);
  const named = (items: typeof none) =>
    listOf(items.map((item) => copy.chat.check.declared[item]));
  return [
    ...(none.length ? [{ text: declaration.checks.none(named(none)) }] : []),
    ...(unsure.length
      ? [{ text: declaration.checks.unsure(named(unsure)), warning: true }]
      : []),
  ];
}

// "7 November 2026" from "2026-11-07"
export function formatIsoDate(isoDate: string) {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function buildDocument(state: FlowState): DeclarationDocument | null {
  if (!state.declaredOn) return null;
  return {
    isoDate: state.declaredOn,
    date: formatIsoDate(state.declaredOn),
    groupBy: state.groupBy,
    people: state.people.map((person) => ({
      id: person.id,
      heading: documentHeading(person),
      details: documentDetails(person),
      groups: groupLines(person, state.findings, state.groupBy).map(
        (group) => ({
          title: group.title,
          items: group.findings.map((finding) => ({
            id: finding.id,
            condition: finding.condition,
            status: statusLabel(finding),
            details: findingDetails(finding, "document"),
          })),
        }),
      ),
      checks: checkLines(state, person),
    })),
  };
}

// Plain text, one line per item, for pasting anywhere (spec section 2, "Copy text").
export function documentText(state: FlowState): string {
  const document = buildDocument(state);
  if (!document) return "";
  const lines = [
    declaration.text.heading,
    declaration.text.prepared(document.date),
    "",
  ];
  for (const person of state.people) {
    lines.push(textHeading(person));
    const groups = groupLines(person, state.findings, state.groupBy);
    const checks = checkLines(state, person);
    if (!groups.length && !checks.length) {
      lines.push(`- ${declaration.nothing}`);
    }
    for (const group of groups) {
      lines.push(`  ${group.title}`);
      for (const finding of group.findings) {
        const status = statusLabel(finding);
        const parts = [
          ...findingDetails(finding, "text").map(({ text }) => text),
          ...(status ? [declaration.text.now(status)] : []),
        ];
        lines.push(
          parts.length
            ? `- ${finding.condition}: ${parts.join("; ")}`
            : `- ${finding.condition}`,
        );
      }
    }
    if (checks.length) {
      lines.push(`  ${declaration.checks.title}`);
      for (const check of checks) lines.push(`- ${check.text}`);
    }
    lines.push("");
  }
  lines.push(declaration.text.end);
  return lines.join("\n");
}
