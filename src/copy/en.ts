import type {
  CheckItem,
  CheckQuestion,
  Period,
  Person,
  Relationship,
} from "@/flow/types";

// All user-facing text lives here so Hindi can be added later without touching components.

const PRIVACY_HREF = "/privacy";
const TERMS_HREF = "/terms";
const START_HREF = "/start";
// A made-up family's declaration, opened in a new tab.
const SAMPLE_HREF = "/sample-declaration.pdf";
// Opens the chat with "Delete my data" already asking to confirm.
const DELETE_HREF = "/start?delete";
// For questions that aren't about privacy. It forwards to Seemant's inbox.
const CONTACT_HREF = "mailto:hello@tathiq.com";

const cta = { label: "Start your declaration", href: START_HREF };
const sampleLink = {
  label: "See a sample declaration",
  href: SAMPLE_HREF,
};

// Absolute, so they work from any page: the landing page's sections, and the policy.
const navLinks = [
  { label: "How it works", href: "/#how" },
  { label: "Privacy", href: PRIVACY_HREF },
  { label: "FAQ", href: "/#faq" },
];

export type DemoPerson = "you" | "mother";

export type DemoExample = {
  question: string;
  meta: string;
  answer: string;
  rows: {
    person: DemoPerson;
    detail: string;
    when: string;
    notes: string;
    needsDetail?: boolean;
  }[];
  nudge: string;
  choices?: [string, string];
};

const pronouns = (relationship: Relationship | null) => {
  if (relationship === "Mother" || relationship === "Daughter") {
    return {
      subject: "she",
      possessive: "her",
      object: "her",
      be: "is",
      knows: "knows",
    };
  }
  if (relationship === "Father" || relationship === "Son") {
    return {
      subject: "he",
      possessive: "his",
      object: "him",
      be: "is",
      knows: "knows",
    };
  }
  return {
    subject: "they",
    possessive: "their",
    object: "them",
    be: "are",
    knows: "know",
  };
};

// "Childhood (0–12)", "Teens (13–19)", "30s", or "Childhood so far" for a child.
const agesLabel = (from: number, to: number, untilNow: boolean) => {
  if (from === 0) return untilNow ? "Childhood so far" : `Childhood (0–${to})`;
  if (from === 13) return untilNow ? "Teens so far" : `Teens (13–${to})`;
  return `${from}s`;
};

const periodLabel = (period: Period) => {
  if (period.kind === "ages") {
    return agesLabel(period.from, period.to, period.untilNow);
  }
  if (period.kind === "growing-up") {
    return period.stillChild ? "Childhood so far" : "Growing up (0–19)";
  }
  return period.kind === "decade" ? `${period.decade}s` : "Right now";
};

const possessiveWords = (owner: "your" | "my") => ({
  self: owner,
  named: (name: string) => `${name}'s`,
  someoneElse: "this person's",
  relative: (relationship: string) =>
    `${owner} ${relationship.toLowerCase()}'s`,
  relativeAged: (age: number, relationship: string) =>
    `${owner} ${age}-year-old ${relationship.toLowerCase()}'s`,
});

// How Tathiq refers to someone mid-sentence when their name was skipped.
const refer = (name: string | null, relationship: Relationship) => {
  if (name) return name;
  return relationship === "Someone else"
    ? "this person"
    : `your ${relationship.toLowerCase()}`;
};

// "diabetes", "hernia surgery and typhoid", "BP, asthma and a fracture". Kept as said,
// with only an ordinary capital lowered ("Hernia" but not "BP").
const listed = (conditions: string[]) => {
  const words = conditions.map((condition) =>
    /^[A-Z][a-z]/.test(condition)
      ? condition[0].toLowerCase() + condition.slice(1)
      : condition,
  );
  return words.length < 2
    ? words.join("")
    : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
};

// What Tathiq says on reaching a period of someone's life. When something from this
// period was already mentioned earlier (people don't tell their history in order),
// it says so, rather than asking as if nothing were known.
const periodQuestion = (
  person: Person,
  period: Period,
  mentioned: string[] = [],
) => {
  const self = person.relationship === null;
  const name = person.relationship
    ? refer(person.name, person.relationship)
    : "";
  const { subject, be } = pronouns(person.relationship);
  const told = mentioned.length
    ? `You've already told me about ${listed(mentioned)}.`
    : "";
  const anythingElse = "Anything else from then, big or small?";
  if (period.kind === "right-now") {
    if (told) {
      return self
        ? `Last one for you: right now. You've told me about ${listed(mentioned)}. Apart from that, are you taking any other medicines, having any ongoing treatment, or waiting on any test results?`
        : `Last one for ${name}: right now. You've told me about ${listed(mentioned)}. Apart from that, ${be} ${subject} taking any other medicines, having any ongoing treatment, or waiting on any test results?`;
    }
    return self
      ? "Last one for you: are you taking any medicines right now, having ongoing treatment, or waiting on any test results?"
      : `Last one for ${name}: ${be} ${subject} taking any medicines right now, having ongoing treatment, or waiting on any test results?`;
  }
  if (period.kind === "growing-up") {
    const start = self
      ? "Let's start with when you were growing up."
      : `Let's start with when ${name} was growing up.`;
    return told
      ? `${start} ${told} ${anythingElse}`
      : `${start} ${self ? "Anything health-related come to mind, big or small?" : "Anything health-related, big or small?"}`;
  }
  if (period.kind === "ages") {
    const { from, to, untilNow } = period;
    const ask = self
      ? "Anything health-related come to mind, big or small?"
      : "Anything health-related, big or small?";
    const whose = self ? "your" : `${name}'s`;
    if (from === 0) {
      const start = untilNow
        ? `Let's start with ${whose} childhood so far.`
        : `Let's start with ${whose} childhood, up to age ${to}.`;
      return told ? `${start} ${told} ${anythingElse}` : `${start} ${ask}`;
    }
    const stage =
      from === 13
        ? untilNow
          ? `${whose} teens so far`
          : `${whose} teens, 13 to ${to}`
        : `${whose} ${from}s`;
    return told
      ? `Now, ${stage}. ${told} ${anythingElse}`
      : `What about ${stage}? ${ask}`;
  }
  const whose = self ? "your" : `${name}'s`;
  return told
    ? `Now, ${whose} ${period.decade}s. ${told} ${anythingElse}`
    : `What about ${whose} ${period.decade}s? Anything health-related, big or small?`;
};

// How the closing check names each thing as it asks: "Has a doctor ever told you about
// high blood pressure, …?"
const checkAsked = {
  bp: "high blood pressure",
  diabetes: "sugar or diabetes",
  cholesterol: "high cholesterol",
  thyroid: "a thyroid problem",
  heart: "a heart problem",
  breathing: "asthma or breathing trouble",
  kidney: "a kidney problem",
  liver: "a liver problem",
  cancer: "cancer or a tumour",
  stroke: "a stroke or paralysis",
  joints: "joint or back problems",
  eyes: "cataract or glaucoma",
  prostate: "a prostate problem",
  pcos: "PCOS",
  mental: "treatment for emotional wellbeing, like anxiety or depression",
  allergies: "allergies",
  seizures: "fits or seizures",
  tobacco: "tobacco",
  alcohol: "alcohol",
  pregnancy: "pregnancy",
} satisfies Record<CheckItem, string>;

export const chatCopy = {
  meta: { title: "Your health history · Tathiq" },
  heading: "Your health history",
  you: "You",
  start: {
    hello: "Hello",
    intro:
      "Let's write down your health history, one period of life at a time. Rough dates are fine.",
    later:
      "Your answers save as you go. If you need to stop, you can email yourself a link and continue from where you left off.",
  },
  consent: {
    // Change the version whenever the notice text changes, so people agree to it again.
    version: "2026-11-29",
    notice:
      "Before we begin, a quick note on privacy. Your answers are saved privately and deleted after 30 days, or sooner if you ask. To understand them, Tathiq uses an AI service that runs outside India. When you talk, speech services turn your voice into text and read Tathiq's replies aloud. We never share anything with insurers.",
    policyLink: "Read the privacy policy",
    agree: "I agree, let's begin",
    thanksAskAge: "Thank you. To begin, how old are you?",
    thanks: "Thank you.",
  },
  minor: {
    text: "Tathiq is for adults, so a parent or guardian needs to fill this in. Please ask them to start it with you. They can add you to their declaration.",
    typedWrong: "I typed my age wrong",
    askAgain: "No problem. How old are you?",
  },
  aware: {
    question: (name: string | null, relationship: Relationship) => {
      const { subject, possessive, be } = pronouns(relationship);
      return `Does ${refer(name, relationship)} know you're recording ${possessive} health history, and ${be} ${subject} okay with it?`;
    },
    yes: (relationship: Relationship) => {
      const { subject, knows } = pronouns(relationship);
      return `Yes, ${subject} ${knows}`;
    },
    notYet: "Not yet",
    checkFirst: (relationship: Relationship) => {
      const { possessive, object } = pronouns(relationship);
      return `It's ${possessive} health information, so please check with ${object} first. Everything so far is saved, so you can come back after.`;
    },
    checked: "I've checked, continue",
    chooseOne: "Please tap one of the options below.",
    skip: (name: string | null, relationship: Relationship) =>
      `Skip ${refer(name, relationship)} for now`,
    skipWord: "skip",
    skipped: "Skipped. Their details weren't saved.",
  },
  ageInvalid: "Just your age in years is fine, like 34.",
  askGender: "Thanks. And your gender?",
  genders: ["Female", "Male", "Other"],
  genderInvalid: "Please choose Female, Male or Other.",
  askName: "What should we call you? You can skip this.",
  skip: "Skip",
  // Beside "Don't add them" when naming someone else, so it's clear only the name is skipped.
  skipName: "Skip name",
  skipReply: "No problem.",
  niceToMeet: (name: string) => `Nice to meet you, ${name}.`,
  periodLabel,
  periodQuestion,
  // How a medicine or ongoing condition is mentioned back: "metformin for diabetes".
  ongoingItem: (finding: { condition: string; medication?: string }) => {
    const medicine = finding.medication?.split(",")[0].trim();
    return medicine
      ? `${medicine} for ${finding.condition.toLowerCase()}`
      : finding.condition;
  },
  dividerLabel: (name: string, period: string) => `${name} · ${period}`,
  shortAge: (years: number) => (years < 1 ? "under 1yr" : `${years}yr`),
  nothingComesToMind: "Nothing comes to mind",
  nothingElse: "Nothing else",
  // The AI offers "Move on"; the app names where to: "Move on to 6–11".
  moveOn: "Move on",
  moveOnTo: (period: Period | undefined) => {
    if (!period) return "Move on";
    if (period.kind === "ages") {
      if (period.from === 0) return "Move on to childhood";
      if (period.from === 13) return "Move on to teens";
      return `Move on to ${period.from}s`;
    }
    if (period.kind === "decade") return `Move on to ${period.decade}s`;
    if (period.kind === "right-now") return "Move on to right now";
    return "Move on";
  },
  savedChip: (condition: string, when: string) =>
    `Saved · ${condition}${when ? `, ${when.replace(/^(Around|About|Since|Before|After)\b/, (word) => word.toLowerCase())}` : ""}`,
  historyCovered: (person: Person) =>
    `That covers ${person.relationship === null ? "your" : `${refer(person.name, person.relationship)}'s`} history, and it's saved.`,
  // The closing check: common conditions and habits that are easy to forget.
  // Height and weight, the last question of each history.
  body: {
    ask: (person: Person) =>
      person.relationship === null
        ? "Finally, roughly how tall are you, and how much do you weigh? Proposal forms ask for both."
        : `Finally, roughly how tall is ${refer(person.name, person.relationship)}, and how much do they weigh?`,
    askHeight: (person: Person) =>
      person.relationship === null
        ? "And roughly how tall are you?"
        : `And roughly how tall is ${refer(person.name, person.relationship)}?`,
    askWeight: (person: Person) =>
      person.relationship === null
        ? "And roughly how much do you weigh?"
        : `And roughly how much does ${refer(person.name, person.relationship)} weigh?`,
    invalid:
      "Sorry, I didn't catch that. You could say something like “5 feet 8, 70 kilo”.",
    // Saying "skip", "no" or "not sure": both are needed, so a guess is asked for.
    needed:
      "Proposal forms need both, so a rough guess is fine, like “5 feet 6, 65 kilo”.",
    height: (cm: number, feet: number, inches: number) =>
      `${cm} cm (${feet} ft ${inches} in)`,
    weight: (kg: number) => `${kg} kg`,
    bmi: (bmi: number) => `BMI ${bmi}`,
  },
  // The hands-free demo at /demo, for evaluators.
  demo: {
    running:
      "Demo: a made-up person's answers are typed automatically. Tathiq's replies come from the real AI.",
    runningWithSound:
      "Demo with sound: a made-up person speaks in a second Indian voice, heard by real speech-to-text. Tathiq's replies come from the real AI.",
    sound: "Turn on sound",
    stop: "Stop the demo",
    stopped: "Demo stopped. You can carry on yourself from here.",
    finished: "Demo finished. This is the declaration Tathiq built from the conversation.",
    needsFresh:
      "The demo starts from a fresh conversation, and this browser already has one. Open this link in a private window to watch it.",
  },
  check: {
    notSure: "Not sure",
    asked: checkAsked,
    // As written in the declaration, where the wording must be precise.
    declared: {
      bp: "High blood pressure",
      diabetes: "Diabetes",
      cholesterol: "High cholesterol",
      thyroid: "Thyroid problem",
      heart: "Heart problem",
      breathing: "Asthma or breathing trouble",
      kidney: "Kidney problem",
      liver: "Liver problem",
      cancer: "Cancer or tumour",
      stroke: "Stroke or paralysis",
      joints: "Joint or back problems",
      eyes: "Cataract or glaucoma",
      prostate: "Prostate problem",
      pcos: "PCOS",
      mental: "Mental health treatment",
      allergies: "Allergies",
      seizures: "Fits or seizures",
      tobacco: "Tobacco or smoking",
      alcohol: "Alcohol",
      pregnancy: "Pregnancy now",
    } satisfies Record<CheckItem, string>,
    question: (
      person: Person,
      question: CheckQuestion,
      first: boolean,
    ): string => {
      const self = person.relationship === null;
      const who = person.relationship
        ? refer(person.name, person.relationship)
        : "you";
      const intro = first
        ? "Before we finish, a few common ones that are easy to forget. "
        : "";
      if (question.kind === "habits") {
        const asks = question.items.map((item) =>
          item === "tobacco"
            ? "smoke or use tobacco in any form"
            : "drink alcohol",
        );
        const does = self ? "Do you" : `Does ${who}`;
        return `${intro}${does} ${asks.join(", or ")}?`;
      }
      if (question.kind === "pregnancy") {
        return self
          ? `${intro}Are you pregnant at the moment?`
          : `${intro}Is ${who} pregnant at the moment?`;
      }
      // Some items already say "or" ("sugar or diabetes"), so several are listed after
      // "any of these" rather than joined with another "or".
      const words = question.items.map((item) => checkAsked[item]);
      const list =
        words.length < 2 ? words.join("") : `any of these: ${words.join(", ")}`;
      if (question.items.includes("mental")) {
        return self
          ? `${intro}Have you ever had ${list}?`
          : `${intro}Has ${who} ever had ${list}?`;
      }
      return first
        ? `${intro}Has a doctor ever told ${who} about ${list}?`
        : `What about ${list}?`;
    },
  },
  askSomeoneElse: "Do you want to declare for someone else too?",
  yes: "Yes",
  no: "No",
  askRelationship: "Who are they to you?",
  // Offered at every step of adding someone, so a change of mind is never a dead end.
  dontAdd: "Don't add them",
  relationships: [
    "Mother",
    "Father",
    "Spouse",
    "Son",
    "Daughter",
    "Someone else",
  ] satisfies Relationship[] as Relationship[],
  askOtherName: (relationship: Relationship) =>
    `What's ${pronouns(relationship).possessive} name? You can skip this.`,
  askOtherAge: (relationship: Relationship) => {
    const { subject, be } = pronouns(relationship);
    return `How old ${be} ${subject}?`;
  },
  otherAgeInvalid: "Just the age in years is fine.",
  // How Tathiq refers to someone without their name, also used for spoken audio.
  referTo: refer,
  askOtherGender: (name: string | null, relationship: Relationship) =>
    `And ${refer(name, relationship)}'s gender?`,
  letsGoThrough: (name: string | null, relationship: Relationship) =>
    `Thanks. Let's go through ${refer(name, relationship)}'s history now.`,
  readyToReview:
    "Your history is ready to review. You'll check every line before anything is final.",
  review: {
    button: "Review your declaration",
    // For when "No" to someone else was tapped by mistake, or someone was remembered later.
    addSomeone: "Add someone else",
  },
  placeholders: {
    consent: "Tap “I agree” to begin",
    minor: "Ask a parent or guardian to continue",
    age: "Your age",
    name: "Your name, or tap Skip",
    otherName: "Their name, or tap Skip",
    otherAge: "Their age",
    answer: "Type your answer",
  },
  composer: {
    label: "Your answer",
    send: "Send",
    tooLong: (max: number) =>
      `That's a little long for one message. Please send it in parts, up to ${max} characters each.`,
    privacy: "Private · never shared with insurers",
    note: "You'll review every line before anything is final.",
  },
  deleteMyData: "Delete my data",
  startOver: "Start over",
  // Opens an email, so there's no tracking and nothing new to trust. Never health details.
  // A Google Form, so it opens in a new tab and the declaration stays where it was.
  feedback: {
    label: "Send feedback",
    href: "https://forms.gle/o7vyX7ynSYKxbezw6",
    newTab: "(opens in a new tab)",
    ask: "How did it go?",
    askLink: "Tell us in 3 minutes",
    prompt: {
      title: "Got a minute?",
      text: "If anything was confusing or not quite right, a 3-minute form helps us fix it. Your answers so far are saved, so you can carry on afterwards.",
      go: "Give feedback",
      notNow: "Not now",
    },
  },
  header: {
    declaration: "Your declaration",
    emailLink: "Email me a link",
    more: "More options",
    textSize: "Text size",
    smaller: "Smaller text",
    larger: "Larger text",
    textSizeGlyph: "A",
  },
  thinking: {
    label: "Thinking",
    still: "Still thinking",
    announce: "Tathiq is thinking",
    tryAgain: "Try again",
    noReply: "Couldn't get a reply. Your answer is saved.",
    notSent: "Not sent",
  },
  welcome: {
    title: "Welcome back",
    summary: (people: number, daysAgo: number) => {
      const saved =
        daysAgo === 0
          ? "today"
          : `${daysAgo} day${daysAgo === 1 ? "" : "s"} ago`;
      return people > 0
        ? `You were declaring for ${people} ${people === 1 ? "person" : "people"}, last saved ${saved}.`
        : `You started a declaration, last saved ${saved}.`;
    },
    hidden:
      "Your answers stay hidden until you continue, in case someone else uses this device.",
    continue: "Continue where I left off",
    startNew: "Start a new one",
    delete: "Delete it",
    divider: (name: string | null) =>
      name ? `Welcome back, ${name}` : "Welcome back",
  },
  problems: {
    conflict: "This declaration was updated in another tab.",
    reload: "Reload",
    cookiesBlocked:
      "Your browser is blocking saving. Use Email me a link so you don't lose your answers.",
    limit:
      "You've reached the message limit for now. Everything recorded so far is safe. Please try again in about an hour.",
    gone: "This declaration is no longer saved here. It may have been deleted or expired.",
    notSaved: "Couldn't save that. Please try again.",
    nothingSaved:
      "Nothing is saved in this browser, so there's nothing to delete.",
    checkFailed:
      "Couldn't check what's saved in this browser, so nothing was deleted. Please reload to try again.",
    dismiss: "Dismiss",
  },
  latest: "Latest",
  offline: "You're offline. Your answers so far are saved.",
  emailCard: {
    text: "Need to do something else? Email yourself a private link and continue from here, on this or any device.",
    button: "Email me a link",
    sent: (email: string) =>
      `A link was sent to ${email}. You can stop any time and continue from it.`,
    sendAgain: "Send again",
  },
  emailDialog: {
    title: "Email me a link",
    intro:
      "In this browser, just come back to this page and you'll continue where you left off. The link is for another phone or computer.",
    label: "Email",
    placeholder: "you@example.com",
    invalid: "Enter an email like name@example.com",
    onlyLink:
      "The email has only the link. No health details. It works for 30 days.",
    code: "On a new device, we'll also email you a 6-digit code to confirm it's you.",
    noLink: "Without the link, we can't find your answers on another device.",
    privacyLink: "Privacy policy",
    cancel: "Not now",
    send: "Send link",
    sent: (email: string) => `Sent to ${email}`,
    change: "Change",
    done: "Done",
    sendFailed: "Couldn't send the email. Please try again.",
    tooMany: "Too many emails sent. Please try again in an hour.",
    keyNotSet:
      "Email links are off on this copy of Tathiq: key not set. Your answers stay in this browser until the server restarts.",
  },
  linkSentDivider: (email: string) =>
    `Link sent to ${email}. It works for 30 days.`,
  confirm: {
    cancel: "Cancel",
    startOverTitle: "Start over?",
    startOverText:
      "This starts a new declaration. The current one stays until it expires, and you can reach it from its emailed link.",
    startOverConfirm: "Start over",
    deleteTitle: "Delete your data?",
    deleteText:
      "This deletes your answers and any links straight away. It can't be undone.",
    deleteConfirm: "Delete",
  },
  panel: {
    title: "Your declaration",
    close: "Close declaration",
    people: "People",
    status: (done: number, total: number, items: number, flags: number) =>
      `${done} of ${total} periods done · ${items} item${items === 1 ? "" : "s"} recorded${flags ? ` · ${flags} need${flags === 1 ? "s" : ""} a detail` : ""}`,
    states: { done: "✓ Done", now: "Now", upcoming: "Upcoming" },
    nothing: "Nothing to declare",
    needsDetail: "Needs one detail",
    edit: "Edit",
    remove: "Remove",
    itemLabel: (action: string, condition: string) => `${action} ${condition}`,
    removed: (condition: string) => `Removed ${condition}`,
    undo: "Undo",
    footer: "Builds itself from your answers. You can edit any line.",
    form: {
      condition: "Condition",
      when: "When",
      notes: "Notes",
      save: "Save",
      cancel: "Cancel",
    },
  },
};

export const resumeCopy = {
  emails: {
    // At the bottom of every email: why it came, and where the privacy policy is.
    footer: {
      text: "You're getting this because a Tathiq link was asked for with this email address. Our emails never contain anyone's health details.",
      privacy: "Privacy policy",
    },
    link: {
      subject: "Your private Tathiq link",
      eyebrow: "Your private link",
      heading: "Continue your declaration",
      text: (url: string, until: string) =>
        `Here's your private link to continue your Tathiq declaration:\n\n${url}\n\nIt works until ${until}. On a new phone or computer, we'll also email you a 6-digit code to confirm it's you.\n\nIf you didn't ask for this, you can ignore this email.`,
      cta: "Continue your declaration",
    },
    code: {
      subject: "Your Tathiq code",
      eyebrow: "Confirm it's you",
      heading: "Your 6-digit code",
      text: (code: string) =>
        `Your Tathiq code is:\n\n${code}\n\nIt works for 10 minutes.\n\nIf you didn't ask for it, you can ignore this email.`,
    },
    reminder: {
      subject: "Your Tathiq declaration will be deleted in 5 days",
      eyebrow: "Deleted in 5 days",
      heading: "Your declaration is waiting",
      text: (url: string, until: string) =>
        `Your saved Tathiq declaration will be deleted in 5 days. Continue or download it before ${until}:\n\n${url}\n\nAfter that, it's deleted as promised.`,
      cta: "Continue your declaration",
    },
  },
  page: {
    title: "Continue your declaration",
    code: (masked: string) => `Enter the code we sent to ${masked}`,
    sending: "Sending a code…",
    continue: "Continue",
    sendNew: "Send a new code",
    sentNew: "A new code is on its way.",
    wrong: "That code isn't right. Please try again.",
    expiredCode: "That code has expired. Please send a new one.",
    locked: "Too many tries. Please wait 15 minutes, then try again.",
    sendFailed: "Couldn't send the code. Please try again.",
    tooMany: "Too many codes sent. Please try again in an hour.",
    expired: "This link has expired, and the answers were deleted as promised.",
    deleted: "This declaration was deleted.",
    replaced:
      "This link was replaced by a newer one. Please use the link in your latest email.",
    invalid: "This link doesn't work. Please check you copied all of it.",
    disabled:
      "For safety, this link no longer works after too many wrong codes. Ask for a new link from the browser you started in.",
    replacesOther:
      "Another declaration is open in this browser. Continuing here closes it in this browser, but it stays saved until it expires and can be opened again from its own emailed link.",
    startNew: "Start a new declaration",
  },
};

const capitalise = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);

// Words shared by the review screen, the declaration, the PDF and the copied text.
export const findingWords = {
  statuses: {
    recovered: "Recovered",
    ongoing: "Ongoing",
    awaited: "Result awaited",
    unsure: "Not sure",
  },
  hospitalChoices: { no: "No", yes: "Yes", unsure: "Not sure" },
  stayed: "Stayed in hospital",
  stayedFor: (length: string) => `${length} in hospital`,
  // On the review screen, where the person can still fix it.
  stayUnsure: "Hospital stay: not sure",
  whenUnsure: "When: not sure",
  // In the declaration, where it has to stand out before a form is filled in.
  stayUnsureWarning: "Hospital stay not sure, check before submitting",
  whenUnsureWarning: "Date not sure, check before submitting",
  // In copied text, where each detail is separated by a semicolon.
  stayUnsureText: "Hospital stay not sure. Check before submitting",
  whenUnsureText: "Date not sure. Check before submitting",
};

export const reviewCopy = {
  back: "Back to chat",
  title: "Review your declaration",
  lede: "One person at a time. This is what will go on the forms, so make sure it's right.",
  people: "People",
  checked: "checked",
  self: "Self",
  periods: {
    growingUp: "Growing up",
    rightNow: "Right now",
    // "Your 20s", "Her 60s"
    decade: (possessive: string, decade: number) =>
      `${capitalise(possessive)} ${decade}s`,
    // "Childhood (0–12)", "Teens (13–19)", "30s"
    ages: agesLabel,
  },
  nothing: "Nothing to declare",
  needsDetail: "Needs one detail",
  edit: "Edit",
  editLabel: (condition: string) => `Edit ${condition}`,
  questions: {
    hospital: (subject: string) => `Did ${subject} stay in hospital for this?`,
    when: "Roughly when was this?",
    addWhen: "Add when",
    // Question for design: the AI flagged a missing detail that isn't a date or a stay.
    other: "Is anything missing from this line?",
    complete: "No, it's complete",
    unsure: "Not sure",
  },
  form: {
    condition: "Condition, illness or treatment",
    conditionMissing: 'Add what it was, like "Typhoid".',
    whenInLife: "When in life",
    when: "Roughly when",
    whenHint: "Like 2015, or around age 8",
    now: "Now",
    notSaid: "Not said",
    hospital: "Stayed in hospital?",
    stayLength: "How long, roughly",
    stayHint: "Like 2 nights",
    procedure: "Operation or procedure",
    medication: "Medicines",
    ifAny: "If any",
    notes: "Notes",
    save: "Save",
    add: "Add",
    cancel: "Cancel",
    remove: "Remove",
  },
  addButton: "+ Add something that was missed",
  addFor: (who: string) => `Add for ${who}`,
  yourself: "yourself",
  removed: (condition: string) => `Removed ${condition}`,
  undo: "Undo",
  saved: "Saved",
  added: "Added",
  addName: "Add a name",
  yourName: "Your name",
  theirName: "Their name",
  nameHint:
    "Optional. Proposal forms ask for names, so you may want it on your copy.",
  nameAdded: "Name added",
  confirm:
    "Read every line above. Fix anything that's wrong, and add anything that was missed.",
  answerFirst: (count: number) =>
    count === 1
      ? "Answer the 1 question above first."
      : `Answer the ${count} questions above first.`,
  checkButton: (whose: string) => `I've checked ${whose} history`,
  checkedNote: (whose: string) => `${capitalise(whose)} history checked`,
  alreadyChecked: (whose: string) =>
    `You've checked ${whose} history. You can still change anything above.`,
  next: (name: string) => `Next: ${name}`,
  allSet: "Everyone's history is checked",
  allSetText: (date: string) =>
    `Your declaration will be created from these lines and dated ${date}.`,
  create: "Create declaration",
  // When Tathiq speaks: "your", "Sunita's", "your mother's", "your 6-year-old son's",
  // "this person's". When the person speaks (the check button): "my", "my mother's"…
  possessive: {
    yours: possessiveWords("your"),
    mine: possessiveWords("my"),
  },
  subject: (relationship: Relationship | null) =>
    relationship === null ? "you" : pronouns(relationship).subject,
  possessivePronoun: (relationship: Relationship | null) =>
    relationship === null ? "your" : pronouns(relationship).possessive,
  // For "Add for …": "your mother", "this person".
  objectName: (relationship: string) =>
    relationship === "Someone else"
      ? "this person"
      : `your ${relationship.toLowerCase()}`,
};

export const declarationCopy = {
  back: "Edit",
  title: "Your declaration is ready",
  lede: "Use it to answer the health questions on your insurance proposal form.",
  pdf: "Download PDF",
  print: "Print",
  copy: "Copy text",
  email: "Email link",
  groupBy: "Group by",
  byPeriod: "Period of life",
  byType: "Type",
  typeNote:
    "A line can appear under more than one heading, because forms ask about each.",
  types: {
    ongoing: "Ongoing conditions and medicines",
    operations: "Operations and procedures",
    hospital: "Hospital stays",
    awaited: "Tests and results awaited",
    past: "Past illnesses",
  },
  docTitle: "Health declaration",
  docMeta: (people: number, date: string) =>
    `For ${people} ${people === 1 ? "person" : "people"} · Prepared on ${date}`,
  nothing: "No health conditions, treatments or hospital stays shared.",
  // The closing check's answers, so the form's yes/no questions can be answered too.
  checks: {
    title: "Also asked",
    none: (items: string) => `Answered no: ${items}`,
    unsure: (items: string) => `Not sure, check before submitting: ${items}`,
  },
  footStrong: "When in doubt, declare it.",
  footRest:
    "Leaving something out of a proposal form is a common reason health claims are rejected.",
  footNote:
    "This was prepared from what was shared with Tathiq. Check it against medical records before you submit a form. Tathiq is a disclosure guide, not a medical, legal or insurance advisor.",
  tipsTitle: "Using it on the form",
  tips: [
    "Answer the health questions for every person on the policy, using their lines here.",
    'If a question covers a time period, like "in the last 4 years", include everything from that period.',
    "If you aren't sure whether something counts, include it, or ask the insurer before you sign.",
  ],
  keep: (date: string) =>
    `Your answers and this declaration are deleted on ${date}. Download a copy to keep it.`,
  deleteNow: "Delete now",
  copied: "Copied. Paste it anywhere.",
  copyFailed: "Couldn't copy. Please try again.",
  pdfFailed: "The PDF couldn't be made. Please try again.",
  pdfFileName: (isoDate: string) => `tathiq-declaration-${isoDate}.pdf`,
  text: {
    heading: "HEALTH DECLARATION",
    prepared: (date: string) => `Prepared on ${date} with Tathiq`,
    now: (status: string) => `now: ${status}`,
    end: "Prepared from what was shared with Tathiq. Check it against medical records before you submit a form.",
  },
};

export const errorCopy = {
  home: { label: "Back to home", href: "/" },
  notFound: {
    title: "Page not found · Tathiq",
    eyebrow: "Error 404 · Page not found",
    heading: "This page isn't on record.",
    text: "The link may be old or mistyped. Your answers are safe, nothing here changes them.",
    continue: { label: "Continue your declaration", href: START_HREF },
  },
  failed: {
    eyebrow: "Something went wrong",
    heading: "Something went wrong on our side.",
    text: "Your answers save as you go, so nothing is lost. Please try again.",
    retry: "Try again",
  },
};

// Voice mode: talking to Tathiq instead of typing. Replies stay in English for now.
export const voiceCopy = {
  region: "Voice conversation",
  // Said in place of the person's own name in spoken audio.
  you: "you",
  language: {
    title: "Which language will you speak?",
    // After the first time, the language chosen last is remembered.
    readyTitle: "Ready to begin?",
    startIn: (language: string) => `Start in ${language}`,
    change: "Change language",
    note: "English for now, Hindi is coming soon. You can switch to typing at any time.",
    speechNote:
      "Your speech is turned into text by a speech service, then handled like typing.",
    options: [
      { value: "en", label: "English", lang: "en" },
      {
        value: "hi",
        label: "हिन्दी",
        lang: "hi",
        hint: "Hindi, coming soon",
        soon: true,
      },
    ],
  },
  states: {
    listening: "Listening",
    thinking: "Thinking",
    speaking: "Speaking",
    muted: "Mic is off",
    tap: "Tap to answer",
    // The pause ended and the answer is being turned into text.
    gotIt: "Got it",
    allowMic: "Allow the microphone in your browser to talk to Tathiq",
  },
  bar: {
    keyboard: "Type instead",
    mute: "Mute microphone",
    unmute: "Turn microphone on",
    transcript: "Show transcript",
  },
  backToVoice: "Back to voice",
  // Said once after the privacy note is read. Consent is always a tap.
  tapToAgree: "To begin, please tap “I agree, let's begin” on your screen.",
  hint: {
    text: "Use headphones if others are around.",
    dismiss: "Dismiss",
  },
  problems: {
    denied:
      "The microphone is blocked, so you're typing for now. Allow it in your browser's settings, then try again.",
    unsupported:
      "This browser can't listen, so you're typing for now. Chrome or Safari work best.",
    failed: "Couldn't hear that clearly, so you're typing for now.",
    "key-not-set":
      "Voice isn't available on this copy of Tathiq: key not set. You can type instead.",
    limit: "Too many spoken answers this hour. You can type instead.",
    retry: "Try voice again",
  },
};

export const copy = {
  voice: voiceCopy,
  chat: chatCopy,
  resume: resumeCopy,
  review: reviewCopy,
  declaration: declarationCopy,
  finding: findingWords,
  errors: errorCopy,
  links: { privacy: PRIVACY_HREF, opensInNewTab: "(opens in a new tab)" },
  meta: {
    title: "Tathiq",
    description:
      "Write down your complete health history before you buy insurance, so nothing is missed when you declare.",
  },
  logo: { name: "Tathiq", homeLabel: "Tathiq home", homeHref: "/" },
  cta,
  sampleLink,
  header: {
    navLabel: "Main",
    mobileNavLabel: "Main menu",
    links: navLinks,
    openMenu: "Open menu",
    closeMenu: "Close menu",
  },
  hero: {
    label: "Why Tathiq",
    title: "A forgotten detail shouldn't cost you a claim.",
    statement:
      "Tathiq helps you write down your complete health history before you buy insurance, so nothing is missed when you declare.",
    note: "No sign-up · Never shared with insurers",
    demo: { href: "/demo", label: "Watch a hands-free demo" },
  },
  how: {
    label: "How we work",
    rows: [
      {
        title: "Decade by decade",
        text: "We go through your life one period at a time, so nothing gets rushed or skipped.",
      },
      {
        title: "No sign-up",
        text: "Start straight away. Save a private link if you want to come back later.",
      },
      {
        id: "privacy",
        title: "Only yours",
        text: "We never send your answers to insurers or agents. Your declaration goes wherever you take it.",
      },
      {
        title: "30 days",
        text: "Then everything is deleted automatically. Or delete it yourself, any time.",
      },
    ],
  },
  rules: {
    titleStart: "Rewriting the rules of",
    words: [
      "disclosure",
      "proposal forms",
      "health declarations",
      "remembering",
    ],
    formFragment: {
      title: "Proposal form · Section 4",
      questions: [
        "4.1 Have you ever been hospitalised?",
        "4.2 Any surgery in the last 10 years?",
        "4.3 Taking medicine regularly?",
      ],
      answer: "☐ Yes ☐ No",
    },
    declarationFragment: {
      title: "Declaration by the proposer",
      text: "I declare that the information given is true and complete, and that I have not withheld any material fact…",
      signature: "Signature ____________",
    },
    problem: [
      "An insurance proposal form asks you to recall decades of health history in a few minutes, often with an agent waiting to submit it.",
      "Most people aren't hiding anything. They forget a childhood surgery, an old prescription, a test from years ago. When a claim comes, that missing detail can become the reason it's questioned or rejected.",
      "Families have been left to carry that risk on their own.",
    ],
    lede: "We built Tathiq because remembering shouldn't be the hard part.",
    solution:
      "Tathiq walks you through your health history one period of life at a time, asks the questions that are easy to forget, and turns your answers into a clear declaration you can take to any insurer.",
  },
  demo: {
    title: "Answer the way you'd tell a friend.",
    titleSecond: "Get a declaration an insurer can read.",
    text: "Out of order, half-remembered, roughly dated. Tathiq sorts it into clear records and asks only about what's missing.",
    examplesLabel: "Example answers",
    trySaying: "Try saying",
    chatName: "Tathiq",
    privateShort: "Private",
    privateLong: " · not shared with insurers",
    tableHeadings: {
      person: "Person",
      detail: "Detail",
      when: "When",
      notes: "Notes",
    },
    needsDetail: "Needs one detail",
    people: { you: "You", mother: "Mother" } satisfies Record<
      DemoPerson,
      string
    >,
    examples: [
      {
        question:
          "Had my gallbladder out sometime in my 30s, and BP tablets since 2019",
        meta: "Recorded for you · 30s and right now",
        answer: "Got both. One thing to check about the gallbladder surgery:",
        rows: [
          {
            person: "you",
            detail: "Gallbladder removed",
            when: "30s",
            notes: "Surgery",
            needsDetail: true,
          },
          {
            person: "you",
            detail: "High blood pressure",
            when: "Since 2019",
            notes: "Tablets · ongoing",
          },
        ],
        nudge:
          "Did you stay in hospital for the gallbladder surgery? Even one night counts.",
        choices: ["Not sure", "Yes, 2 nights"],
      },
      {
        question: "Mom had cataract surgery, both eyes I think, around 2020",
        meta: "Recorded for your mother · 60s",
        answer:
          "Noted for your mother. Let's make sure it's written down correctly:",
        rows: [
          {
            person: "mother",
            detail: "Cataract surgery",
            when: "Around 2020",
            notes: "Both eyes",
            needsDetail: true,
          },
        ],
        nudge: "Was that one surgery for both eyes, or two separate ones?",
        choices: ["Not sure", "Two separate"],
      },
      {
        question: "Do I really need to mention my thyroid? It's under control",
        meta: "Recorded for you · right now",
        answer:
          "Yes, include it. Being under control is good news, and your declaration will say so.",
        rows: [
          {
            person: "you",
            detail: "Thyroid condition",
            when: "Ongoing",
            notes: "Under control",
          },
        ],
        nudge:
          "When in doubt, declare it. Small things left out cause the biggest problems later.",
      },
      {
        question: "Which insurer should I go with?",
        meta: "Nothing recorded",
        answer:
          "I can't recommend insurers or plans. What I can do is make sure whichever one you choose has your complete history.",
        rows: [],
        nudge: "Shall we carry on with your 30s?",
        choices: ["Not now", "Carry on"],
      },
    ] satisfies DemoExample[],
    points: [
      {
        title: "Understands how people talk",
        text: "Say it or type it. Dates out of order, rough years, two things in one sentence. It sorts them for you.",
      },
      {
        title: "Never fills the gaps",
        text: "If something is unclear, it asks. It won't guess, and it won't give medical advice.",
      },
      {
        title: "You check every line",
        text: "Nothing goes into your declaration until you've reviewed it.",
      },
    ],
  },
  faq: {
    title: "Frequently asked questions.",
    intro:
      "Answers to common questions. Anything else, Tathiq can answer while you fill in your declaration.",
    items: [
      {
        question: "What if I don't remember exact dates?",
        answer:
          'Roughly is fine. "Around 2018" or "when I was about ten" is enough. Tathiq records it the way you say it.',
      },
      {
        question: "Can I talk instead of typing?",
        answer:
          "Yes. Speak your answers and Tathiq replies aloud in an Indian English voice. Pause for two seconds and your answer is sent. You can switch to typing any time, and on a laptop you can also dictate into the answer box with an app like Wispr Flow.",
      },
      {
        question: "Can I add my family?",
        answer:
          "Yes. Start with yourself. Along the way, Tathiq asks whether anyone else will be on the policy, and you can add them then.",
      },
      {
        question: "Should I declare something small?",
        answer:
          "Yes. When in doubt, declare it. Small things left out cause the biggest problems at claim time.",
      },
      {
        question: "Is this medical or insurance advice?",
        answer:
          "No. Tathiq helps you record your history accurately. It doesn't diagnose, and it doesn't recommend insurers or plans.",
      },
      {
        question: "What happens to my answers?",
        answer:
          "They're stored privately and never shared with insurers or agents. Everything is deleted after 30 days, or sooner if you delete it yourself.",
      },
    ],
    ask: {
      question: "Still have a question?",
      action: "Write to us",
      href: CONTACT_HREF,
    },
  },
  closing: {
    title: "Get your history right before you buy.",
    note: "No sign-up · Deleted after 30 days",
  },
  footer: {
    tagline: "Get your health history right before you buy insurance.",
    navLabel: "Footer",
    columns: [
      {
        title: "Product",
        links: [
          { label: "How it works", href: "/#how" },
          {
            label: "Sample declaration",
            href: SAMPLE_HREF,
            newTab: true,
          },
          { label: "FAQ", href: "/#faq" },
        ],
      },
      {
        title: "Privacy",
        links: [
          { label: "How we handle data", href: PRIVACY_HREF },
          { label: "Delete my data", href: DELETE_HREF },
          { label: "Privacy policy", href: PRIVACY_HREF },
        ],
      },
    ],
    copyright: "© 2026 Tathiq",
    legal: [
      { label: "Privacy", href: PRIVACY_HREF },
      { label: "Terms", href: TERMS_HREF },
    ],
    disclaimer:
      "A disclosure guide, not a medical, legal, or insurance advisor.",
  },
};
