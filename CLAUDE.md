# Tathiq

Tathiq helps Indian families record their complete medical history **before** they buy health insurance, so nothing is missed on the proposal form and claims aren't later rejected for non-disclosure.

This is a **from-scratch build**. No code, design, or copy comes from the previous version (now `tathiq_old`). Only the lessons in "Mistakes not to repeat" carry over.

## Who it's for

- Indian families buying health insurance, often for parents and children at the same time.
- Mainly people aged 25–45 who are tech savvy and comfortable finding their way around a platform. Some users are above 45. Sometimes stressed (a recent illness, a rejected claim).
- Mostly on mid-range Android phones, but also working professionals on iPhones. Design for both, not specifically for Android. Connections can be slow.

They should feel: **calm, safe, understood, trusting, and confident nothing was missed.** The product should feel **bright and warm**. Not impressed, not sold to.

## Product principles

1. **Clarity over cleverness.** Plain language, normal-sized readable text, one thing at a time. Users can increase or reduce the text size, for older users or anyone with visual difficulties.
2. **Trust is the product.** No dark patterns, no upsells, no loud or excessive motion. Never imply we share data with insurers.
3. **Mobile first.** Design and test at phone width first.
4. **Accessible by default.** WCAG AA contrast, real labels, keyboard support, respect `prefers-reduced-motion`.
5. **Completeness beats speed** in the disclosure flow.

## Scope for v1

1. **Landing page:** explains the problem (non-disclosure → rejected claims) and starts the flow.
2. **Disclosure flow:** a guided conversation that starts by asking the person's age, gender and (optionally) name in the chat (no form), then covers their medical history. Other people are added in the chat when they finish. It ends in a reviewed declaration they can copy, download, or print. Full spec: `design/DISCLOSURE_CHAT_SPEC.md`.

Out of scope for v1: policy decoding, policy comparison, recommending insurers or plans, payments.

## How the disclosure flow works

It's a **guided conversation**: chat on the surface, a fixed workflow underneath, AI inside each step. It is not a free-form chatbot and not an autonomous agent.

- **The app owns the structure.** Code decides who we're talking about, which period of life, and when to move on. The user starts with their own history. Other people on the policy are added during the conversation and go through the same flow afterwards (see `design/DISCLOSURE_CHAT_SPEC.md`). Each person's periods: childhood/teens (or "growing up" for adults), each decade lived, then "right now" (current medicines, ongoing treatment, pending test results). Cap follow-ups per period (about 2) so it never drags.
- **The AI owns each turn.** Each call gets the family list, what's already been recorded, the current and next step, and the recent messages. It returns structured output (tool call / JSON):
  - `reply`: what to say to the user
  - `new_findings`: what was just disclosed (member, period, condition, approx. when, hospitalised, procedure, medication, status)
  - `remove_finding_ids`: findings the user corrected
  - `step_complete`: whether this period is covered
  - `probing`: whether the reply is another question about this period. Off-topic answers and urgent-help messages set this to false, and they are always shown.
  - `choices`: optional answer chips when the options are known ("Not sure / Yes, 2 nights")
  - `add_person`: after a history ends, who they asked to add ("I forgot my wife" → Spouse, or "Not said"). Code then asks about that person; the AI never adds people itself.

  Findings also carry `needs_detail`. To change a finding, the AI removes it and adds the new version.
- **The chat always listens.** Any time, including after a history ends or the Review button appears, someone can add or correct a detail for any person and period. Tathiq saves it, then returns to the question it was on. If the person or a date is unclear, it asks once. Adding happens only in the chat: the panel is for review, edit, remove and summary, so it has no Add button.
- **Follow-up cap:** Tathiq's own probing stops at 2 per period, but a new disclosure always earns one more "anything else?", so nobody is cut off. Only code-owned chips ("Nothing else") can end a period without the AI.
- **State lives on the server** (Supabase), not in the browser and not in the AI's memory.
- **The declaration is built by code from the findings**, never written by the AI from memory.
- **The user reviews every line before the declaration is final.** Nothing goes into it until they've checked it. The landing page promises this.

### AI behaviour rules

- Voice: a knowledgeable, warm friend. 1–3 short sentences, one question per message. React briefly, then ask. No "Great question!", no repeating their answer back, no lists.
- Approximate dates are fine; never push for exact ones.
- Never ask again for anything already answered (age, gender, name, relationship) or already recorded.
- Sensitive topics: use gentle wording when **asking** (e.g. "treatment for emotional wellbeing"), but **record** the specific name the user gave (e.g. "Depression"). The declaration must be precise; vague wording on a proposal form can itself cause rejection.
- Never suggest leaving anything out. If asked "should I declare this?", the answer is yes.
- Never recommend insurers, plans, or products. Never predict premiums or claim outcomes. Not a doctor: no diagnosis or medical advice.
- If someone describes a medical emergency happening now, tell them to get help immediately.

## Stack

- **Next.js** on **Vercel**. Server-side code (AI calls, saving state) runs in Next.js, never in the browser.
- **Supabase** (Mumbai region) for the database. All tables and policies live in the repo as migrations. Nothing is configured only in a dashboard.
- AI called **directly with our own API key**, stored as a server-side secret. No third-party gateways.
- Row-level security on every table. Health data is only read and written by server functions.

## Mistakes not to repeat (from tathiq_old)

- **The AI must never be the one tracking progress.** The old bot kept "who and which decade" in its head and lost its place in long chats.
- **Send the full context every turn.** The old version sent the family details only on the first message, then the AI had to guess.
- **Never ask the AI to cite or answer from a document it hasn't been given.** It will invent clauses.
- **Never generate the final document in one big AI reply.** It got cut off by the token limit and had no real date.
- **Log every conversation from day one.** The old version stored nothing, so problems couldn't be diagnosed. Feedback was silently dropped because its function didn't exist.
- **Don't depend on a builder platform's hidden setup.** Everything must be reproducible from this repo.

## Design source of truth: `design/`

Seemant's design sessions write decisions straight into `design/`. Before building or changing any UI:
1. Read `design/CHANGELOG.md` (newest first), then the spec for that screen (`design/README.md` lists them).
2. If the code has to differ from a spec, build the closest version and add a `Question for design:` line to that entry in `design/CHANGELOG.md`. Never edit specs to match the code.
3. Don't build anything marked "not designed yet". Build "visual pending" items plainly with existing tokens.

## Workflow

Follow these in order. Don't jump to building before direction is agreed.

0. **Brief:** confirm users, feeling, and constraints (above) with Seemant before any visual work.
1. **UI/UX direction comes from Seemant.** He is a senior product designer and will specify the look, layout, and interactions. Don't invent a visual direction; if something isn't specified, ask instead of guessing.
2. **Design system:** tokens and core components first, as Seemant specifies them, then screens.
3. **Build:** landing page, then the disclosure flow.
4. **Test:** automated tests for the flow logic, plus an end-to-end run of the full flow at phone and desktop widths.
5. **Self-review:** every change goes through the review checklist below before it's called done.

Motion: subtle animation is welcome, never loud and never too much.

## Code standards

### Lean
- Add a dependency only when it clearly saves real work, and say why. Prefer the platform (native HTML, CSS, `fetch`) over libraries.
- Don't install a whole UI kit. Build only the components the product uses.
- No speculative code: no unused props, options, files, or "might need later" abstractions. Delete dead code immediately.
- Keep files small and focused. If a file is doing two jobs, split it.

### Clean
- TypeScript in strict mode. No `any`; no ignored errors.
- Clear, plain names. Comments explain *why*, not *what*.
- Keep layers separate: flow logic (pure functions, no network or UI) / server functions (database and AI calls) / UI components (display only).
- All styling through design tokens. No hard-coded colours, sizes, or spacing in components.
- Every error the user could hit shows a clear message and a way to retry. Never fail silently.
- No secrets in the frontend or the repo. `.env` files are git-ignored; only publishable keys reach the browser.

### Review checklist (run before saying anything is done)
1. Re-read the full diff as a reviewer, not the author.
2. Run typecheck, lint, tests, and a production build. All must pass.
3. Remove leftovers: `console.log`s, commented-out code, unused imports, TODOs without an owner.
4. Check the change against this file: product principles, AI behaviour rules, and "Mistakes not to repeat".
5. For UI: check it at phone width (360px) and desktop, on Android and iPhone browsers, with keyboard only, with reduced motion on, and at the smallest and largest text sizes.
6. For larger changes, have a separate subagent review the diff with fresh eyes against this checklist, and fix what it finds.
7. Report back in plain language: what changed, what was checked, and anything not verified. Never claim something works without having run it.

### Working style
- Small, focused commits, one change at a time, with clear messages.
- Before starting anything big, outline the plan in a few lines and wait for Seemant's OK.
- Explain decisions in plain language; Seemant is a designer, not a full-time engineer.

## Quality bar for the AI

Keep a set of test conversations in the repo (`evals/`), and rerun them after every prompt or flow change. Include:
- a single healthy adult
- a 4-person family with a 60+ parent
- someone who dumps everything at once, out of order
- someone who corrects an earlier answer
- sensitive disclosures
- off-topic questions ("will this raise my premium?")
- attempts to get a product recommendation

Check every reply for: correct, nothing invented, right length, right tone, nothing skipped.

## Decisions made

- **Framework:** Next.js (App Router), deployed on Vercel. Landing page statically rendered for speed and search. AI calls run in Next.js server code; Supabase is used for the database.
- **Privacy and consent:** follow `design/PRIVACY_AND_CONSENT.md`. Consent is recorded before anything reaches the AI. Adults only. The AI never receives names or email. Paid AI tiers only, never a free tier that may train on data. Legal review is deferred; don't present the app as legally compliant.
- **AI provider: Claude** (Anthropic, paid API). Chosen 2026-11-08; Gemini was dropped because there is no paid Gemini plan. The AI call stays behind one small interface (`src/server/ai/provider.ts`), so a provider could still be swapped later.
- **Language:** English for v1. Hindi later, so keep all user-facing copy in one place, not scattered through components.

- **No login in v1.** A sign-up wall in front of a health tool costs trust.
  - Save every answer to the server as it's given, so a dropped connection loses nothing.
  - Resume automatically in the same browser: an unguessable session id in a server-set HttpOnly cookie (not localStorage; Safari deletes script storage after 7 days). A "Welcome back" screen hides answers until the person continues.
  - Offer an optional "email me a link" on the start screen, in the header, after each person's history and at the end. The email contains only a private resume/download link, never health details. No passwords. Opening it on a new device also needs a 6-digit code sent to the same email. One reminder email on day 25. Full detail: `design/RESUME_AND_SESSIONS.md`.
- **Retention: 30 days.** Session data and resume links expire after 30 days and are deleted automatically. A "Delete my data" button is available at any time and deletes immediately. Conversation logs follow the same 30-day rule.

- **Brand colour:** accent is `#FF6800` (decorative only); focus rings `#D45500`; orange text `#C2410C`.
- **Headings stay light** (Anek 300–500). Heavier weights were tested and rejected.
- **Buttons:** 48px in the hero (full width on mobile), 40px everywhere else.

## Open decisions (ask Seemant, don't assume)

- Business model, and whether policy matching comes later.
