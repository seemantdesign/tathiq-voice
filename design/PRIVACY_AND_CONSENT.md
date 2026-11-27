# Privacy and consent

Status: **Approved for build** (2026-11-03). These are product rules, not legal advice. A legal review is **deferred for cost reasons**; see "Open risk" at the end.

## Why

Answers are health data. They are sent to an AI provider whose servers are likely outside India. Under the IT Act SPDI Rules (in force until 13 May 2027) and the DPDP Act and Rules (main duties from 13 May 2027), that needs clear notice and recorded consent, and people must be able to withdraw it.

## Rules for the build

### 1. Consent before any question
- Tathiq's **first chat message** is the consent notice (code-owned copy, in `src/copy`):
  > Before we begin, a quick note on privacy. Your answers are saved privately and deleted after 30 days, or sooner if you ask. To understand them, Tathiq uses an AI service that runs outside India. We never share anything with insurers. [Read the privacy policy]
- One chip: **I agree, let's begin.** The composer is disabled until it's tapped (placeholder "Tap "I agree" to begin").
- On tap: save `consent_at` (timestamp) and `consent_version` (an id for this exact notice text) on the session, **before** anything is sent to the AI. Then "Thank you. To begin, how old are you?"
- **Nothing reaches the AI provider before consent.** The consent step and the intake questions are handled by code, not the AI.
- If the notice text changes, bump `consent_version`. A resumed session on an older version is shown the new notice again before continuing.
- **Withdrawing consent = Delete my data.** Same button, same immediate deletion.

### 2. Adults only
- If the age entered is under 18: "Tathiq is for adults, so a parent or guardian needs to fill this in. Please ask them to start it with you. They can add you to their declaration."
- Composer disabled ("Ask a parent or guardian to continue"); one chip: **I typed my age wrong**, which asks the age again.
- **The typed age is never saved** (not in the database, not in the log). Its bubble stays on screen in this open page only, so it doesn't look like the message failed; it's gone on reload or resume. Nothing more is saved for that session except the consent record.

### 3. Another adult in the family
- When the person being added is **18 or older**, after their age:
  > Does Sunita know you're recording her health history, and is she okay with it?
  - Chips: **Yes, she knows** · **Not yet** (pronoun from the relationship; "they know" for Spouse / Someone else).
- **Yes:** continue (gender if needed, then their history). Save `aware_confirmed_at` on that person.
- **Not yet:**
  > It's her health information, so please check with her first. Everything so far is saved, so you can come back after.
  - The "Email me a link" card, then chips **I've checked, continue** · **Skip Sunita for now**.
  - **I've checked, continue** sets `aware_confirmed_at` to that moment, even if it's after a resume days later. The earlier "Not yet" isn't stored.
  - **Skip removes that person completely:** no person record, and their messages are deleted from the log and the screen (everything from "Who are they to you?" up to the skip). In their place, a small centred divider: **"Skipped. Their details weren't saved."** (no name). Then "Do you want to declare for someone else?"
- **Children under 18** added by the user: no check. The adult user is their parent or guardian and consents for them.

### 4. Send the AI only what it needs
- The AI gets **relationship, age, gender, period, findings and recent messages**.
- It does **not** get names or the email address. Code uses labels like "Mother, 61" in the prompt and puts names back in when showing replies.
- If a user types a name inside an answer, it is sent as typed; we don't try to scrub free text.

### 5. AI provider terms
- **Paid tiers only, with real users, evals using real data, everything.** The free Gemini API tier may use prompts to improve Google's products and allow human review.
- Before launch, sign or accept each provider's data processing terms, and turn on the shortest retention available. Ask about zero data retention.
- Record the provider's own retention (Anthropic: up to ~30 days; Gemini paid: 55 days) in the privacy policy.

### 6. Privacy policy page (`/privacy`)
The copy is in `PRIVACY_POLICY.md`, the look in `privacy-reference.html`.
Plain language, linked from the consent message, the footer and the email dialog. It must say:
- what we collect (ages, gender, optional names, health history, optional email) and why (to build your declaration)
- who processes it: Supabase (database, Mumbai), the AI provider (named, outside India), the email service (named)
- that we never share it with insurers, and never sell it
- retention: deleted after 30 days, or immediately with Delete my data; the AI provider's own copy may last up to its stated period
- that you can delete anytime, and how to contact us (a named grievance contact and email; reply within 30 days)
- the date and version of the policy

### 7. Breach plan (write it down before launch)
- Tell affected users and the Data Protection Board without delay; full report within 72 hours (DPDP Rules, from May 2027).
- Report cyber incidents to CERT-In within 6 hours.
- Keep a one-page runbook in `docs/` with who does what.

## Open risk (deferred legal review)

- **Other adults' data.** The DPDP Act doesn't let one adult consent for another. The "does she know?" check is a safeguard, not full legal cover.
- **Consent wording** against SPDI Rules now and DPDP Rule 3 from May 2027.
- **Contract terms** with the AI and email providers for transfers abroad.
- **IRDAI** only matters if policy matching is added later.

Revisit with a lawyer before wide launch or by early 2027, whichever comes first.
