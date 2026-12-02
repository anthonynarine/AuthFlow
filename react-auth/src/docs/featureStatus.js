/**
 * Live/Pending status shown on docs pages. Update here when something ships;
 * pages only reference these keys.
 *
 *   live         it works in the console (or in an app such as Lumen) today
 *   pending      not yet, including an API that exists but has no console screen
 *   earlyAccess  in early use and may still change
 *   inDevelopment  works in an app that is itself still in development (not in production)
 *   inProgress     built but not yet running; not live
 *
 * Checked against Gait's source and gait-sdk 0.6.0 on the STATUS_AS_OF date.
 * Lumen is in development, not in production. Its server signs people in
 * through Gait with gait-sdk's server-side sign-in client; its security-check
 * reporting is built but not yet running. Every claim about Lumen using Gait
 * points at `lumenSignIn` or `lumenChecks`, never at a live key.
 */
export const STATUS_AS_OF = "2026-11-27";

export const FEATURE_STATUS = {
    // Confirming your email address.
    emailVerification: "live",
    // The console's Members screen and invite-accept page.
    membersAndInviteAccept: "live",
    // The console's Findings screen (watch, acknowledge, accept risk).
    findingsScreen: "live",
    // Two-step verification (authenticator codes) and recovery codes, from the
    // Account page.
    twoStepVerification: "live",
    // Sign-in for an app's own users with Gait accounts, on Gait's side.
    productSignIn: "earlyAccess",
    // App sign-in through the app's own server (gait-sdk's server-side sign-in
    // client), with a per-application MFA policy and activity reporting. Built
    // in Gait and in gait-sdk 0.6.0; each Gait turns it on separately, and it is
    // off unless it is turned on.
    appSignIn: "inProgress",
    // Lumen signs in through Gait, but Lumen itself is still in development.
    // Flip to "live" only when Lumen is in production on it.
    lumenSignIn: "inDevelopment",
    // Lumen's gait-sdk self-check command exists but has never reported to Gait.
    lumenChecks: "inProgress",
    // Built-in check packs: Gait accepts their results and the console shows
    // them per application, but the gait-sdk command that runs them is not in a
    // released gait-sdk (0.6.0 does not include it). Flip when it is released.
    checkPacks: "inProgress",
    // Connection-key purposes (sign-in or signals). The console asks for one
    // when it issues a key; Gait keeps each key to its purpose only once the
    // API release that adds purposes is in production. Flip to "live" then.
    keyPurposes: "inProgress",
    // Everything else: accounts, workspaces, applications, keys, signals.
    core: "live",
};

/**
 * What each status key covers, for the "What's live" page: a public-facing
 * name, one line, and the docs page that explains it. Statuses themselves stay
 * in FEATURE_STATUS above. Every key there needs an entry here (a test checks).
 */
export const FEATURE_INFO = {
    core: {
        name: "Workspaces, applications, connection keys and security checks",
        summary: "A private workspace per app, one application per environment, keys shown once, and the checks each app reports.",
        doc: "getting-started",
    },
    emailVerification: {
        name: "Confirming your email address",
        summary: "Needed before you create a workspace or join one.",
        doc: "getting-started#step-1-sign-in",
    },
    membersAndInviteAccept: {
        name: "Members and invites in the console",
        summary: "Invite people into a workspace as Owner, Admin or Member, and accept an invite.",
        doc: "teams-roles-and-invites",
    },
    findingsScreen: {
        name: "Findings screen",
        summary: "See findings per environment, acknowledge them or accept the risk with a note.",
        doc: "handle-a-finding",
    },
    twoStepVerification: {
        name: "Two-step verification and recovery codes",
        summary: "A code from an authenticator app after your password, with 10 one-time recovery codes.",
        doc: "two-step-verification",
    },
    productSignIn: {
        name: "Sign-in for an app's own users",
        summary: "An app's users sign in with Gait accounts, verified with gait-sdk.",
        doc: "add-gait-sign-in",
    },
    appSignIn: {
        name: "Sign-in through an app's own server",
        summary: "The app's server signs people in with gait-sdk and its connection key, with an MFA policy per application. Off unless a Gait turns it on.",
        doc: "add-gait-sign-in#sign-in-through-the-apps-server",
    },
    lumenSignIn: {
        name: "Lumen signs in through Gait",
        summary: "Lumen, my clinical app, is in development. Its server signs people in through Gait with gait-sdk's server-side sign-in client.",
        doc: "what-gait-is#who-its-for",
    },
    lumenChecks: {
        name: "Lumen reports its security checks",
        summary: "Lumen's security-check reporting with gait-sdk is built but not yet running.",
        doc: "what-gait-is#who-its-for",
    },
    keyPurposes: {
        name: "One purpose per connection key",
        summary: "Each new key is either a sign-in key, for an app's server that signs users in through Gait, or a signals key, for reporting security checks.",
        doc: "applications-and-connection-keys#key-purpose",
    },
    checkPacks: {
        name: "Built-in check packs",
        summary: "Gait and the console are ready for each application's built-in check results. The gait-sdk command that runs the checks is not released yet; gait-sdk 0.6.0 does not include it.",
        doc: "gait-sdk",
    },
};

export const STATUS_LABELS = {
    live: "Live",
    pending: "Pending",
    earlyAccess: "Early access",
    inDevelopment: "In development",
    inProgress: "In progress",
};

/** STATUS_AS_OF as "27 November 2026". */
export function statusAsOfLabel() {
    const [year, month, day] = STATUS_AS_OF.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
    });
}

export function statusOf(feature) {
    const status = FEATURE_STATUS[feature];
    if (!status) {
        throw new Error(`Unknown feature status: ${feature}`);
    }
    return status;
}
