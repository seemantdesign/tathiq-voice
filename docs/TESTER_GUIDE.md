# Tathiq tester guide

For the 5–10 people in the private test. Paste the message below into WhatsApp or email.

---

Hi! I'm building **Tathiq**, a free tool that helps you write down your family's complete health history before you buy health insurance, so nothing is missed on the proposal form.

Could you try it and tell me what you think? It takes about 15 minutes.

👉 **https://tathiq.com**

**What to do**
1. Tap **Start your declaration** and answer as you naturally would. Rough dates are fine, and you can type things out of order.
2. If someone else is on your policy (a parent, spouse or child), add them too.
3. At the end, review every line, then create your declaration. Try **Download PDF**, and if you like, **Email me a link** to come back later.

**Things worth trying**
- Mention two things in one sentence, like "BP tablets since 2019 and my appendix out in college".
- Correct something you said earlier.
- Ask it a question, like "will this raise my premium?"
- Add something you forgot, after you've finished.

**Please tell me**
- Anything confusing, or a moment where you weren't sure what to do
- Anything it got wrong, or anything you said that didn't show up in the declaration
- Anything that felt too long, too pushy, or not quite right in tone
- Whether you'd trust it, and use it before buying a policy

When you're done, please fill in this 3-minute form: 👉 https://forms.gle/o7vyX7ynSYKxbezw6

Or just reply to this message. Screenshots are welcome.

**Privacy**
- Your answers are private, never shared with insurers, and deleted automatically after 30 days.
- Please **don't tap Delete my data** until we've talked, so I can look at what went wrong if something did. You can delete it any time after that.
- You can use made-up details if you prefer. Just tell me so.

Thank you! 🙏

---

## For Seemant: before you send it

- The feedback form is live at https://forms.gle/o7vyX7ynSYKxbezw6 (built from `docs/FEEDBACK_FORM.md`). Answers go to its linked Google Sheet.
- Test it once yourself on an Android phone and an iPhone.
- Set a monthly spending limit on the Anthropic API key (console.anthropic.com → Limits).
- Pick a mix of testers: someone over 45, a family with a parent over 60, and someone on an iPhone.

## While it runs

- When someone reports a problem, tell Claude Code roughly when it happened and what they typed. Every conversation is saved for 30 days (each AI reply and what it recorded), so it can be found and the cause fixed.
- Feedback emails arrive in Gmail through hello@tathiq.com.
