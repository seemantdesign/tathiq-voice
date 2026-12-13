import { toLatin } from "./hinglish";

// Height and weight, as proposal forms ask for them. Read by code from how people say
// them: "5 feet 8, 70 kilo", "5'8\" 72kg", "172 cm", "paanch foot aath inch, sattar kilo".
export type Body = { heightCm?: number; weightKg?: number };

const CM_PER_INCH = 2.54;
const HEIGHT_CM = { min: 45, max: 250 };
const WEIGHT_KG = { min: 2, max: 300 };

// Numbers people say as words when giving feet and inches, in English and Hindi.
const WORD_NUMBERS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  ek: 1,
  do: 2,
  teen: 3,
  char: 4,
  chaar: 4,
  paanch: 5,
  panch: 5,
  pach: 5,
  chhe: 6,
  chhah: 6,
  chah: 6,
  che: 6,
  saat: 7,
  sat: 7,
  aath: 8,
  ath: 8,
  nau: 9,
  das: 10,
  gyarah: 11,
  barah: 12,
  saath: 60,
  sath: 60,
  sattar: 70,
  assi: 80,
  nabbe: 90,
  pachaas: 50,
  pachas: 50,
};

const FEET = "(?:'|ft\\.?|feets?|foot|fit|fut)";
const INCHES = "(?:\"|''|in\\.?|inch(?:es)?)";
const NOT_A_LETTER = "(?![a-z])";

const inRange = (value: number, range: { min: number; max: number }) =>
  value >= range.min && value <= range.max;

const fromFeet = (feet: number, inches: number) =>
  Math.round((feet * 12 + inches) * CM_PER_INCH);

function heightOf(text: string, bare: boolean): number | undefined {
  const cm = text.match(
    /(\d{2,3}(?:\.\d+)?)\s*(?:cms?|centimet(?:er|re)s?)(?![a-z])/,
  );
  if (cm) return Math.round(Number(cm[1]));
  const metres = text.match(
    /\b([12]\.\d{1,2})\s*(?:m|mtrs?|meters?|metres?)(?![a-z])/,
  );
  if (metres) return Math.round(Number(metres[1]) * 100);
  // "5.8 feet" is how many people write 5 feet 8.
  const dotted = text.match(
    new RegExp(`\\b([3-7])\\.(\\d{1,2})\\s*${FEET}${NOT_A_LETTER}`),
  );
  if (dotted && Number(dotted[2]) < 12) {
    return fromFeet(Number(dotted[1]), Number(dotted[2]));
  }
  const feet = text.match(
    new RegExp(
      `\\b([3-7])\\s*${FEET}${NOT_A_LETTER}\\s*(?:and\\s*)?(?:(\\d{1,2}(?:\\.\\d+)?)\\s*(?:${INCHES}${NOT_A_LETTER})?)?`,
    ),
  );
  if (feet) {
    const inches = feet[2] ? Number(feet[2]) : 0;
    if (inches < 12) return fromFeet(Number(feet[1]), inches);
  }
  if (!bare) return undefined;
  // Answering "how tall?" alone: "170", or "5 8".
  const pair = text.match(/^\s*([3-7])\s+(\d{1,2})\s*$/);
  if (pair && Number(pair[2]) < 12)
    return fromFeet(Number(pair[1]), Number(pair[2]));
  const number = text.match(/^\s*(\d{2,3})\s*$/);
  return number ? Number(number[1]) : undefined;
}

function weightOf(text: string, bare: boolean): number | undefined {
  const kg = text.match(
    /(\d{1,3}(?:\.\d+)?)\s*(?:kgs?|kilos?|kilograms?|kilogrammes?|kilo)(?![a-z])/,
  );
  if (kg) return Math.round(Number(kg[1]) * 10) / 10;
  if (!bare) return undefined;
  // Answering "how much do you weigh?" alone: "70".
  const number = text.match(/^\s*(\d{1,3}(?:\.\d+)?)\s*$/);
  return number ? Math.round(Number(number[1]) * 10) / 10 : undefined;
}

// What was said, keeping only values in a believable range. A bare number counts only
// when just one of the two is being asked for.
export function parseBody(text: string, asking?: "height" | "weight"): Body {
  const value = toLatin(text)
    .toLowerCase()
    .replace(/[“”″]/g, '"')
    .replace(/[’′]/g, "'")
    .replace(/,/g, " ")
    .replace(/[a-z]+/g, (word) => String(WORD_NUMBERS[word] ?? word));
  const body: Body = {};
  const heightCm = heightOf(value, asking === "height");
  if (heightCm !== undefined && inRange(heightCm, HEIGHT_CM)) {
    body.heightCm = heightCm;
  }
  const weightKg = weightOf(value, asking === "weight");
  if (weightKg !== undefined && inRange(weightKg, WEIGHT_KG)) {
    body.weightKg = weightKg;
  }
  return body;
}

// Body mass index, to one decimal place, as forms and underwriters use it.
export function bmiOf(heightCm: number, weightKg: number) {
  const metres = heightCm / 100;
  return Math.round((weightKg / (metres * metres)) * 10) / 10;
}

// For showing a height both ways, as Indian forms ask for either: 173 cm is 5 ft 8 in.
export function feetAndInches(cm: number) {
  const inches = Math.round(cm / CM_PER_INCH);
  return { feet: Math.floor(inches / 12), inches: inches % 12 };
}
