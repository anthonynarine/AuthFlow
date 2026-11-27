import React, { useEffect, useRef } from "react";
import { apiErrorMessage } from "../../utils/apiErrors";

const COPY = {
    save: ["Saving registration…", "Registration saved. Publish the current proof, then ask Gait to verify."],
    challenge: ["Generating a new ownership challenge…", "New ownership challenge generated. Publish the current proof before it expires."],
    verify: ["Gait is checking ownership…", "Ownership check completed. The registration status above is Gait’s current result."],
    local: ["Saving local enrollment…", "Local enrollment saved. Everyone signed in through this application must sign in again."],
    revoke: ["Revoking login registration…", "Login registration revoked."],
};

/** Gait's refusal for a missing or stale fresh sign-in (applications/management_proof.py). */
export function isReauthenticationRequired(error) {
    return error?.response?.status === 403 && (error.response?.data?.code === "reauthentication_required" || error.response?.data?.detail === "reauthentication_required");
}

export const REAUTH_MESSAGE = "Sign in again before changing sign-in settings: with your password if your account has no two-step verification, or your password and authenticator code if it does. Gait accepts a sign-in from the last 5 minutes. Return to this application and choose the action again. Gait has not retried it automatically.";
export const FRESH_PROOF_REFUSAL = "Gait refused this action. Check that you are an Owner or Admin who signed in within the last 5 minutes (with your authenticator code if two-step verification is on), then try again. No change is confirmed.";

// Gait's fixed refusal texts that are safe and useful to explain. Anything
// else gets the generic refusal; server text is never echoed.
const KNOWN_REFUSALS = {
    "Active application required.": "Gait refused this action: the application must be active. Reactivate it first. No change is confirmed.",
    "Local application required.": "Gait refused this action: local enrollment is only for an application whose environment is Local. No change is confirmed.",
    "Revoked local enrollment cannot be configured.": "Gait refused this action: this local enrollment was revoked and cannot be configured again. Create a new local application. No change is confirmed.",
    "Existing public registration cannot become local enrollment.": "Gait refused this action: this application already has a public registration. No change is confirmed.",
};

export function RegistrationActionFeedback({ action, feedback, onSignIn }) {
    const ref = useRef(null);
    const error = feedback?.error;
    const failed = feedback?.status === "error";
    useEffect(() => {
        if (!failed) return;
        ref.current?.focus();
        ref.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
    }, [failed, error]);
    if (!feedback || feedback.status === "idle") return null;
    if (feedback.status === "pending") return <p role="status" aria-live="polite">{COPY[action][0]}</p>;
    if (!failed) return <p role="status" aria-live="polite">{COPY[action][1]}</p>;
    const reauth = isReauthenticationRequired(error);
    const serverDetail = typeof error?.response?.data?.detail === "string" ? error.response.data.detail : null;
    const listDetail = Array.isArray(error?.response?.data) && typeof error.response.data[0] === "string" ? error.response.data.join(" ") : null;
    const message = reauth ? REAUTH_MESSAGE
        : error?.response?.status === 403 ? (KNOWN_REFUSALS[serverDetail] || FRESH_PROOF_REFUSAL)
        : (error?.response?.status === 400 && listDetail) ? listDetail
        : apiErrorMessage(error);
    return <div ref={ref} role="alert" tabIndex={-1} className="gc-form-error gc-registration-action-error">
        <p>{message}</p>
        {reauth ? <><button type="button" className="gc-button gc-button--primary" onClick={onSignIn}>Sign in again and return here</button><p>Unsaved form edits are not retained when you leave this page.</p></> : null}
    </div>;
}
