import { fetchOidcClient, saveOidcClient, setInviteEnabled, setPasswordPassthrough } from "./consoleApi";
import { consoleKeys } from "./queryKeys";
import { authAxios } from "../../interceptors/axios";

jest.mock("../../interceptors/axios", () => ({ authAxios: { get: jest.fn(), put: jest.fn(), post: jest.fn() }, publicAxios: {} }));

const path = "/organizations/org%2Fa/applications/id%2Fb/oidc-client/";

beforeEach(() => {
    jest.clearAllMocks();
    authAxios.get.mockResolvedValue({ data: { client_id: "id" } });
    authAxios.put.mockResolvedValue({ data: { client_id: "id" } });
});

test("GAIT-48: reads the OIDC client settings from the encoded tenant/application route", async () => {
    await expect(fetchOidcClient("org/a", "id/b")).resolves.toEqual({ client_id: "id" });
    expect(authAxios.get).toHaveBeenCalledWith(path);
});

test("saving sends exactly redirect_uris and post_logout_redirect_uris, nothing else", async () => {
    await saveOidcClient("org/a", "id/b", {
        redirect_uris: ["https://app.example.test/callback"],
        post_logout_redirect_uris: [],
        version: 3,
        password_passthrough_enabled: false,
        audience: "must-not-send",
    });
    expect(authAxios.put).toHaveBeenCalledWith(path, { redirect_uris: ["https://app.example.test/callback"], post_logout_redirect_uris: [] });
    expect(authAxios.post).not.toHaveBeenCalled();
});

test("the switches send exactly {enabled: bool} to their own routes", async () => {
    await setPasswordPassthrough("org/a", "id/b", false);
    await setInviteEnabled("org/a", "id/b", true);
    expect(authAxios.put.mock.calls).toEqual([
        [path + "password-passthrough/", { enabled: false }],
        [path + "invites/", { enabled: true }],
    ]);
});

test("denial: a switch value that is not a boolean is never sent", async () => {
    await expect(setPasswordPassthrough("org", "id", "false")).rejects.toThrow(TypeError);
    await expect(setInviteEnabled("org", "id", undefined)).rejects.toThrow(TypeError);
    await expect(setInviteEnabled("org", "id", 1)).rejects.toThrow(TypeError);
    expect(authAxios.put).not.toHaveBeenCalled();
});

test("the query key hangs off the application, inside its organization", () => {
    expect(consoleKeys.oidcClient("org", "app")).toEqual(["console", "org", "all", "applications", "app", "oidc-client"]);
});
