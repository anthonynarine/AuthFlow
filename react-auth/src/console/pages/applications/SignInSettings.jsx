import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import { Card, LoadingState } from "../../components/ui/primitives";
import { Dialog } from "../../components/ui/Dialog";
import { safeReturnTo } from "../../../auth/returnTo";
import { fetchOidcClient, saveOidcClient, setInviteEnabled, setPasswordPassthrough } from "../../api/consoleApi";
import { consoleKeys } from "../../api/queryKeys";
import { RegistrationActionFeedback, fieldRefusals } from "./RegistrationActionFeedback";
import { CopyValue } from "./CopyValue";

/**
 * GAIT-48: a registration's sign-in settings (Gait `OidcClientView`):
 * OIDC redirect URIs, the password pass-through switch and the application
 * invite switch. Owners and Admins only, as Gait enforces; every change needs
 * the management proof (a recent sign-in), whose refusal is shown with the
 * same "sign in again" prompt as the rest of user sign-in. Gait validates
 * every value; the checks here only avoid sending what it would refuse.
 */

export const MAX_URIS = 5;
export const URI_FIELDS = ["redirect_uris", "post_logout_redirect_uris"];

/** One URI per line; blank lines ignored. Reports the first problem or null. */
export function parseUris(text) {
    const uris = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (uris.length > MAX_URIS) return { uris, problem: `Use at most ${MAX_URIS} URIs.` };
    if (new Set(uris).size !== uris.length) return { uris, problem: "Each URI may appear only once." };
    return { uris, problem: null };
}

const sameList = (a, b) => a.length === b.length && a.every((value, index) => value === b[index]);
const savedList = (value) => (Array.isArray(value) ? value.filter((item) => typeof item === "string") : []);

function UriField({ id, label, hint, text, setText, problem, serverError, disabled }) {
    const hintId = `${id}-hint`;
    const errorId = `${id}-error`;
    const error = problem || serverError;
    return (
        <>
            <label htmlFor={id}>{label}</label>
            <textarea
                id={id}
                className="gc-input"
                rows={3}
                value={text}
                onChange={(event) => setText(event.target.value)}
                disabled={disabled}
                aria-describedby={error ? `${hintId} ${errorId}` : hintId}
                aria-invalid={error ? "true" : undefined}
            />
            <p id={hintId} className="gc-muted">{hint}</p>
            {error ? <p id={errorId} role="alert" className="gc-field-error">{error}</p> : null}
        </>
    );
}

function RedirectUrisForm({ data, ready, pending, onSave, feedback, onSignIn }) {
    const saved = { redirect: savedList(data.redirect_uris), postLogout: savedList(data.post_logout_redirect_uris) };
    const [redirectText, setRedirectText] = useState(saved.redirect.join("\n"));
    const [postLogoutText, setPostLogoutText] = useState(saved.postLogout.join("\n"));
    const [confirming, setConfirming] = useState(false);
    const redirect = parseUris(redirectText);
    const postLogout = parseUris(postLogoutText);
    const unchanged = sameList(redirect.uris, saved.redirect) && sameList(postLogout.uris, saved.postLogout);
    const canSave = ready && !pending && !unchanged && !redirect.problem && !postLogout.problem;
    const serverErrors = feedback.status === "error" ? fieldRefusals(feedback.error, URI_FIELDS) : {};
    const hasFieldErrors = Object.keys(serverErrors).length > 0;
    const version = typeof data.version === "number" ? data.version : null;
    const confirm = () => {
        setConfirming(false);
        // Gait treats unchanged values as a no-op; nothing is sent for them.
        if (canSave) onSave({ redirect_uris: redirect.uris, post_logout_redirect_uris: postLogout.uris });
    };
    return (
        <section className="gc-login-panel" aria-label="OIDC redirect URIs">
            <h3>OIDC redirect URIs</h3>
            <dl className="gc-meta gc-login-pins">
                <div><dt>Client ID</dt><dd><CopyValue label="Client ID" value={data.client_id} /></dd></div>
                <div><dt>Registration version</dt><dd>{version ?? "Not reported by Gait"}</dd></div>
            </dl>
            {data.oidc_enabled === false ? (
                <p role="note" className="gc-muted">OIDC sign-in is not turned on for this Gait. Saved URIs take effect when it is.</p>
            ) : null}
            <form className="gc-login-form" aria-label="OIDC redirect URIs" onSubmit={(event) => { event.preventDefault(); if (canSave) setConfirming(true); }}>
                <UriField
                    id="gc-oidc-redirect-uris"
                    label={`Redirect URIs (one per line, up to ${MAX_URIS})`}
                    hint="Where Gait sends people back with a sign-in code. Exact URIs with a path on this application's registered origin; no query, fragment or wildcard. Without one, this application cannot use OIDC sign-in."
                    text={redirectText}
                    setText={setRedirectText}
                    problem={redirect.problem}
                    serverError={serverErrors.redirect_uris}
                    disabled={!ready || pending}
                />
                <UriField
                    id="gc-oidc-post-logout-uris"
                    label={`Post-logout redirect URIs (one per line, up to ${MAX_URIS})`}
                    hint="Where Gait may send people after signing out. Same rules. These are also the pages an application invite's success link may return to."
                    text={postLogoutText}
                    setText={setPostLogoutText}
                    problem={postLogout.problem}
                    serverError={serverErrors.post_logout_redirect_uris}
                    disabled={!ready || pending}
                />
                <p className="gc-warning" role="note">
                    <strong>Saving signs everyone out of this application.</strong> A change moves the registration to a new version and ends every
                    session, refresh token and unfinished sign-in of this application. Everyone signs in again.
                </p>
                <p className="gc-muted">Saving needs a sign-in from the last 5 minutes: your password, plus your authenticator code if two-step verification is on.</p>
                <div className="gc-login-actions">
                    <button type="submit" className="gc-button gc-button--primary" disabled={!canSave}>Save redirect URIs</button>
                </div>
                {ready && unchanged ? <p className="gc-muted">No changes to save.</p> : null}
            </form>
            {hasFieldErrors ? (
                <p role="alert" className="gc-form-error">Gait refused these URIs. See the message under each list. No change is confirmed.</p>
            ) : (
                <RegistrationActionFeedback action="oidc" feedback={feedback} onSignIn={onSignIn} />
            )}
            {confirming ? (
                <Dialog
                    title="Save redirect URIs and sign everyone out?"
                    description="Saving changes this application's sign-in registration."
                    onClose={() => setConfirming(false)}
                    footer={
                        <>
                            <button type="button" className="gc-button gc-button--ghost" onClick={() => setConfirming(false)}>Cancel</button>
                            <button type="button" className="gc-button gc-button--danger" onClick={confirm}>Save and sign everyone out</button>
                        </>
                    }
                >
                    <p>
                        The registration version changes{version !== null ? ` (from ${version} to ${version + 1})` : ""}, and every existing session of
                        this application is signed out: sessions, refresh tokens, unfinished two-step sign-ins and sign-in codes not yet used. Everyone
                        signs in again.
                    </p>
                </Dialog>
            ) : null}
        </section>
    );
}

const SWITCHES = {
    passthrough: {
        title: "Password pass-through",
        field: "password_passthrough_enabled",
        description: "Whether this application's server may send people's passwords to Gait through its login and mfa routes instead of the OIDC redirect.",
        confirm: {
            off: {
                title: "Turn off password pass-through?",
                body: "This application's server can no longer send passwords to Gait: its login and mfa pass-through routes (/api/application-auth/<application id>/login/ and /mfa/) answer 403 PASSWORD_PASSTHROUGH_DISABLED. People must sign in through the OIDC redirect to Gait's sign-in page first, so move the application to OIDC before turning this off. Sessions already signed in keep working.",
                button: "Turn off pass-through",
            },
            on: {
                title: "Turn on password pass-through?",
                body: "This application's server may again send people's passwords to Gait through its login and mfa routes. Prefer the OIDC redirect; turn this on only for an application that has not moved yet.",
                button: "Turn on pass-through",
            },
        },
    },
    invites: {
        title: "Application invites",
        field: "invite_enabled",
        description: "Whether this application's server, with a sign-in key, may ask Gait to email someone an invite to set a password and sign in.",
        confirm: {
            on: {
                title: "Turn on application invites?",
                body: "This application's server may ask Gait to send invite emails. Gait must also have application invites turned on. On a production Gait an invite is sent only after a Gait operator approves invites for this application; the Console cannot see or request that approval.",
                button: "Turn on invites",
            },
            off: {
                title: "Turn off application invites?",
                body: "Gait stops accepting invite requests from this application's server, and invite emails it has queued but not yet sent are not sent.",
                button: "Turn off invites",
            },
        },
    },
};

function SwitchPanel({ action, data, ready, pending, onChange, feedback, onSignIn, note }) {
    const spec = SWITCHES[action];
    const enabled = data[spec.field] === true;
    const [confirming, setConfirming] = useState(false);
    const next = enabled ? spec.confirm.off : spec.confirm.on;
    return (
        <section className="gc-login-panel" aria-label={spec.title}>
            <h3>{spec.title}</h3>
            <p>{spec.description}</p>
            <p><strong>{spec.title}: {enabled ? "On" : "Off"}</strong></p>
            {note}
            <div className="gc-login-actions">
                <button type="button" className={`gc-button ${enabled ? "gc-button--danger" : "gc-button--primary"}`} disabled={!ready || pending} onClick={() => setConfirming(true)}>
                    {next.button}
                </button>
            </div>
            <RegistrationActionFeedback action={action} feedback={feedback} onSignIn={onSignIn} />
            {confirming ? (
                <Dialog
                    title={next.title}
                    onClose={() => setConfirming(false)}
                    footer={
                        <>
                            <button type="button" className="gc-button gc-button--ghost" onClick={() => setConfirming(false)}>Cancel</button>
                            <button type="button" className={`gc-button ${enabled ? "gc-button--danger" : "gc-button--primary"}`} onClick={() => { setConfirming(false); onChange(!enabled); }}>
                                {next.button}
                            </button>
                        </>
                    }
                >
                    <p>{next.body}</p>
                    <p className="gc-muted">This needs a sign-in from the last 5 minutes. The registration version does not change.</p>
                </Dialog>
            ) : null}
        </section>
    );
}

function unavailableMessage(status) {
    if (status === 503) return "Sign-in settings are unavailable: application sign-in is not turned on for this Gait, or Gait could not be reached. Nothing here can change that.";
    return "Sign-in settings are unavailable, or your role does not have access. No setting is confirmed.";
}

/** Owner/Admin only. Server data only; nothing is persisted locally. */
export function SignInSettings({ organizationSlug, application, canManage }) {
    const navigate = useNavigate();
    const location = useLocation();
    const returnTo = safeReturnTo(location.pathname + location.search);
    const onSignIn = () => navigate("/login", { state: returnTo ? { returnTo } : undefined });
    const queryClient = useQueryClient();
    const key = consoleKeys.oidcClient(organizationSlug, application.id);
    const query = useQuery({ queryKey: key, queryFn: () => fetchOidcClient(organizationSlug, application.id), enabled: canManage, retry: false });
    const mutation = useMutation({
        mutationFn: ({ action, value }) =>
            action === "oidc" ? saveOidcClient(organizationSlug, application.id, value)
                : action === "passthrough" ? setPasswordPassthrough(organizationSlug, application.id, value)
                    : setInviteEnabled(organizationSlug, application.id, value),
        onSuccess: (data, { action }) => {
            queryClient.setQueryData(key, data);
            if (action === "oidc") {
                // The registration version changed; the sign-in setup card shows it.
                const appKey = consoleKeys.application(organizationSlug, application.id);
                queryClient.invalidateQueries({ queryKey: [...appKey, "login-registration"], exact: true });
                queryClient.invalidateQueries({ queryKey: [...appKey, "hosted-enrollment"], exact: true });
            }
        },
    });
    const feedback = (action) => (mutation.variables?.action === action ? { status: mutation.status, error: mutation.error } : { status: "idle" });
    const subtitle = "OIDC redirect URIs, password pass-through and application invites.";

    let body;
    if (!canManage) body = <p>Only Owners and Admins can view and change sign-in settings.</p>;
    else if (query.isLoading) body = <LoadingState label="Loading sign-in settings…" />;
    else if (query.isError || !query.data) {
        body = <><p role="alert">{unavailableMessage(query.error?.response?.status)}</p><button type="button" className="gc-button" onClick={() => query.refetch()}>Retry sign-in settings</button></>;
    } else {
        const data = query.data;
        const registrationActive = data.registration_status === "active";
        const appActive = application.status === "ACTIVE";
        const ready = registrationActive && appActive;
        const pending = mutation.isPending;
        const noRedirect = savedList(data.redirect_uris).length === 0;
        body = (
            <div className="gc-login-registration">
                {!registrationActive ? (
                    <p role="note">Finish setting up user sign-in first: these settings can change only once Gait shows this application's sign-in registration as active.</p>
                ) : null}
                {registrationActive && !appActive ? <p role="note">Reactivate this application before changing its sign-in settings.</p> : null}
                <RedirectUrisForm
                    key={`${data.version ?? "none"}/${savedList(data.redirect_uris).join(" ")}/${savedList(data.post_logout_redirect_uris).join(" ")}`}
                    data={data}
                    ready={ready}
                    pending={pending}
                    onSave={(value) => mutation.mutate({ action: "oidc", value })}
                    feedback={feedback("oidc")}
                    onSignIn={onSignIn}
                />
                <SwitchPanel
                    action="passthrough"
                    data={data}
                    ready={ready}
                    pending={pending}
                    onChange={(value) => mutation.mutate({ action: "passthrough", value })}
                    feedback={feedback("passthrough")}
                    onSignIn={onSignIn}
                    note={data.password_passthrough_enabled === true && noRedirect ? (
                        <p className="gc-muted" role="note">No redirect URI is saved, so this application cannot sign people in through OIDC yet.</p>
                    ) : null}
                />
                <SwitchPanel
                    action="invites"
                    data={data}
                    ready={ready}
                    pending={pending}
                    onChange={(value) => mutation.mutate({ action: "invites", value })}
                    feedback={feedback("invites")}
                    onSignIn={onSignIn}
                    note={
                        <p className="gc-muted" role="note">
                            This is the application's own switch. On a production Gait, invites also need a Gait operator's approval for this
                            application. Gait does not show that approval here, and the Console cannot give or request it: ask Gait's operators.
                        </p>
                    }
                />
            </div>
        );
    }
    return <Card title="Sign-in settings" subtitle={subtitle}>{body}</Card>;
}

export default SignInSettings;
