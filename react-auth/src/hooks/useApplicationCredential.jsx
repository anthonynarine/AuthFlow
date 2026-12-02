import { useCallback, useState } from "react";
import { authAxios } from "../interceptors/axios";
import { MissingCredentialPurposeError, isIssuablePurpose } from "../utils/credentialPurpose";

/**
 * UI2 Founder Onboarding — issuing a Connection Key (ApplicationCredential).
 *
 * POST /organizations/<organization_slug>/applications/<application_id>/credentials/
 *   { purpose: "sign_in" | "signals" }
 *   -> { credential_id, raw_secret, created_at, purpose }
 *
 * `purpose` is required (a Gait with key purposes answers 400 without it; an
 * older Gait ignores it). Without a valid purpose this hook sends nothing.
 *
 * Verified read-only against applications/{views,serializers}.py on the
 * ONB2 backend branch: the response contains the raw secret exactly once,
 * server-side only the hash is ever kept. GET on the same path lists the
 * App's keys (label, dates, status; never a secret -- the console's
 * Applications page uses it via consoleApi), so no request can ever return a
 * previously-issued key, and this hook never tries to.
 *
 * SECRET SAFETY: `raw_secret` lives only in this hook's React state, for
 * as long as the component tree holding it stays mounted. Nothing here
 * ever writes it to localStorage, sessionStorage, a cookie, a URL, or any
 * logging/error-reporting call. Once the founder navigates away (or
 * refreshes), this state is gone and there is no way to get it back --
 * that mirrors the backend's own one-time-secret guarantee exactly, it
 * doesn't work around it.
 */
export function useApplicationCredential(organizationSlug, applicationId) {
  const [credential, setCredential] = useState(null); // { credentialId, rawSecret, createdAt, purpose } | null
  const [isIssuing, setIsIssuing] = useState(false);
  const [error, setError] = useState(null);

  const issueCredential = useCallback(async (purpose) => {
    if (!organizationSlug || !applicationId) {
      return null;
    }
    if (!isIssuablePurpose(purpose)) {
      throw new MissingCredentialPurposeError();
    }
    setIsIssuing(true);
    setError(null);
    try {
      const { data } = await authAxios.post(
        `/organizations/${organizationSlug}/applications/${applicationId}/credentials/`,
        { purpose }
      );
      const issued = {
        credentialId: data.credential_id,
        rawSecret: data.raw_secret,
        createdAt: data.created_at,
        purpose: data.purpose,
      };
      setCredential(issued);
      return issued;
    } catch (requestError) {
      setError(requestError);
      throw requestError;
    } finally {
      setIsIssuing(false);
    }
  }, [organizationSlug, applicationId]);

  // Explicit, deliberate discard -- e.g. once the founder has acknowledged
  // saving the key. Never called automatically/silently.
  const forgetCredential = useCallback(() => {
    setCredential(null);
  }, []);

  return { credential, isIssuing, error, issueCredential, forgetCredential };
}
