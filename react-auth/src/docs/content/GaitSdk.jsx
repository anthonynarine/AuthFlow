import React from "react";
import { CodeBlock, DocLink, DocSection, StatusBadge } from "../components/DocPrimitives";
import {
    INSTALL,
    SDK_VERSION,
    installCommand,
} from "./snippets";

// The website's one page about the package. The full reference (every setting,
// function and exception) lives with the package, versioned with it, so nothing
// here repeats it: install, the two common jobs, and links out.
const REPO = "https://github.com/anthonynarine/gait-sdk";
const PYPI = "https://pypi.org/project/gait-sdk/";

const FULL_INSTALL = `${INSTALL}
${installCommand("fastapi")}  # FastAPI services`;

export default function GaitSdk() {
    return (
        <>
            <p className="doc-lede">
                gait-sdk is Gait's Python package for Django REST Framework and FastAPI services, and how my apps
                talk to Gait. It reports an application's security checks to its workspace, and it can check who an
                app's users are when they sign in with Gait. Its server-side sign-in client lets an app's server sign
                people in through Gait, as Lumen's server does in development. It's public and open source.
            </p>
            <ul>
                <li>
                    Version <strong>{SDK_VERSION}</strong>, the version my apps pin, on <a href={PYPI}>PyPI</a>. Source on{" "}
                    <a href={REPO}>GitHub</a>.
                </li>
                <li>Python 3.10 or later. MIT licence.</li>
                <li>
                    Built-in user-authentication adapters: Django REST Framework and FastAPI. Application verification
                    and security reporting also work in standalone Python. There is no JavaScript SDK here; connection
                    keys belong in the backend, including when the frontend uses React or Next.js.
                </li>
            </ul>

            <DocSection id="install" title="Install">
                <CodeBlock label="Shell" code={FULL_INSTALL} />
                <p>Pin the exact version, as above, so an upgrade is always a change you chose.</p>
            </DocSection>

            <DocSection id="report-a-security-check" title="Report a security check">
                <p>
                    <StatusBadge feature="core" /> The application runs its own checks and sends PASS or FAIL to
                    Gait, using its backend connection key.
                </p>
                <p>
                    Step by step, including where the key comes from and what Gait does with each result:{" "}
                    <DocLink to="connecting-your-software">Connecting an app</DocLink>.
                </p>
            </DocSection>

            <DocSection id="verify-a-user" title="Verify a user">
                <p>
                    <StatusBadge feature="productSignIn" /> An app can let its users sign in with Gait accounts, and
                    gait-sdk checks each request's sign-in with Gait. The whole setup, both the app's server and its
                    API, is in <DocLink to="add-gait-sign-in">Add Gait sign-in to an app</DocLink>.
                </p>
            </DocSection>

            <DocSection id="sign-in-from-a-server" title="Sign people in from the app's server">
                <p>
                    <StatusBadge feature="appSignIn" /> gait-sdk {SDK_VERSION} includes a server-side sign-in client: the
                    app's server signs a person in with their password (and code), checks the token, asks for the
                    session's status and reports their activity. It uses the application's connection key and never
                    runs in a browser. Setup: <DocLink to="add-gait-sign-in#sign-in-through-the-apps-server">Sign in
                    through the app's server</DocLink>.
                </p>
            </DocSection>

            <DocSection id="check-packs" title="Built-in check packs">
                <p>
                    <StatusBadge feature="checkPacks" /> Gait and the console are ready for built-in Django, FastAPI
                    and dependency checks, but the gait-sdk command that runs them is not released yet: gait-sdk{" "}
                    {SDK_VERSION} does not include it. Until it is, an app reports its own checks as in{" "}
                    <DocLink to="connecting-your-software">Connecting an app</DocLink>.
                </p>
            </DocSection>

            <DocSection id="full-reference" title="Full reference">
                <p>
                    Every setting, function and exception is documented with the package and versioned with it, so it
                    always matches the version you install:
                </p>
                <ul>
                    <li>
                        <a href={`${REPO}#readme`}>README</a>: configuration, both frameworks, and the full API.
                    </li>
                    <li>
                        <a href={`${REPO}/blob/main/docs/CHANGELOG.md`}>Changelog</a>: what changed in each version.
                    </li>
                    <li>
                        <a href={`${REPO}/blob/main/docs/SECURITY.md`}>Security</a>: what the package protects against, and how to
                        report a vulnerability privately.
                    </li>
                    <li>
                        <a href={`${REPO}/tree/main/examples`}>Runnable examples</a> for Django and FastAPI.
                    </li>
                </ul>
            </DocSection>
        </>
    );
}
