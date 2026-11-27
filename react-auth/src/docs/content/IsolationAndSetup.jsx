import React from "react";
import { DocLink, DocSection, DocTable, StatusBadge } from "../components/DocPrimitives";
import { AccountPoolDiagram, ConsoleIsolationDiagram, FlowSteps } from "../components/IsolationDiagrams";
import { statusAsOfLabel, statusOf } from "../featureStatus";

/** A journey's steps, each with its Live/Pending badge and an optional note. */
function JourneySteps({ label, steps }) {
    return (
        <ol className="iso-steps" aria-label={label}>
            {steps.map(([text, feature, note], index) => (
                <li key={index}>
                    <span className="iso-step-text">
                        {text}
                        {note && <span className="iso-step-note">{note}</span>}
                    </span>
                    <StatusBadge feature={feature} />
                </li>
            ))}
        </ol>
    );
}

const FINDINGS_SCREEN_NOTE = "Findings screen (F3). The findings API is available now.";

function H3({ id, children }) {
    return (
        <h3 id={id} className="doc-h3">
            {children}
        </h3>
    );
}

const KEY_DECIDES_COMPANY = [
    {
        from: "App Two backend",
        to: "Gait",
        text: (
            <>
                <code>POST /api/security/tenant-signals/</code> with the header{" "}
                <code>Gait-Application-Credential: &lt;app-two key&gt;</code>
            </>
        ),
    },
    { from: "Gait", text: "The key leads to app-two-api (production), which belongs to workspace app-two." },
    { from: "Gait", to: "Findings", text: "Recorded under app-two / app-two-api.", outcome: "ok" },
];

const WRONG_DOOR = [
    {
        from: "sec@app-one",
        to: "Gait",
        text: <code>GET /api/organizations/app-one/security/findings/</code>,
    },
    { from: "Gait", to: "sec@app-one", text: "200, app-one's findings.", outcome: "ok" },
    {
        from: "sec@app-one",
        to: "Gait",
        text: <code>GET /api/organizations/app-two/security/findings/</code>,
    },
    { from: "Gait", text: "app-two exists, but there's no membership row for sec@app-one." },
    { from: "Gait", to: "sec@app-one", text: "404, exactly like a workspace that doesn't exist.", outcome: "denied" },
];

export default function IsolationAndSetup() {
    return (
        <>
            <p className="doc-lede">
                How Gait keeps one workspace's people, applications and findings away from another's, and the four
                journeys that make up a working setup. I run one workspace per app I protect.
            </p>
            <p>
                The examples use two made-up apps, <strong>App One</strong> and <strong>App Two</strong>, each with its
                own workspace and its own end users, so the wall between them is easy to see. Background first:{" "}
                <DocLink to="people-and-applications">People and applications</DocLink>. Invite details:{" "}
                <DocLink to="teams-roles-and-invites">Teams, roles &amp; invites</DocLink>.
            </p>

            <DocSection id="isolation-at-a-glance" title="Isolation at a glance">
                <H3 id="the-gait-console">① The Gait console: walled off per workspace, enforced by Gait</H3>
                <ConsoleIsolationDiagram />
                <p>
                    Every member, application, key and finding belongs to exactly one workspace. Console URLs are{" "}
                    <code>/api/organizations/&lt;workspace&gt;/…</code>; Gait loads that workspace, then requires the signed-in
                    person's membership row in it. No row means <strong>404</strong>, the same answer as a workspace that doesn't
                    exist, so names can't be probed.
                </p>

                <H3 id="your-products-users">② An app's own users: one shared login pool, walled off by each app</H3>
                <AccountPoolDiagram />
                <p>
                    Gait accounts are shared on purpose, like Google logins: one person, one login, usable at any
                    app. An account alone grants nothing. App One's orgs and roles live in App One's
                    database, App Two's in App Two's; Gait never stores or enforces them. What someone can do always
                    comes from a membership row, in Gait (①) or in the app (②).
                </p>
            </DocSection>

            <DocSection id="what-ties-each-thing-to-one-company" title="What ties each thing to one workspace">
                <DocTable caption="What ties each thing to one workspace">
                    <thead>
                        <tr>
                            <th scope="col">Thing</th>
                            <th scope="col">How it's bound</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <th scope="row">Team members</th>
                            <td>
                                A membership row: (workspace, person, role). Owner of <code>app-one</code> means nothing
                                in <code>app-two</code>.
                            </td>
                        </tr>
                        <tr>
                            <th scope="row">Console pages and API</th>
                            <td>
                                The workspace comes from the URL, and the person's membership row in it is required
                                before anything runs. Not a member: 404.
                            </td>
                        </tr>
                        <tr>
                            <th scope="row">Applications and keys</th>
                            <td>
                                Each app belongs to one workspace; each key belongs to one app. Gait stores only a hash
                                of the key.
                            </td>
                        </tr>
                        <tr>
                            <th scope="row">Signals and findings</th>
                            <td>
                                The workspace comes <strong>from the key</strong> and nothing else in the request. App
                                Two's key can only ever write App Two findings.
                            </td>
                        </tr>
                        <tr>
                            <th scope="row">Invites</th>
                            <td>
                                Tied to one workspace and one email address. Accepting needs a signed-in account whose
                                confirmed email matches, through the emailed link or from the invites Gait shows that
                                account.
                            </td>
                        </tr>
                    </tbody>
                </DocTable>
            </DocSection>

            <DocSection id="a-key-decides-the-company" title="A key decides the workspace">
                <FlowSteps
                    label="App Two's backend reports a signal"
                    steps={KEY_DECIDES_COMPANY}
                    note="Nothing in the request can point it at app-one."
                />
            </DocSection>

            <DocSection id="someone-knocks-on-the-wrong-door" title="Someone knocks on the wrong door">
                <p>
                    <code>sec@app-one</code> is an Admin of app-one, and not a member of app-two.
                </p>
                <FlowSteps label="An app-one Admin asks for app-two's findings" steps={WRONG_DOOR} />
            </DocSection>

            <DocSection id="the-four-journeys" title="The four journeys">
                <p>
                    Status as of {statusAsOfLabel()}. <StatusBadge status="live" /> means you can do it today;{" "}
                    <StatusBadge status="pending" /> means it isn't available in the console yet, even if Gait's API
                    already supports it.
                </p>

                <H3 id="journey-1">1. I set up security observability for an app</H3>
                <p>
                    Done once per app, by me as its owner. Diagrams for the{" "}
                    <DocLink to="people-and-applications#how-a-person-joins">account</DocLink> and{" "}
                    <DocLink to="people-and-applications#how-an-application-gets-its-key">key</DocLink> steps.
                </p>
                <JourneySteps
                    label="Journey 1 steps"
                    steps={[
                        ["Register a Gait account", "core"],
                        ["Confirm your email", "emailVerification"],
                        [<>Create the workspace (<code>app-one</code>); you become its Owner</>, "core"],
                        [
                            <>
                                Add one application per environment (<code>app-one-api</code> · <code>local</code>,{" "}
                                <code>app-one-api</code> · <code>production</code>)
                            </>,
                            "core",
                        ],
                        [
                            <>
                                Issue a connection key (shown once) and put it in that environment's backend config as{" "}
                                <code>GAIT_APPLICATION_CREDENTIAL</code>
                            </>,
                            "core",
                        ],
                        [
                            "Watch findings; acknowledge or accept risk with a note",
                            "findingsScreen",
                            statusOf("findingsScreen") === "pending" ? FINDINGS_SCREEN_NOTE : null,
                        ],
                    ]}
                />
                <p>The app's end users are <strong>not</strong> invited here.</p>

                <H3 id="journey-2">2. The app reports to Gait</H3>
                <p>No person involved; the application key is the only credential.</p>
                <JourneySteps
                    label="Journey 2 steps"
                    steps={[
                        ["The app's backend runs its self-check", "core"],
                        ["gait-sdk sends a signal, with the key in a header", "core"],
                    ]}
                />
                <div className="iso-branches">
                    <div className="iso-branch iso-branch--fail">
                        <p className="iso-branch-title">If the result is FAIL</p>
                        <ol>
                            <li>A finding opens, for this app only.</li>
                            <li>A scheduled job opens a case.</li>
                            <li>
                                An Owner or Admin acknowledges it or accepts the risk.{" "}
                                <StatusBadge feature="findingsScreen" />
                            </li>
                        </ol>
                    </div>
                    <div className="iso-branch iso-branch--pass">
                        <p className="iso-branch-title">If the result is PASS</p>
                        <ol>
                            <li>The finding resolves (if all its evidence is self-reported).</li>
                        </ol>
                    </div>
                </div>
                <p>
                    An app's findings are kept apart from Gait's own platform findings. An accepted risk stays accepted
                    if the check fails again.{" "}
                    {statusOf("findingsScreen") === "live" ? (
                        <>All of this is <StatusBadge feature="core" />.</>
                    ) : (
                        <>
                            Reporting, findings and cases are <StatusBadge feature="core" />; acting on a finding in the
                            console waits for the findings screen, as in journey 1.
                        </>
                    )}
                </p>

                <H3 id="journey-3">3. Someone joins an app's Gait workspace</H3>
                <p>
                    An Owner or Admin invites by email and role, Gait emails a single-use link (valid 7 days), and the
                    invitee signs in with the invited, confirmed email and chooses <strong>Join</strong>, from the link or
                    from the invites Gait shows once that email is confirmed. Every step,
                    screen and rule: <DocLink to="teams-roles-and-invites">Teams, roles &amp; invites</DocLink>.
                </p>
                <JourneySteps
                    label="Journey 3 steps"
                    steps={[
                        ["An Owner or Admin invites a teammate by email and role", "membersAndInviteAccept"],
                        ["Gait emails a single-use link, valid for 7 days", "membersAndInviteAccept"],
                        // Needs a confirmed email (live) AND the invite page; the invite page's key decides the badge.
                        ["The invitee signs in with the invited, verified email", "membersAndInviteAccept"],
                        [<>The invitee chooses <strong>Join</strong></>, "membersAndInviteAccept"],
                    ]}
                />

                <H3 id="journey-4">4. The app's own users get in</H3>
                <p>
                    Everything here happens in the app. Gait only provides the login, which is in early access.
                </p>
                <JourneySteps
                    label="Journey 4 steps"
                    steps={[
                        ["The Org A admin registers on App One's sign-up page; App One creates a Gait account (login only)", "productSignIn"],
                        ["The Org A admin creates org A in App One", "productSignIn"],
                        [
                            "The Org A admin invites user@org-a as Staff; App One gives them a one-time invite link, which they send to user@org-a",
                            "productSignIn",
                        ],
                        ["user@org-a opens the link and signs in or registers", "productSignIn"],
                        ["App One asks Gait \"who is this?\" (gait-sdk); Gait answers: user@org-a", "productSignIn"],
                        ["App One checks the invite token is valid and creates a membership row: org A · Staff", "productSignIn"],
                        [
                            "On every request after that, App One verifies the token with Gait (gait-sdk), checks membership and role, and returns org A's data only",
                            "productSignIn",
                        ],
                    ]}
                />
                <p>The app owns the invite, the roles and the data scoping.</p>
            </DocSection>

            <DocSection id="planned" title="Planned">
                <p>Planned: sign-in hosted by Gait, and tokens tied to the app they were issued for.</p>
            </DocSection>
        </>
    );
}
