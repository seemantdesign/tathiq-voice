// From design/TERMS_OF_USE.md. Not legal advice: a legal review is still to come.

import { list, p, type PolicyDocument } from "./policy";

export const termsCopy: PolicyDocument = {
  meta: { title: "Terms of use · Tathiq" },
  label: "Terms",
  title: "Terms of use",
  version: "Version 2 · Effective 30 November 2026",
  contentsLabel: "On this page",
  short: {
    id: "the-short-version",
    heading: "The short version",
    blocks: [
      list(
        "**Tathiq helps you write down your family's health history** before you buy health insurance. It's free, and there's no sign-up.",
        "**It's a guide, not an advisor.** It doesn't give medical, legal or insurance advice, and it doesn't recommend insurers or plans.",
        "**You're responsible for what goes on your proposal form.** Check every line of your declaration against your medical records before you use it.",
        "**Tathiq can't promise an outcome.** It can't guarantee a policy, a premium or a claim.",
        "**Your answers are private** and deleted after 30 days. See the [privacy policy](/privacy).",
      ),
    ],
  },
  sections: [
    {
      id: "who-we-are",
      heading: "Who we are",
      blocks: [
        p(
          'Tathiq is run by Seemant Shekhar, Bengaluru, India. In these terms, "we" means Tathiq, and "you" means the person using it. By using Tathiq, you agree to these terms.',
        ),
      ],
    },
    {
      id: "what-tathiq-does",
      heading: "What Tathiq does",
      blocks: [
        p(
          "Tathiq asks about your health history, and the history of anyone you add, one period of life at a time. It turns your answers into a declaration you can copy, download or print, to help you answer the health questions on an insurance proposal form.",
        ),
        p(
          "Tathiq is not an insurer, an insurance agent or a broker. It doesn't send anything to an insurer, and it isn't connected to any insurer.",
        ),
      ],
    },
    {
      id: "what-tathiq-doesnt-do",
      heading: "What Tathiq doesn't do",
      blocks: [
        list(
          "It doesn't give medical advice, diagnose anything, or tell you what a condition means.",
          "It doesn't give legal or insurance advice, or tell you how an insurer will treat something.",
          "It doesn't recommend insurers, plans or products, or predict premiums or claim decisions.",
        ),
        p(
          "If you need advice, ask a doctor, a lawyer, or a licensed insurance adviser.",
        ),
      ],
    },
    {
      id: "who-can-use-it",
      heading: "Who can use it",
      blocks: [
        p(
          "You must be 18 or older. A parent or guardian can include their children in their declaration.",
        ),
        p(
          "If you add another adult, make sure they know and are okay with it. Only add information you have the right to share.",
        ),
      ],
    },
    {
      id: "your-responsibilities",
      heading: "Your responsibilities",
      blocks: [
        list(
          "**Be accurate and complete.** When in doubt, declare it. Leaving something out of a proposal form is a common reason health claims are rejected.",
          "**Check every line.** Tathiq uses an AI service to understand your answers, and it can make mistakes. Nothing goes into your declaration until you've reviewed it, but the final check is yours. Compare it with your medical records before you submit a form.",
          "**When you talk, check what was heard.** Speech services can mishear a word, a name or a number. What Tathiq heard is shown on screen and in the transcript, and you can correct it in the chat at any time.",
          "**What you submit is yours.** You decide what goes on any form you sign. Tathiq doesn't fill in or submit forms for you.",
        ),
      ],
    },
    {
      id: "no-guarantees",
      heading: "No guarantees",
      blocks: [
        p(
          "Tathiq is provided as it is. We work hard to make it accurate and reliable, but we can't promise it will always be available, error-free, or right for your situation.",
        ),
        p(
          "Tathiq can't guarantee that an insurer will accept a proposal, offer a particular premium, or pay a claim. Those decisions are the insurer's.",
        ),
      ],
    },
    {
      id: "our-responsibility",
      heading: "Our responsibility",
      blocks: [
        p("As far as the law allows, we aren't responsible for:"),
        list(
          "decisions made by insurers, agents or anyone else;",
          "losses caused by information that was wrong, incomplete or left out of a form;",
          "losses caused by Tathiq being unavailable, or by your data being deleted as described in the privacy policy.",
        ),
        p(
          "Nothing in these terms limits any rights you have under Indian law that can't be limited.",
        ),
      ],
    },
    {
      id: "using-tathiq-fairly",
      heading: "Using Tathiq fairly",
      blocks: [
        p("Please don't:"),
        list(
          "use Tathiq for anyone else's information without their agreement;",
          "try to get into another person's declaration, or get around our security or limits;",
          "use automated tools to access Tathiq, or send it large amounts of traffic;",
          "use it to send unwanted emails to other people;",
          "copy or resell Tathiq or its content.",
        ),
        p("We may block access if Tathiq is being misused."),
      ],
    },
    {
      id: "your-declaration-and-your-data",
      heading: "Your declaration and your data",
      blocks: [
        p(
          "Your declaration is yours. We use your answers only to build it, as described in the [privacy policy](/privacy). Everything is deleted after 30 days, or straight away when you tap Delete my data. Download or copy your declaration if you want to keep it.",
        ),
        p("Tathiq's name, logo, design and text belong to us."),
      ],
    },
    {
      id: "changes",
      heading: "Changes",
      blocks: [
        p(
          "Tathiq may change, or stop. If we stop it, we'll try to give notice on the website first.",
        ),
        p(
          "When we update these terms, we change the version and date at the top of this page. If a change matters, Tathiq will show you a note before you continue.",
        ),
      ],
    },
    {
      id: "law",
      heading: "Law",
      blocks: [
        p(
          "These terms are governed by the laws of India. Any dispute will be handled by the courts in Bengaluru.",
        ),
      ],
    },
    {
      id: "contact-us",
      heading: "Contact us",
      blocks: [
        p("Questions about these terms: hello@tathiq.com"),
        p(
          "Questions or complaints about your data: Seemant Shekhar, Grievance Officer, privacy@tathiq.com",
        ),
        p("We reply within 30 days."),
      ],
    },
  ],
};
