// From design/PRIVACY_POLICY.md. Not legal advice: a legal review is still to come.

import { list, p, type PolicyDocument } from "./policy";

const RUN_BY = "Seemant Shekhar, Bengaluru, India";
const CONTACT_EMAIL = "privacy@tathiq.com";

export const privacyCopy: PolicyDocument = {
  meta: { title: "Privacy policy · Tathiq" },
  label: "Privacy",
  title: "Privacy policy",
  version: "Version 1.4 · Effective 30 November 2026",
  contentsLabel: "On this page",
  short: {
    id: "the-short-version",
    heading: "The short version",
    blocks: [
      list(
        "**We only collect what's needed** to write down your family's health history for an insurance proposal form.",
        "**Your answers are deleted after 30 days,** or straight away when you tap Delete my data.",
        "**We never share anything with insurers,** and we never sell your data or show you ads.",
        "**Tathiq uses an AI service that runs outside India** to understand your answers. It isn't allowed to train on them, and it never gets your name or email.",
        "**If you talk instead of type,** speech services turn your voice into text and read Tathiq's replies aloud. Tathiq doesn't send them your name or email, but they hear whatever you say aloud.",
        "**There are no accounts.** Your declaration is reached only through this browser or a private link we email you.",
      ),
    ],
  },
  sections: [
    {
      id: "who-we-are",
      heading: "Who we are",
      blocks: [
        p(
          `Tathiq is run by ${RUN_BY}. In this policy, "we" means Tathiq. "You" means the person filling in the declaration.`,
        ),
        p(
          "Tathiq is a disclosure guide. It is not an insurer, an insurance agent or a broker, and it doesn't recommend insurers or plans.",
        ),
      ],
    },
    {
      id: "what-we-collect",
      heading: "What we collect",
      blocks: [
        p("**About you and the people you add:**"),
        list(
          "age and gender",
          "a name, if you choose to give one (you can skip it for yourself)",
          "for each person you add, their relationship to you",
          "their health history, in your own words: conditions, roughly when, hospital stays, operations, medicines, test results and anything else you tell us",
        ),
        p("**If you talk instead of type:**"),
        list(
          "your voice, only long enough to turn it into text. We don't keep recordings.",
        ),
        p("**If you ask us to email you a link:**"),
        list("your email address"),
        p("**To keep the service working:**"),
        list(
          "when you agreed to this policy, and which version you saw",
          "the conversation itself, so we can show it to you again and fix problems",
          'one cookie that holds a random id for your session (see "Cookies and storage")',
          "basic technical data our hosting provider records for security, like IP address and browser type",
        ),
      ],
    },
    {
      id: "what-we-dont-collect",
      heading: "What we don't collect",
      blocks: [
        list(
          "No phone number, address, ID numbers, policy numbers or payment details",
          "No medical reports or documents",
          "No account or password",
        ),
      ],
    },
    {
      id: "why-we-use-it",
      heading: "Why we use it",
      blocks: [
        list(
          "**To build your declaration:** to ask the right questions, record your answers and turn them into a summary you can copy, download or print",
          "**To let you continue later:** in the same browser, or through the link we email you",
          "**To send the emails you asked for:** your private link, a 6-digit code when you open it on a new device, and one reminder before your data is deleted",
          "**To fix problems and improve the questions Tathiq asks.** Only a small team can see conversations, and only when that's needed.",
        ),
        p(
          "We don't use your data for advertising or marketing, and we don't make decisions about you with it.",
        ),
      ],
    },
    {
      id: "when-you-agree",
      heading: "When you agree",
      blocks: [
        p(
          "Before Tathiq asks anything, it shows a short privacy note in the chat. Nothing is collected until you tap **I agree, let's begin**. You can withdraw your agreement at any time by tapping **Delete my data**, which deletes everything immediately.",
        ),
        p(
          "If we change this policy in a way that matters, Tathiq will show you the new note before you continue.",
        ),
      ],
    },
    {
      id: "information-about-your-family",
      heading: "Information about your family",
      blocks: [
        p(
          "When you add a family member, you are telling us about someone else's health. Please make sure they know, and are okay with it. For any adult you add, Tathiq asks you to confirm this first. If they don't know yet, you can skip them, and nothing about them is kept.",
        ),
        p(
          "If you are the parent or guardian of a child under 18, you can include them in your declaration.",
        ),
        p(
          'Because there are no accounts, we can only find a declaration through its private link. If someone has included you and you want your information removed, ask them to remove you, or write to us (see "Contact us") with the link.',
        ),
      ],
    },
    {
      id: "under-18",
      heading: "Under 18",
      blocks: [
        p(
          "Tathiq is for adults. If you are under 18, please ask a parent or guardian to fill it in with you. If someone enters an age under 18, we don't save it, and Tathiq doesn't continue.",
        ),
      ],
    },
    {
      id: "who-else-handles-your-data",
      heading: "Who else handles your data",
      blocks: [
        p(
          "We use a few companies to run Tathiq. They act only on our instructions and under contracts that require them to protect your data.",
        ),
        {
          kind: "table",
          label: "Companies that handle your data",
          head: ["Company", "What it does", "Where"],
          rows: [
            [
              "Supabase",
              "Stores your declaration and conversation",
              "Mumbai, India",
            ],
            [
              "Anthropic (Claude)",
              "Reads your answers to understand them and ask the next question",
              "Outside India (United States)",
            ],
            [
              "Wispr Flow",
              "Will turn your voice into text, first in line, once Tathiq is connected to it. Not in use yet",
              "Outside India (United States)",
            ],
            [
              "Sarvam AI",
              "Reads Tathiq's replies aloud, and turns your voice into text",
              "India",
            ],
            [
              "Microsoft Azure",
              "Reads Tathiq's replies aloud, and turns your voice into text, when Sarvam AI is unavailable",
              "Central India",
            ],
            [
              "Your browser's speech service (Google in Chrome, Apple in Safari)",
              "Turns your voice into text, or reads replies aloud, when the services above aren't available",
              "Depends on your browser",
            ],
            ["Resend", "Sends the emails you asked for", "Tokyo, Japan"],
            [
              "Vercel",
              "Hosts the website; your answers pass through it on the way to our database",
              "Mumbai, India",
            ],
          ],
        },
        p(
          "**About the AI service.** It receives your answers, the person's relationship, age and gender, and the life period you're talking about. It doesn't receive names or your email. We only use paid AI services whose terms don't allow them to train their models on your answers. The AI service may keep a copy for up to 30 days for safety checks, and then deletes it. If its automated safety systems flag a conversation, it may keep it for up to 2 years.",
        ),
        p(
          "**About speech services.** They're used only when you choose to talk instead of type. Your voice goes to one of them to be turned into text, and the text of Tathiq's replies, with names left out, goes to Sarvam AI, or Microsoft Azure if Sarvam is unavailable, to be read aloud. Tathiq doesn't send them your name or email, but they hear anything you say aloud. Before you agree to this policy, nothing you say is sent anywhere: only this privacy note is read aloud. We're still confirming how long each speech service keeps what it receives, and whether it may use it to improve its own models. We'll update this policy before Tathiq's voice mode is open to the public.",
        ),
        p(
          "**Your own dictation app.** You can also type into Tathiq's answer box with a dictation app on your own device, such as the Wispr Flow app or your phone keyboard's microphone. Your voice then goes to that app's company under its own terms, not through Tathiq, and Tathiq only receives the text you send.",
        ),
        p(
          "**Feedback.** If you choose to send us feedback, the form is a Google Form, separate from your declaration. Google stores those answers for us. The form doesn't ask for health details, and we delete the answers when our testing ends.",
        ),
        p(
          "**We never share your data with insurers, agents, brokers, hospitals or employers,** and we never sell it. We would only disclose it if the law requires us to, and we would tell you unless the law doesn't allow that.",
        ),
      ],
    },
    {
      id: "how-long-we-keep-it",
      heading: "How long we keep it",
      blocks: [
        list(
          "**Your declaration and conversation:** deleted automatically 30 days after you start, or immediately when you tap Delete my data",
          "**Your email address:** deleted along with your declaration",
          "**The private link:** stops working when your declaration is deleted",
          "**The AI service's copy:** up to 30 days, or up to 2 years if its safety systems flag it, as above",
          "**Recordings of your voice:** we don't keep them. The speech services' own handling is described above.",
        ),
        p(
          "If you've downloaded or printed your declaration, that copy is yours, and it isn't affected.",
        ),
      ],
    },
    {
      id: "your-choices-and-rights",
      heading: "Your choices and rights",
      blocks: [
        list(
          "**See your information:** your declaration is always visible in the chat while it exists",
          "**Correct it:** edit or remove any line in your declaration",
          "**Delete it:** tap Delete my data, any time",
          "**Withdraw your agreement:** Delete my data does this too",
          '**Ask us anything** about how your data is handled, or ask us to act on any of the above: see "Contact us"',
        ),
        p(
          "We reply within 30 days. If you aren't happy with our answer, you can complain to the Data Protection Board of India.",
        ),
      ],
    },
    {
      id: "cookies-and-storage",
      heading: "Cookies and storage",
      blocks: [
        list(
          "**One essential cookie** holds a random id that lets this browser continue your declaration. It lasts 30 days and isn't used for tracking.",
          "**Your text size choice** is saved in your browser only.",
          "**Whether we've asked you for feedback** is saved in your browser only, so we don't ask twice.",
          "**The language you chose for talking,** and whether we've shown you the headphones tip, are saved in your browser only.",
        ),
        p("We don't use advertising or tracking cookies."),
      ],
    },
    {
      id: "how-we-protect-it",
      heading: "How we protect it",
      blocks: [
        list(
          "Everything is encrypted when it travels between your device and us, and when it's stored",
          "Only our server code can read or write health data; the website itself can't",
          "Access is limited to the few people who need it",
          "Private links are long and random, and opening one on a new device needs a code sent to your email",
        ),
        p(
          "No system is perfectly secure. If something goes wrong that affects your data, we will tell you by email if you've given us one, and report it to the authorities as the law requires.",
        ),
      ],
    },
    {
      id: "changes-to-this-policy",
      heading: "Changes to this policy",
      blocks: [
        p(
          "When we update this policy, we change the version and date at the top of this page. If a change matters, Tathiq shows you the new privacy note before you continue.",
        ),
      ],
    },
    {
      id: "contact-us",
      heading: "Contact us",
      blocks: [
        p(`Seemant Shekhar, Grievance Officer`),
        p(`Email: ${CONTACT_EMAIL}`),
        p("Bengaluru, India"),
        p("We reply within 30 days."),
        p(
          "Messages to this address pass through ImprovMX, an email forwarding service in the EU and United States, on their way to our Gmail inbox. Please don't include health details in your message.",
        ),
      ],
    },
  ],
};
