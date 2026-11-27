# Design

This folder is the design source of truth for Tathiq. Seemant makes design decisions in design sessions, and they're written here directly. Claude Code builds from these files.

## How to use it (Claude Code)

1. **Before building or changing any UI,** read `CHANGELOG.md` (newest first), then the spec for the screen you're working on.
2. **Specs win over guesses.** If a spec is silent on something, ask Seemant. Don't invent a visual direction.
3. **If the code has to differ from a spec** (a technical limit, a conflict with the code), don't silently change the spec. Build the closest version, then add a `Question for design:` line under that spec's entry in `CHANGELOG.md` saying what differs and why.
4. **Don't edit spec files to match the code.** Specs change only through design sessions.

## Files

| File | What it covers | Status |
|---|---|---|
| `CHANGELOG.md` | Dated log of every design decision and what it means for the build | Living |
| `LANDING_SPEC.md` | The landing page | Built |
| `landing-reference.html` | Visual reference for the landing page | Reference |
| `footer-wordmark-grid.json` | Pixel grid for the footer wordmark | Asset |
| `DISCLOSURE_CHAT_SPEC.md` | The disclosure conversation screen, the live declaration panel and the thinking indicator | Approved for build (review and final declaration screens still pending) |
| `chat-reference.html` | Interactive visual reference for the chat: desktop, tablet, phone, and a scripted conversation. Open it in a browser. | Approved reference |
| `PRIVACY_AND_CONSENT.md` | Consent notice, adults only, the "does she know?" check, what the AI is sent, provider terms, privacy policy contents, breach plan. Legal review deferred. | Approved for build |
| `REVIEW_AND_DECLARATION_SPEC.md` | The review screen (person by person, edit, add, confirm) and the final declaration (document, PDF, print, copy) | Approved for build |
| `review-reference.html` | Clickable reference for both screens | Approved reference |
| `PRIVACY_POLICY.md` | The full privacy policy copy (source for `/privacy`). Orange `[[placeholders]]` must be filled before launch. | Draft for review |
| `TERMS_OF_USE.md` | The Terms of use copy (source for `/terms`, styled like `/privacy`). Not reviewed by a lawyer. | Built |
| `privacy-reference.html` | Visual reference for the `/privacy` page, in the landing page's style | Draft for review |
| `RESUME_AND_SESSIONS.md` | Leaving and coming back without login: cookie, emailed link, Welcome back screen, edge cases | Direction agreed |
| `MASCOT.md` | Record of the mascot idea | Dropped; don't build |

Statuses: **Draft for review** = a visual exists but Seemant hasn't approved it, so don't build yet. **Direction agreed** = structure and behaviour are decided and can be built as wireframes. **Visual details pending** = wait for the visuals before polishing. **Built** = implemented.
