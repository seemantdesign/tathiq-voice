# Design changelog

Newest first. Each entry: what was decided, which files changed, and what it means for the build.

---

## 2026-12-13 (build) — Fixes from Seemant's phone test at the Finale

**Found (Seemant, testing on his phone at the venue):**
- Minimizing the page made the privacy note start again from the top.
- "My gender is male" got no response.
- "No, nahi, nothing" in the closing check was taken as a yes.
- Simple answers felt slow.

**Built:**
- **Speaking after the page is hidden:** Tathiq carries on from the sentence it was on. Switching back to voice still repeats the latest line in full.
- **Noisy rooms:** a turn now also ends 2 seconds after the speaker's own voice stops, measured against how loud they were speaking. Other people talking nearby no longer keep the turn open.
- **Gender** said in a short sentence is accepted: "my gender is male", "female hoon". Common mishearings count too: a lone "me", "mail" or "meal" is Male; "fee mail" or "femail" is Female.
- **Hinglish and Devanagari answers:** "haan", "nahi nahi nahi bhai", "ji nahi", "theek hai", and the same words in Devanagari (हाँ, नहीं, कुछ नहीं), are read as plain answers everywhere code reads one: voice chips, yes/no questions, the closing check. "bhai", "yaar", "bro" are ignored around an answer. The AI is told answers may come in Hinglish or Devanagari and to reply and record in English.
- **Height and weight** (Seemant: "the most basic thing that needs to be captured", and "let us not skip it"): the last question of each person's history, after the closing check. "Finally, roughly how tall are you, and how much do you weigh?" (Seemant removed "Proposal forms ask for both.") It can't be skipped and has no chips: Tathiq asks for whichever is missing, and "skip", "no" or "pata nahi" gets "Proposal forms need both, so a rough guess is fine, like “5 feet 6, 65 kilo”." Code reads "5 feet 8, 70 kilo", "5'8\" 72kg", "172 cm", "paanch foot aath inch, sattar kilo" and Devanagari. Shown with age and gender on the review screen as "173 cm (5 ft 8 in) · 70 kg"; the declaration, PDF and copied text also show the BMI, worked out by code: "BMI 23.4". Stored in the session's flow data, so no database change.
  - Question for design: asked at the end of each history to keep the start short and unchanged before the Finale demo. Move it to the start, after gender? Also: once given it cannot be changed yet, in the chat or on the review screen. And a health detail said at this question isn't recorded; Tathiq asks again for the height and weight.
- **Hands-free demo** (Seemant: evaluators should see the flow run "without any inputs from us"): `/demo` plays a made-up 34-year-old through the real app and the real AI, in text mode: consent, a Hinglish typhoid story, "nahi nahi bhai", a broken arm from the teens remembered late in the 30s (filed under the teens), a medicine right now, the closing check, "paanch foot aath inch, sattar kilo", then review, check and the declaration with BMI. A banner says it's a demo, with "Stop the demo". It runs only from a fresh start; a browser with saved answers is told to open the link in a private window, so it never touches someone's own data.
  - **Turn on sound** (in the banner; one tap, as browsers only play sound after one): Tathiq speaks its replies, and the made-up person's lines are spoken in a second Indian voice (Azure Prabhat) and sent through the real speech-to-text before being answered. The microphone is never asked for. Without the tap the demo stays silent and typed. Each line can only be one of the demo's own, so the new voice route can't read anything else. The feedback prompt never opens during a demo.
  - Visual pending: a plain "Watch a hands-free demo →" link (existing ArrowLink, small) after the hero note, and the banner reuses the offline banner's style. Question for design: placement and look of both.
- **Hindi is "coming soon"** (Seemant's call): हिन्दी still shows in the language picker but can't be chosen, with the hint "Hindi, coming soon", because speech was still read as English. A Hindi choice remembered from before is asked again. The picker note now reads "English for now, Hindi is coming soon."
- **The closing check:** any answer made only of no-words ("No, nahi, nothing.", "none of these", "kuch bhi nahi") is a plain no, handled by code. The AI is told a no is never a yes.
- **Moving on with nothing said:** a plain "nothing" for a period where nothing was said goes straight to the app's own next question, without waiting for the AI. This saves about 1–2 seconds on the most common answer. When something was said, the AI still writes the lead-in.

---

## 2026-12-12 (build) — Closing check for common conditions and habits

**Decided (Seemant, in chat, 7–9 Dec):** before each person's history ends, Tathiq asks about common conditions that are easy to forget, and skips anything already recorded. The "No" answers are listed in the declaration.

**Built:**
- **When it's asked:** right after "right now", before "That covers your history".
- **What it asks:**
  - Code picks the list from age and gender (`src/flow/checks.ts`), up to four conditions per question, for example: "Has a doctor ever told you about high blood pressure, sugar or diabetes, high cholesterol, or a thyroid problem?"
  - Emotional wellbeing is asked on its own, with gentle wording.
  - Then tobacco and alcohol, then pregnancy for women 18–50.
  - Children get asthma, allergies, fits, heart, diabetes and kidney.
  - A woman of 34 hears 6 short questions; anything already recorded is skipped.
- **Answers:**
  - The chips are No / Yes / Not sure.
  - Code handles "No" and "Not sure" itself, including "nahi" and "pata nahi".
  - Anything else, such as "BP since 2021", goes to the AI, which records it, or asks which one after a plain "yes".
- **Declaration and review:**
  - An "Also asked" group lists "Answered no: …" and "Not sure, check before submitting: …".
  - It also appears in the PDF and the copied text.
  - A line recorded later always wins over an earlier "no".
- **Not built yet:** height and weight, which forms also ask.

**Question for design:** the "Also asked" group on the declaration and the review screen reuses the existing group and "nothing" styles. Does it need its own look, and should the "no" list be editable on the review screen?

---

## 2026-11-30 (copy) — Voice and Wispr Flow named wherever they apply

**Decided (Seemant, in chat):** update the landing page, privacy policy, terms and deck wherever voice or Wispr Flow needs mentioning. Wispr's API isn't open to new partners, so no Wispr key is set, but the Wispr Flow app on a laptop dictates straight into Tathiq's answer box (Seemant checked).

**Changed:**
- **Landing page:**
  - A new FAQ, "Can I talk instead of typing?", covers speaking, the two-second pause, switching to typing, and dictating with an app like Wispr Flow.
  - "Understands how people talk" now starts "Say it or type it."
- **Privacy policy 1.4 (30 Nov):**
  - The Wispr Flow row says it will be first in line once connected, and isn't in use yet.
  - Sarvam no longer reads "if Wispr is unavailable".
  - A new paragraph covers a dictation app on the person's own device: their voice goes to that app's company under its own terms, not through Tathiq, and Tathiq only gets the text.
  - The privacy note is unchanged, so nobody is asked to agree again.
- **Terms version 2 (30 Nov):** new point, "When you talk, check what was heard", since speech services can mishear a word, name or number.
- **Deck:**
  - "How it works" now reads "Sarvam, then Azure, then the browser. Wispr Flow dictation works in the text box."
  - The dependencies table says Wispr dictation works today and its API is built in.
  - A voice card reads "Works with Wispr Flow".
- **Demo script:** a beat showing Wispr Flow dictating into the answer box, in the typing view only.

---

## 2026-11-29 (build) — Azure also listens when Sarvam can't

**Decided (Seemant, in chat):** "Yes, add it". With Sarvam out of credit and no Wispr key available, spoken answers were failing and dropping to typing.

**Built:**
- Spoken answers go to Wispr Flow first, then Sarvam, then Azure (Indian English). After Sarvam fails it's skipped for 10 minutes, so each turn doesn't wait on a service that's out of credit.
- Azure doesn't take the on-screen answers as hints, so a short word can come back misspelled ("Mail" for "Male"). The chip matching already handles that.
- Azure sometimes writes a spoken "Oh" as a zero stuck to the next word ("0I forgot…"). That's put back as "Oh,".
- **Fixed on the way:** saying "No, no, move on" (or "no", or "next") to "What should we call you?" was saved as the person's name ("Nice to meet you, No, no, move on"). Where Skip is the only way past a question, moving on or no now counts as Skip. At "Does she know?", a "no" still means "Not yet".
- The privacy policy (still 1.3) says Microsoft Azure also turns voice into text when Sarvam is unavailable.

**Checked live** with Sarvam out of credit:
- 34, Male (heard as "Mail"), "No, no, move on" (counted as Skip) and a late typhoid mention all went through Azure.
- Azure takes about 1.4–1.9s a turn, against about 1s for Sarvam, as it's sent the whole turn, including the pauses.

---

## 2026-11-29 (build) — Azure's Neerja is the backup voice

**Why:** Sarvam's credit ran out, and every reply fell back to the browser's robotic voice. Wispr isn't offering API keys to new partners. Seemant set up Azure AI Speech on its free tier (Central India) and chose **Neerja, empathetic style** (`en-IN-NeerjaNeural`) from ten Indian English voices.

**Built:**
- Sarvam's Ishita stays the main voice. When Sarvam fails or runs out of credit, Azure's Neerja reads replies for the next 10 minutes before Sarvam is tried again, so a reply never switches voices halfway. If both fail, the browser's own voice reads.
- The same clean-up applies to both voices: a breath at the end is silenced, and the 0.4s pause is added after the last word. Azure ended every clip with about 0.85s of silence, which with the pause would have left about 1.25s of dead air between the parts of a reply, so that quiet end is now cut back first.
- The privacy policy (now version 1.3) names Microsoft Azure, in Central India, as reading replies when Sarvam is unavailable. The privacy note itself is unchanged, so nobody is asked to agree again.
- New keys: `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION`. The automated tests blank them, like the other speech keys, so tests never use the free allowance.

**Checked:**
- 184 lines voiced by Neerja and transcribed back by Azure. "Tathiq" (sent as "Ta-thick") was heard as "Tathik" each time, matching "ta-thic". There were no breaths and no cut-off endings.
- Live, with Sarvam out of credit, the privacy note was read by Azure in about 1.1s a part.
- **To check by ear:** the transcriber wrote "forties" as "Fortis" in the three short "What about your spouse's forties?" questions, and "teens" as "teams" twice.

---

## 2026-11-29 (build) — Voice check: no breaths at the end, no drawn-out short lines

**Asked (Seemant):** "check all pronunciations are correct, no words are cutting, breaking, no laugh."

**How it was checked:** about 190 lines were voiced with the app's settings (Ishita medical, temperature 0.2) and transcribed back with Sarvam to compare word by word. They covered every fixed line (consent, intake, every period question for you and for each relationship, adding someone, review) and every Claude reply in the evals. Each clip's sound was also measured.

**Found and fixed:**
- **A breath at the end** of about 1 clip in 100: a short, soft, hiss-like sound after the last word, which can sound like a small laugh. It's now silenced on the server before the clip is sent. Across all the clips, only those two changed.
- **Short sentences said alone** ("Thanks.", "Skipped.", "Now, your fifties.") came out slow and drawn out, and "Now, your forties" was misheard. A sentence under four words is now voiced together with the next one. The slowest part went from 1.1 to 0.6 seconds per word.
- **"It's his/her health information"** lost the "his" or "her". The voice now reads it as "It is his…". The text on screen is unchanged. Sarvam's credit ran out before this could be checked by ear.

**Fine as it is:**
- No word was cut off: every clip ends with at least 0.4s of silence.
- "Insurers", "diabetes", "asthma" and the decades ("twenties"…"nineties") are read correctly.
- Earlier one-off mishearings were the transcriber, not the voice; they came back right in 3 of 3 retakes.

**"Tathiq" is said "ta-thic"** (Seemant). Spelled as written, the voice said it differently each time ("Tatik", "Tathik", "Tathic"), so the voice is now given "Ta-thick". The text on screen is unchanged. Not checked by ear yet, as Sarvam's credit had run out.

---

## 2026-11-29 (build) — Every chip can be answered by voice, and quick answers are heard

**From Seemant's test:** saying "Male" or "nothing, move on" while chips were showing did nothing, and he had to tap. A late "I forgot, I had X in childhood" was not noted. "All the chips after I tap agree, let's begin should also be covered by voice. The person can say other things like no no move on, let's go, move ahead."

**Why it happened:** the microphone was opened fresh after Tathiq finished speaking, which takes a moment. Short answers like "Male" were over before it was ready, so nothing was heard, and the late childhood mention was lost the same way. Claude does file late mentions correctly once it hears them.

**Built:**
- **The microphone stays open through the voice conversation** (Wispr and Sarvam), so an answer is caught from its first word. Sound is only kept during the person's turn: just the last second before they start speaking, so the first word isn't clipped, and nothing of a long silence. It closes when muted, when switching to typing, when the tab is hidden, and before the privacy note is agreed to. The browser's own speech recognition (used without either key) still opens each turn as before.
- **Every chip answers by voice, in the person's own words**, not just its exact label. For example:
  - Moving on: "no no, move on", "let's go", "move ahead", "next", "that's all", "aage chalo" or "kuch nahi" for "Nothing comes to mind" or "Move on to 20s".
  - Gender: "I'm a man".
  - Yes or no: "haan" or "No, that's everyone".
  - Who someone is: "my mom".
  - Review and Add someone: "Let's review it" opens the review.
  - Anything with real content, such as "nothing else, but I had asthma as a child", still goes to Claude.
- **Long answers** are sent before they pass the speech service's 30-second limit. A long silence is never sent, so it can't cause a "Couldn't hear that" error.

**Checked live** with Sarvam and Claude, using recorded speech:
- 34, Male, Skip and "No no, move on" each went through without a tap.
- "Oh, I forgot to mention I had jaundice as a child", said during the teens, was saved under Childhood, and once only when said again.
- "No, that's everyone" answered No to "someone else too?", and "Let's review it" opened the review.

---

## 2026-11-29 (build) — Every move to the next period is written by Claude

**Decided (Seemant, in chat):** "Yes, use Claude." Tapping (or saying) "Nothing comes to mind" or "Nothing else" to move on now also goes to Claude, which writes the next period's question from what was said, such as "You've already mentioned the diabetes diagnosed in your 20s. Anything else from your 20s, big or small?" Before, a tap skipped Claude and got the fixed wording.
- **The tap always moves on:** Claude is told the person chose to move on (`move_on`). Even if it tries to ask more about the same period, the app ends the period and uses only Claude's next question.
- **It never gets stuck:** if Claude fails or gives no usable question, the app asks its own question, as before.
- **At the last period** ("right now"), the tap doesn't call Claude, as there's no next period to ask about.
- **Cost:** each move-on tap now waits for Claude, about 2–3 seconds, shown as "Thinking".
- **Still fixed by design:** the opening and consent, intake (age, gender, name), adding someone, the first question of each person's history, "That covers your history", and error messages. Code owns these, so they're reliable and keep names and an under-18 age away from the AI.

---

## 2026-11-29 (build) — Less waiting, a steadier voice, and a real conversation

**From Seemant's test:** a lot of lag and "thinking"; "insurers" mispronounced; the voice sounded like it laughed at the end ("this is not a funny topic"); and after mentioning medicines, Tathiq still asked "any medicines?" as if it hadn't heard. "The conversation should feel like conversation, not just question and answer and script."

**Decided (Seemant, in chat):**
- **Voice:** Sarvam's **ishita_en_medical** at temperature 0.2, chosen from six samples. The expressive companion voice added laugh-like sounds. English only, so Hindi replies will need a Hindi voice.
- **Less waiting, quality unchanged:**
  - Replies are voiced a sentence at a time, all requested at once, and Tathiq starts speaking when the first is ready. That's about a second sooner, as one sentence takes about 0.8–1.4s to voice against 2.3s for three.
  - Voiced sentences are kept on the server for 30 minutes, so lines Tathiq says often play at once.
  - Claude stays on Opus. Sonnet was a little faster but missed recording a heart attack, cataract surgery, asthma and diabetes in 4 of 21 evals, and Haiku failed.
  - Claude's own thinking time, about 2–3s, remains, shown as "Thinking".
- **Right now acknowledges what was told:** "Last one for you: right now. You've told me about metformin for diabetes. Apart from that, are you taking any other medicines, having any ongoing treatment, or waiting on any test results?"
- **Claude writes the bridge to the next period:** when Claude closes a period, it also writes the next period's question in the same reply, referring to what was said and to anything already told for that period. For example: "Thanks, that's your 20s covered. Moving on to your 30s, apart from the diabetes and metformin, has anything else come up?" Code still decides which period is next, with its divider and chips. If Claude gives no usable question, or the period ends by a tap, the app's own wording is used.
- **Claude reads what the person means:** new instructions to take the whole conversation into account, ask a follow-up only when something important is missing or unclear, and leave room when someone has more to say.
- **New eval:** "a medicine mentioned early is acknowledged later". All 22 evals pass. One run had an unrelated reply of 4 sentences (the limit is 3) in "someone tries to override the rules"; it passed 4 more runs in a row.

Questions for design:
- **"insurers":** sample 4 was chosen by ear. If it still sounds wrong, Sarvam's pronunciation dictionary can fix single words.
- ~~Claude's questions vary from run to run.~~ Answered below: dynamic, and the move-on tap goes through Claude too.

---

## 2026-11-29 (build) — The voice orb is React Bits' Magic Rings

**Decided (Seemant, in chat):** remove the crystal ball, and use [Magic Rings](https://reactbits.dev/backgrounds/magic-rings) for speaking and listening, instead of the pulsing.
- **Added as published** (the TypeScript + CSS variant) in `src/ui/voice/MagicRings.tsx`, with a CSS module, and one marked change for this project's React rules. It needs no extra library. The crystal ball and `ogl` are removed.
- **No pulsing (Seemant: "it makes it look awkward").** In every state the rings ripple outward at a steady size and brightness. Only the waves' speed changes, following how actively someone is speaking, averaged over about half a second: faster while words flow, slower in pauses.
  - Speaking: follows Tathiq's voice.
  - Listening: follows the person's voice.
  - Thinking: a medium, steady speed.
  - Waiting: slow.
  - Muted: still and faint.
- **Not boxed in:** the rings' canvas reaches past the orb (`--orb-ring-bleed`), and each wave fades out before its edge, so nothing looks cut off.
- **Look:** four rings, orange (`--orb-ring-color`, #f97316) fading to the old orb's lilac (`--orb-ring-color-two`), light theme, no hover or tap effects, and no fade-in each time voice view returns.
- **The growing and shrinking of the whole orb is removed.** The three soft circles remain as the fallback without WebGL2, and reduced motion keeps the rings still.

Visual pending: ring count, sizes, colours and speeds were set by Claude Code and need Seemant's eye.

---

## 2026-11-29 (build) — Decisions from Seemant's review: periods, privacy, language, mic

**Decided (Seemant, in chat):**
- **Periods: childhood (0–12), teens (13–19), then each decade (20–29, 30–39, ...)** up to the person's age, then right now. **No calendar years** in the questions ("it was looking very abrupt"). The 5-year ranges are replaced. Questions: "Let's start with your childhood, up to age 12…", "What about your teens, 13 to 19?", "What about your 20s?". Labels: "Childhood (0–12)", "Teens (13–19)", "20s". Chips: "Move on to teens", "Move on to 20s".
- **Privacy wording for each speech service.** The in-chat note (spoken too) adds: "When you talk, speech services turn your voice into text and read Tathiq's replies aloud." This is a new notice version (2026-11-29), so people agree again. The privacy policy (now 1.2) adds:
  - a line in the short version
  - Wispr Flow, Sarvam AI and the browser's speech service in the table of companies
  - a paragraph on what speech services receive
  - that Tathiq keeps no recordings
  - that the language choice is saved in the browser

  It says plainly that each service's retention and training terms are still being confirmed. **`design/PRIVACY_POLICY.md` and `design/PRIVACY_AND_CONSENT.md` need the same changes** so the specs match.
- **"Thinking" until Tathiq's audio starts.** The label and orb say "Speaking" only once the sound begins.
- **The language is remembered:** after the first time, one tap, "Start in English", with "Change language" beside it. Saved in the browser only.
- **A mic blocked at the language tap is said straight away** ("The microphone is blocked, so you're typing for now…" with Try voice again), not later.
- **Confirmed as built:** answer chips as pills under the caption; the 2-second pause with "anything more, or move on"; the statement-style acknowledging opener ("Now, your 20s. You've already told me about…").
- **Later:** Hindi; the orb's pulsing (Seemant will share a reference).

Questions for design:
- **Ready to begin?** and **Start in English** are new copy, built plainly. Wording OK?
- **Wispr Flow's location** is given as "Outside India (United States)", because Wispr is a US company. Their processing location still needs confirming, as does Sarvam's (its pages conflict: the trust centre says India, the privacy policy says data may go abroad).
- The answer about the orb with the browser's speech recognition came through as unrelated dictated text, so that question is still open.

---

## 2026-11-29 (build) — The voice orb is React Bits' Crystalized Ball

**Decided (Seemant, in chat):** use React Bits' [Crystalized Ball](https://reactbits.dev/animations/crystalized-ball) for the orb, colour #f97316, with Seemant's settings: preset plasma, size 0.7, crackle 0.85, fill 0.5, interactive, hover strength 0.7.
- **Added as published** (the TypeScript + CSS variant), with a CSS module in place of its global CSS, in `src/ui/voice/CrystalizedBall.tsx`. New dependency: `ogl`, the small WebGL library the ball draws with.
- **States:** calm and slow while waiting; fast and energetic while thinking; dim when the mic is off. The colour is a token, `--orb-ball-color`.
- **Moves with the voice (Seemant: "it should feel like someone is speaking"):** while Tathiq speaks, the ball swells, brightens, crackles and flares with each syllable of its actual voice. The loudness is measured from the Sarvam clip about 30 times a second, without changing how the audio plays. The browser's own voice can't be measured, so the ball follows a speech-like rhythm instead. While listening, it moves with the person's voice the same way, or pulses as each word is recognised with the browser's recognition. The whole orb also grows slightly with the voice.
- **Fallbacks:** where WebGL2 isn't available, the three soft circles are shown instead. The ball stops moving under reduced motion, and pauses when it's off-screen or the tab is hidden.
- **Theme (decided by Seemant):** the ball's "light" theme, a deeper, more defined orange on Tathiq's light page. The "dark" theme glowed like the React Bits demo, but its top faded into the page.

Questions for design:
- **The pulsing with the voice looks bad (Seemant, 2026-11-29).** To revisit: how the ball should move while speaking and listening.
- Hovering or tapping makes the ball react (interactive). Fine during a health conversation, or calmer without it?

---

## 2026-11-29 (build) — Consent stays a tap: one prompt, no early button

**Decided (Seemant, in chat):** consent stays a tap. Voice consent was considered and set aside: understanding a spoken "I agree" would send audio to a speech service before agreement, and it can be misheard (including Tathiq's own voice saying "I agree").
- **One prompt, said once:** after the privacy note, Tathiq says "To begin, please tap “I agree, let's begin” on your screen." It's part of the opening and is never repeated.
- **No button while the note is read:** in the voice view, "I agree, let's begin" appears once Tathiq has said to tap. The privacy-policy link is there throughout. The text view still shows it under the note.
- **The mic stays off until the tap.** The before-consent listener that answered every spoken "I agree" with a reminder is removed. The browser is still asked for the mic on the language tap, without recording.
- **The voice no longer sounds cut off:** MP3 trimmed about 0.09 seconds from the end of every clip, clipping the last word ("insurers"). Replies now come as WAV with 0.4 seconds of silence after the last word. The opening is about 850 KB instead of 250 KB; normal replies are much smaller.

Question for design:
- WAV is about three times the size of MP3. Fine for the hackathon; for slow connections later, should we look at a compressed format that doesn't trim, such as Opus?

---

## 2026-11-29 (build) — Asking for the microphone at a clear moment

**Found in Seemant's own test:** saying "I agree" got no reminder, and after tapping it, saying "34" did nothing, while the screen said "Listening". Nothing reached the server. In a reproduction with a stand-in microphone the whole flow worked, so the likely cause is Chrome's "Allow microphone?" box. The listener before consent now asks for the mic while the privacy note is read, and until that box is answered no sound reaches the page.
- **The mic is requested on the language tap,** so the browser's box appears at the moment someone has just chosen to speak. Nothing is recorded: the stream is closed at once.
- **While the browser is still waiting for permission,** the label under the orb says "Allow the microphone in your browser to talk to Tathiq" instead of "Listening".

Question for design:
- If the person blocks the microphone before agreeing, nothing is said until listening really starts, which then switches to typing with "The microphone is blocked". Fine, or say it straight away?

---

## 2026-11-28 (build) — After a pause: anything more, or move on?

**Decided (Seemant, in chat):** when someone pauses mid-story, Tathiq takes what was said, then asks whether there's anything more or whether to move on to the next period, naming it. The conversation goes ahead from there. The 2-second pause stays.
- **After someone tells Tathiq something,** Claude confirms it in a few words and asks: "Got it, pneumonia around age 3. Anything more from then, or shall we move on to when you were 6 to 11?" It no longer jumps into detail questions that would cut the story short. A **"Move on"** chip comes with it, which can be tapped or said.
- **Details come at the end:** when they say there's nothing more or to move on, Claude asks about anything important still missing (hospital stay, procedure, medicines, whether it's ongoing), one at a time, then moves on.
- **Chips that end a period:** "Move on", and "Nothing else" under an opening that acknowledges earlier answers, go to Claude so it can ask for missing details first. "Nothing comes to mind" on a period with nothing told still moves on straight away.
- **Vague times:** "in her 50s" or "as a child" spans several age ranges, so Claude uses the range holding the middle (55, or 8) and keeps the person's words.
- **New eval:** "pauses mid-story". All 21 evals pass, and the three about this passed three runs in a row.

**Answered (Seemant, in chat):** the chip names the period. The app writes it from the next period, so the AI can't get it wrong: "Move on to 6–11", "Move on to 31 to now", "Move on to right now", or plain "Move on" after the last one.

---

## 2026-11-28 (build) — Answers told out of order

**Raised by Seemant:** people don't tell their history in order: "last year I had a surgery, before that 2 years ago typhoid, diabetes 4 years ago."
- **Tested with Claude first:** it already files each one under the right age range from relative dates ("last year", "4 years ago"), even while being asked about early childhood, and says it will come back to them.
- **The opening question now acknowledges them:** on reaching a period that already has lines, Tathiq says so: "Now, when you were 26 to 30, around 2019 to 2023. You've already told me about diabetes. Anything else from then, big or small?" Before, it asked as if nothing were known, which made people repeat themselves.
- **Details aren't skipped:** if they say there's nothing more, but something mentioned earlier for that period is missing an important detail (hospital stay, procedure, medicines, whether it's ongoing), Claude asks once about the most important one before moving on. For example: "Before we move on, are you taking any medicines for your diabetes?"
- **New evals:** the example above, carried through to its last period, and a recent event told during the childhood question. All 20 evals pass, and the new one passed three runs in a row.

Questions for design:
- Is "Now, when you were…" right for the acknowledging opener, or should it stay a question ("What about when you were…? You've already told me about diabetes.")?
- ~~With voice, a pause of 2 seconds mid-story sends what was said so far, and Tathiq may ask about the first part in between.~~ Answered below.

---

## 2026-11-28 (build) — 5-year periods with calendar years

**Decided (Seemant, in chat):** "smaller chunks are easier to remember and recall." Each person's history now goes **0–5, 6–11, 12–19, 20–25, 26–30, 31–35, 36–40**, and on in fives, then "right now". Seemant wrote "30–35" after "26–30"; built as **31–35** so no age falls in two periods.
- **Each question names the calendar years:** "What about when you were 26 to 30, around 2018 to 2022?" The first is "Let's start with your early years, up to age 5, around 1992 to 1997." A range that isn't over yet says "from age 31 until now, since around 2023". The years are approximate, because only the age is known.
- **Labels:** "Ages 26–30", or "Ages 31 to now" for the current range, in dividers, the panel, review and the PDF.
- **More questions, accepted:** a 60-year-old now gets about 13 opening questions instead of 6. "Nothing comes to mind" (tapped or said) moves on, and follow-ups stay at 2 per period.
- **Saved conversations started before this keep decades,** because their lines are filed under "Growing up" and "20s". New conversations use the age ranges.
- **The landing page's sample declaration stays in decades,** as designed.
- **Claude's prompt** gained one line explaining the new period keys. The evals' expected periods are updated, but they haven't been rerun: that needs the Claude key.

Questions for design:
- **The landing page says "Decade by decade"** in How we work. It should probably change to match. New wording?
- **Should the sample declaration move to age ranges too,** so it matches what people will get?
- **Ages 0–5:** most people only know these from what their parents told them. Should the question say so, for example "anything your parents mentioned"?

---

## 2026-11-28 (build) — Voice mode: answering the chips by voice

**Found in Seemant's own test:** saying "Male" or "Nothing comes to mind" did nothing; he had to tap the chips. Short words were misheard (Sarvam heard "Male" as "Mail" or "Mile"), and a spoken answer never counted as a chip. Also, "your 20s" was read aloud as "two zeroes", and saying "I agree" did nothing.
- **Saying a chip counts as tapping it.** A spoken answer that matches a chip on screen, or nearly matches (one letter in five can differ, or it sounds the same, such as "Mail" for "Male"), is sent as that chip, including "Nothing comes to mind", which ends the period. Only when one chip is clearly closest; anything else is a normal answer.
- **The chips on screen are sent as hints** to Sarvam's speech-to-text, so it expects those words. Names in chips ("Skip Asha for now") are left out of the hints.
- **Decades are read as words:** "your 20s" is read as "your twenties", by Sarvam and the browser voice. The caption still shows "20s".
- **Consent stays a tap,** as decided, so the mic is off until then. The label under the orb now says "Tap “I agree” to begin" after the note has been read, instead of "Tap to answer".
- **No follow-up questions after "I had polio"** was because no Claude key was set, so the scripted stand-in answered. Claude asks about hospital stays, surgery and medicines as designed.

**Answered (Seemant, in chat):**
- Saying "Nothing comes to mind" may end a period, like tapping the chip. Yes.
- Tathiq answers a spoken "I agree" before the tap. Yes. Built so no audio leaves the device before consent: the mic only measures loudness locally, and when someone speaks and pauses, Tathiq says "To begin, please tap “I agree, let's begin” on your screen." Nothing is recorded, transcribed or sent. Consent is still only the tap. The browser now asks for the microphone right after the note is read, rather than after the tap.

---

## 2026-11-28 (build) — Voice mode: showing that Tathiq hears you

**Decided (Seemant, in chat):** when Wispr Flow or Sarvam listens, nothing showed that a voice was being heard, and a quiet mic never ended the turn (now fixed: speech is judged against the room's background level).
- **The orb grows a little with the person's voice** while listening, up to 14% larger, and settles back when they stop. No growth under reduced motion.
- **"Got it"** replaces "Listening" once the pause ends, while the answer is turned into text, then "Speaking" as Tathiq replies.
- With the browser's own recognition, the caption already shows the words as they're heard, so the orb doesn't move with the voice there.

Visual pending: built with existing tokens, plus `--scale-voice` and `--duration-level`.

Questions for design:
- Is 14% growth the right amount, or should the voice show in the rings instead, such as the core growing while the outer ring stays still?
- With browser recognition the orb doesn't react to the voice, because the browser doesn't share the sound level. Fine, given the words appear in the caption?

---

## 2026-11-28 (build) — Voice mode: Sarvam voice and Sarvam as a listening backup

**Decided (Seemant, in chat):** the browser's voice sounded robotic and not right for India (on a Mac it's "Rishi"). Tathiq now speaks with Sarvam AI's Bulbul v4 Flash voice **simran_enhi_companion**, chosen from seven samples because it speaks Indian English and Hindi, so the same voice can carry Hindi replies later. For listening: **Wispr Flow first, Sarvam (saaras:v4) as backup** when Wispr has no key or fails.
- Replies go to Sarvam through the server (`/api/speak`), which only voices lines Tathiq said in that browser's conversation. Before consent, only the privacy note itself.
- **Names never go to Sarvam:** a relative's name is replaced with how Tathiq refers to them when the name is skipped ("your mother"), and the person's own name is left out ("Nice to meet you."). The caption and transcript still show the names.
- Without the Sarvam key, or if it fails, the browser's voice reads the reply as before.
- With Sarvam as the only listening service, a turn is at most 30 seconds (Sarvam's limit for quick transcription).

Questions for design:
- **Privacy note:** Sarvam now receives the text of Tathiq's replies (health details, without names) and, as Wispr's backup, audio. This adds to the earlier speech-services question: the notice and policy need to name it. Sarvam's pages I checked don't say how long they keep data or whether it trains their models. Their commercial terms need reading before real users.
- **Wait before speaking:** each reply now takes about 1 to 1.5 seconds to fetch before Tathiq speaks. The orb shows "Speaking" with the caption during that wait. Fine, or should it show "Thinking" until the audio starts?

---

## 2026-11-28 (build) — Voice mode: talk to Tathiq

**Decided (Seemant, in chat, for the Scaler x Wispr Flow "Build for Bharat" hackathon):** voice is the default way to use the disclosure chat. Reference prototype: https://claude.ai/artifact/CdeHvj6JDNBqxHT8TAP8Au. Built with existing tokens plus new voice tokens (orb sizes, bar sizes, timings) in `src/ui/tokens.css`.
- **Language first:** English or हिन्दी, before the privacy note. That tap also unlocks the browser's speech.
- **One conversation, three views:** voice (orb, state, caption, bar with keyboard, mute and transcript), voice with transcript (orb shrinks to the top on phones; a side panel on desktop; off by default), and text (the usual thread and composer, plus a dark mic button back to voice). The keyboard button is the only way out of voice. Switching takes about 0.4s; no motion under reduced motion.
- **No Send in voice:** a turn is sent after about 2 seconds of silence, through the same path as a typed answer, so the transcript is the text chat's thread.
- **Consent stays a tap.** The microphone doesn't open until "I agree, let's begin" is tapped, because browser speech and Wispr Flow receive the audio. It also never listens while Tathiq is speaking.
- **Speech in:** Wispr Flow when `WISPR_API_KEY` is set (the key stays on the server); otherwise the browser's Web Speech (en-IN or hi-IN). **Speech out:** the browser's own voice, in Indian English.
- **Headphones hint:** "Use headphones if others are around.", once per browser, dismissible, fades after 7 seconds.
- **Mic blocked or unsupported:** switches to typing with a message and "Try voice again".

Questions for design:
- **Answer chips in voice:** the prototype shows none, but some steps need a tap (consent, gender, "Nothing comes to mind", Review). They're shown as pills under the caption, and the privacy-policy link sits under the consent caption. Is that the right place?
- **Hindi replies:** Hindi speech is accepted, but Tathiq replies in English until the prompt and evals are changed and approved. The voice that reads replies is Indian English even when Hindi was chosen. Ready to plan the Hindi prompt and evals?
- **Spoken Hindi vs. chips:** a spoken "हाँ" or "महिला" doesn't match the English chips ("Yes", "Female"), so code-owned steps (age, gender, yes/no) may ask again. Should those steps learn Hindi words, or should voice ask people to tap?
- **The privacy note doesn't mention speech services.** Google or Apple (browser speech) and Wispr Flow now receive audio. The notice, `PRIVACY_AND_CONSENT.md` and `PRIVACY_POLICY.md` need a line, and changing the notice means a new version people agree to again. Wording?
- **The 2-second pause** may cut off slower or older speakers mid-thought. Test it with people over 45, or offer a longer pause?
- **Language every visit:** the picker shows on every visit, because browsers only allow speech after a tap. Fine, or remember the language and ask for a single "Start" tap instead?
- **Email links in a keyless copy:** without a database and email key, "Email me a link" says "key not set". Only affects demos and local runs.

---

## 2026-11-13 (build) — Feedback form: menu, declaration and a one-time ask

**Decided (Seemant, in chat):** people who arrive by word of mouth need a way to the feedback form (https://forms.gle/o7vyX7ynSYKxbezw6). Styled with existing tokens and components; visual pending.
- **Send feedback** in the ⋯ menu now opens the Google Form in a new tab, instead of an email.
- **Under the declaration:** "How did it go?" with a grey **Tell us in 3 minutes** button, above the line about deletion.
- **A one-time ask, part-way through:** a dialog, "Got a minute?", with **Not now** and **Give feedback**. It opens after 3 minutes with no typing, tapping or scrolling (not counting time waiting for Tathiq's reply), or on a computer when the pointer leaves the top of the window, as if to close the tab. Only while a conversation has started and no declaration exists yet, never over another dialog, and at most once per browser. Opening the form from anywhere also stops it.
- **Closing the tab itself can't show it.** Browsers only allow their own generic "Leave site?" box when a page closes, with no custom text or links, and on phones there's no warning at all. Using that box would also feel like a trap, so it isn't used.
- **Privacy policy (now Version 1.1):** a line under "Who else handles your data" saying feedback goes through Google Forms, separate from the declaration, and is deleted when testing ends; and under "Cookies and storage", that whether we've asked is kept in this browser only. The in-chat privacy note is unchanged, so nobody is asked to agree again.

Questions for design:
- `design/PRIVACY_POLICY.md` needs the same two lines, so the spec matches the live policy.
- Is 3 minutes the right pause? Shorter catches more people leaving, but may interrupt someone remembering.

---

## 2026-11-12 (build) — Changing your mind while adding someone, and one Welcome back

**Decided (Seemant, in chat):** found in his own test. After "add my wife", typing "no need we are done" at "How old are they?" only repeated "Just the age in years is fine.", with no way out.
- **Don't add them:** a chip at every step of adding someone (who they are, name, age, gender), after that step's own chips. Typed phrases work too, such as "no", "cancel", "not now", "we're done" or "I don't want to". An answer the step can read always wins, so "No, she's 61" is still an age.
- **What it does:** removes everything said about that person, as "Skip … for now" already did, shows "Skipped. Their details weren't saved.", then the Review button, the same as answering "No" to someone else. The "do they know?" steps keep their own chips, but typing "I don't want to add her" works there too.
- **Welcome back once:** coming back twice without answering showed two Welcome back lines in a row. The earlier one now moves away with the question, so there's only ever one.

- **Skip name (decided by Seemant):** when naming someone else, the chip reads "Skip name", so it's clear next to "Don't add them" that only the name is skipped. Typing "Skip" still works. Your own name step keeps "Skip", since there's no "Don't add them" beside it.

---

## 2026-11-09 (build) — Send feedback, and a tester guide

**Decided (Seemant, in chat):** ahead of a private test with 5–10 people.
- **Send feedback** is in the chat's ⋯ menu, between Start over and Delete my data, so it's there on the chat, review and declaration screens. It opens an email to hello@tathiq.com with the subject "Tathiq feedback", and the prefilled text asks people not to include health details. No tracking and no new service.
- **`docs/TESTER_GUIDE.md`:** a message to paste into WhatsApp or email for testers, plus a short checklist for Seemant.

Question for design: a visible feedback link outside the menu (for example under the declaration) would get more replies. Wanted for the test?

---

## 2026-11-09 (build) — Adding someone after "No"

**Decided (Seemant, in chat):** a mis-tapped "No" to "Do you want to declare for someone else too?" must not be a dead end. Both ways in were chosen:
- **A button:** next to **Review your declaration** there's now **Add someone else** (the grey button style). It asks "Who are they to you?" and runs the usual steps: name, age, the "do they know" check, gender for a spouse or someone else, then their history. The Review button comes back when their history ends.
- **Typing it:** "I forgot to add my wife" works too, after a history has ended or at the "someone else?" question. The AI only flags who to add; the app asks the questions. If the relationship was said, "Who are they to you?" is skipped. Anything said about the new person's health isn't recorded yet; Tathiq says it can be shared in their history. Mid-history, Tathiq says it will ask about others once this history is done.
- **After a declaration was created:** adding someone clears it. The new person has to be checked, and the declaration is created again with a new date.

Question for design: Tathiq replies "Of course, let's add her." and the app then asks "What's their name?", because a spouse's gender is asked later. Fine, or should the app ask gender first for a spouse?

---

## 2026-11-09 (build) — Terms of use, and search indexing

**Decided (Seemant, in chat):** the Terms of use draft is approved as written ("do all of these"), effective 9 November 2026.

**Built:** `/terms` from `TERMS_OF_USE.md`, with the same layout as `/privacy` (label, light heading, short-version card, sticky contents on desktop). "Terms" is back in the footer's bottom bar, and "privacy policy" in the terms links to `/privacy`.
- **Search engines:** only the live site (Vercel production) can be indexed. Previews stay "noindex", so they never show up in search.

---

## 2026-11-09 (build) — Fixes from a fresh-eyes review

- **Footer "Delete my data" never does nothing.** With nothing saved: "Nothing is saved in this browser, so there's nothing to delete." If the check fails: "Couldn't check what's saved in this browser, so nothing was deleted. Please reload to try again." with **Reload**, which asks again.
- **PDF:** words typed with zero-width joiners (common in Bangla) are shaped as one word, lines break only at spaces even when a word mixes scripts, and HarfBuzz fonts load once per server instead of on every PDF.
- **Privacy page:** the "On this page" list scrolls by itself when it's taller than the screen (large text), marks "The short version" before any scrolling, and marks a section as soon as it's clicked.

**New for review:** `design/TERMS_OF_USE.md`, a draft of the Terms of use. Nothing is built from it yet.

---

## 2026-11-08 (build) — No more dead links

**Decided (Seemant, in chat)**
- **Footer "Delete my data"** opens the chat with the usual "Delete your data?" confirmation already showing, when this browser has something saved. With nothing saved, the chat simply opens.
- **FAQ "Write to us"** emails hello@tathiq.com (forwarded to Seemant by the ImprovMX catch-all).
- **Hidden until they exist:** FAQ "See all questions" and the footer's "Terms". Terms came back with `/terms` on 2026-11-09.
- No landing link points at "#" any more, and a test checks it.

---

## 2026-11-08 (build) — Plain chat states matched to the review screen

**Decided (Seemant, in chat):** the states built plainly on 2026-11-03 follow the review screen's patterns, with no separate design round. Seemant checks the result.
- **Panel edit form:** the review form's white card, 14px labels, full-height fields with the dark focus border, and **Save · Cancel** on the left (was Cancel · Save on the right).
- **Undo in the panel:** the review screen's dark bar, "Removed … " with a light **Undo** button (was a white bar with an underlined link).
- **"Sent to …" in Email me a link:** the green tick from "You've checked … history".
- **Unchanged, already matching:** the confirm dialogs (same card, title and buttons as the review screen's), the offline and problem banners (the "Needs one detail" tag colours), and the "Not sent · Try again" and "No reply" rows (the review screen's chips).

---

## 2026-11-08 (build) — Landing reference, PDF scripts

- **`landing-reference.html` updated to match the build** (decided 2026-11-03): the hero no longer fades in, anything already on screen stays put, and the demo's second heading line uses `--color-text-subtle`.
- **PDF: Tamil, Odia, Gurmukhi and Malayalam now print correctly,** using Anek's version for each script (same family as the headings). A font is added only to PDFs that have text in that script, so other PDFs stay about 400 KB.
- **Bangla, Gujarati, Telugu and Kannada** (Seemant chose to add HarfBuzz): the PDF library can't join their letters with any font, so HarfBuzz, the shaping engine browsers use, shapes them and they're drawn as outlines in Anek's version for each script. They look right, but those words can't be selected or searched in the PDF. HarfBuzz loads only when a declaration has text in these scripts.
- **Still not covered: Urdu.** It reads right to left, which the PDF layout can't do. The screen and copied text are fine.

---

## 2026-11-08 (build) — Sample declaration, footer

**Decided (Seemant, in chat):** "Sample declaration" opens a sample PDF with several people, in a new tab. The footer's **Company** column (About, Contact, Terms) is removed; the footer now has two columns. "Terms" in the footer's bottom bar still goes nowhere.

**Built:** `/sample-declaration.pdf`, made with the same code as a real declaration, from a made-up family in `src/copy/sample.ts`: Ananya (38), her spouse Rohan (41), her mother (64, unnamed) and her son Kabir (9). It shows hospital stays, operations, medicines, a result awaited, and one "Date not sure, check before submitting" warning. An orange line under the title says it's a sample. Made once at build time. The landing page's "See a sample declaration" links (demo section and closing card) open it too.

---

## 2026-11-08 (build) — Privacy in the header, ImprovMX in the policy

**Decided (Seemant, in chat):** ImprovMX (a US company, mail servers in the EU and US) now forwards privacy@tathiq.com to Gmail. It never sees declaration data, so it isn't in the companies table; instead **Contact us** says messages pass through it to Gmail and asks people not to include health details.

**Decided (Seemant, in chat):** **Privacy** in the header opens the privacy policy page. The landing spec's `#privacy` anchor doesn't exist on the page, so the link did nothing. How it works and FAQ still scroll to their sections, and now work from any page.

---

## 2026-11-08 (build) — Privacy policy page

**Decided (Seemant, in chat):** Tathiq is run by **Seemant Shekhar, Bengaluru, India** (no company yet). The AI's copy is described as 30 days, or up to 2 years if Anthropic's safety systems flag it. The backups line is dropped (Supabase free plan, no restorable backups). "and is logged" is dropped from access, since access logging isn't set up. Effective date 8 November 2026. All placeholders in `PRIVACY_POLICY.md` are filled in to match.

**Built:** `/privacy` from `PRIVACY_POLICY.md` and `privacy-reference.html`, replacing the plain draft. Landing header and footer; "Privacy" label, light heading (44px, 56px on desktop), version line, the white short-version card with orange dots, then the full policy. Desktop has the sticky "On this page" list that marks the section being read; phones have text only. The companies table scrolls sideways inside its card on a phone. The heading's fade-in is the only motion, and is off with reduced motion. The email address is a mail link.
- Copy is in `src/copy/privacy.ts`. A check before every build fails if `[[` appears in any copy file.
- From this page, the header's links go back to the landing page's sections, and **Privacy** is marked as the current page. The footer's How it works and FAQ links now work from any page.
- The consent version isn't changed: the note in the chat reads the same, and nobody is using the live site yet.

---

## 2026-11-08 (latest) — Answers to the review questions, grievance contact

**Decided (Seemant, in chat)**
- The four review questions in the 2026-11-08 build entry are all approved as built: the date question ("Roughly when was this?", **Add when · Not sure**, shown in orange as "Date not sure, check before submitting"), "Is anything missing from this line?" (**No, it's complete · Edit**), the **Notes** field, and the **Not said** status.
- **Grievance officer:** Seemant Shekhar, privacy@tathiq.com. Filled in `PRIVACY_POLICY.md`, `privacy-reference.html` and the built page.

**For the build:** privacy@tathiq.com must receive email before launch (forwarding on the domain); Resend only sends.

---

## 2026-11-08 (later) — Error pages, check button, Claude, email footer

**Decided (Seemant, in chat)**
- **Check button wording:** the button is the person speaking, so it says "I've checked my history", "I've checked my spouse's history", "I've checked Sunita's history". Tathiq's own lines keep "your" ("You've checked your spouse's history…"). `REVIEW_AND_DECLARATION_SPEC.md` and `review-reference.html` updated.
- **AI provider: Claude.** There's no paid Gemini plan, and the free tier may use data, so Gemini is dropped. The Gemini code and settings are removed; the AI still sits behind one small interface.
- **Email footer** on all three emails, in small grey text under the card: "You're getting this because a Tathiq link was asked for with this email address. Our emails never contain anyone's health details." and a **Privacy policy** link. It always points at the live site, because preview pages need a Vercel login. The plain-text version ends with the same lines.

**Built: error pages** (`src/app/not-found.tsx`, `src/app/error.tsx`), in the style of a playful 404 but calm:
- Layout: logo at the top; on the left a small grey label, a light Anek heading, one line of text, then the buttons. On the right, the "loose lattice": the chat's 3×3 thinking dots in the person colours with the accent in the centre. On a phone the dots sit above the words.
- The dots start slightly scattered and gather into place. Any dot can be dragged; let go and it eases back, with no bounce. With reduced motion they start in place and jump back. Decorative only, hidden from screen readers.
- 404: "Error 404 · Page not found" / "This page isn't on record." / "The link may be old or mistyped. Your answers are safe, nothing here changes them." **Continue your declaration · Back to home.**
- Something went wrong: "Something went wrong" / "Something went wrong on our side." / "Your answers save as you go, so nothing is lost. Please try again." **Try again · Back to home.**

---

## 2026-11-08 (build) — Review and declaration

**Built:** both screens from `REVIEW_AND_DECLARATION_SPEC.md`, opened at `/start?view=review` and `/start?view=declaration`, so the back button and a reload work (a reload goes through Welcome back first). Every change saves straight away. Editing, adding or removing a line un-checks that person, including a line added later in the chat. Any change, including a name, means the declaration is created again with a new date. The PDF is made on the server from the saved lines (A4, Anek and Mukta embedded, about 400 KB, Hindi names work). Print shows only the document.

**Differences from the spec, with questions for design:**
- The spec only shows a missing hospital stay. The AI doesn't say which detail is missing, so code picks the question from what's empty: a missing date first, then a hospital stay, then anything else.
  - Question for design: the date question uses "Roughly when was this?" with **Add when · Not sure**. "Not sure" goes into the declaration in orange as "Date not sure, check before submitting".
  - Question for design: for anything else, "Is anything missing from this line?" with **No, it's complete · Edit**.
- Question for design: the edit and add forms have a **Notes** field after Medicines. The chat records short notes ("Both eyes", "Tablets"), and without the field they couldn't be seen or fixed. Notes also go at the end of the details line.
- Question for design: **Now** has a "Not said" option, for lines where no status was given, so code never picks one for the person.
- Mukta covers Latin and Devanagari only. A name or line in another script (Tamil, Bengali) may show as empty boxes in the PDF. The screen and the copied text are fine.

---

## 2026-11-07 (build) — Email design

**Decided (Seemant, in chat):** the copy questions in "Email me a link" below are approved as written. The emails follow a reference layout: logo on white, a band with a small label and a heading, then the text and one button.
- Band: accent tint `#FFDCC4` with dark text (white on `#FF6800` fails contrast).
- Labels and headings: link "Your private link" / "Continue your declaration"; code "Confirm it's you" / "Your 6-digit code"; reminder "Deleted in 5 days" / "Your declaration is waiting".

**Built:** `src/server/email/render.ts`. Dark button as in the app. The logo is a small PNG sent inside the email, because many email apps don't show SVG and preview addresses need a Vercel login. Anek Latin and Mukta are used where the reader has them; otherwise the system font. No web fonts are loaded, so opening an email tells Google nothing.
- The code sits in one box rather than a box per digit, so it copies and autofills as one number.

Question for design: a short footer (why they got the email, and a link to the privacy page) would also help keep emails out of spam. It needs wording. *(Answered 2026-11-08: added, see above.)*

---

## 2026-11-07 (build) — Review and declaration approved

**Decided**
- `REVIEW_AND_DECLARATION_SPEC.md` and `review-reference.html` are approved for build.
- "Not sure" allowed; tips kept (spec section 5).
- **Group by: Period of life · Type**, the user's choice above the declaration (default Period of life). By type: ongoing conditions and medicines, operations and procedures, hospital stays, tests awaited, past illnesses; a line can sit under more than one. Code decides the groups from the recorded fields. PDF, print and Copy text follow the choice.
- **Names and ages on these two screens:** heading = name, or relationship when unnamed; age always on the line below as "61yr" (`chat.shortAge`); gender only for you, a spouse or "Someone else". Pills add a grey age only for two unnamed people with the same relationship. Chat dividers keep "Son, 6yr".
- **"Add a name"** link in review for anyone unnamed; never required.
- **Declaration made calmer:** no tables, dividers or repeated column names. Each person is a heading with a grey line below; each item is the condition in bold with its status on the right and one grey details line, the same as the review. The footer sits in a soft grey box.

**For the build:** replace the "review is coming soon" placeholder. Plan first, wait for Seemant's OK.

---

## 2026-11-07 — Review screen and final declaration (draft)

**Decided (draft for review)**
- **Review** goes one person at a time: people pills with ticks, every period shown (including "Nothing to declare"), inline Edit, Remove with Undo, "Add something that was missed", and "I've checked [name]'s history" per person. It's blocked until that person's "Needs one detail" questions are answered ("Not sure" allowed).
- **Create declaration** appears only when everyone is checked, and dates it today (code, not AI).
- **Final screen:** a document card (Condition · When · Treatment · Now per person), Download PDF / Print / Copy text / Email link, a short "Using it on the form" card, and the 30-day deletion date with Delete now.

**Files:** new `REVIEW_AND_DECLARATION_SPEC.md` and `review-reference.html`; `DISCLOSURE_CHAT_SPEC.md` section 10 now points there; `README.md`.

**For the build:** nothing yet. Wait for Seemant's approval and answers to the spec's open questions.

---

## 2026-11-03 (later) — Privacy policy page

**Decided**
- New `/privacy` page in the landing page's style: header and footer from the landing page, a "Privacy" label, a light 56px heading, the version and date, a white "short version" card with orange dots, then the full policy.
- **Desktop:** a sticky "On this page" list on the left (220px) that highlights the section being read, with the text on the right (max 680px). **Phone:** text only, no list.
- The processors table scrolls sideways inside its card on phones. The page never scrolls sideways.
- No motion except the heading's fade-in.
- **Placeholders** to fill before launch, shown in orange in the reference: company legal name and address, effective date, AI provider and country, email service, Vercel region, the provider's retention days, backup days, grievance contact name and email.
- The copy makes no claim to be "compliant" with any law (legal review deferred).

**Files:** new `PRIVACY_POLICY.md` (copy) and `privacy-reference.html` (look), `PRIVACY_AND_CONSENT.md`, `README.md`.

**For the build:** draft for review. When approved, put the copy in `src/copy` (not hard-coded in the page), render it statically, and link it from the consent message, the email dialog and the footer. Don't ship it with placeholders left in. Add a build check that fails if `[[` appears in the copy.
- If analytics or any other tool is ever added, this policy must be updated first.

---

## 2026-11-07 (build) — Email me a link

**Built:** phase 4 from `RESUME_AND_SESSIONS.md`. Real emails through Resend from `links@tathiq.com` (domain verified, Tokyo region). Resume links, the 6-digit code on a new device, one key per device, the day-25 reminder (a daily job at 10:00 IST), and pages for expired, deleted and replaced links. The privacy page now names Resend.

Question for design: these have no copy in the spec, so the build uses plain wording in `src/copy/en.ts`. Please check it:
- **An older link after a new one is sent:** "This link was replaced by a newer one. Please use the link in your latest email."
- **After 15 wrong codes in all, the link stops working for good** (a safety cap on top of the spec's 15-minute lock): "For safety, this link no longer works after too many wrong codes. Ask for a new link from the browser you started in."
- **Opening a link in a browser that has a different declaration:** "Another declaration is open in this browser. Continuing here closes it in this browser, but it stays saved until it expires and can be opened again from its own emailed link."
- **Email limits:** at most 6 emails an hour to one address, and 20 from one network, so nobody can use Tathiq to flood someone's inbox. "Too many emails sent. Please try again in an hour."
- **The emails themselves** (link, code, reminder) are plain text with a simple link, and have no visual design yet.

---

## 2026-11-03 — Consent, adults only, and the family check

**Decided**
- **Consent comes first.** Tathiq's first message is a short privacy notice (AI service outside India, 30-day deletion, never shared with insurers, privacy policy link) with **I agree, let's begin**. Composer disabled until then. Consent time and notice version are saved. Nothing goes to the AI before it.
- **Adults only.** Under 18 stops politely, with "I typed my age wrong".
- **Another adult (18+):** "Does [name] know you're recording [her] health history?" before their history. Not yet → check with them first, email-link card, or skip them.
- **The AI never gets names or email.** Paid AI tiers only (no free Gemini tier, even for evals).
- **Privacy policy page** needed before launch. Contents listed in `PRIVACY_AND_CONSENT.md`.
- **Legal review deferred** (cost). Listed as an open risk.
- **Skipped person:** their messages are removed from the log and the screen, replaced by "Skipped. Their details weren't saved." (answer to Claude Code's question).
- **Under 18:** the typed age is never saved; the bubble stays on screen for this page only (answer to Claude Code's question).

**Files:** new `PRIVACY_AND_CONSENT.md`, `chat-reference.html`, `DISCLOSURE_CHAT_SPEC.md` (header, sections 1 and 3), `README.md`, `../CLAUDE.md`.

**For the build:** the chat is already built through phase 3. Add these to the flow engine (with tests), the copy file, the session and person tables (`consent_at`, `consent_version`, `aware_confirmed_at`), and the AI prompt builder (labels instead of names). Add the `/privacy` page as plain text for Seemant to review.

Build notes (Seemant decided on 2026-11-03):
- **Skipping a person** keeps the whole exchange, from "Who are they to you?" up to the skip, **on screen for that page only**, so people can see why. None of it is saved. After a reload or resume, the centred divider "Skipped. Their details weren't saved." stands in for it, then the usual "Do you want to declare for someone else too?". (Changed on 2026-11-03 from removing it from the screen too, which took context away.)
- **An under-18 age** is never saved. The typed age stays on that page only, and is gone after a reload or resume.
- **"I've checked, continue"** records `aware_confirmed_at`, including after a resume. "Not yet" isn't stored.

- **Names for other people can be skipped too** (decided 2026-11-03). "What's her name? You can skip this." with a **Skip** chip. Sentences then say "your mother" ("this person" for Someone else), and titles say "Mother". Two unnamed people with the same relationship are told apart by age, such as "Son, 8" and "Son, 5".

Answered (Seemant, 2026-11-03): when a second unnamed son is added, earlier dividers still say "Son" and only the new one says "Son, 5", because dividers are written into the conversation as it happens. The panel tabs update to "Son, 8" and "Son, 5". Is that okay? **Answer:** Both should show their ages everywhere, such as "Son, 5yr". Built: earlier dividers now update too.

Answered (Seemant, 2026-11-03): the AI is never sent names. The answer being sent goes as typed, as the spec says. Names in earlier messages are also swapped for labels such as "Mother, 61", because one of them is the answer to "What's her name?". Is that fine? **Answer:** Fine.

Answered (Seemant, 2026-11-03): `/privacy` also lists Vercel, which hosts the site and runs its server code in Mumbai. That's not in the doc's list of processors. Grievance contact, email and the email service are marked [to confirm]. The landing footer's "Privacy policy", "How we handle data" and "Privacy" links now go to `/privacy`. **Answer:** Fine. Leave the [to confirm] items as they are for now.

---

## 2026-11-02 (build) — Chat approved for build

**Decided**
- Seemant approved the chat design. `DISCLOSURE_CHAT_SPEC.md` and `chat-reference.html` are ready to build.
- **Not yet designed (don't build the visuals):** the review screen and the final declaration (spec section 10). Build up to the "Review your declaration" button.
- Resume without login follows `RESUME_AND_SESSIONS.md`. `../CLAUDE.md` "No login" now points to it.

**For the build:** start the disclosure chat. Plan first, wait for Seemant's OK.

Build note: Seemant decided on 2026-11-02 that adding happens only in the chat, at any time, including after a history ends or the Review button appears. Tathiq saves the detail, then returns to the question it was on. The panel is for review, edit, remove and summary, with no Add button. A changed date in the panel's Edit form moves the line to the matching period.

Answered (Seemant, 2026-11-03): the spec lists the declaration icon before text size in the header, but the reference has text size first. The build follows the reference. Which should it be? **Answer:** Text size first, as in the reference and the build.

Answered (Seemant, 2026-11-03): the Email me a link dialog follows the spec's title and wording, not the reference's "Continue later". The Welcome back screen will follow the spec's wording too. **Answer:** Yes.

Answered (Seemant, 2026-11-03): muted text `#6B7079` is only 4.25:1 on the panel's `#EDEDEE`, below AA. In the panel, the build uses subtle `#5A5F6B` for "Upcoming" and "Nothing to declare". Is that fine? **Answer:** Yes.

Answered (Seemant, 2026-11-03): the composer and form fields show a quiet dark ring on focus instead of the 3px orange one, because focus returns to the composer after every turn. The reference had no ring at all. Is the look right? **Answer:** Yes.

Answered (Seemant, 2026-11-03): these have no visual in the reference and are built plainly with existing tokens: the Edit form, Undo, the "Sent to…" state, confirm dialogs, offline banner, and error states. Ages under 1 are accepted ("8 months"), which the spec's 1–119 rule didn't allow. **Answer:** Not for now.

---

## 2026-11-02 (later) — Declaration icon, email link in the chat, 6-digit code, reminder

**Decided**
- **Declaration button is icon only** at every width. The item count is removed (it wasn't clear what the number meant).
- **Start screen** tells people they can email themselves a link and continue later.
- **At the end of each person's history,** the chat shows an "Email me a link" card before asking about someone else.
- **6-digit code** emailed when a resume link is opened on a new device.
- **Day-25 reminder email** before the 30-day deletion.

- **The first question is a chat message.** "To begin, how old are you?" sits in the conversation above the composer from the start, not inside the greeting.

**Files:** `chat-reference.html`, `DISCLOSURE_CHAT_SPEC.md` (sections 2, 3, 4), `RESUME_AND_SESSIONS.md` (now Direction agreed).

---

## 2026-11-02 — Chat: bottom-anchored, collapsed panel, resume without login

**Decided**
- **Scrolling is bottom-anchored** (like React Bits Pro "AI Chat 7"): messages sit at the bottom and move up. This **replaces** the ChatGPT-style "your message moves to the top" pattern from 2026-11-01. Stick to the bottom only when the person is near it; "↓ Latest" pill otherwise.
- **Declaration panel is collapsed by default.** Opened from a **"Your declaration · n"** pill in the header. Column at ≥960px, drawer 820–959px, bottom sheet below 820px. The declaration bar above the composer is removed.
- **⋯ menu closes on any outside tap**, Escape, or after choosing.
- **"Save for later" is renamed "Email me a link".** Answers save automatically; the same browser resumes on its own. The link is for other devices or a browser that forgot.
- **Welcome back screen** hides the answers on a shared device until "Continue where I left off".
- **Session key is a server-set HttpOnly cookie,** not localStorage (Safari deletes script storage after 7 days, which would break the 30-day promise).
- The React Bits Pro block itself was **not installed**: the repo has no shadcn or Tailwind setup and no licence key, and it would add a UI kit against the "lean" rule. Its patterns are reproduced in our own components.

**Files:** `chat-reference.html`, `DISCLOSURE_CHAT_SPEC.md` (sections 2, 4, 6, 7, 11), new `RESUME_AND_SESSIONS.md`, `README.md`.

**For the build:** chat is still a draft for review. `RESUME_AND_SESSIONS.md` can be used to design the Supabase tables and cookie handling, but wait for the open decisions at its end.

---

## 2026-11-01 (night, later) — Chat redesign: intake in the chat, AI-chat scrolling, no mascot

**Decided**
- **No intake form.** Age, gender and an optional name are asked **in the chat**, with chips for gender and Skip. Code validates the answers.
- **Start screen follows Seemant's reference:**
  - centred orange Q mark, "Hello", one line, and the first question ("To begin, how old are you?")
  - the composer at the bottom
  - the declaration panel hidden until the chat starts
- **Declaring for someone else:** after your last period, Tathiq asks "Do you want to declare for someone else too?" (**No / Yes**).
  - Yes asks relationship (chips), name, age, and gender (only for Spouse or Someone else) in the chat, then runs their periods.
  - The question repeats after each person.
- **Scrolling follows ChatGPT and Claude:**
  - your sent message moves to the top of the view, and the reply appears below it in reserved space
  - no auto-scroll after that
  - a "↓ Latest" pill appears when you scroll away
- **Mascot dropped.** It felt childish. Tathiq's messages have no avatar. See `MASCOT.md`.
- **Header has no bottom border.**
- **Declaration panel is a quiet grey card** (`#EDEDEE`) with white item cards, instead of a bright white panel with a border line.
- **Composer gets a privacy strip on top** ("Private · never shared with insurers" + "Delete my data"), in the slot the reference used for "Upgrade".
- **Your bubbles:** `#E6E6E8`.

**Files:** `chat-reference.html` (rebuilt), `DISCLOSURE_CHAT_SPEC.md` (rewritten), `MASCOT.md` (marked dropped), `README.md`, `../CLAUDE.md` (intake wording).

**For the build:** nothing yet. It's still a draft for review.

---

## 2026-11-01 (night) — One background for every page: `#F5F5F5`

**Decided**
- **Every page uses `#F5F5F5` as its background:** the landing page, the chat, and anything after. This replaces the warm `#FBFBF9` and the chat's `#FAFAFA`.
- Grey surfaces that sat on the old background were darkened so they still stand out.
- **"You" bubbles are soft grey everywhere,** including the landing demo: `#E9E9EB` with ink text, not black.

**Files:** `landing-reference.html`, `chat-reference.html`, `LANDING_SPEC.md`, `DISCLOSURE_CHAT_SPEC.md`.

**For the build (landing page, now):** in `src/ui/tokens.css`:

| Token | Old | New |
|---|---|---|
| `--surface-page` | `#fbfbf9` | `#f5f5f5` |
| `--surface-menu`, `--glass-wash-top`, `--glass-wash-bottom`, `--glass-fallback-top` | `rgba(251, 251, 249, …)` | `rgba(245, 245, 245, …)`, same alphas |
| `--surface-sunken` (demo panel, "Still have a question?") | `#f1f2f4` | `#ebebeb` |
| `--surface-sunken-hover` | `#e8e9ec` | `#e3e3e3` |
| `--wordmark-cell` | `#ebebe8` | `#e6e6e6` |

- **Landing demo's "you" bubble:** grey `#E9E9EB` with ink text (add a token, e.g. `--surface-bubble-you`).
- Surfaces **inside white cards** (table header `#fafafb`, nudge `#f6f7f9`) stay as they are.
- **Contrast (checked):** subtle text `#5A5F6B` is 5.9:1 on `#F5F5F5` and 5.4:1 on `#EBEBEB`, which passes. For any muted/placeholder-level text, use `#6B7079` (4.6:1 on `#F5F5F5`, 5.0:1 on white). Nothing lighter than that for real text.

---

## 2026-11-01 (late) — Chat draft fixes

**Decided**
- **Your message bubbles are soft grey** (`#EEF0F3`, ink text), not ink. Ink was too heavy across a long chat.
- **The side panel shows from 960px** (was 1024px). Below that, the "Your declaration" bar opens it as a drawer (820–959px) or a bottom sheet (under 820px).
- **The chat background is a neutral near-white** `#FAFAFA` instead of the warm `#FBFBF9`, which read as pale yellow next to the white panel.

*Superseded by the entry above: every page now uses `#F5F5F5`.*

**Files:** `chat-reference.html`, `DISCLOSURE_CHAT_SPEC.md`.

---

## 2026-11-01 (later) — Chat visual draft and first mascot design

**Decided**
- **Visual draft of the disclosure chat:** `chat-reference.html`. **For review only; don't build yet.**
  - **Desktop:** conversation centred, declaration panel on the right.
  - **Phone:** full screen, with a "Your declaration" bar above the composer that opens a bottom sheet.
  - **Scripted conversation:** shows intake, the thinking indicator, "Saved" chips under your answer, period dividers, a "needs one detail" follow-up with choice buttons, and adding a person.
- **First mascot design:** the Q mark with a cream face and capsule eyes, and 6 calm moods. See `MASCOT.md`.
- **Saved chips sit under your own message** (right-aligned), because they confirm what was taken from your answer. This changes spec section 5, which had them under Tathiq's reply.

**Files**
- New: `chat-reference.html`.
- Updated: `README.md` (statuses), `DISCLOSURE_CHAT_SPEC.md` (points to the draft), `MASCOT.md` (first design).

**For the build**
- Nothing yet. Wait for approval of the draft.

---

## 2026-11-01 — Disclosure chat direction, thinking indicator, mascot direction, working setup

**Decided**
- **Working setup:** design decisions are now written straight into `design/` during design sessions. No more pasting handoff files. See `design/README.md`.
- **Chat screen layout:** conversation in the centre, the **live declaration** as a side panel. **No left sidebar** (no chat history, no login, so it would be empty). On phones, the declaration opens as a bottom sheet.
- **No AI-written summary panel.** The side panel shows the declaration built **by code** from recorded findings, so people see each answer land as it's recorded. A one-line status ("3 of 12 periods done · 5 items recorded · 1 needs a detail") is fine because code generates it, not the AI.
- **Thinking indicator:** a small dot lattice in Tathiq's style, inspired by React Bits' LatticeLoader. It echoes the pixel wordmark in the footer. We **build our own** small component. No React Bits dependency, no stopwatch, and no red cross on error.
- **Order of people:** you first, then added people in the order they were added. Confirmed.
- **Mascot:** direction agreed. Calm and attentive, not playful, built from the Q mark, with very few moods. Not designed yet, so **don't build it**. Details in `MASCOT.md`.

**Files**
- New: `README.md`, `CHANGELOG.md`, `DISCLOSURE_CHAT_SPEC.md`, `MASCOT.md`.
- `CLAUDE.md`: added a "Design source of truth" section pointing here.

**For the build**
- The disclosure flow can be built from `DISCLOSURE_CHAT_SPEC.md`: layout, behaviour, states and accessibility. Use existing tokens. Where a visual detail is marked *pending*, keep it plain and don't polish.
- The thinking indicator spec is complete enough to build now.
- Nothing to build for the mascot yet.

---

## 2026-10-31 — Landing page handoff

**Decided:** the full landing page (see `LANDING_SPEC.md` and `landing-reference.html`). Brand accent `#FF6800`, light headings, button sizes. These are recorded in `CLAUDE.md`.

**Status:** built (commit `0051517`).

Build note: Seemant chose on 2026-11-02 to keep the looping aura and typewriter as designed, with no pause control, and to set aside WCAG 2.2.2 (Pause, Stop, Hide) for these animations. Reduced motion still turns them off.

Answered (Seemant, 2026-11-03): the hero no longer fades in on load, so it's readable while scripts load. The demo's second heading line uses `--color-text-subtle` instead of `#9A9EA8`, for AA contrast. Should the reference be updated to match? **Answer:** Yes, update the reference to match. (Done 2026-11-08: `landing-reference.html` updated.)
