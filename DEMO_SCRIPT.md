# Tathiq Voice: 3-minute demo

**Setup before you start:** Chrome on a phone or laptop, headphones on, the app open at `/start` in a fresh browser. Wear headphones so Tathiq's voice doesn't feed back into the mic. Set `WISPR_API_KEY` to show Wispr Flow and `SARVAM_API_KEY` for Tathiq's natural Indian voice; without them, the browser's own speech works the same way on screen, but sounds robotic. Keep a second tab on the landing page.

---

## 0:00–0:30 · The problem

**Show:** the landing page.

**Say:** "In India, health insurance claims are often rejected for non-disclosure: something in your medical history that wasn't on the proposal form. Families fill these forms in a hurry, often for parents too, and forget things. Tathiq walks you through your history, period by period, so nothing is missed. Today, typing that out is the hard part, especially for older parents. So we made it a conversation you can just have."

## 0:30–0:50 · Language, then consent

**Do:** tap **Start your declaration**, then **English**. (Or **हिन्दी**, to show that Hindi speech is accepted.)

**Say:** "First, the language. That tap also lets the browser speak. Tathiq reads out the privacy note, but notice the mic isn't on yet. Consent is always a tap, never a voice command, because only then does any audio go to a speech service."

**Do:** point at the headphones hint, then tap **I agree, let's begin**.

## 0:50–1:50 · Just talk

**Do:** answer out loud and pause after each answer.

- "Thirty-four." (Speech services usually write this as 34. If Tathiq asks again, say "34" or type it.)
- "Female." (Or tap the **Female** pill, since taps still work.)
- "Skip." (for the name)
- At "Anything health-related from growing up?": "I had my appendix out when I was eight, I think I was in hospital for two nights."

**Say:** "There's no Send button. When I stop for about two seconds, my turn goes. Wispr Flow turns my speech into text, with Sarvam as a backup, and that text goes through exactly the same pipeline as typing. Tathiq answers in an Indian voice from Sarvam. The AI still never sees my name, and code, not the AI, keeps track of where we are."

**Show:** the orb breathing while it listens, dimming while it thinks, and pulsing while it speaks.

## 1:50–2:20 · The transcript and the keyboard

**Do:** tap the **transcript** button.

**Say:** "Everything is written down. This is the same thread as the text chat, with the appendix saved as a line on my declaration."

**Do:** tap the **keyboard** button, type "I also had dengue in 2019", and send. Then tap the dark **mic** button.

**Say:** "Typing is one tap away, and one tap back. Same conversation, three views."

## 2:20–2:45 · It degrades gracefully

**Say (or show on a second device with the mic blocked):** "If the mic is blocked, or the browser can't listen, Tathiq switches to typing with a clear message and a retry. If a reply fails, you get Try again right here in voice, and your answer is already saved."

**Optional:** mention that `docker compose up` runs the whole app with no keys: an in-memory store, a scripted AI and browser speech.

## 2:45–3:00 · Close

**Do:** say "Nothing else" until the **Review your declaration** button appears, then tap it.

**Say:** "Then you review every line before anything is final, and download a declaration you can copy onto any proposal form. Built on Tathiq, now for people who'd rather talk than type. Hindi replies are next."

---

**If something goes wrong live:** tap the keyboard and keep going by typing. The demo still works, and it shows the fallback.
