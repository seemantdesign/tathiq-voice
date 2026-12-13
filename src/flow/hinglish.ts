// Speech services may write Hindi words in Devanagari ("नहीं") or in Latin letters
// ("nahi"). Short answers are read by code, so the common answer words are turned into
// Latin letters first and both spellings mean the same.
const LATIN: Record<string, string> = {
  हाँ: "haan",
  हां: "haan",
  हा: "haan",
  हाँजी: "haan ji",
  जी: "ji",
  नहीं: "nahi",
  नहीँ: "nahi",
  नही: "nahi",
  नहि: "nahi",
  ना: "na",
  न: "na",
  कुछ: "kuch",
  भी: "bhi",
  बस: "bas",
  आगे: "aage",
  चलो: "chalo",
  पता: "pata",
  मालूम: "maloom",
  भाई: "bhai",
  यार: "yaar",
  बिल्कुल: "bilkul",
  बिलकुल: "bilkul",
  ठीक: "theek",
  है: "hai",
  और: "aur",
  पुरुष: "purush",
  महिला: "mahila",
  औरत: "aurat",
  माँ: "maa",
  मां: "maa",
  पापा: "papa",
  पत्नी: "patni",
  पति: "pati",
  बेटा: "beta",
  बेटी: "beti",
  // Height and weight: "पांच फीट आठ इंच, 70 किलो".
  फीट: "feet",
  फुट: "foot",
  इंच: "inch",
  किलो: "kilo",
  सेंटीमीटर: "cm",
  एक: "ek",
  दो: "do",
  तीन: "teen",
  चार: "char",
  पांच: "paanch",
  पाँच: "paanch",
  छह: "chhe",
  छः: "chhe",
  सात: "saat",
  आठ: "aath",
  नौ: "nau",
  दस: "das",
  ग्यारह: "gyarah",
  पचास: "pachaas",
  साठ: "saath",
  सत्तर: "sattar",
  अस्सी: "assi",
  नब्बे: "nabbe",
};

// Devanagari letters and signs, without the danda (।) so it stays punctuation.
const DEVANAGARI_WORD = /[ऀ-ॣ०-ॿ]+/gu;

export const toLatin = (text: string) =>
  text.replace(DEVANAGARI_WORD, (word) => LATIN[word] ?? word);

// Words said around an answer that don't change it: "nahi nahi bhai", "haan yaar".
export const FILLER_WORDS = new Set(["bhai", "yaar", "bro", "boss", "ji"]);
