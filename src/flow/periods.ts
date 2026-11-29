import type { Period, PeriodStyle } from "./types";

// The age ranges, as Seemant set them: childhood up to 12, the teens, then each
// decade (20–29, 30–39, ...).
const FIRST_RANGES = [
  [0, 12],
  [13, 19],
] as const;
const DECADE = 10;

function rangeFor(age: number): [number, number] {
  const fixed = FIRST_RANGES.find(([, to]) => age <= to);
  if (fixed) return [fixed[0], fixed[1]];
  const from = Math.floor(age / DECADE) * DECADE;
  return [from, from + DECADE - 1];
}

const agesKey = (from: number, to: number) => `ages-${from}-${to}`;

function decadeKey(age: number) {
  return age < 20 ? "growing-up" : `${Math.floor(age / 10) * 10}s`;
}

// Periods come from the age, so code decides them, never the AI.
export function periodsForAge(ageYears: number, style: PeriodStyle): Period[] {
  const rightNow: Period = { key: "right-now", kind: "right-now" };
  if (style === "decades") {
    const decades: Period[] = [];
    for (let decade = 20; decade <= ageYears; decade += 10) {
      decades.push({ key: `${decade}s`, kind: "decade", decade });
    }
    return [
      { key: "growing-up", kind: "growing-up", stillChild: ageYears < 20 },
      ...decades,
      rightNow,
    ];
  }
  const ranges: Period[] = [];
  for (let from = 0; from <= ageYears;) {
    const [start, end] = rangeFor(from);
    const untilNow = ageYears < end;
    const to = untilNow ? ageYears : end;
    ranges.push({
      key: agesKey(start, end),
      kind: "ages",
      from: start,
      to,
      untilNow,
    });
    from = end + 1;
  }
  return [...ranges, rightNow];
}

// The key of the period that holds this age, in either style.
export function periodKeyForAge(age: number, style: PeriodStyle) {
  if (style === "decades") return decadeKey(age);
  const [from, to] = rangeFor(age);
  return agesKey(from, to);
}

// The period, among these keys, that holds this age. For the scripted AI, which only
// sees the keys.
export function keyHoldingAge(keys: string[], age: number) {
  return keys.find((key) => {
    const ages = key.match(/^ages-(\d+)-(\d+)$/);
    if (ages) return age >= Number(ages[1]) && age <= Number(ages[2]);
    return key === decadeKey(age);
  });
}

function ageFromWhen(when: string, ageYears: number, thisYear: number) {
  const text = when.toLowerCase();
  const year = text.match(/\b(19|20)\d{2}\b/);
  if (year) return ageYears - (thisYear - Number(year[0]));
  const yearsAgo = text.match(/\b(\d+)\s*(?:years?|yrs?)\s*ago\b/);
  if (yearsAgo) return ageYears - Number(yearsAgo[1]);
  if (/\blast year\b/.test(text)) return ageYears - 1;
  const decade = text.match(/\b([1-9]0)\s*'?s\b/);
  if (decade) return Number(decade[1]);
  const age = text.match(
    /\b(?:age|aged|at|was)\s*(?:about\s*|around\s*)?(\d{1,3})\b/,
  );
  if (age) return Number(age[1]);
  // Rough ages for words: in decades all of these are "growing up".
  if (/\b(teen|teens|teenager)\b/.test(text)) return 15;
  if (/\bschool\b/.test(text)) return 8;
  if (/\b(child|childhood|kid)\b/.test(text)) return 6;
  return null;
}

// The period a typed date belongs to, or null if it can't be worked out or falls outside
// this person's life. Their birth year is only known to within a year, from their age.
export function periodKeyForWhen(
  when: string,
  ageYears: number,
  thisYear: number,
  style: PeriodStyle,
): string | null {
  const age = ageFromWhen(when, ageYears, thisYear);
  if (age === null || age < 0 || age > ageYears) return null;
  return periodKeyForAge(age, style);
}
