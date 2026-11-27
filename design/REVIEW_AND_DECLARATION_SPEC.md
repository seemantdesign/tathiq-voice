# Review and declaration: spec

The two screens after the chat: **Review your declaration** and **Your declaration is ready**.

**Status:** approved for build (2026-11-07). Visual reference: `review-reference.html` (switch between Review / Declaration and Desktop / Tablet / Phone; everything is clickable).

**Feel:** same as the chat. `#F5F5F5` page, white cards, quiet chrome, no motion. Same header as the chat (logo, text size, Email me a link, ⋯), with no declaration icon.

Everything on both screens is **built by code from the recorded findings**. The AI is not involved.

---

## 1. Review your declaration

Reached from the **Review your declaration** button at the end of the chat. Single column, max 720px, centred.

**Top**
- "← Back to chat" (returns to the conversation; nothing is lost)
- **"Review your declaration"** (Anek 300, 32px)
- "One person at a time. This is what will go on the forms, so make sure it's right."

**People steps:** one pill per person (pastel initial + name). The current person is a white pill with a border; a checked person shows a green tick. Any pill can be opened at any time.

**The person:** large pastel initial, name ("You" for the user), then "Mother · 61yr" (see section 3).

**Periods:** every period of that person's life, in order, with a small pastel-dot label ("Growing up", "Your 20s", "Her 60s", "Right now").
- Each finding is a white card: **condition** (bold) + a status pill (Recovered / Ongoing / Result awaited / Not sure), then one line: "when · procedure · hospital stay · medicines". **Edit** on the right.
- A period with no findings shows a grey "Nothing to declare" row. It is still shown, so the person can see that period was covered.

**Needs one detail:** findings the AI flagged as missing one fact.
- A yellow "Needs one detail" tag and a yellow outline.
- The question below a divider, with chips, e.g. "Did you stay in hospital for this?" **No · Yes · Not sure**.
- **Yes** opens the edit form with "How long, roughly" focused.
- **Not sure** is allowed. It's carried into the declaration in orange: "Hospital stay not sure. Check before submitting."
- The person's "I've checked" button stays disabled until every question for that person is answered. Tapping it anyway scrolls to the first open question.

**Edit (inline, in the card)**
- Fields: Condition, illness or treatment (required) · Roughly when · Now (Recovered / Ongoing / Result awaited / Not sure) · Stayed in hospital? (No / Yes / Not sure chips; Yes reveals "How long, roughly") · Operation or procedure · Medicines.
- **Save · Cancel · Remove** (Remove in red, on the right).
- Remove shows an "Removed [condition] · Undo" bar for 6 seconds.

**Add something that was missed:** a dashed full-width button under the periods. Opens the same form in a white card, plus a **"When in life"** select (that person's periods). Added items are recorded as user-added, not AI findings.

**Confirm**
- A white card at the bottom: "Read every line above. Fix anything that's wrong, and add anything that was missed." then **"I've checked [my / Sunita's / my spouse's] history"** (48px). The button is the person speaking, so it says "my"; Tathiq's own lines keep "your".
- After checking: it moves to the next unchecked person and says "[Name]'s history checked".
- An already-checked person shows "You've checked her history. You can still change anything above." and a **Next: [name]** button.
- **Editing a checked person's lines un-checks them** (the build should do this; the reference doesn't yet). They must check again.
- When everyone is checked: "**Everyone's history is checked.** Your declaration will be created from these lines and dated [today]." with **Create declaration** (48px).

## 2. Your declaration is ready

**Top**
- "← Edit" (back to review)
- **"Your declaration is ready"** and "Use it to answer the health questions on your insurance proposal form."
- Actions: **Download PDF** (primary, ink) · Print · Copy text · Email link. On phones, Download PDF is full width and the other three share a row.

**Group by** (just above the document): a small segmented control, **Period of life · Type**. Default: Period of life. The choice is saved with the session and applies to the document, the PDF, print and Copy text.
- **Period of life:** under each person, a heading per period with lines ("Growing up", "20s", "60s", "Right now"). Periods with nothing are left out of the document (they're still shown in the review).
- **Type:** under each person, in this order, only the headings that have lines:
  1. **Ongoing conditions and medicines:** status Ongoing, or a medicine that isn't marked Recovered
  2. **Operations and procedures:** has an operation or procedure
  3. **Hospital stays:** hospital stay Yes or Not sure
  4. **Tests and results awaited:** status Result awaited
  5. **Past illnesses:** everything that fits none of the above
- By type, **a line can appear under more than one heading** (an operation that needed a hospital stay), because forms ask about each. A note under the control says so: "A line can appear under more than one heading, because forms ask about each."
- The grouping is worked out **by code from the recorded fields**, never by the AI.

**The document** (a white card, the same thing the PDF and print show). **Calm and easy to read: no tables, no dividers, no repeated column names. Spacing does the separating.**
- Tathiq logo, **"Health declaration"** (Anek 400, 26px), "For 3 people · Prepared on 7 November 2026". The date is the real date at creation, set by code.
- **Each person:** the name as a heading (Anek 400, 22px), with "Mother · 61yr" below it in grey (see section 3). No avatar. Generous space (44px) between people.
- **Group headings:** small grey text ("Growing up", "Hospital stays"). No dot, no line.
- **Each item, as in the review:** the condition in bold, the status (Recovered, Ongoing…) in grey on the right of the same line, then one grey line: "when · operation · hospital stay · medicines". On phones the details line uses the full width, under both.
- "Not sure" details stay in orange inside that line: "Hospital stay not sure, check before submitting".
- A person with nothing recorded: "No health conditions, treatments or hospital stays shared."
- **Footer** in a soft grey box (no rule line): "**When in doubt, declare it.** Leaving something out of a proposal form is a common reason health claims are rejected." and "This was prepared from what was shared with Tathiq. Check it against medical records before you submit a form. Tathiq is a disclosure guide, not a medical, legal or insurance advisor." In print and PDF, the grey box is dropped and only the text stays.

**Using it on the form** (grey card, below the document, not in the PDF)
1. Answer the health questions for every person on the policy, using their lines here.
2. If a question covers a time period, like "in the last 4 years", include everything from that period.
3. If you aren't sure whether something counts, include it, or ask the insurer before you sign.

**Below:** "Your answers and this declaration are deleted on [date + 30 days]. Download a copy to keep it." with **Delete now** (red text, confirmed first).

**Copy text** gives plain text, one line per item:
```
HEALTH DECLARATION
Prepared on 7 November 2026 with Tathiq

Sunita (Mother, 61yr)
- Cataract surgery: 2020; Both eyes; Hospital stay not sure. Check before submitting; now: Recovered
```
Group headings are indented lines above their items ("  Hospital stays").
"Copied. Paste it anywhere." confirms it.

**PDF and print:** made by code from the same data, A4, black text on white, no app chrome, no tips card. The PDF filename: `tathiq-declaration-2026-11-07.pdf`. Generate it on the server or in the browser without a heavy library if possible (print CSS + the browser's "Save as PDF" is the fallback). **Never generated by the AI.**

**Editing after creating:** going back to Edit and changing anything means **Create declaration** again, with a new date. The old version isn't kept.

## 3. When a name was skipped

Names are optional in the chat, for you and for others. **Ages are written "61yr" ("under 1yr" for babies), the same as `chat.shortAge()` in `src/copy/en.ts`.** **The heading is the name, or the relationship when there's no name. The age is always on the line below, never in the heading.**

| Who | Review heading · line below | Declaration |
|---|---|---|
| You, named Priya | **You** · Priya · 34yr · Female | **Priya** · Self · 34yr · Female |
| You, no name | **You** · 34yr · Female | **Self** · 34yr · Female |
| Mother, named Sunita | **Sunita** · Mother · 61yr | **Sunita** · Mother · 61yr |
| Mother, no name | **Mother** · 61yr | **Mother** · 61yr |
| Spouse, no name | **Spouse** · 36yr · Male | **Spouse** · 36yr · Male |
| Two sons, no names | **Son** · 6yr and **Son** · 9yr | **Son** · 6yr and **Son** · 9yr |

- **People pills** (top of the review) have no second line, so only there, when two unnamed people share a relationship, the age follows in lighter grey: "Son <span>6yr</span>", "Son <span>9yr</span>". Otherwise pills show just the name or relationship.
- The relationship is never repeated: an unnamed mother is "Mother · 61yr", not "Mother · Mother · 61yr".
- This differs from `displayName()` in the chat, which says "Son, 6" because chat dividers have no second line. Keep that in the chat; use these rules on these two screens.
- **Gender is shown only when the relationship doesn't already say it:** for you, a spouse, and "Someone else". Never for Mother, Father, Son or Daughter. (The same rule as the chat, which only asks gender for a spouse or someone else.)
- **Avatar:** the first letter of the name; a simple person icon when there's no name.
- **Possessives in copy:** "your history", "Sunita's history", "your mother's history", "your 6-year-old son's history", and "this person's history" for an unnamed "Someone else".
- **"Add a name":** an underlined link after the details line, for anyone without a name. It opens a small card: "Your name" / "Their name", the hint "Optional. Proposal forms ask for names, so you may want it on your copy.", then Save and Cancel. Saving updates every label, including the chat's. When an unnamed son gets a name, the other son goes back to just "Son".
- Never block the declaration on a missing name.
- **Copy text:** "Self (34yr, Female)", "Sunita (Mother, 61yr)", "Mother (61yr)", "Son (6yr)". Empty brackets or a lone "·" never appear.

## 4. Accessibility
- People steps are a list of buttons; the current one has `aria-current="step"`.
- The disabled "I've checked" button uses `aria-disabled`, stays focusable, and explains why above it.
- Status messages ("Saved", "Copied", "Removed · Undo") are announced in a polite live region.
- The table has real headers on desktop; on phones the labels are visible text.
- Text size control works on both screens.

## 5. Decided (2026-11-07)
1. **"Not sure" is allowed** for a missing detail. It goes into the declaration in orange: "Hospital stay not sure. Check before submitting."
2. **Grouping is the user's choice:** by period of life (default) or by type. See "Group by" in section 2.
3. **Keep the three "Using it on the form" tips** as written. They're not in the PDF.
