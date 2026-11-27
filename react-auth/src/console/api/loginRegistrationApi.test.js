import * as consoleApi from "./consoleApi";
import { fetchLoginRegistration, saveLoginRegistration, challengeLoginRegistration, verifyLoginRegistration, revokeLoginRegistration, fetchHostedEnrollment, saveHostedEnrollment } from "./consoleApi";
import { authAxios } from "../../interceptors/axios";
jest.mock("../../interceptors/axios", () => ({ authAxios: { get: jest.fn(), put: jest.fn(), post: jest.fn() }, publicAxios: {} }));
beforeEach(() => { jest.clearAllMocks(); authAxios.get.mockResolvedValue({ data: {} }); authAxios.put.mockResolvedValue({ data: {} }); authAxios.post.mockResolvedValue({ data: {} }); });
test("all registration calls use authenticated encoded tenant/application scope", async () => {
 await fetchLoginRegistration("org/a", "id/b"); await saveLoginRegistration("org/a", "id/b", { backend_url: "https://backend.test", login_origin: "https://front.test", audience: "must-not-send", raw_secret: "must-not-send" });
 await challengeLoginRegistration("org/a", "id/b"); await verifyLoginRegistration("org/a", "id/b"); await revokeLoginRegistration("org/a", "id/b");
 const path = "/organizations/org%2Fa/applications/id%2Fb/login-registration/";
 expect(authAxios.get).toHaveBeenCalledWith(path);
 expect(authAxios.put).toHaveBeenCalledWith(path, { backend_url: "https://backend.test", login_origin: "https://front.test" });
 expect(authAxios.post.mock.calls).toEqual([[path + "challenge/", {}], [path + "verify/", {}], [path + "revoke/", {}]]);
});

test("there is no client for the unrouted transport path", async () => {
 expect(consoleApi.changeLoginRegistrationTransport).toBeUndefined();
 await fetchLoginRegistration("org", "id");
 const allCalls = [...authAxios.get.mock.calls, ...authAxios.put.mock.calls, ...authAxios.post.mock.calls].map(([url]) => url);
 expect(allCalls.some((url) => url.includes("transport"))).toBe(false);
});

test("local enrollment reads and writes Gait's hosted-enrollment route with only origins and mfa_policy", async () => {
 const path = "/organizations/org%2Fa/applications/id%2Fb/hosted-enrollment/";
 await fetchHostedEnrollment("org/a", "id/b");
 expect(authAxios.get).toHaveBeenCalledWith(path);
 await saveHostedEnrollment("org/a", "id/b", { origins: ["http://localhost:3000"], mfa_policy: "required", audience: "must-not-send", status: "must-not-send" });
 expect(authAxios.put).toHaveBeenLastCalledWith(path, { origins: ["http://localhost:3000"], mfa_policy: "required" });
 await saveHostedEnrollment("org/a", "id/b", { origins: ["http://127.0.0.1:5173"] });
 expect(authAxios.put).toHaveBeenLastCalledWith(path, { origins: ["http://127.0.0.1:5173"] });
 expect(authAxios.post).not.toHaveBeenCalled();
});
