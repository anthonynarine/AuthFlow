/**
 * Publicly visible changes, newest first, for the "What's live & changelog"
 * page. History only: current status always comes from featureStatus.js
 * (`features` lists the keys whose badges the page shows next to an entry).
 *
 * A date is when the change went live, with evidence noted per entry:
 * the website (gaitobservatory.com) deploys when a pull request merges to main,
 * so its merge date is its release date; the Gait API is released separately,
 * so an API change is dated only from a recorded production release. Leave out
 * anything without that evidence, and anything internal to Gait.
 */
export const CHANGELOG = [
    {
        date: "2026-10-17",
        // Website: per-application monitoring (merged 2026-10-17).
        change: "Each application's page shows whether it is reporting, and the progress of any investigation.",
        features: ["core"],
        doc: "security-checks-and-findings",
    },
    {
        date: "2026-10-17",
        // Website: security standards page (merged 2026-10-17).
        change: "A Security standards page: the published guidance Gait follows, and what is still being built.",
        features: [],
        doc: "security-standards",
    },
    {
        date: "2026-10-16",
        // Website: guided user sign-in setup (merged 2026-10-14 to 2026-10-16).
        change: "Set up an application's user sign-in from its page in the console, one step at a time: its web address, proof that you own it, and the values its server needs.",
        features: ["productSignIn"],
        doc: "add-gait-sign-in#register-your-apps-sign-in",
    },
    {
        date: "2026-10-11",
        // Website: framework setup in the console (merged 2026-10-11).
        change: "Step-by-step Django and FastAPI setup for a connection key, in the console.",
        features: ["core"],
        doc: "connecting-your-software",
    },
    {
        date: "2026-10-02",
        // Website: checks grid per application (merged 2026-10-02).
        change: "A built-in checks grid on each application's page, ready for the built-in check packs.",
        features: ["checkPacks"],
        doc: "gait-sdk",
    },
    {
        date: "2026-09-28",
        // API production release recorded; HTTPS and HSTS checked live on the API and website.
        change: "Two-step verification secrets are now encrypted in Gait's database, and Gait only works over HTTPS.",
        features: [],
        doc: "how-gait-protects-your-data#https-only",
    },
    {
        date: "2026-09-28",
        // API production release recorded; website change merged 2026-09-28.
        change: "Turning off two-step verification or making new recovery codes now always asks for your password and a code. Turning it on signs out your other devices.",
        features: [],
        doc: "two-step-verification#confirm-its-you",
    },
    {
        date: "2026-09-28",
        // API production release recorded; website change merged 2026-09-28.
        change: "Two-step verification with 10 recovery codes, a new Account page, redesigned sign-in pages, and \"Sign out everywhere\".",
        features: ["twoStepVerification"],
        doc: "two-step-verification",
    },
    {
        date: "2026-09-28",
        // API production release recorded; website change merged 2026-09-28.
        change: "Accept an invite from the email address you've confirmed, without needing the link.",
        features: ["membersAndInviteAccept"],
        doc: "teams-roles-and-invites#joining-needs-proof",
    },
    {
        date: "2026-09-28",
        // Website merged 2026-09-28; API wording released the same day.
        change: "\"Company\" is now \"workspace\" everywhere you read it: the console, emails and these docs.",
        features: [],
        doc: null,
    },
    {
        date: "2026-09-28",
        // Website merged 2026-09-28.
        change: "One Docs home, with a For developers group and a gait-sdk page.",
        features: [],
        doc: "gait-sdk",
    },
    {
        date: "2026-09-27",
        // Website merged; production recorded live on 2026-09-27.
        change: "Members in the console: invite people, see recent activity, and accept an invite.",
        features: ["membersAndInviteAccept"],
        doc: "teams-roles-and-invites",
    },
    {
        date: "2026-09-27",
        // API production release recorded on 2026-09-27.
        change: "Confirm your email address. It's needed before you create a workspace or join one.",
        features: ["emailVerification"],
        doc: "getting-started#step-1-sign-in",
    },
    {
        date: "2026-09-26",
        // Website merged 2026-09-26; the API it uses was released 2026-09-25.
        change: "Console screens for a workspace: Overview, Applications and connection keys, and Findings (acknowledge or accept the risk).",
        features: ["core", "findingsScreen"],
        doc: "handle-a-finding",
    },
    {
        date: "2026-09-26",
        // Website merged 2026-09-26.
        change: "Public documentation at gaitobservatory.com/docs.",
        features: [],
        doc: "what-gait-is",
    },
    {
        date: "2026-09-25",
        // PyPI uploads dated 2026-09-25.
        change: "gait-sdk 0.5.0 and 0.5.1 on PyPI (pip install gait-sdk).",
        features: [],
        doc: "gait-sdk",
    },
];
