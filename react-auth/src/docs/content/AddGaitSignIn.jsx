import React from "react";
import { Callout, CodeBlock, DocLink, DocSection, DocTable, StatusBadge } from "../components/DocPrimitives";
import { Diagram } from "../components/Diagram";
import {
    CONFIDENTIAL_SESSION,
    CONFIDENTIAL_SIGN_IN,
    GAIT_API_URL,
    INSTALL,
    LINK_BY_INVITE,
    LINK_ON_FIRST_REQUEST,
    LIVE_SESSION_VIEW,
    SERVER_REFRESH_SIGN_OUT,
    SERVER_SIGN_IN,
    VERIFY_USER_SETTINGS,
    VERIFY_USER_VIEW,
} from "./snippets";

// Two server-side flows: app sign-in through the app's server (the
// confidential client, as Lumen's server uses it) and Gait's own sign-in
// routes. In both the browser never holds Gait's tokens. There is no cookie
// mode for app sign-in: Gait reports Bearer only.

const APP_SIGN_IN = `sequenceDiagram
    autonumber
    actor P as Person
    participant S as App server with gait-sdk
    participant G as Gait

    P->>S: Email and password
    S->>G: Sign in, with the app's connection key
    G-->>S: Ask for the code (if needed)
    P->>S: Code from their authenticator app
    S->>G: The code, with the connection key
    G-->>S: Access token and refresh token
    Note over S: Checks the token with Gait's public keys, keeps both tokens
    P->>S: Use the app
    S->>G: Status, and activity for real actions
    G-->>S: Still signed in, and until when
    S-->>P: Page`;

const HOW_IT_FITS = `sequenceDiagram
    autonumber
    actor P as Person
    participant S as App server
    participant G as Gait
    participant A as App API with gait-sdk

    P->>S: Email and password
    S->>G: Sign in
    G-->>S: Access token and refresh token
    Note over S: Kept in the server's session
    P->>S: Use the app
    S->>A: Request with the access token
    A->>G: Who is this? (remembered up to 45 s)
    G-->>A: Subject and email
    Note over A: The app's rules decide
    A-->>S: Answer
    S-->>P: Page`;

export default function AddGaitSignIn() {
    return (
        <>
            <p className="doc-lede">
                How an app of mine lets its users sign in with a Gait account, as Lumen (in development) does. Gait checks who they
                are; the app still decides what they may do.
            </p>
            <p>
                <StatusBadge feature="productSignIn" /> Background:{" "}
                <DocLink to="people-and-applications#your-products-own-users">An app's own users</DocLink>.
            </p>

            <DocSection id="two-ways-to-sign-in" title="Two ways to sign people in">
                <p>In both, the app's server talks to Gait and keeps the tokens. The browser never holds Gait's tokens.</p>
                <ul>
                    <li>
                        <strong>App sign-in through the app's server</strong> <StatusBadge feature="appSignIn" />: the
                        server uses gait-sdk's server-side sign-in client with the application's connection key. The
                        application has its own sign-in registration and MFA policy. This is how Lumen's server signs
                        people in <StatusBadge feature="lumenSignIn" />. See{" "}
                        <DocLink to="add-gait-sign-in#sign-in-through-the-apps-server">Sign in through the app's server</DocLink>.
                    </li>
                    <li>
                        <strong>Gait's own sign-in routes</strong>: the server posts the person's email and password to
                        Gait's sign-in routes, and the app's API asks Gait who each request is from. See{" "}
                        <DocLink to="add-gait-sign-in#sign-people-in">The app's server signs people in</DocLink>.
                    </li>
                </ul>
            </DocSection>

            <DocSection id="register-your-apps-sign-in" title="Register the app's sign-in">
                <p>
                    App sign-in needs a <strong>sign-in registration</strong> for the application. It ties the
                    application to where its people sign in, gives it its own token audience, and holds its MFA policy.
                    Set it up on the application's page in the console: <strong>Set up user sign-in</strong>.
                </p>
                <DocTable caption="The two kinds of sign-in registration">
                    <thead>
                        <tr>
                            <th scope="col">Kind</th>
                            <th scope="col">For</th>
                            <th scope="col">How Gait accepts it</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td>Public registration</td>
                            <td>A <code>production</code> application with a real front end on an <code>https</code> address</td>
                            <td>You publish a short proof file on that address and ask Gait to check it</td>
                        </tr>
                        <tr>
                            <td>Local enrollment</td>
                            <td>A <code>local</code> application while you develop, on a development Gait</td>
                            <td>You list 1 to 10 addresses such as <code>http://localhost:3000</code>; no proof file</td>
                        </tr>
                    </tbody>
                </DocTable>
                <ul>
                    <li>Only an Owner or Admin of the workspace can see or change it.</li>
                    <li>
                        Every change needs a <strong>fresh sign-in</strong> to the console, from the last 5 minutes:
                        your password if your account has no two-step verification, or your password and authenticator
                        code if it does. Staff and superuser accounts always need the code. Otherwise Gait asks you to
                        sign in again, and nothing changes.
                    </li>
                    <li>
                        <strong>Any change signs everyone out of that application.</strong> Changing its addresses or
                        its MFA policy ends every session signed in through it. A changed public registration also needs
                        its proof checked again before anyone can sign in.
                    </li>
                    <li>A revoked registration can't be used again. Make a new application.</li>
                </ul>
                <Callout kind="note" title="Bearer only">
                    Gait returns an app's tokens to the app's server, which keeps them. Cookie sessions are not
                    available for app sign-in, so there is no session setting to choose.
                </Callout>
            </DocSection>

            <DocSection id="application-mfa-policy" title="The application's MFA policy">
                <p>Each registration has an MFA policy, Optional (the default) or Required:</p>
                <DocTable caption="Who can sign in through the app">
                    <thead>
                        <tr>
                            <th scope="col">The person</th>
                            <th scope="col">Optional</th>
                            <th scope="col">Required</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr><td>Has two-step verification on</td><td>Password, then code</td><td>Password, then code</td></tr>
                        <tr><td>Doesn't use two-step verification</td><td>Password only</td><td>Can't sign in</td></tr>
                        <tr><td>Started setting it up but didn't finish</td><td>Can't sign in</td><td>Can't sign in</td></tr>
                    </tbody>
                </DocTable>
                <p>
                    The policy never weakens two-step verification for someone who has it on. Choose it before people
                    start using the app: changing it signs everyone out of that application.
                </p>
            </DocSection>

            <DocSection id="sign-in-through-the-apps-server" title="Sign in through the app's server">
                <p>
                    <StatusBadge feature="appSignIn" /> Each Gait turns app sign-in on separately; until it does, Gait
                    answers that it is unavailable. Install gait-sdk on the app's server and give its sign-in client
                    four values: the Gait API URL, the application ID and the audience (all shown on the application's
                    sign-in card once it is registered), and a connection key, kept in the server's secrets.
                </p>
                <Diagram
                    source={APP_SIGN_IN}
                    description="A person gives the app's server their email and password. The server, using gait-sdk and the application's connection key, signs them in with Gait. If Gait asks for a code, the person gives it to the server, which sends it on. Gait returns an access token and a refresh token. The server checks the token with Gait's public keys and keeps both tokens. While the person uses the app, the server asks Gait for the session's status, and reports activity for real actions; Gait says whether the person is still signed in and until when."
                />
                <CodeBlock label="Shell" code={INSTALL} />
                <CodeBlock label="Python" code={CONFIDENTIAL_SIGN_IN} />
                <ul>
                    <li>
                        <strong>Always verify the access token</strong> with Gait's public keys, the issuer and the
                        application's own audience. Getting a token back from Gait is not the same as checking it.
                    </li>
                    <li>
                        <strong>The code step</strong> is a short-lived handle Gait returns instead of tokens. Keep it on
                        the server and send it back with the person's code (or one of their recovery codes).
                    </li>
                    <li>
                        <strong>Build every call on the server.</strong> Don't pass the browser's own request through to
                        Gait: Gait refuses a sign-in call that carries a <code>Cookie</code>,{" "}
                        <code>Authorization</code> or <code>Origin</code> header.
                    </li>
                </ul>
                <Callout kind="warning" title="One answer for every refusal">
                    A wrong key or application ID, a suspended application, no active registration, the wrong environment or a wrong password
                    all get the same answer: 401, "Application authentication denied." Gait doesn't
                    say which one it was, on purpose. Check each in turn, starting with the application ID and key.
                </Callout>
            </DocSection>

            <DocSection id="activity-reporting" title="Status and activity reporting">
                <p>
                    A session can end before its tokens do: after a sign-out, a change to the registration, or a time
                    limit. Ask Gait for the session's <strong>status</strong> before anything sensitive; it says
                    whether the person is still signed in and when the session ends.
                </p>
                <Callout kind="warning" title="Status needs Gait's session time limits">
                    With gait-sdk 0.6.0, status and activity work only while Gait's session time limits apply to the
                    session. Until they are on, gait-sdk raises an error instead of an answer: it fails closed rather
                    than report a session it can't vouch for. Treat that error as "not confirmed" and refuse the
                    sensitive action. Never skip the live check.
                </Callout>
                <p>
                    Where Gait has session time limits on, the app's server reports <strong>activity</strong> when the
                    person really does something, so they aren't signed out while working. Each report carries the
                    counter from the last status or activity answer; a stale one is refused, so the same report can't
                    count twice. Polling and refreshing are not activity.
                </p>
                <CodeBlock label="Python" code={CONFIDENTIAL_SESSION} />
                <p>
                    Refresh one session at a time and save both new tokens. If gait-sdk can't tell whether a refresh
                    went through, sign the person in again rather than retrying the old token.
                </p>
            </DocSection>

            <DocSection id="what-gait-sets-up" title="What gets set up on Gait's side">
                <p>Early access: these are set up on Gait's side for each app:</p>
                <ul>
                    <li>
                        <strong>The app's application</strong>, so the app is known to its workspace (
                        <DocLink to="applications-and-connection-keys">Applications &amp; connection keys</DocLink>).
                    </li>
                    <li>
                        <strong>Sign-in limits for the app's server.</strong> Gait limits repeated failed sign-ins. The
                        app's server signs in for all its users, so this is set up for it.
                    </li>
                    <li>
                        <strong>Signing in from the browser</strong> is not offered. The app's web page talks to the
                        app's server, and the server talks to Gait.
                    </li>
                    <li>
                        <strong>Emails.</strong> Password-reset and email-confirmation emails come from Gait, and their
                        links open Gait's pages.
                    </li>
                </ul>
            </DocSection>

            <DocSection id="how-it-fits-together" title="How it fits together">
                <Diagram
                    source={HOW_IT_FITS}
                    description="A person gives the app's server their email and password. The server signs them in with Gait and keeps the access and refresh tokens in its own session. When the person uses the app, the server calls the app's API with the access token. gait-sdk in the API asks Gait who it is, remembering the answer for up to 45 seconds, and gets back the subject and email. The app's rules decide, and the API answers."
                />
                <p>
                    This is the flow through Gait's own sign-in routes, described in the next sections. The server and
                    the API can be the same application. The browser never holds Gait's tokens.
                </p>
            </DocSection>

            <DocSection id="sign-people-in" title="The app's server signs people in">
                <p>
                    Gait's address is <code>{GAIT_API_URL}/</code>.
                </p>
                <ul>
                    <li>
                        <strong>Sign up:</strong> <code>POST register/</code> with <code>email</code>,{" "}
                        <code>password</code>, <code>password_confirm</code>, <code>first_name</code> and{" "}
                        <code>last_name</code>. It doesn't sign the person in, so sign in next.
                    </li>
                    <li>
                        <strong>Sign in:</strong> <code>POST login/</code> with <code>email</code> and{" "}
                        <code>password</code>. You get <code>access_token</code> (15 minutes) and{" "}
                        <code>refresh_token</code> (7 days). A 429 means too many tries: wait for{" "}
                        <code>Retry-After</code>.
                    </li>
                </ul>
                <CodeBlock label="Python" code={SERVER_SIGN_IN} />
            </DocSection>

            <DocSection id="two-step-verification" title="Two-step verification">
                <p>
                    If the person has turned on <DocLink to="two-step-verification">two-step verification</DocLink>,{" "}
                    <code>login/</code> answers 401 with <code>"2fa_required": true</code> and a{" "}
                    <code>temp_token</code> cookie.
                </p>
                <ol>
                    <li>Keep the <code>temp_token</code> on the server with the pending sign-in. It lasts 10 minutes and works once.</li>
                    <li>Ask the person for the 6-digit code from their app, or one of their recovery codes.</li>
                    <li>
                        Send it to <code>POST two-factor-login/</code> as <code>otp</code> or{" "}
                        <code>recovery_code</code>, with the <code>temp_token</code> as a cookie. You get the same two
                        tokens.
                    </li>
                </ol>
            </DocSection>

            <DocSection id="stay-signed-in" title="Stay signed in, and sign out">
                <ul>
                    <li>
                        When the API answers 401, call <code>POST token-refresh/</code> once, then retry. If several
                        requests fail together, refresh once for all of them.
                    </li>
                    <li>
                        Save <strong>both</strong> tokens from every refresh. The refresh token changes each time, and
                        using an old one again ends that session: Gait treats it as stolen and signs the person out of
                        that sign-in (their other sessions are not affected).
                    </li>
                    <li>
                        To sign out, call <code>POST logout/</code> with the refresh token, then clear the server's session.
                    </li>
                </ul>
                <CodeBlock label="Python" code={SERVER_REFRESH_SIGN_OUT} />
            </DocSection>

            <DocSection id="check-every-request" title="The app's API checks every request">
                <p>
                    gait-sdk checks each request's access token with Gait, for Django REST Framework and FastAPI.
                </p>
                <CodeBlock label="Shell" code={INSTALL} />
                <CodeBlock label="Python" code={VERIFY_USER_SETTINGS} />
                <CodeBlock label="Python" code={VERIFY_USER_VIEW} />
                <ul>
                    <li>
                        <code>request.user.id</code> is Gait's <strong>subject</strong>: a stable id for the person.
                        Store it; don't parse it.
                    </li>
                    <li>
                        A missing, bad or expired token gets <strong>401</strong>. If Gait can't be reached, the API
                        answers <strong>503</strong>; it never lets the request through.
                    </li>
                    <li>
                        gait-sdk remembers each answer for up to 45 seconds, so a sign-out can take that long to reach
                        the API. For sensitive actions (anything irreversible, or changing who can do what), call{" "}
                        <code>require_live_session</code>, which always asks Gait.
                    </li>
                </ul>
                <CodeBlock label="Python" code={LIVE_SESSION_VIEW} />
                <Callout kind="note" title="The connection key in sign-in">
                    Gait's own sign-in routes and this token check don't use the connection key. App sign-in does: the
                    app's server sends its key with every sign-in, status and activity call, so Gait knows which
                    application is asking. The key alone never signs anyone in; the person's password (and code) still
                    does.
                </Callout>
                <p>
                    These checks are for sessions from Gait's own sign-in routes. A session from app sign-in is checked
                    with Gait's public keys and the status call instead (see{" "}
                    <DocLink to="add-gait-sign-in#activity-reporting">Status and activity reporting</DocLink>).
                </p>
            </DocSection>

            <DocSection id="link-to-your-users" title="Link Gait people to the app's users">
                <p>
                    Key the app's own records on the subject, never the email: people can change their email. Pick one of
                    two patterns.
                </p>
                <p>
                    <strong>Create on first sign-in</strong>, when anyone with a Gait account may use the app:
                </p>
                <CodeBlock label="Python" code={LINK_ON_FIRST_REQUEST} />
                <p>
                    <strong>Invite only</strong>, when people must be invited. Create the record when someone accepts
                    the app's invite, and refuse anyone without one:
                </p>
                <CodeBlock label="Python" code={LINK_BY_INVITE} />
                <Callout kind="warning" title="Use the app's own roles">
                    Don't grant access from Gait's <code>role</code> field. It's a legacy field; decide what people may
                    do from the app's own records.
                </Callout>
                <p>
                    Organizations, roles and invites inside the app:{" "}
                    <DocLink to="product-organizations-and-invites">An app's own organizations &amp; invites</DocLink>.
                </p>
            </DocSection>

            <DocSection id="troubleshooting" title="Troubleshooting">
                <ul>
                    <li>
                        <strong>A CORS error in the browser:</strong> the web page is calling Gait directly. Go
                        through the app's server.
                    </li>
                    <li>
                        <strong>Everything is 401 after 15 minutes:</strong> refresh isn't running, or the new refresh
                        token isn't being saved on the server.
                    </li>
                    <li>
                        <strong>The API answers 503:</strong> check <code>GAIT_AUTH_URL</code>, and that the API can
                        reach it.
                    </li>
                    <li>
                        <strong>The code step never happens:</strong> handle the 401 with{" "}
                        <code>"2fa_required": true</code> from <code>login/</code>.
                    </li>
                    <li>
                        <strong><code>two-factor-login/</code> answers 400:</strong> the <code>temp_token</code> cookie
                        or the code wasn't sent.
                    </li>
                    <li>
                        <strong><code>two-factor-login/</code> answers 401:</strong> either the code was wrong (ask for
                        another), or more than 10 minutes passed or the sign-in was already finished (start again at{" "}
                        <code>login/</code>).
                    </li>
                    <li>
                        <strong>401 "Application authentication denied." on every app sign-in call:</strong> check the
                        application ID and connection key, that the application is active and in the right environment,
                        that its registration is active, and that the server isn't forwarding the browser's headers.
                    </li>
                    <li>
                        <strong>A person without two-step verification can't sign in through the app:</strong> the
                        application's MFA policy is Required, or their two-step setup is unfinished.
                    </li>
                    <li>
                        <strong>Everyone was signed out of the app:</strong> its sign-in registration changed. A changed
                        public registration also needs its proof checked again.
                    </li>
                    <li>
                        <strong>The console asks you to sign in again when you change sign-in settings:</strong> your
                        console sign-in is older than 5 minutes, or your account has two-step verification (or is a
                        staff or superuser account) and you signed in without the code.
                    </li>
                </ul>
            </DocSection>
        </>
    );
}
