// The shape shared by the privacy policy and the terms of use. In their text,
// **words** are bold, [words](/path) is a link, and a tathiq.com address is a mail link.

export type PolicyBlock =
  | { kind: "paragraph"; text: string }
  | { kind: "list"; items: string[] }
  | { kind: "table"; label: string; head: string[]; rows: string[][] };

export type PolicySection = {
  id: string;
  heading: string;
  blocks: PolicyBlock[];
};

export type PolicyDocument = {
  meta: { title: string };
  label: string;
  title: string;
  version: string;
  contentsLabel: string;
  short: PolicySection;
  sections: PolicySection[];
};

export const p = (text: string): PolicyBlock => ({ kind: "paragraph", text });
export const list = (...items: string[]): PolicyBlock => ({
  kind: "list",
  items,
});
