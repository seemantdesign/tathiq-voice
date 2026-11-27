# Disclosure chat: spec

The screen where someone records their health history: `/start` and everything that follows.

**Status:** approved for build. The visual reference is `chat-reference.html`: open it in a browser, use the Desktop / Tablet / Phone switch, and send the pre-filled answers to walk through the flow.

**Background:** `#F5F5F5`, the same as every page.
**Feel:** like the landing page. Calm, bright, lots of space, quiet chrome. The conversation is the main thing on screen. **No mascot** (dropped 2026-11-01).

---

## 1. The flow: everything happens in the chat

There's no intake form. Code owns every step and its wording; the AI only handles the free-text answers inside each life period (`CLAUDE.md` AI rules apply there).

**Consent first:** Tathiq's first message is the privacy notice with one chip, **I agree, let's begin**. The composer is disabled until it's tapped. Full rules in `PRIVACY_AND_CONSENT.md`.

**About you (asked in the chat):**
1. "Thank you. To begin, how old are you?" Code checks the answer is a number from 1 to 119. If not: "Just your age in years is fine, like 34." **Under 18:** Tathiq explains a parent or guardian needs to fill this in, disables the composer, and offers **I typed my age wrong**.
2. "Thanks. And your gender?" Answer chips: **Female · Male · Other**.
3. "What should we call you? You can skip this." Answer chip: **Skip**. If they give a name, reply "Nice to meet you, [name]." If they skip, reply "No problem." and use "You" in the panel.

**Their history:** period by period (growing up, each decade lived, right now), as decided before. Periods come from the age, so code decides them, never the AI.

**Someone else?** After the last period, Tathiq asks: "That covers your history. Do you want to declare for someone else too?" Answer chips: **No · Yes**.
- **Yes:**
  - "Who are they to you?" Chips: **Mother · Father · Spouse · Son · Daughter · Someone else**.
  - "What's her/his/their name?" The pronoun comes from the relationship.
  - "How old is she/he? / How old are they?"
  - **If they're 18 or older:** "Does [name] know you're recording [her] health history, and is [she] okay with it?" Chips **Yes, she knows · Not yet**. Not yet → "It's her health information, so please check with her first…", the Email me a link card, and **I've checked, continue · Skip [name] for now**. Skipped people aren't saved.
  - Gender is **only asked for Spouse or Someone else**. For the others it follows from the relationship.
  - Then "Thanks. Let's go through [name]'s history now." and their periods start.
  - At the end of their history, the same question comes back.
- **No:** "Your history is ready to review. You'll check every line before anything is final." with a **Review your declaration** button (section 8).

**Order:** you first, then people in the order they were added.

## 2. Layout

The declaration panel is **collapsed by default**, so attention stays on remembering the current answer. It opens only when the person taps the **declaration icon** in the header (a document icon, icon only at every width, no count; label "Your declaration" for screen readers and as a tooltip).

| Width | When the panel is opened |
|---|---|
| **≥ 960px** | It opens as a column on the right (400px). The conversation stays centred (max 680px) in the remaining space. Tap the pill again or ✕ to close. |
| **820–959px** | It opens as a drawer from the right, over the conversation. |
| **< 820px** | It opens as a bottom sheet (85% height). |

- Drawer and sheet close with tap outside, ✕ or Escape. Focus moves into them and returns to the pill on close.
- **The icon is hidden on the start screen** and until the first person exists.
- **No left sidebar** (no chat history, no login).

## 3. Start screen (before the first answer)

Modelled on the reference Seemant shared (the "Hello Alex" layout):
- **Centred in the conversation area:**
  - the orange Q mark (40px, flat)
  - **"Hello"**
  - "Let's write down your health history, one period of life at a time. Rough dates are fine."
  - small and subtle, with an envelope icon: "Your answers save as you go. If you need to stop, you can email yourself a link and continue from where you left off."
- **The consent notice is Tathiq's first chat message** (then "To begin, how old are you?" after they agree), already in the conversation, just above the composer (not part of the greeting).
- **The composer at the bottom,** disabled, with the placeholder "Tap "I agree" to begin".
- When they agree, the greeting goes away and the conversation continues from that first message.

## 4. Header

- **No bottom border.** It sits on the page background.
- Left: logo.
- Right:
  - **declaration icon** (opens the panel, see section 2)
  - **text size control** (A− / A+, 4 steps: 90%, 100%, 115%, 130%, remembered on this device)
  - **Email me a link** (an envelope icon on phones). Everything is saved automatically, so this is not "Save for later"; it sends a private link for another device. See `RESUME_AND_SESSIONS.md`.
  - an overflow menu (⋯) with **Start over** and **Delete my data**, both confirmed first. **It closes on a tap anywhere outside it, on Escape, and after choosing an item.**

### Email me a link (dialog)

- Title: **"Email me a link"**
- "In this browser, just come back to this page and you'll continue where you left off. The link is for another phone or computer."
- Email field with a real label and validation ("Enter an email like name@example.com").
- "The email has only the link. No health details." Link works for 30 days.
- After sending: "Sent to priya@example.com" with **Change**.
- Dialog copy also says: "On a new device, we'll also email you a 6-digit code to confirm it's you."

### Email me a link (in the chat)

At the end of each person's history: "That covers [name]'s history, and it's saved.", then a grey card (`#EBEBEB`, 14px radius) with "Need to do something else? Email yourself a private link and continue from here, on this or any device." and a white **Email me a link** button. Then the "someone else?" question and chips. Once a link has been sent, later cards read "A link was sent to … You can stop any time and continue from it." with **Send again**.

### Welcome back (when a saved session is found)

Shown instead of the conversation; details hidden until **Continue where I left off**. Other options: **Start a new one**, **Delete it**. After Continue, a divider reads "Welcome back, Priya" and the last question is asked again with its chips. Full behaviour in `RESUME_AND_SESSIONS.md`.

## 5. Messages

- **Tathiq:** plain text on the page, left aligned, with **no avatar and no bubble**.
- **You:** soft grey bubbles (`#E6E6E8`, ink text), right aligned.
- **Period dividers:** a small centred label such as "● Priya · 20s", with the person's pastel dot.
- **Answer chips** (white, pill-shaped):
  - "Nothing comes to mind" under the first question of each period
  - "Nothing else" under follow-ups
  - choice chips when code knows the options (gender, Yes/No, relationship, "Not sure / Yes, 2 nights")
  - A tapped chip becomes your message, exactly like typing it. **A tapped answer to a follow-up never ends the period by accident.**
- **Saved chips:** "Saved · Tonsils removed, around age 8", right-aligned **under your message**, in the person's pastel, with the lattice tick icon.
- New messages fade in (200ms, 4px rise). **No letter-by-letter typing.**

## 6. Scrolling: bottom-anchored

Like the React Bits "AI Chat 7" block and messaging apps.
- **Messages sit at the bottom** of the conversation area, just above the composer. New ones appear at the bottom and older ones move up.
- **Sending always brings you to the bottom,** so you see your message and the thinking indicator.
- **While Tathiq replies,** the view follows the new message only if you're already near the bottom (within 120px). If you've scrolled up to reread, it stays where you put it.
- **Jump to latest:** when you're more than 160px from the bottom, a small **"↓ Latest"** pill appears above the composer.
- Reduced motion: jumps instead of smooth scrolling.

## 7. Composer

- **A privacy strip attached to the top of the composer** (it takes the slot of the reference's "Upgrade" strip):
  - left: 🔒 "Private · never shared with insurers"
  - right: **Delete my data**
  - background `#EBEBEB`
- **The input:** a white box with an auto-growing text area (up to 6 lines) and a 40px ink send button. The placeholder changes with the question ("Your age", "Type your answer", "Their name").
- **Desktop:** Enter sends and Shift+Enter adds a new line. **Phones:** Enter adds a new line, and the button sends.
- **Under the composer:** "You'll review every line before anything is final."
- **No declaration bar above the composer.** The panel is opened from the header pill.
- **No** model picker and **no** upgrade prompt.

## 8. Thinking indicator

- A 3×3 lattice of 5px dots with 3px gaps. **The outer 8 dots light up in turn around the ring**, about 1.2s per loop, ink at 15% → 85% opacity. **The centre dot stays orange and still.**
- Label: **"Thinking"**. **No timer.**
- It appears where Tathiq's reply will go, directly under your message.
- **After 8s:** "Still thinking". **After 20s:** a "Try again" link beside it, while it keeps waiting.
- **Error:** "Couldn't get a reply. Your answer is saved." plus a **Try again** button. No red cross.
- **The tick:** the same grid frozen into a check (cells 2, 3, 5, 7) is the icon on Saved chips.
- **Accessibility:** use `role="status"` and announce "Tathiq is thinking" once. With reduced motion, the dots are static at 50% opacity.

## 9. Declaration panel

Built **by code** from the recorded findings. There's **no AI-written summary**.

- **Surface:** a quiet grey card (`#EDEDEE`, 16px radius, inset 12px from the edges), with **no border line**. Items inside are **white** cards. (A pure-white panel felt too bright.)
- **Top:**
  - **"Your declaration"**
  - a status line generated by code: "2 of 4 periods done · 3 items recorded · 1 needs a detail"
- **People:** one tab per person with their pastel initial. The person being discussed is selected automatically, and you can open anyone.
- **Periods** (for the selected person):
  - a label plus its state: **✓ Done**, **● Now** (orange dot) or **Upcoming**
  - items listed under their period: condition (bold), then "when · notes"
  - a **"Needs one detail"** tag where relevant
  - "Nothing to declare" when a finished period has no items
  - a new item flashes its person's pastel, then fades to white over 1.5s
- **Editing** (code, not the AI): **Edit** opens an inline form (condition, when, notes). **Remove** deletes it, with **Undo** for 6s.
- **Footer note:** "Builds itself from your answers. You can edit any line."

## 10. Review, then the final declaration

See `REVIEW_AND_DECLARATION_SPEC.md` and `review-reference.html`.

## 11. Errors and connection

- **A message fails to send:** your bubble stays, with "Not sent · Try again".
- **Offline:** a slim banner says "You're offline. Your answers so far are saved." Messages send when the connection is back.
- **Resume:** reopening `/start` in the same browser shows the Welcome back screen, then returns to the same place. See `RESUME_AND_SESSIONS.md`.

## 12. Accessibility

- The conversation is `role="log"` with `aria-live="polite"`.
- Focus returns to the composer after each turn.
- Chips are real buttons, and tabs are a real tablist.
- The drawer and sheet are labelled dialogs: focus moves in when they open, back out when they close, and Escape closes them.
- **Contrast:**
  - body text `#14161A`
  - subtle text `#5A5F6B`, which is 5.9:1 on `#F5F5F5`
  - muted text `#6B7079` at minimum, which is 4.6:1
  - nothing lighter for real text
- Everything holds at 360px wide, at every text size, and with reduced motion on.

## 13. Copy

All strings go in `src/copy/en.ts` under `chat`. The wording above is the starting copy.
