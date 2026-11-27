# Landing page: build spec

Build the Tathiq landing page in the Next.js app, matching `design/landing-reference.html`.

The reference is the **visual source of truth**: layout, spacing, type, colour, motion and copy. It's a single hand-written HTML file. **Don't paste it in.** Rebuild it as clean, typed components that follow CLAUDE.md (lean, tokens only, layers separated, copy in one place).

Open the reference in a browser at 1440, 1024, 768 and 375px wide before starting, and compare against it at the end.

---

## 1. Assets

| File | Use |
|---|---|
| `public/brand/tathiq-logo.svg` | Full logo. Letters `#14161A` (the file uses `black`; switch it to the token), accents `#FF6800`. Header 22px tall, footer 26px. |
| `public/brand/tathiq-mark.svg` | The Q mark alone (favicon, app icon later). |
| `design/footer-wordmark-grid.json` | 17 rows × 70 columns. `#` = letter cell, `o` = accent cell, `.` = empty. Generated from the logo; drives the footer's pixel wordmark (section 4.8). |

Render the logo inline (or as a component) so its colours come from tokens.

## 2. Fonts

- **Anek Latin** (headings): weights 300, 400, 500.
- **Mukta** (body): weights 400, 500, 600.
- Load both through `next/font/google`, Latin subset, exposed as CSS variables.
- Headings stay **light** (300 for big statements, 400–500 for section titles). This was tested: heavier weights made the page feel crowded. Don't "fix" it.

## 3. Tokens

Use Atlassian-style names as CSS custom properties; components only read tokens.

**Colour**

| Token | Value | Use |
|---|---|---|
| `--color-text` | `#14161A` | Main text, primary buttons |
| `--color-text-subtle` | `#5A5F6B` | Secondary text |
| `--color-border` | `#E6E7EB` | Dividers |
| `--surface-page` | `#F5F5F5` | Page background (all pages; changed 2026-11-01) |
| `--surface` | `#FFFFFF` | Cards |
| `--surface-sunken` | `#EBEBEB` | Demo panel, FAQ "still have a question" |
| `--accent` | `#FF6800` | Brand orange: label dots, logo, small marks. **Decorative only** (2.9:1 on white, never text) |
| `--accent-strong` | `#D45500` | Focus rings (3:1+) |
| `--accent-text` | `#C2410C` | Orange text, if ever needed (5.2:1) |
| `--accent-tint` | `#FFDCC4` | Footer wordmark accent cells |
| Member pastels | peach `#FFE4D6`, mint `#D9F2E6`, lilac `#E8E3FC`, sky `#DDEEFF`, butter `#FFF1C9` | One per person in the product |
| Aura tones | peach `#FFC9AE`, lilac `#CFC5FA`, mint `#B8E8D1`, sky `#BFDDFF`, butter `#FFE59A` | The hero aura only (pastels one step stronger so they survive blending) |

**Status colours** are in `design-direction` (danger `#C62828`, warning `#9A5B00`, success `#1F7A45`). The landing page doesn't use them.

**Buttons**
- **Primary:** ink background, white Mukta 500, radius 8px.
  - Height **48px in the hero**, **40px everywhere else** (header, conversation section, closing card).
  - Hero button is **full width below 820px**.
- **Secondary:** text link with an arrow (`See a sample declaration →`), Mukta 500.

**Breakpoints**
- `820px`: tablet and up. Desktop nav shows, hamburger hides, multi-column layouts start.
- `1024px`: the conversation section header goes side by side.

## 4. Sections (top to bottom)

All copy lives in one content module (e.g. `content/landing.ts`), not inside components, so Hindi can be added later.

### 4.1 Header
- **Fixed, full width.** No border, no shadow, no rounded "tab".
- **Glass = progressive blur** (Amperos technique), not one heavy blur:
  - A 96px-tall layer behind the bar, with an off-white wash fading down: `rgba(251,251,249,.72) → 0`.
  - Inside it, **5 stacked layers**, each with `backdrop-filter: blur()`: 2, 4, 6, 8, 10px. Each is masked to a band (`linear-gradient(to top, …)`) so the blur is strongest at the top and fades to nothing at the bottom edge. Exact masks are in the reference (`.glass i:nth-child(n)`).
  - Fallback when `backdrop-filter` is unsupported: a near-solid off-white gradient.
- **Bar:** 64px tall. Content aligns with the page's 1140px content width.
- **Desktop:** logo · links (How it works, Privacy, FAQ) · `Start your declaration` (40px).
- **Below 820px:** logo plus a hamburger.
  - The menu drops down full width, with the links and a full-width `Start your declaration`.
  - `aria-expanded` and `aria-controls` on the toggle. It closes on link tap and on Escape (return focus to the toggle).
- Anchor targets need `scroll-padding-top: 90px` so the header never covers them.

### 4.2 Hero
- **Aura** behind, top right: 5 soft blobs using `radial-gradient(closest-side, tone, transparent)`.
  - **No CSS blur filter** on the blobs (performance on budget phones).
  - Animated with **transform only**, 26–38s loops (`drift-1/2/3` in the reference).
  - Masked with a radial mask so it fades into the page.
- **Label** "Why Tathiq" with an 8px orange dot. It sits directly above the headline, aligned to its left edge.
- **h1:** "A forgotten detail shouldn't cost you a claim."
  - Anek 300, 50/56px desktop, 32/36px mobile, tracking −3%.
- **Second statement** (same size, subtle colour): "Tathiq helps you write down your complete health history before you buy insurance, so nothing is missed when you declare."
- **Button:** `Start your declaration` (48px), with "No sign-up · Never shared with insurers" beside it on desktop, below it on mobile.
- **Desktop:** the body is offset 15% from the left.

### 4.3 How we work
- Label "How we work" in the left column. Rows on the right, each with a thin top/bottom border.
- Each row has a big statement (Anek 300, 48px desktop) and a description:
  - **Decade by decade:** We go through your life one period at a time, so nothing gets rushed or skipped.
  - **No sign-up:** Start straight away. Save a private link if you want to come back later.
  - **Only yours:** We never send your answers to insurers or agents. Your declaration goes wherever you take it. (anchor `#privacy`)
  - **30 days:** Then everything is deleted automatically. Or delete it yourself, any time.

### 4.4 Rewriting the rules
- **Centred h2:** "Rewriting the rules of ___".
  - The last words type, pause about 2.2s, delete, and type the next, looping: `disclosure → proposal forms → health declarations → remembering`.
  - Type at 90ms per character, delete at 45ms. Start when the heading scrolls into view.
  - Screen readers get a fixed "Rewriting the rules of disclosure" (visually hidden), and the animated text is `aria-hidden`.
  - With reduced motion: show "disclosure" with no typing.
- **Proposal-form fragments, desktop only:** faint monospace text, slightly rotated, fading out at the bottom.
  - Top left: "Proposal form · Section 4", followed by 3 yes/no questions.
  - Bottom right: a "Declaration by the proposer" box and a signature line.
  - Generic wording only. Never copy a real insurer's form.
- **Two columns below:**
  - **Left (problem):** 3 paragraphs.
  - **Right:** the lede "We built Tathiq because remembering shouldn't be the hard part." and one paragraph.
  - Copy is in the reference.

### 4.5 Conversation demo ("Answer the way you'd tell a friend")
- **Head**
  - h2 with a second line in grey: "Get a declaration an insurer can read."
  - Text and buttons: one short paragraph, `Start your declaration` and `See a sample declaration →`. **The two buttons always stay on one line from 768px up.**
  - **≥1024px:** headline left, text and buttons right, in a flex row with a 48px gap. The headline narrows and scales (`clamp(36px, 3.6vw, 48px)`) instead of squeezing the buttons.
  - **768–1023px:** text and buttons stack below the headline.
- **Demo panel:** "Try saying" examples on the left (buttons with `aria-pressed`); a chat card on the right (`aria-live="polite"`).
  - Choosing an example swaps the chat with a short fade.
  - There are 4 examples, defined as **data**, each with: user message, meta line, AI reply, recorded rows (person, detail, when, notes, optional "needs one detail" flag), and a nudge with optional buttons. All four are in the reference script.
  - The last two show the AI rules: "do I need to mention my thyroid?" gets **yes**; "which insurer?" gets a **polite refusal**.
  - On mobile, the table drops the When/Notes columns and shows "when" under the detail.
- **Three points below:** Understands how people talk · Never fills the gaps · You check every line.

### 4.6 FAQ
- Left: h2 "Frequently asked questions.", an intro line, and "See all questions →".
- Right: native `<details>/<summary>` accordion, first one open, with a +/− icon. Copy is in the reference.
- Below: "Still have a question? Write to us →" as one sunken row (link target TBD).

### 4.7 Closing card
- White card with a 1px border and a very soft shadow.
- h2 "Get your history right before you buy." with `Start your declaration` (40px), `See a sample declaration →`, and the note "No sign-up · Deleted after 30 days".

### 4.8 Footer
- Logo and tagline. Three link columns: **Product** (How it works, Sample declaration, FAQ), **Privacy** (How we handle data, Delete my data, Privacy policy), **Company** (About, Contact, Terms).
- A bar with a top divider: © 2026 Tathiq · Privacy · Terms, and on the right, "A disclosure guide, not a medical, legal, or insurance advisor."
- **Pixel wordmark:** render `footer-wordmark-grid.json` as an inline SVG.
  - 10px cells with 8.4px squares. Letter cells `#EBEBE8`, all accent cells `--accent-tint`.
  - Centred, `max-width: 640px`, bleeding slightly off the bottom.
  - Generate it at build time (static), not at runtime.

## 5. Motion (GSAP)

- Use `gsap` and `ScrollTrigger` from npm in a small client component. Clean up with `gsap.context()` / `revert()` on unmount.
- **Section reveals:**
  - Elements marked as reveal rise 20px and fade in, over 0.9s with `power2.out`.
  - They trigger at `top 88%` and play once. Use `ScrollTrigger.batch` with a 0.08s stagger, so grouped items (rows, FAQ, points) follow each other.
- **Hero aura parallax:** `yPercent: 12`, scrubbed over the hero's scroll.
- **Keep it quiet.** No scaling, slides from the side, bounces or long durations. Motion is restricted to the header blur, the aura, reveals, the typewriter and button feedback.
- **Never blank:** content is visible by default. Hide reveal elements only after GSAP has initialised (e.g. a class on `<html>` set by the client component).
- **`prefers-reduced-motion: reduce`:** no reveals, no aura drift, no parallax, no typing, and no button scale.

## 6. Interaction states

- **Primary button:**
  - Hover: background `#2B2E35`.
  - Pressed: `#000` and `scale(.97)`.
  - Transitions: 180ms colour, 120ms transform.
- **Secondary link:**
  - Hover: colour goes to subtle, and the arrow moves 3px right.
  - Pressed: opacity 0.6.
- **Nav and footer links:** colour change on hover.
- **Demo example buttons:** hover tint; pressed `scale(.99)`.
- **FAQ summary:** colour change on hover. **"Still have a question?":** background darkens on hover.
- **Focus:** 3px `--accent-strong` outline on every interactive element (`:focus-visible`).

## 7. Accessibility

- One `h1`, then `h2` per section.
- Decorative layers get `aria-hidden`: aura, glass, fragments, wordmark.
- All text meets AA contrast: subtle text `#5A5F6B` passes on white and on every pastel.
- The whole page is usable with a keyboard: menu, demo examples, FAQ.
- Don't use the accent orange for text.

## 8. Placeholders (owner: Seemant)

Leave these as clearly marked TODOs. Don't invent content:
- **Pages that don't exist yet:** "See a sample declaration", "See all questions", "Write to us" (needs a contact email), Privacy policy, Terms, About, Contact, "Delete my data".
- **"You check every line"** promises a review step before the declaration is final. It must be added to the disclosure flow spec.
- **"We don't sell insurance / no commissions"** isn't on the page now. Don't add business-model claims.

## 9. Done means

- Matches the reference at 1440 / 1024 / 768 / 375px. Screenshot each next to the reference.
- No horizontal scroll at any width.
- Lighthouse on mobile: Performance ≥ 90, Accessibility ≥ 95.
- Works with JavaScript disabled (static content visible, FAQ works) and with reduced motion.
- Typecheck, lint and build pass. The CLAUDE.md review checklist has been run.
