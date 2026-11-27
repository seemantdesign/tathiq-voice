# Resume and sessions (no login)

Status: **Direction agreed** (decisions confirmed 2026-11-02). How a person leaves and comes back without an account, and what happens in every case.

## The idea in one line

Every answer is saved on the server as it's given. The browser holds a private key to that session, so **coming back in the same browser just works**. The emailed link is the backup key, for **another device or a browser that forgot**.

So "Save for later" is the wrong name: everything is already saved. The button is now **"Email me a link"**.

## How it works

1. **First answer:** the server creates a session with a long random id (128-bit or more, unguessable). It sets it as a cookie that is **HttpOnly, Secure, SameSite=Lax**, expiring in 30 days.
   - Why a server cookie, not localStorage: Safari deletes storage written by page scripts after 7 days without a visit. That would quietly break the 30-day promise. Server-set cookies are not capped that way.
2. **Every answer is saved before Tathiq replies.** If saving fails, the person's message shows "Not sent · Try again". We never show a reply to an answer that wasn't saved.
3. **Coming back** to `/start` with the cookie shows the **Welcome back** screen first (see below), never the answers straight away.
4. **Email me a link** sends one email with a private link, `tathiq.com/r/<token>`.
   - The email contains **no health details and no names of family members**. Just "Here's your private link to continue your Tathiq declaration. It works until <date>."
   - **On a device that has never had this session,** opening the link first sends a **6-digit code** to the same email ("Enter the code we sent to pr••••@gmail.com"). The code works for 10 minutes; 5 wrong tries locks it for 15 minutes; **Send a new code** is always there. In the same browser that started the session, no code is asked.
   - After the code, the cookie is set in that browser and the same Welcome back screen shows.
5. **After 30 days** the session, its findings, its conversation log and every link are deleted automatically.

## The Welcome back screen

Shown whenever a saved session is found, in place of the conversation:

- **"Welcome back"**
- "You were declaring for **3 people**, last saved **2 days ago**." (No names of conditions, no medical details.)
- **Continue where I left off** (primary)
- **Start a new one** (keeps the old one until it expires, unless they delete it)
- **Delete it** (deletes now, confirmed first)

Why a screen at all: family phones and laptops are shared. A health history should not be on screen just because someone opened the page.

After **Continue**: the whole conversation comes back, a divider says "Welcome back, Priya", and Tathiq **asks the last unanswered question again** with its chips. The declaration panel is exactly as it was.

## Use cases and edge cases

| Situation | What happens |
|---|---|
| Closes the tab and returns later, same browser | Welcome back screen → Continue. Nothing lost. |
| Phone dies or loses signal mid-answer | Answers before the last saved one are safe. The unsent message stays in the box with "Not sent · Try again" if the page is still open; otherwise they answer the last question again. |
| Closes the tab while Tathiq is "thinking" | The answer was already saved. On return, Tathiq asks the next question (the reply is generated again from saved state, not from memory). |
| Same browser, a few weeks later | Still works until day 30, because the cookie is server-set. |
| Private / incognito window | The cookie is gone when the window closes. We can't reliably detect incognito, so everyone gets the **Email me a link** nudge after the first person is done. |
| Cleared browser data | Same as a new browser: they need the link. |
| Different browser or device (started on phone, finishing on laptop) | Open the link. That device gets its own cookie. |
| No email given, browser forgot | The session can't be recovered. It expires and is deleted after 30 days. This is the honest trade-off of no login, and we say so in the email dialog: "Without the link, we can't find your answers on another device." |
| Typo in the email | The dialog shows the address back ("Sent to priya@gmial.com") with **Change**, and the chat card says where it went. They can send again to a corrected address from the same browser. |
| Lost the email | Ask for a new link from the same browser. From another device there's no way back, by design. |
| Opens the link on a new device but no longer has access to that email | Can't get the code, so can't open it there. They can still continue in the original browser. |
| Two tabs open on the same session | Saving is per-answer with a version check. The second tab shows "This declaration was updated in another tab" with **Reload**. No silent overwrite. |
| Link forwarded or seen by someone else | The link alone isn't enough on a new device: it also needs the 6-digit code sent to the owner's email. "Email me a new link" invalidates the old one. |
| Several family members on one device, separate declarations | One session per browser at a time. **Start a new one** begins another; the old one stays reachable only by its emailed link. |
| Starts over by mistake | **Start over** is confirmed first. It starts a new session and keeps the old one until expiry, reachable by link. |
| Delete my data | Deletes the session, findings, logs and all links immediately. The cookie is cleared. The link now shows "This declaration was deleted." |
| Link opened after 30 days | "This link has expired, and the answers were deleted as promised." **Start a new declaration.** |
| Declaration finished, wants it again later | The same link opens the final declaration (Copy / Download / Print) until day 30. After that, only the PDF they downloaded remains. |
| Cookies blocked entirely | We detect it on the first save and show: "Your browser is blocking saving. Use **Email me a link** so you don't lose your answers." |
| Text size preference | Stored in the browser (localStorage) only. It's a convenience, not health data. |

## Reminder email

**Yes.** Anyone who gave an email gets one reminder on **day 25**: "Your saved Tathiq declaration will be deleted in 5 days. Continue or download it before <date>." It has the link and no health details. No reminder if they already deleted the session.

## Where people learn about the link

1. **Start screen,** under the first question: "Your answers save as you go. If you need to stop, you can email yourself a link and continue from where you left off."
2. **In the chat, at the end of each person's history:** "That covers [name]'s history, and it's saved." followed by a grey card, "Need to do something else? Email yourself a private link and continue from here, on this or any device." with **Email me a link**. Once a link is sent, later cards say "A link was sent to …" with **Send again**.
3. **Header:** the Email me a link button, always available.
4. **Final screen:** Email me a link, next to Copy / Download / Print.
