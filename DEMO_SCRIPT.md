# Tathiq Voice: 3-minute demo

**Setup before you start**

- Chrome on a laptop (or phone), with headphones on so Tathiq's voice doesn't feed back into the mic.
- Run the app with your keys in `.env`: `ANTHROPIC_API_KEY` for Claude, plus `SARVAM_API_KEY` and/or `AZURE_SPEECH_KEY` with `AZURE_SPEECH_REGION`. With Sarvam out of credit, Azure takes over by itself. `WISPR_API_KEY` is used first when set.
- Have the Wispr Flow app installed and signed in, and try one dictation into Tathiq's answer box before recording.
- Open `/start`. If it says **Welcome back**, tap **Start a new one**, so the demo starts clean.
- Keep a second tab on the landing page.
- Do one practice run first: the first reply of the day is a little slower.

---

## 0:00–0:25 · The problem

**Show:** the landing page.

**Say:** "In India, about one in twelve health insurance claims was rejected last year, and roughly half of rejected claims are linked to something that wasn't disclosed on the proposal form. Families fill these forms in a hurry, often for their parents too, and they forget things. Tathiq lets you just talk through your health history, so nothing is missed."

## 0:25–0:45 · Language, then consent

**Do:** tap **Start your declaration**, then **English**.

**Say:** "First the language. Tathiq reads out a short privacy note. Notice the mic isn't on yet: consent is always a tap, because only after it does any audio go to a speech service."

**Do:** when Tathiq says to tap, tap **I agree, let's begin**.

## 0:45–1:45 · Just talk

**Do:** answer out loud, and stop talking after each answer.

- "Thirty-four."
- "Male." (Or "Female". Saying an option works just like tapping it.)
- "No, move on." (for the name: it counts as Skip)
- At childhood: "I had my appendix out when I was eight. I was in hospital for two nights."
- When Tathiq asks if there's anything more: "No no, let's move on."

**Say:** "There's no Send button. When I stop for about two seconds, my turn goes. I can answer in my own words, like 'no no, move on', and it works like tapping the button. Tathiq speaks back in an Indian voice. The AI never sees my name, and the app, not the AI, keeps track of which person and which part of life we're on."

**Show:** the rings moving outward while Tathiq speaks and while it listens.

## 1:45–2:15 · People don't remember in order

**Do:** at the teens or 20s question, say: "Oh, I forgot to mention, I had jaundice as a child."

**Say:** "People remember things out of order. Tathiq files it under childhood, not the period we're on, and carries on."

**Do:** tap the **declaration** button in the header and show jaundice under **Childhood (0–12)** and the appendix with its hospital stay. Close it.

## 2:15–2:45 · Wispr Flow, and built not to break

**Do:** tap the **keyboard** button to switch to typing. Click into the answer box, switch on the Wispr Flow app and say: "I also had dengue in 2019." Let Wispr paste it, then press Enter.

**Say:** "On a laptop, Wispr Flow works right in the answer box: I speak, Wispr cleans it up and fills it in, and it's saved like anything else, here under my 20s. Behind Tathiq's own voice mode, every paid service has a backup: Sarvam, then Azure, then the browser's own speech, and Wispr's API slots in first once it's open to us. When Sarvam ran out of credit during testing, Tathiq switched to Azure and kept talking. And `docker compose up` runs the whole app with no keys at all."

**Note:** use Wispr only in the typing view. In voice mode Tathiq's own mic is already listening, so both would hear you.

## 2:45–3:00 · Close

**Do:** say "Nothing else" until **Review your declaration** appears, then say "Let's review it" (or tap it).

**Say:** "You check every line, then copy, download or print your declaration for any insurer. Tathiq never recommends a plan or shares your data. Hindi replies are next."

---

**If something goes wrong live:** tap the keyboard and keep going by typing. The demo still works, and it shows the fallback.

**Recording tips:** use a recorder that captures the computer's sound as well as your mic (for example OBS with "macOS Screen Capture" audio on), so Tathiq's voice is recorded even with headphones. QuickTime records the mic only. Record 15 seconds first and check you can hear both voices. Keep it under 3 minutes, then upload it to YouTube as **Unlisted** and put the link on the deck's last slide.
