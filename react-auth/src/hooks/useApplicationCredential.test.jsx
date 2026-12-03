import { act, renderHook } from "@testing-library/react";
import { useApplicationCredential } from "./useApplicationCredential";
import { authAxios } from "../interceptors/axios";
import { MissingCredentialPurposeError } from "../utils/credentialPurpose";

jest.mock("../interceptors/axios", () => ({ authAxios: { post: jest.fn() } }));
beforeEach(() => jest.clearAllMocks());

// GAIT-41 denial: the hook itself refuses to issue a key without a valid purpose.
test.each([undefined, "", "legacy_any", "both"])("purpose %p is refused before any request", async (purpose) => {
  const { result } = renderHook(() => useApplicationCredential("acme", "app-1"));
  await act(async () => {
    await expect(result.current.issueCredential(purpose)).rejects.toBeInstanceOf(MissingCredentialPurposeError);
  });
  expect(authAxios.post).not.toHaveBeenCalled();
  expect(result.current.credential).toBeNull();
});

test("a valid purpose is sent as the whole body", async () => {
  authAxios.post.mockResolvedValueOnce({ data: { credential_id: "c", raw_secret: "s", created_at: "t", purpose: "sign_in" } });
  const { result } = renderHook(() => useApplicationCredential("acme", "app-1"));
  await act(async () => {
    await result.current.issueCredential("sign_in");
  });
  expect(authAxios.post).toHaveBeenCalledWith("/organizations/acme/applications/app-1/credentials/", { purpose: "sign_in" });
  expect(result.current.credential).toMatchObject({ credentialId: "c", purpose: "sign_in" });
});
