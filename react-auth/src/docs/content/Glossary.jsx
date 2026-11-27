import React from "react";
import { DocLink, DocSection } from "../components/DocPrimitives";
import { findDocPage } from "../manifest";

// [term, meaning, "slug" or "slug#section"]. Kept alphabetical (tested).
export const GLOSSARY = [
    [
        "Accept risk",
        "Deciding not to fix a finding for now, with a written reason (10 to 2,000 characters). It stays accepted even if the check fails again.",
        "security-checks-and-findings",
    ],
    ["Acknowledge", "Marking a finding as seen and being worked on.", "security-checks-and-findings"],
    ["Admin", "A workspace role that can manage applications, keys and people, except Owners.", "teams-roles-and-invites"],
    [
        "Application",
        "One piece of an app in one environment, e.g. Lumen API · production.",
        "applications-and-connection-keys",
    ],
    [
        "Connection key",
        "The secret an application's server uses to prove to Gait which application it is. Shown once; Gait stores only a fingerprint of it. It reports security checks and, where app sign-in is on, identifies the server when it signs a person in. It never signs anyone in on its own.",
        "applications-and-connection-keys",
    ],
    ["Console", "The Gait web app where I (and anyone I invite) work.", "getting-started"],
    [
        "Control",
        "One security property Gait tracks for an app's applications, such as \"the application's own security checks pass\".",
        "security-checks-and-findings",
    ],
    [
        "Environment",
        "Where a copy of an app runs: local, test, ci, staging or production. Each has its own security picture.",
        "getting-started",
    ],
    [
        "Evidence",
        "A stored record behind a control's status, such as one security-check report.",
        "security-checks-and-findings",
    ],
    [
        "Finding",
        "An open problem for one application, opened when a check fails and closed when a later check passes.",
        "security-checks-and-findings",
    ],
    [
        "Gait account",
        "A person's login. On its own it belongs to no workspace and sees nothing.",
        "people-and-applications",
    ],
    [
        "gait-sdk",
        "Gait's Python package for reporting security checks, verifying users and, from an app's server, signing them in.",
        "connecting-your-software",
    ],
    ["Gait-verified", "Evidence Gait produced or confirmed itself, as opposed to self-reported.", "how-it-works"],
    [
        "Invite",
        "An invitation to join a workspace, sent to one email address and valid for 7 days. Accept it from the emailed link, or in Gait once you're signed in with that address confirmed.",
        "teams-roles-and-invites",
    ],
    [
        "Isolation",
        "The guarantee that one workspace can never see or affect another's people, applications or findings.",
        "isolation",
    ],
    [
        "Local enrollment",
        "A local application's sign-in registration while you develop: 1 to 10 addresses such as http://localhost:3000, with no proof file.",
        "add-gait-sign-in#register-your-apps-sign-in",
    ],
    [
        "Member",
        "A workspace role that can see the workspace's applications and findings but can't change them.",
        "teams-roles-and-invites",
    ],
    [
        "MFA policy",
        "An application's rule for two-step verification at sign-in: Optional (the default) or Required. People who have it on are always asked for their code.",
        "add-gait-sign-in#application-mfa-policy",
    ],
    [
        "Owner",
        "The workspace role with full control, including other Owners. A workspace always has at least one.",
        "teams-roles-and-invites",
    ],
    [
        "Recovery code",
        "One of 10 one-time codes you save when you turn on two-step verification. Each lets you sign in once without your phone.",
        "two-step-verification#lost-your-phone",
    ],
    ["Security check", "A test an application runs on itself and reports as PASS or FAIL.", "connecting-your-software"],
    ["Self-reported", "Evidence an application reported about itself.", "how-it-works"],
    [
        "Sign-in registration",
        "What lets an application sign people in through its server: where they sign in, the application's own token audience and its MFA policy.",
        "add-gait-sign-in#register-your-apps-sign-in",
    ],
    [
        "Site / facility",
        "A way an app may split one of its organizations into locations. It's the app's concept; Gait doesn't enforce it.",
        "teams-roles-and-invites#sites-inside-an-org",
    ],
    [
        "Subject",
        "Gait's stable id for a person, which gait-sdk gives the app's API. Store it to link the person to the app's own records; don't parse it.",
        "add-gait-sign-in#link-to-your-users",
    ],
    [
        "Two-step verification",
        "A code from an authenticator app after your password, so a stolen password isn't enough to sign in. Also called 2FA.",
        "two-step-verification",
    ],
    [
        "Workspace",
        "An app's private space in Gait. Everything else belongs to exactly one workspace.",
        "people-and-applications",
    ],
];

export function termId(term) {
    return `term-${term.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}`;
}

export default function Glossary() {
    return (
        <DocSection id="terms" title="Terms">
            <dl className="doc-glossary">
                {GLOSSARY.map(([term, meaning, target]) => {
                    const page = findDocPage(target.split("#")[0]);
                    return (
                        <div key={term} className="doc-glossary-entry" id={termId(term)} data-search-title={term}>
                            <dt>{term}</dt>
                            <dd>
                                {meaning}{" "}
                                <span className="doc-glossary-more">
                                    More: <DocLink to={target}>{page ? page.title : target}</DocLink>
                                </span>
                            </dd>
                        </div>
                    );
                })}
            </dl>
        </DocSection>
    );
}
