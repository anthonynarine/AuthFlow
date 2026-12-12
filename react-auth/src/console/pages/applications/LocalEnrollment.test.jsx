import React from "react";
import "@testing-library/jest-dom";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LoginRegistration } from "./LoginRegistration";
import { localOriginProblem, parseLocalOrigins } from "./LocalEnrollment";
import { fetchHostedEnrollment, saveHostedEnrollment, fetchLoginRegistration, saveLoginRegistration } from "../../api/consoleApi";

jest.mock("../../api/consoleApi");

const application = { id: "app1", name: "Example app", environment: "local", status: "ACTIVE" };
const props = { organizationSlug: "example", application, canManage: true };
const unconfigured = {
    mfa_policy: "optional", application_id: "app1", environment: "local", deployment_mode: "hosted-development",
    local_enrollment_available: true, proof_method: "local_owner", public_ownership_verified: false,
    enrollment_status: "unconfigured", can_configure: true, can_revoke: false, origins: [], audience: null, version: null,
    connection_state: "not_checked", issuer: "https://issuer.example.test", api_base_url: "https://auth.example.test/api",
    jwks_uri: "https://auth.example.test/.well-known/jwks.json",
};
const active = { ...unconfigured, enrollment_status: "active", can_revoke: true, origins: ["http://localhost:3000"], audience: "urn:gait:application:dummy-audience", version: 2 };
let client;

function CurrentLocation() {
    const location = useLocation();
    return <output aria-label="Current route">{JSON.stringify({ pathname: location.pathname, state: location.state })}</output>;
}
function view(values = props) {
    return <MemoryRouter initialEntries={["/console/example/applications/app1?env=local"]}><QueryClientProvider client={client}><LoginRegistration {...values} /><CurrentLocation /></QueryClientProvider></MemoryRouter>;
}
const origins = () => screen.getByLabelText(/Local origins/);
const save = () => screen.getByRole("button", { name: "Save local enrollment" });

beforeEach(() => {
    jest.clearAllMocks();
    client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    fetchHostedEnrollment.mockResolvedValue(unconfigured);
});

describe("local origin rules", () => {
    test.each(["http://localhost:3000", "http://127.0.0.1:5173", "http://localhost:65535", "http://localhost:1"])("accepts %s", (origin) => {
        expect(localOriginProblem(origin)).toBeNull();
    });
    test.each(["https://localhost:3000", "http://localhost", "http://localhost:80", "http://localhost:65536", "http://localhost:03000",
        "http://localhost:3000/", "http://localhost:3000/app", "http://[::1]:3000", "http://example.test:3000", "http://user@localhost:3000"])("refuses %s", (origin) => {
        expect(localOriginProblem(origin)).not.toBeNull();
    });
    test("needs 1 to 10 distinct origins", () => {
        expect(parseLocalOrigins("").problem).toMatch(/at least one/);
        expect(parseLocalOrigins(Array.from({ length: 11 }, (_, i) => `http://localhost:${3000 + i}`).join("\n")).problem).toMatch(/at most 10/);
        expect(parseLocalOrigins("http://localhost:3000\nhttp://localhost:3000").problem).toMatch(/only once/);
        expect(parseLocalOrigins(" http://localhost:3000 \n\nhttp://127.0.0.1:3000")).toEqual({ origins: ["http://localhost:3000", "http://127.0.0.1:3000"], problem: null });
    });
});

test("a local application reads its local enrollment, not the public registration", async () => {
    fetchHostedEnrollment.mockResolvedValue(active);
    render(view());
    await screen.findByText("Enrollment: Active");
    expect(fetchHostedEnrollment).toHaveBeenCalledWith("example", "app1");
    expect(fetchLoginRegistration).not.toHaveBeenCalled();
    expect(origins()).toHaveValue("http://localhost:3000");
    const values = screen.getByRole("region", { name: "Values for your server" });
    expect(values).toHaveTextContent("urn:gait:application:dummy-audience");
    expect(values).toHaveTextContent("https://auth.example.test/api");
    expect(screen.queryByText(/Public registration unavailable/)).not.toBeInTheDocument();
});

test("a production application still uses the public registration", async () => {
    fetchLoginRegistration.mockResolvedValue({ status: "unconfigured" });
    render(view({ ...props, application: { ...application, environment: "production" } }));
    await screen.findByLabelText("Backend URL");
    expect(fetchHostedEnrollment).not.toHaveBeenCalled();
});

test("denial: a Member sees no edit control and nothing is fetched", () => {
    render(view({ ...props, canManage: false }));
    expect(screen.getByText(/Only Owners and Admins can view and manage local sign-in enrollment/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Local origins/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save local enrollment" })).not.toBeInTheDocument();
    expect(fetchHostedEnrollment).not.toHaveBeenCalled();
});

test("first enrollment sends exactly the origins and MFA policy", async () => {
    saveHostedEnrollment.mockResolvedValue(active);
    render(view());
    await screen.findByText("Enrollment: Not set up");
    expect(save()).toBeDisabled();
    expect(screen.getByText(/Saving needs a sign-in from the last 5 minutes/)).toHaveTextContent("(staff and superuser accounts always need it)");
    fireEvent.change(origins(), { target: { value: "http://localhost:3000\nhttp://127.0.0.1:3000" } });
    fireEvent.change(screen.getByLabelText("Sign-in MFA policy"), { target: { value: "required" } });
    fireEvent.click(save());
    await waitFor(() => expect(saveHostedEnrollment).toHaveBeenCalledWith("example", "app1", { origins: ["http://localhost:3000", "http://127.0.0.1:3000"], mfa_policy: "required" }));
    await screen.findByText(/Local enrollment saved/);
    expect(await screen.findByText("Enrollment: Active")).toBeInTheDocument();
});

test("denial: an invalid origin is refused before anything is sent", async () => {
    render(view());
    await screen.findByText("Enrollment: Not set up");
    for (const bad of ["https://localhost:3000", "http://localhost:80", "http://localhost:3000/", "http://example.test:3000"]) {
        fireEvent.change(origins(), { target: { value: bad } });
        expect(screen.getByRole("alert")).toHaveTextContent(bad);
        expect(save()).toBeDisabled();
        fireEvent.submit(save());
    }
    fireEvent.change(origins(), { target: { value: "http://localhost:3000\nhttp://localhost:3000" } });
    expect(screen.getByRole("alert")).toHaveTextContent(/only once/);
    expect(save()).toBeDisabled();
    expect(saveHostedEnrollment).not.toHaveBeenCalled();
});

test("changing an active enrollment warns that everyone is signed out and needs confirmation", async () => {
    fetchHostedEnrollment.mockResolvedValue(active);
    saveHostedEnrollment.mockResolvedValue({ ...active, origins: ["http://localhost:4000"], version: 3 });
    render(view());
    await screen.findByText("Enrollment: Active");
    expect(screen.getByText(/Saving signs everyone out of this application/)).toBeInTheDocument();
    fireEvent.change(origins(), { target: { value: "http://localhost:4000" } });
    expect(save()).toBeDisabled();
    fireEvent.submit(save());
    expect(saveHostedEnrollment).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("checkbox", { name: /saving signs out everyone/ }));
    fireEvent.click(save());
    await waitFor(() => expect(saveHostedEnrollment).toHaveBeenCalledWith("example", "app1", { origins: ["http://localhost:4000"], mfa_policy: "optional" }));
});

test("an unchanged enrollment cannot be re-saved (which would sign everyone out for nothing)", async () => {
    fetchHostedEnrollment.mockResolvedValue(active);
    render(view());
    await screen.findByText("Enrollment: Active");
    fireEvent.click(screen.getByRole("checkbox", { name: /saving signs out everyone/ }));
    expect(save()).toBeDisabled();
});

test("reauthentication_required sends the person to sign in again, without retrying", async () => {
    saveHostedEnrollment.mockRejectedValue({ response: { status: 403, data: { code: "reauthentication_required", detail: "Sign in again; complete your enabled verification method." } } });
    render(view());
    await screen.findByText("Enrollment: Not set up");
    fireEvent.change(origins(), { target: { value: "http://localhost:3000" } });
    fireEvent.click(save());
    expect(await screen.findByRole("alert")).toHaveTextContent(/Sign in again before changing sign-in settings/);
    expect(screen.getByRole("alert")).toHaveTextContent(/password and authenticator code/);
    expect(screen.getByRole("alert")).toHaveTextContent("(staff and superuser accounts always need the code)");
    expect(origins()).toHaveValue("http://localhost:3000");
    fireEvent.click(screen.getByRole("button", { name: "Sign in again and return here" }));
    const route = JSON.parse(screen.getByLabelText("Current route").textContent);
    expect(route.pathname).toBe("/login");
    expect(route.state?.returnTo).toBe("/console/example/applications/app1?env=local");
    expect(saveHostedEnrollment).toHaveBeenCalledTimes(1);
});

test("a server refusal of the origins is shown", async () => {
    saveHostedEnrollment.mockRejectedValue({ response: { status: 400, data: ["Invalid local origins."] } });
    render(view());
    await screen.findByText("Enrollment: Not set up");
    fireEvent.change(origins(), { target: { value: "http://localhost:3000" } });
    fireEvent.click(save());
    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid local origins.");
});

test.each([
    ["a bare list", ["unknown-server-text-1"]],
    ["a detail", { detail: "unknown-server-text-1" }],
    ["a field error", { origins: ["unknown-server-text-1"] }],
    ["a known text mixed with an unknown one", ["Invalid local origins.", "unknown-server-text-1"]],
])("denial: unknown 400 text in %s is never shown", async (_, data) => {
    saveHostedEnrollment.mockRejectedValue({ response: { status: 400, data } });
    render(view());
    await screen.findByText("Enrollment: Not set up");
    fireEvent.change(origins(), { target: { value: "http://localhost:3000" } });
    fireEvent.click(save());
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Gait refused these values. Check them and try again. No change is confirmed.");
    expect(document.body.textContent).not.toContain("unknown-server-text-1");
});

test("a known 400 field text on the public registration is shown; an unknown one is not", async () => {
    fetchLoginRegistration.mockResolvedValue({ status: "unconfigured" });
    saveLoginRegistration.mockRejectedValueOnce({ response: { status: 400, data: { login_origin: ["Origin unavailable."] } } });
    render(view({ ...props, application: { ...application, environment: "production" } }));
    fireEvent.change(await screen.findByLabelText("Backend URL"), { target: { value: "https://api.example.test" } });
    fireEvent.change(screen.getByLabelText("Frontend login origin"), { target: { value: "https://app.example.test" } });
    fireEvent.click(screen.getByRole("button", { name: "Save pending registration" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Origin unavailable.");
    saveLoginRegistration.mockRejectedValueOnce({ response: { status: 400, data: { login_origin: ["unknown-server-text-2"] } } });
    fireEvent.click(screen.getByRole("button", { name: "Save pending registration" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Gait refused these values"));
    expect(document.body.textContent).not.toContain("unknown-server-text-2");
});

test("403 refusals are explained without echoing unknown server text", async () => {
    saveHostedEnrollment.mockRejectedValueOnce({ response: { status: 403, data: { detail: "Active application required." } } });
    render(view());
    await screen.findByText("Enrollment: Not set up");
    fireEvent.change(origins(), { target: { value: "http://localhost:3000" } });
    fireEvent.click(save());
    expect(await screen.findByRole("alert")).toHaveTextContent(/the application must be active/);
    saveHostedEnrollment.mockRejectedValueOnce({ response: { status: 403, data: { detail: "private-detail" } } });
    fireEvent.click(save());
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("or if your account is staff or superuser"));
    expect(screen.getByRole("alert")).toHaveTextContent(/Gait refused this action/);
    expect(screen.getByRole("alert")).not.toHaveTextContent("private-detail");
});

test("a local application with a public registration shows the public card", async () => {
    fetchHostedEnrollment.mockRejectedValue({ response: { status: 403, data: { detail: "Local enrollment unavailable." } } });
    fetchLoginRegistration.mockResolvedValue({ status: "pending", login_origin: "https://app.example.test", backend_url: "https://api.example.test" });
    render(view());
    expect(await screen.findByLabelText("Frontend login origin")).toHaveValue("https://app.example.test");
    expect(saveLoginRegistration).not.toHaveBeenCalled();
});

test("denial: a 403 role refusal or a 401 on reading fails closed with a retry", async () => {
    fetchHostedEnrollment.mockRejectedValue({ response: { status: 403, data: { detail: "You do not have permission to perform this action." } } });
    render(view());
    expect(await screen.findByRole("alert")).toHaveTextContent(/your role does not have access/);
    expect(screen.queryByLabelText(/Local origins/)).not.toBeInTheDocument();
    expect(fetchLoginRegistration).not.toHaveBeenCalled();
    fetchHostedEnrollment.mockRejectedValue({ response: { status: 401, data: { detail: "Authentication failed." } } });
    fireEvent.click(screen.getByRole("button", { name: "Retry local enrollment" }));
    await waitFor(() => expect(fetchHostedEnrollment).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole("alert")).toHaveTextContent(/No sign-in readiness is confirmed/);
    expect(screen.queryByLabelText(/Local origins/)).not.toBeInTheDocument();
});

test("503 says the feature is off on this Gait and offers retry", async () => {
    fetchHostedEnrollment.mockRejectedValueOnce({ response: { status: 503, data: { detail: "Login registration unavailable." } } });
    render(view());
    expect(await screen.findByRole("alert")).toHaveTextContent(/not turned on for this Gait/);
    fetchHostedEnrollment.mockResolvedValue(unconfigured);
    fireEvent.click(screen.getByRole("button", { name: "Retry local enrollment" }));
    expect(await screen.findByLabelText(/Local origins/)).toBeInTheDocument();
});

test("when Gait reports local enrollment unavailable there is no form", async () => {
    fetchHostedEnrollment.mockResolvedValue({ ...unconfigured, local_enrollment_available: false, enrollment_status: "unavailable", can_configure: false, issuer: null });
    render(view());
    expect(await screen.findByText(/Local enrollment is not available on this Gait/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Local origins/)).not.toBeInTheDocument();
});

test("a revoked enrollment cannot be configured again", async () => {
    fetchHostedEnrollment.mockResolvedValue({ ...active, enrollment_status: "revoked", can_configure: false, can_revoke: false });
    render(view());
    expect(await screen.findByText(/was revoked/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save local enrollment" })).not.toBeInTheDocument();
});

test("a suspended application cannot be changed", async () => {
    render(view({ ...props, application: { ...application, status: "SUSPENDED" } }));
    await screen.findByText(/Reactivate this application/);
    expect(origins()).toBeDisabled();
    expect(save()).toBeDisabled();
});

test("GAIT-48: audience and issuer sit beside the local origins with copy buttons; clipboard failure says so", async () => {
    fetchHostedEnrollment.mockResolvedValue(active);
    const writeText = jest.fn().mockRejectedValue(new Error("denied"));
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    render(view());
    await screen.findByText("Enrollment: Active");
    const status = screen.getByRole("region", { name: "Local enrollment status" });
    expect(status).toHaveTextContent("http://localhost:3000");
    expect(status).toHaveTextContent("urn:gait:application:dummy-audience");
    expect(status).toHaveTextContent("https://issuer.example.test");
    fireEvent.click(within(status).getByRole("button", { name: "Copy issuer" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("https://issuer.example.test"));
    expect(await within(status).findByText(/Clipboard unavailable/)).toBeInTheDocument();
});
