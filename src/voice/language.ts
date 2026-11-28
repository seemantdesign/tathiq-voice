// The languages someone can speak in. Replies stay in English until the prompt and
// evals are approved for Hindi.
export const SPEECH_LANGUAGES = ["en", "hi"] as const;
export type SpeechLanguage = (typeof SPEECH_LANGUAGES)[number];
