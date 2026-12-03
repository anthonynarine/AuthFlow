import { issueCredential } from "./consoleApi";
import { authAxios } from "../../interceptors/axios";
import { MissingCredentialPurposeError } from "../../utils/credentialPurpose";

jest.mock("../../interceptors/axios", () => ({ authAxios: { post: jest.fn() }, publicAxios: {} }));
beforeEach(() => jest.clearAllMocks());

const URL = "/organizations/org%2Fa/applications/id%2Fb/credentials/";

// GAIT-41 (QA Q-3): the body carries exactly the chosen purpose, and nothing else but the label.
test.each(["sign_in", "signals"])("issuing a %s key sends exactly that purpose", async (purpose) => {
    authAxios.post.mockResolvedValue({ data: { credential_id: "k", raw_secret: "s", purpose } });
    await issueCredential("org/a", "id/b", "prod server", purpose);
    expect(authAxios.post).toHaveBeenCalledTimes(1);
    expect(authAxios.post).toHaveBeenCalledWith(URL, { label: "prod server", purpose });
    expect(Object.keys(authAxios.post.mock.calls[0][1]).sort()).toEqual(["label", "purpose"]);
});

// Denial: no purpose, or one Gait never issues (legacy_any, anything else), is refused before any request.
test.each([undefined, null, "", "legacy_any", "SIGN_IN", "both", ["sign_in"]])(
    "a missing or invalid purpose (%p) is refused and nothing is sent",
    async (purpose) => {
        await expect(issueCredential("org/a", "id/b", "", purpose)).rejects.toBeInstanceOf(MissingCredentialPurposeError);
        expect(authAxios.post).not.toHaveBeenCalled();
    }
);

test("Gait's 400 refusal propagates unchanged for the dialog to show", async () => {
    const refusal = { response: { status: 400, data: { purpose: ["This field is required."] } } };
    authAxios.post.mockRejectedValue(refusal);
    await expect(issueCredential("org/a", "id/b", "", "signals")).rejects.toBe(refusal);
});
