# Tathiq Voice

Tathiq helps Indian families record their complete medical history before they buy health insurance, so nothing is missed on the proposal form and claims aren't rejected for non-disclosure.

**Tathiq Voice** lets people talk instead of type. They pick a language (English or Hindi), agree to the privacy note with a tap, and then answer Tathiq's questions out loud. Tathiq reads its replies aloud, and typing is always one tap away.

It's built on the existing Tathiq app (the guided disclosure chat, review screen and PDF declaration) and was extended with voice for the Scaler x Wispr Flow "Build for Bharat" hackathon. See `CLAUDE.md` for the product brief and working rules, and `design/CHANGELOG.md` for the voice decisions and open questions.

## How voice works

- **One conversation, three views:** voice (a calm orb, a caption and three buttons), voice with the transcript, and text. They're all the same thread.
- **No Send button in voice.** After about 2 seconds of silence, the turn is sent through the same path as a typed answer. The flow logic, the AI prompt and the saved data don't change.
- **Speech in:** [Wispr Flow](https://wisprflow.ai) when `WISPR_API_KEY` is set, with Sarvam's `saaras:v4` as its backup, then Azure AI Speech's short-audio recognition (`en-IN`). After Sarvam fails it's skipped for 10 minutes. The browser records one turn, finds the pause itself, and posts 16 kHz WAV to `/api/transcribe`, which adds the key on the server. With only `SARVAM_API_KEY` or the Azure keys, those listen (turns up to 30 seconds). With none of them, the browser's own Web Speech API (`en-IN` or `hi-IN`) is used.
- **Speech out:** [Sarvam AI](https://www.sarvam.ai)'s Bulbul voice (`ishita_en_medical`, Indian English) when `SARVAM_API_KEY` is set, through `/api/speak`. [Azure AI Speech](https://azure.microsoft.com/en-in/products/ai-services/text-to-speech)'s Neerja (`en-IN-NeerjaNeural`, empathetic style) is the backup: after Sarvam fails, Azure reads for the next 10 minutes, so a reply never switches voices halfway. The server only voices lines Tathiq said in that conversation, and swaps names for "your mother" (or leaves out the person's own) before text goes to either. Without either key, or if both fail, the browser's own voice reads replies.
- **Privacy:** the microphone only opens after "I agree, let's begin" is tapped. With Wispr or Sarvam it then stays open during the voice conversation, so quick answers aren't missed, but sound is only kept during the person's turn (from a second before they speak) and only that turn is sent. It closes when muted, when typing, or when the tab is hidden. Browser speech and Wispr Flow both process audio on their servers, so this app doesn't claim that nothing leaves the device. Only the text of each answer is saved, and the AI still never receives names or email.
- **Hindi:** Hindi speech is accepted. Tathiq replies in English until the Hindi prompt and evals are approved.

## Run it with Docker (no keys needed)

```bash
git clone https://github.com/seemantdesign/tathiq-voice.git
```

```bash
cd tathiq-voice
```

```bash
docker compose up
```

Then open http://localhost:3000 and choose **Start your declaration**. With no keys set, everything still works with stand-ins (see below).

**On a phone:** browsers only allow the microphone on `https://` or `localhost`. To try voice on a real phone, open the app through an HTTPS tunnel, or forward the port with Chrome's remote debugging (`chrome://inspect` → Port forwarding → `3000`) and open `localhost:3000` on the phone.

## Run it with Node

Needs Node 22 or newer.

```bash
npm install
```

```bash
npm run dev
```

Then open http://localhost:3000. To use real services, copy `.env.example` to `.env.local` and fill in the keys you have.

## Environment variables

Every one is optional. Without a key, the app uses a stand-in. Stand-ins never run when `VERCEL_ENV=production`, and a production build anywhere else only uses them with `TATHIQ_KEYLESS=1`, so a fake can't serve real people by accident. `npm run dev` needs neither.

| Variable                                  | With it                                        | Without it                                            |
| ----------------------------------------- | ---------------------------------------------- | ----------------------------------------------------- |
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY`     | Answers saved in Supabase (Mumbai) for 30 days | Answers kept in the server's memory until it restarts |
| `ANTHROPIC_API_KEY`                       | Claude runs each turn of the conversation      | A scripted AI answers, so the whole flow can be tried |
| `WISPR_API_KEY`                           | Speech is turned into text by Wispr Flow       | The browser's own speech recognition                  |
| `SARVAM_API_KEY`                          | Sarvam reads replies, and backs up Wispr       | Azure reads and listens, or the browser's own speech  |
| `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION` | Azure reads and listens when Sarvam can't      | No backup; the browser's own speech steps in          |
| `RESEND_API_KEY`                          | "Email me a link" sends a resume link          | The email dialog says "key not set"                   |
| `AI_PROVIDER`                             | `claude` or `fake`, to choose explicitly       | Chosen from whether `ANTHROPIC_API_KEY` is set        |
| `CRON_SECRET`                             | Protects the daily reminder job                | The job refuses every call                            |

## When a service is unavailable

- **Wispr Flow fails or times out:** Sarvam transcribes that turn instead, then Azure, if their keys are set. If all fail, that turn switches to typing with "Couldn't hear that clearly" and a **Try voice again** button. Nothing is lost.
- **Wispr Flow key not set:** Sarvam listens instead, then Azure, or the browser's own speech if neither is set.
- **Sarvam fails, runs out of credit, or isn't set:** Azure reads replies, if its key is set, for the next 10 minutes before Sarvam is tried again. If Azure fails too, the browser's own voice reads that reply. It sounds robotic on many computers, but the caption and transcript are always there.
- **Claude fails:** the existing chat shows "Couldn't get a reply. Your answer is saved." with **Try again**. The answer is already saved, so retrying is safe.
- **No Claude key:** the scripted AI answers.
- **Microphone blocked, or a browser that can't listen (such as Firefox):** the chat switches to typing with a clear message and a retry.
- **No speech output:** replies still appear as captions and in the transcript.

## Checks

```bash
npm run typecheck
```

```bash
npm run lint
```

```bash
npm test
```

```bash
npm run build
```

End-to-end tests (Playwright). Speech is faked in the test browser and the speech keys are blanked, so tests never call a paid service. The voice, review, landing, privacy and error tests run with no keys. The chat and resume tests read Supabase directly, so they need `.env.local`.

```bash
npx playwright install chromium
```

```bash
npm run test:e2e
```

## Quality checks for the AI

These call the real providers, so they cost a little each run. Results are written to `evals/results/`.

```bash
npm run evals
```

## Database

Tables and access rules live in `supabase/migrations/`. Nothing is configured only in a dashboard. Apply them to the linked hosted project with `supabase db push`. Without `SUPABASE_URL`, the in-memory store in `src/server/db/sessions-memory.ts` follows the same rules.

## Where the voice code is

- `src/voice/`: pure logic, with tests: silence detection, WAV encoding, what's read aloud
- `src/ui/voice/`: the orb, voice bar, language picker, headphones hint, the three-view stage and the `useVoice` hook
- `src/app/api/transcribe/route.ts` and `src/server/speech/listen.ts`: speech to text (Wispr, then Sarvam, then Azure)
- `src/app/api/speak/route.ts` and `src/server/speech/voice.ts`: replies read aloud (Sarvam first, Azure as backup; `src/server/speech/azure.ts`)
- `scripts/sarvam-first-call.mjs`: one Sarvam call to check a key (`node --env-file=.env scripts/sarvam-first-call.mjs`)
- `src/server/keyless.ts`: which stand-ins run when a key isn't set
