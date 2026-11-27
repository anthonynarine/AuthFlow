import "@testing-library/jest-dom";
import React from "react";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { DocsPage } from "../DocsPage";
import { FEATURE_INFO, FEATURE_STATUS } from "../featureStatus";
import { GLOSSARY } from "./Glossary";
import { CONFIDENTIAL_SESSION, CONFIDENTIAL_SIGN_IN, SERVER_REFRESH_SIGN_OUT, SERVER_SIGN_IN, VERIFY_USER_SETTINGS } from "./snippets";

function renderDoc(slug) {
    return render(
        <MemoryRouter initialEntries={[`/docs/${slug}`]}>
            <Routes>
                <Route path="/docs/:slug" element={<DocsPage />} />
            </Routes>
        </MemoryRouter>
    );
}

function section(name) {
    return screen.getByRole("heading", { level: 2, name }).closest("section");
}

beforeEach(() => {
    Element.prototype.scrollIntoView = jest.fn();
});

afterEach(() => {
    delete Element.prototype.scrollIntoView;
});

describe("Add Gait sign-in to an app", () => {
    test("is Early access, from featureStatus.js, and is where productSignIn points", () => {
        expect(FEATURE_STATUS.productSignIn).toBe("earlyAccess");
        expect(FEATURE_INFO.productSignIn.doc).toBe("add-gait-sign-in");
        renderDoc("add-gait-sign-in");
        expect(screen.getAllByText("Early access", { selector: ".doc-status" }).length).toBeGreaterThan(0);
        expect(screen.queryByText("Live", { selector: ".doc-status" })).not.toBeInTheDocument();
        // GAIT-13: no buyer call to action.
        expect(screen.queryByRole("link", { name: /early access/i })).not.toBeInTheDocument();
    });

    test("frames the gaps as what Gait sets up, including server sign-in limits", () => {
        renderDoc("add-gait-sign-in");
        const setUp = section("What gets set up on Gait's side");
        expect(setUp).toHaveTextContent("Early access: these are set up on Gait's side for each app:");
        expect(setUp).toHaveTextContent(/Sign-in limits for the app's server/);
        expect(setUp).toHaveTextContent(/Signing in from the browser/);
        expect(setUp).toHaveTextContent(/links open Gait's pages/);
    });

    test("documents server-side sign-in, with the 2FA temp_token kept on the server", () => {
        expect(SERVER_SIGN_IN).toContain('"https://api.gaitobservatory.com/api"');
        expect(SERVER_SIGN_IN).toMatch(/login\/.*two-factor-login\//s);
        expect(SERVER_SIGN_IN).toContain('cookies={"temp_token": temp_token}');
        expect(SERVER_REFRESH_SIGN_OUT).toContain("token-refresh/");
        expect(SERVER_REFRESH_SIGN_OUT).toContain("logout/");
        renderDoc("add-gait-sign-in");
        expect(section("Two-step verification")).toHaveTextContent(/10 minutes and works once/);
        expect(section("Stay signed in, and sign out")).toHaveTextContent(/Save both tokens/);
    });

    test("the API half: default verifier, 401 vs 503, the 45 s cache and require_live_session", () => {
        expect(VERIFY_USER_SETTINGS).not.toMatch(/GAIT_TOKEN_VERIFIER|jwks/i);
        renderDoc("add-gait-sign-in");
        const api = section("The app's API checks every request");
        expect(api).toHaveTextContent(/401/);
        expect(api).toHaveTextContent(/503/);
        expect(api).toHaveTextContent(/up to 45 seconds/);
        expect(api).toHaveTextContent(/require_live_session/);
        expect(within(api).getByRole("complementary", { name: "The connection key in sign-in" })).toHaveTextContent(
            /The key alone never signs anyone in/
        );
    });

    test("shows both ways to link people, and says to use the app's own roles", () => {
        renderDoc("add-gait-sign-in");
        const link = section("Link Gait people to the app's users");
        expect(link).toHaveTextContent(/Create on first sign-in/);
        expect(link).toHaveTextContent(/get_or_create/);
        expect(link).toHaveTextContent(/Invite only/);
        expect(within(link).getByRole("complementary", { name: "Use the app's own roles" })).toHaveTextContent(
            /Don't grant access from Gait's role field/
        );
    });

    test("has a sequence diagram with a text description", () => {
        renderDoc("add-gait-sign-in");
        expect(section("How it fits together")).toHaveTextContent(/remembering the answer for up to 45 seconds/);
    });

    test("doesn't claim what isn't true yet", () => {
        renderDoc("add-gait-sign-in");
        const text = document.body.textContent;
        expect(text).not.toMatch(/hosted sign-in|sign-in page hosted|email_verified|your own brand/i);
        expect(text).not.toMatch(/confirmed email|email is confirmed/i);
        // No cookie mode for app sign-in: Gait reports Bearer only.
        expect(text).not.toMatch(/X-Gait-Auth|session_transport|\/api\/auth\/refresh\/|SameSite/);
        expect(text).not.toMatch(/signs the person out everywhere/);
    });
});

describe("pages that point to it", () => {
    test("gait-sdk's Verify a user links here instead of repeating the setup", () => {
        renderDoc("gait-sdk");
        const verify = section("Verify a user");
        expect(within(verify).getByRole("link", { name: "Add Gait sign-in to an app" })).toHaveAttribute(
            "href",
            "/docs/add-gait-sign-in"
        );
        expect(verify).not.toHaveTextContent(/INSTALLED_APPS|verified_identity/);
    });

    test("Product organizations links here", () => {
        renderDoc("product-organizations-and-invites");
        expect(
            within(section("What Gait gives the app")).getByRole("link", { name: "Add Gait sign-in to an app" })
        ).toHaveAttribute("href", "/docs/add-gait-sign-in");
    });

    test("the FAQ links here", () => {
        renderDoc("faq");
        expect(
            within(section("Lumen's users")).getByRole("link", { name: "Add Gait sign-in to an app" })
        ).toHaveAttribute("href", "/docs/add-gait-sign-in");
    });

    test("the glossary defines Subject", () => {
        expect(GLOSSARY.map(([term]) => term)).toContain("Subject");
    });
});


describe("app sign-in through the app's server", () => {
    test("is In progress from featureStatus.js and uses the shared confidential-client snippet", () => {
        expect(FEATURE_STATUS.appSignIn).toBe("inProgress");
        expect(FEATURE_INFO.appSignIn.doc).toBe("add-gait-sign-in#sign-in-through-the-apps-server");
        expect(CONFIDENTIAL_SIGN_IN).toContain("from gait_sdk.confidential import AsyncConfidentialClient, ConfidentialConfig");
        expect(CONFIDENTIAL_SIGN_IN).toContain('credential=os.environ["GAIT_APPLICATION_CREDENTIAL"]');
        expect(CONFIDENTIAL_SIGN_IN).toContain("verifier.verify(");
        expect(CONFIDENTIAL_SESSION).toMatch(/gait\.status\(.*gait\.activity\(/s);
        renderDoc("add-gait-sign-in");
        const flow = section("Sign in through the app's server");
        expect(within(flow).getAllByText("In progress", { selector: ".doc-status" }).length).toBeGreaterThan(0);
        expect(flow).toHaveTextContent(/Always verify the access token/);
    });

    test("states the uniform refusal at public level", () => {
        renderDoc("add-gait-sign-in");
        const callout = within(section("Sign in through the app's server")).getByRole("complementary", { name: "One answer for every refusal" });
        expect(callout).toHaveTextContent('401, "Application authentication denied."');
        expect(callout).toHaveTextContent(/doesn't say which one it was, on purpose/);
    });

    test("registration: two kinds, owner/admin, the current fresh-proof rule, sign-out on change, Bearer only", () => {
        renderDoc("add-gait-sign-in");
        const reg = section("Register the app's sign-in");
        expect(reg).toHaveTextContent(/Public registration/);
        expect(reg).toHaveTextContent(/Local enrollment/);
        expect(reg).toHaveTextContent(/1 to 10 addresses such as http:\/\/localhost:3000/);
        expect(reg).toHaveTextContent(/Only an Owner or Admin/);
        expect(reg).toHaveTextContent(/from the last 5 minutes: your password if your account has no two-step verification, or your password and authenticator code if it does/);
        expect(reg).toHaveTextContent(/Any change signs everyone out of that application/);
        expect(within(reg).getByRole("complementary", { name: "Bearer only" })).toHaveTextContent(/Cookie sessions are not available/);
    });

    test("the MFA policy table never weakens two-step for people who have it", () => {
        renderDoc("add-gait-sign-in");
        const policy = section("The application's MFA policy");
        const table = within(policy).getByRole("table", { name: "Who can sign in through the app" });
        expect(within(table).getByRole("row", { name: /Has two-step verification on/ })).toHaveTextContent("Password, then codePassword, then code");
        expect(within(table).getByRole("row", { name: /Doesn't use two-step verification/ })).toHaveTextContent("Password onlyCan't sign in");
        expect(policy).toHaveTextContent(/never weakens two-step verification/);
    });

    test("activity reporting: real actions only, a counter against replays", () => {
        renderDoc("add-gait-sign-in");
        const activity = section("Status and activity reporting");
        expect(activity).toHaveTextContent(/Polling and refreshing are not activity/);
        expect(activity).toHaveTextContent(/a stale one is refused/);
    });

    test("status fails closed with gait-sdk 0.6.0 until session time limits apply; never skip it", () => {
        // The behaviour, not just the words: the status function's error
        // branch returns False ("not confirmed"), and True only follows a
        // status call that did not raise.
        const statusFn = CONFIDENTIAL_SESSION.slice(
            CONFIDENTIAL_SESSION.indexOf("async def is_still_signed_in"),
            CONFIDENTIAL_SESSION.indexOf("async def person_did_something")
        );
        const exceptBranch = statusFn.slice(statusFn.indexOf("except ConfidentialError:"));
        expect(exceptBranch).toMatch(/^except ConfidentialError:\n\s+return False\b/);
        expect(exceptBranch).not.toMatch(/return True|\bpass\b|raise/);
        expect(statusFn).toMatch(/try:\n\s+await gait\.status\(access_token=access_token\)\n\s+return True\n\s+except ConfidentialError:/);
        expect(statusFn.match(/return True/g)).toHaveLength(1);
        expect(CONFIDENTIAL_SESSION).toMatch(/never skip this check/);
        renderDoc("add-gait-sign-in");
        const callout = within(section("Status and activity reporting")).getByRole("complementary", { name: "Status needs Gait's session time limits" });
        expect(callout).toHaveTextContent(/gait-sdk 0\.6\.0, status and activity work only while Gait's session time limits apply/);
        expect(callout).toHaveTextContent(/fails closed/);
        expect(callout).toHaveTextContent(/Never skip the live check/);
    });

    test("names the Origin header among the refused browser headers, and staff always need the code", () => {
        renderDoc("add-gait-sign-in");
        expect(section("Sign in through the app's server")).toHaveTextContent(/Cookie, Authorization or Origin header/);
        expect(section("Register the app's sign-in")).toHaveTextContent(/Staff and superuser accounts always need the code/);
    });

    test("refresh replay ends that one session, not every session", () => {
        renderDoc("add-gait-sign-in");
        expect(section("Stay signed in, and sign out")).toHaveTextContent(/ends that session/);
        expect(section("Stay signed in, and sign out")).toHaveTextContent(/their other sessions are not affected/);
    });
});
