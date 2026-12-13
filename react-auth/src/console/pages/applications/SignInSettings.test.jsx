import React from "react";
import "@testing-library/jest-dom";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SignInSettings, parseUris } from "./SignInSettings";
import { LoginRegistration } from "./LoginRegistration";
import {
    fetchHostedEnrollment, fetchLoginRegistration, fetchOidcClient, saveHostedEnrollment, saveOidcClient, setInviteEnabled,
    setPasswordPassthrough, verifyLoginRegistration,
} from "../../api/consoleApi";

jest.mock("../../api/consoleApi");

const application = { id: "app1", name: "Example app", environment: "production", status: "ACTIVE" };
const props = { organizationSlug: "example", application, canManage: true };
const settings = {
    client_id: "11111111-2222-4333-8444-555555555555", oidc_enabled: true, registration_status: "active", version: 4,
    redirect_uris: ["https://app.example.test/callback"], post_logout_redirect_uris: [],
    password_passthrough_enabled: true, invite_enabled: false,
};
const reauth = { response: { status: 403, data: { code: "reauthentication_required", detail: "Sign in again; complete your enabled verification method." } } };
let client;

function CurrentLocation() {
    const location = useLocation();
    return <output aria-label="Current route">{JSON.stringify({ pathname: location.pathname, state: location.state })}</output>;
}
function view(values = props, path = "/console/example/applications/app1?env=production") {
    return (
        <MemoryRouter initialEntries={[path]}>
            <QueryClientProvider client={client}><SignInSettings {...values} /><CurrentLocation /></QueryClientProvider>
        </MemoryRouter>
    );
}
const redirectField = () => screen.getByLabelText(/^Redirect URIs/);
const postLogoutField = () => screen.getByLabelText(/^Post-logout redirect URIs/);
const saveButton = () => screen.getByRole("button", { name: "Save redirect URIs" });

beforeEach(() => {
    jest.clearAllMocks();
    client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    fetchOidcClient.mockResolvedValue(settings);
});

describe("URI list rules", () => {
    test("one per line, blank lines ignored, at most 5, each once", () => {
        expect(parseUris(" https://a.test/x \n\nhttps://a.test/y")).toEqual({ uris: ["https://a.test/x", "https://a.test/y"], problem: null });
        expect(parseUris("")).toEqual({ uris: [], problem: null });
        expect(parseUris(Array.from({ length: 6 }, (_, i) => `https://a.test/${i}`).join("\n")).problem).toMatch(/at most 5/);
        expect(parseUris("https://a.test/x\nhttps://a.test/x").problem).toMatch(/only once/);
    });
});

test("shows Gait's current settings", async () => {
    render(view());
    expect(await screen.findByDisplayValue("https://app.example.test/callback")).toBe(redirectField());
    expect(fetchOidcClient).toHaveBeenCalledWith("example", "app1");
    expect(postLogoutField()).toHaveValue("");
    expect(screen.getByText("Password pass-through: On")).toBeInTheDocument();
    expect(screen.getByText("Application invites: Off")).toBeInTheDocument();
    expect(screen.getByText(settings.client_id)).toBeInTheDocument();
    expect(screen.getByText(/Gait operator's approval/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /approve/i })).not.toBeInTheDocument();
});

test("denial: a Member sees no settings, no controls, and nothing is fetched", () => {
    render(view({ ...props, canManage: false }));
    expect(screen.getByText("Only Owners and Admins can view and change sign-in settings.")).toBeInTheDocument();
    expect(screen.queryByLabelText(/^Redirect URIs/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Turn (on|off)/ })).not.toBeInTheDocument();
    expect(fetchOidcClient).not.toHaveBeenCalled();
});

test("no-op rule: unchanged values cannot be saved and nothing is sent", async () => {
    render(view());
    await screen.findByDisplayValue("https://app.example.test/callback");
    expect(saveButton()).toBeDisabled();
    expect(screen.getByText("No changes to save.")).toBeInTheDocument();
    // Editing back to the saved value (with extra whitespace) is still unchanged.
    fireEvent.change(redirectField(), { target: { value: "  https://app.example.test/callback  \n" } });
    expect(saveButton()).toBeDisabled();
    fireEvent.submit(screen.getByRole("form", { name: "OIDC redirect URIs" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(saveOidcClient).not.toHaveBeenCalled();
});

test("saving asks first, explaining the version change and that every session is signed out", async () => {
    saveOidcClient.mockResolvedValue({ ...settings, version: 5, post_logout_redirect_uris: ["https://app.example.test/signed-out"] });
    render(view());
    await screen.findByDisplayValue("https://app.example.test/callback");
    fireEvent.change(postLogoutField(), { target: { value: "https://app.example.test/signed-out" } });
    fireEvent.click(saveButton());
    const dialog = screen.getByRole("dialog", { name: "Save redirect URIs and sign everyone out?" });
    expect(dialog).toHaveTextContent("from 4 to 5");
    expect(dialog).toHaveTextContent(/every existing session of this application is signed out/);
    expect(saveOidcClient).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(saveOidcClient).not.toHaveBeenCalled();

    fireEvent.click(saveButton());
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Save and sign everyone out" }));
    await waitFor(() => expect(saveOidcClient).toHaveBeenCalledWith("example", "app1", {
        redirect_uris: ["https://app.example.test/callback"],
        post_logout_redirect_uris: ["https://app.example.test/signed-out"],
    }));
    expect(await screen.findByText("5")).toBeInTheDocument();
    expect(postLogoutField()).toHaveValue("https://app.example.test/signed-out");
});

test("too many or repeated URIs are caught before anything is sent", async () => {
    render(view());
    await screen.findByDisplayValue("https://app.example.test/callback");
    fireEvent.change(redirectField(), { target: { value: "https://app.example.test/a\nhttps://app.example.test/a" } });
    expect(screen.getByText("Each URI may appear only once.")).toBeInTheDocument();
    expect(saveButton()).toBeDisabled();
});

test("Gait's per-field refusals are shown under the field they name", async () => {
    saveOidcClient.mockRejectedValue({ response: { status: 400, data: { redirect_uris: ["Use exact URIs with a path on this application's registered origin."] } } });
    render(view());
    await screen.findByDisplayValue("https://app.example.test/callback");
    fireEvent.change(redirectField(), { target: { value: "https://elsewhere.example.test/callback" } });
    fireEvent.click(saveButton());
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Save and sign everyone out" }));
    const message = await screen.findByText("Use exact URIs with a path on this application's registered origin.");
    expect(redirectField()).toHaveAttribute("aria-invalid", "true");
    expect(redirectField().getAttribute("aria-describedby")).toContain(message.id);
    expect(postLogoutField()).not.toHaveAttribute("aria-invalid");
    expect(screen.getByText(/Gait refused these URIs/)).toBeInTheDocument();
});

test("denial: unknown server text is never echoed; the generic refusal is shown under the field", async () => {
    saveOidcClient.mockRejectedValue({ response: { status: 400, data: { post_logout_redirect_uris: ["<script>internal detail</script>"] } } });
    render(view());
    await screen.findByDisplayValue("https://app.example.test/callback");
    fireEvent.change(postLogoutField(), { target: { value: "https://app.example.test/out" } });
    fireEvent.click(saveButton());
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Save and sign everyone out" }));
    expect(await screen.findByText(/Gait refused these values/)).toBeInTheDocument();
    expect(screen.queryByText(/internal detail/)).not.toBeInTheDocument();
    expect(postLogoutField()).toHaveAttribute("aria-invalid", "true");
});

test("a missing fresh sign-in shows the re-proof prompt and returns here after signing in", async () => {
    saveOidcClient.mockRejectedValue(reauth);
    render(view());
    await screen.findByDisplayValue("https://app.example.test/callback");
    fireEvent.change(postLogoutField(), { target: { value: "https://app.example.test/out" } });
    fireEvent.click(saveButton());
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Save and sign everyone out" }));
    expect(await screen.findByText(/Sign in again before changing sign-in settings/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sign in again and return here" }));
    expect(JSON.parse(screen.getByLabelText("Current route").textContent)).toEqual({
        pathname: "/login", state: { returnTo: "/console/example/applications/app1?env=production" },
    });
});

test("pass-through off asks first, explains the 403 and the OIDC redirect, then sends {enabled: false}", async () => {
    setPasswordPassthrough.mockResolvedValue({ ...settings, password_passthrough_enabled: false });
    render(view());
    fireEvent.click(await screen.findByRole("button", { name: "Turn off pass-through" }));
    const dialog = screen.getByRole("dialog", { name: "Turn off password pass-through?" });
    expect(dialog).toHaveTextContent("403 PASSWORD_PASSTHROUGH_DISABLED");
    expect(dialog).toHaveTextContent(/OIDC redirect/);
    expect(setPasswordPassthrough).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Turn off pass-through" }));
    await waitFor(() => expect(setPasswordPassthrough).toHaveBeenCalledWith("example", "app1", false));
    expect(await screen.findByText("Password pass-through: Off")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Turn on pass-through" })).toBeInTheDocument();
});

test("cancelling the pass-through confirmation sends nothing", async () => {
    render(view());
    fireEvent.click(await screen.findByRole("button", { name: "Turn off pass-through" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
    expect(setPasswordPassthrough).not.toHaveBeenCalled();
    expect(screen.getByText("Password pass-through: On")).toBeInTheDocument();
});

test("invites on asks first, names the production operator approval, then sends {enabled: true}", async () => {
    setInviteEnabled.mockResolvedValue({ ...settings, invite_enabled: true });
    render(view());
    fireEvent.click(await screen.findByRole("button", { name: "Turn on invites" }));
    const dialog = screen.getByRole("dialog", { name: "Turn on application invites?" });
    expect(dialog).toHaveTextContent(/production Gait an invite is sent only after a Gait operator approves/);
    expect(within(dialog).queryByRole("button", { name: /approve/i })).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Turn on invites" }));
    await waitFor(() => expect(setInviteEnabled).toHaveBeenCalledWith("example", "app1", true));
    expect(await screen.findByText("Application invites: On")).toBeInTheDocument();
});

test("a switch refused for a stale sign-in shows the re-proof prompt", async () => {
    setInviteEnabled.mockRejectedValue(reauth);
    render(view());
    fireEvent.click(await screen.findByRole("button", { name: "Turn on invites" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Turn on invites" }));
    expect(await screen.findByRole("button", { name: "Sign in again and return here" })).toBeInTheDocument();
    expect(screen.getByText("Application invites: Off")).toBeInTheDocument();
});

test("an inactive registration disables every change and says why", async () => {
    fetchOidcClient.mockResolvedValue({ ...settings, registration_status: "pending" });
    render(view());
    expect(await screen.findByText(/Finish setting up user sign-in first/)).toBeInTheDocument();
    expect(redirectField()).toBeDisabled();
    expect(saveButton()).toBeDisabled();
    expect(screen.getByRole("button", { name: "Turn off pass-through" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Turn on invites" })).toBeDisabled();
});

test("a suspended application disables every change", async () => {
    render(view({ ...props, application: { ...application, status: "SUSPENDED" } }));
    expect(await screen.findByText(/Reactivate this application/)).toBeInTheDocument();
    expect(redirectField()).toBeDisabled();
    expect(screen.getByRole("button", { name: "Turn on invites" })).toBeDisabled();
});

test("Gait's 503 says the feature is off, with a retry", async () => {
    fetchOidcClient.mockRejectedValue({ response: { status: 503, data: { detail: "Login registration unavailable." } } });
    render(view());
    expect(await screen.findByText(/application sign-in is not turned on for this Gait/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry sign-in settings" })).toBeInTheDocument();
});

test("the client ID has a copy button", async () => {
    const writeText = jest.fn().mockResolvedValue();
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    render(view());
    fireEvent.click(await screen.findByRole("button", { name: "Copy client id" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(settings.client_id));
    expect(await screen.findByText("Client ID copied.")).toBeInTheDocument();
});

test("denial (GAIT48-S-01): the re-proof return path passes the allowlist; anything else is dropped", async () => {
    saveOidcClient.mockRejectedValue(reauth);
    render(view(props, "/console/example/applications/app1?env=%3Cscript%3E"));
    await screen.findByDisplayValue("https://app.example.test/callback");
    fireEvent.change(postLogoutField(), { target: { value: "https://app.example.test/out" } });
    fireEvent.click(saveButton());
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Save and sign everyone out" }));
    fireEvent.click(await screen.findByRole("button", { name: "Sign in again and return here" }));
    expect(JSON.parse(screen.getByLabelText("Current route").textContent)).toEqual({ pathname: "/login", state: null });
});

test("turning invites off says queued invite emails are not sent", async () => {
    fetchOidcClient.mockResolvedValue({ ...settings, invite_enabled: true });
    render(view());
    fireEvent.click(await screen.findByRole("button", { name: "Turn off invites" }));
    expect(screen.getByRole("dialog", { name: "Turn off application invites?" })).toHaveTextContent(/queued but not yet sent are not sent/);
});

describe("QA48-01: other sign-in cards refresh these settings", () => {
    function both(app) {
        const values = { ...props, application: app };
        return (
            <MemoryRouter initialEntries={["/console/example/applications/app1"]}>
                <QueryClientProvider client={client}><LoginRegistration {...values} /><SignInSettings {...values} /></QueryClientProvider>
            </MemoryRouter>
        );
    }

    test("verifying ownership refetches Sign-in settings, which then enables its controls", async () => {
        const pendingRegistration = { status: "pending", version: 1, backend_url: "https://app.example.test", login_origin: "https://app.example.test",
            audience: null, issuer: "https://issuer.example.test",
            ownership_challenge: { method: "https-well-known", url: "https://app.example.test/.well-known/gait-domain-verification", content: "dummy-public-challenge", expires_at: "2099-10-15T12:00:00Z" } };
        fetchLoginRegistration.mockResolvedValue(pendingRegistration);
        verifyLoginRegistration.mockResolvedValue({ ...pendingRegistration, status: "active" });
        fetchOidcClient.mockResolvedValueOnce({ ...settings, registration_status: "pending" }).mockResolvedValue(settings);
        render(both(application));
        expect(await screen.findByText(/Finish setting up user sign-in first/)).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Turn on invites" })).toBeDisabled();
        fireEvent.click(screen.getByRole("button", { name: "2. Verify ownership" }));
        fireEvent.click(screen.getByRole("button", { name: "Verify ownership with Gait" }));
        await waitFor(() => expect(verifyLoginRegistration).toHaveBeenCalledWith("example", "app1"));
        await waitFor(() => expect(screen.getByRole("button", { name: "Turn on invites" })).toBeEnabled());
        expect(fetchOidcClient).toHaveBeenCalledTimes(2);
        expect(screen.queryByText(/Finish setting up user sign-in first/)).not.toBeInTheDocument();
    });

    test("a version-bumping local enrollment save refetches Sign-in settings, so the confirmation names the new version", async () => {
        const local = { ...application, environment: "local" };
        const enrollment = { mfa_policy: "optional", application_id: "app1", environment: "local", local_enrollment_available: true,
            enrollment_status: "active", can_configure: true, can_revoke: true, origins: ["http://localhost:3000"],
            audience: "urn:gait:application:dummy", version: 4, issuer: "https://issuer.example.test" };
        fetchHostedEnrollment.mockResolvedValue(enrollment);
        saveHostedEnrollment.mockResolvedValue({ ...enrollment, origins: ["http://localhost:3001"], version: 5 });
        fetchOidcClient.mockResolvedValueOnce(settings).mockResolvedValue({ ...settings, version: 5 });
        render(both(local));
        await screen.findByDisplayValue("https://app.example.test/callback");
        fireEvent.change(screen.getByLabelText(/Local origins/), { target: { value: "http://localhost:3001" } });
        fireEvent.click(screen.getByRole("checkbox", { name: /I understand saving signs out/ }));
        fireEvent.click(screen.getByRole("button", { name: "Save local enrollment" }));
        await waitFor(() => expect(fetchOidcClient).toHaveBeenCalledTimes(2));
        await waitFor(() => expect(screen.getByRole("region", { name: "OIDC redirect URIs" })).toHaveTextContent("Registration version5"));
        fireEvent.change(postLogoutField(), { target: { value: "https://app.example.test/out" } });
        await waitFor(() => expect(saveButton()).toBeEnabled());
        fireEvent.click(saveButton());
        expect(screen.getByRole("dialog")).toHaveTextContent("from 5 to 6");
    });
});
