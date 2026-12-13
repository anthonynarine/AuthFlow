import { act, renderHook, waitFor } from "@testing-library/react";
import { authAxios } from "../interceptors/axios";
import { buildParams, useSecurityControls } from "./useSecurityControls";

jest.mock("../interceptors/axios", () => ({
  authAxios: { get: jest.fn() },
}));

const ORIGINAL_SWITCH = process.env.REACT_APP_USE_PRODUCTION_API;

beforeEach(() => {
  jest.clearAllMocks();
  delete process.env.REACT_APP_USE_PRODUCTION_API;
  authAxios.get.mockResolvedValue({ data: [] });
});

afterAll(() => {
  if (ORIGINAL_SWITCH === undefined) delete process.env.REACT_APP_USE_PRODUCTION_API;
  else process.env.REACT_APP_USE_PRODUCTION_API = ORIGINAL_SWITCH;
});

// QA46-04: Gait answers 400 to `status` without `environment` (GAIT46-03).
test("a status filter always sends the environment with it", () => {
  expect(buildParams({ domain: "", status: "HEALTHY", control_type: "" })).toEqual({ status: "HEALTHY", environment: "local" });
  process.env.REACT_APP_USE_PRODUCTION_API = "true";
  expect(buildParams({ domain: "MFA", status: "CONTROL_FAILURE", control_type: "" })).toEqual({
    domain: "MFA",
    status: "CONTROL_FAILURE",
    environment: "production",
  });
});

test("without a status filter no environment is added", () => {
  expect(buildParams({ domain: "MFA", status: "", control_type: "LIVE" })).toEqual({ domain: "MFA", control_type: "LIVE" });
  expect(buildParams({ domain: "", status: "", control_type: "" })).toEqual({});
});

test("choosing a status requests /security/controls/ with status and environment", async () => {
  const { result } = renderHook(() => useSecurityControls());
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  expect(authAxios.get).toHaveBeenLastCalledWith("/security/controls/", { params: {} });

  act(() => result.current.updateFilter("status", "NEEDS_ATTENTION"));
  await waitFor(() => expect(authAxios.get).toHaveBeenCalledTimes(2));
  const [, { params }] = authAxios.get.mock.calls[1];
  expect(params).toEqual({ status: "NEEDS_ATTENTION", environment: "local" });
  // The old request (status alone) is exactly what Gait refuses.
  expect(Object.keys(params)).not.toEqual(["status"]);
  await waitFor(() => expect(result.current.isLoading).toBe(false));
});
