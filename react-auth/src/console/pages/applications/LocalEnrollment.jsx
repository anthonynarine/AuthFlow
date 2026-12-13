import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import { Card, LoadingState } from "../../components/ui/primitives";
import { safeReturnTo } from "../../../auth/returnTo";
import { fetchHostedEnrollment, saveHostedEnrollment } from "../../api/consoleApi";
import { ENVIRONMENT_LABELS } from "../../hooks/useConsoleScope";
import { RegistrationActionFeedback } from "./RegistrationActionFeedback";
import { AudienceIssuerRows } from "./CopyValue";
import { consoleKeys } from "../../api/queryKeys";

export const MFA_POLICY_LABELS = { optional: "Optional", required: "Required" };
export const MAX_LOCAL_ORIGINS = 10;

// Gait's rule (authentication/hosted_development.py:validate_loopback_origin):
// exactly http://localhost:<port> or http://127.0.0.1:<port>, port 1-65535,
// not 80, no leading zero, nothing after the port. Gait checks again; this
// only catches mistakes before a request is sent.
const LOOPBACK = /^http:\/\/(localhost|127\.0\.0\.1):([1-9][0-9]{0,4})$/;

export function localOriginProblem(origin) {
    const match = LOOPBACK.exec(origin);
    if (!match) return `${origin || "(empty)"} is not a loopback origin. Use http://localhost:<port> or http://127.0.0.1:<port>, with no path or trailing slash.`;
    const port = Number(match[2]);
    if (port === 80 || port > 65535) return `${origin} uses port ${port}. Use a port from 1 to 65535 other than 80.`;
    return null;
}

/** Splits the textarea into origins and reports the first problem, or null. */
export function parseLocalOrigins(text) {
    const origins = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (origins.length === 0) return { origins, problem: "Add at least one local origin." };
    if (origins.length > MAX_LOCAL_ORIGINS) return { origins, problem: `Use at most ${MAX_LOCAL_ORIGINS} local origins.` };
    for (const origin of origins) {
        const problem = localOriginProblem(origin);
        if (problem) return { origins, problem };
    }
    if (new Set(origins).size !== origins.length) return { origins, problem: "Each local origin may appear only once." };
    return { origins, problem: null };
}

const ENROLLMENT_LABELS = { active: "Active", unconfigured: "Not set up", revoked: "Revoked", unavailable: "Unavailable" };

function LocalEnrollmentSettings({ data, application, pending, onSave, feedback, onSignIn }) {
    const savedOrigins = Array.isArray(data.origins) ? data.origins : [];
    const savedPolicy = data.mfa_policy === "required" ? "required" : "optional";
    const [text, setText] = useState(savedOrigins.join("\n"));
    const [policy, setPolicy] = useState(savedPolicy);
    const [confirmed, setConfirmed] = useState(false);
    const [touched, setTouched] = useState(false);
    const { origins, problem } = parseLocalOrigins(text);
    const existing = data.enrollment_status === "active";
    const dirty = origins.join("\n") !== savedOrigins.join("\n") || policy !== savedPolicy;
    const appActive = application.status === "ACTIVE";
    const canSave = data.can_configure === true && appActive && !pending && dirty && !problem && (!existing || confirmed);
    const values = [["Application ID", data.application_id], ["Audience", data.audience], ["Issuer", data.issuer], ["Gait API URL", data.api_base_url], ["Public JWKS", data.jwks_uri]];
    return <div className="gc-login-registration">
        <section className={`gc-login-status${existing ? " is-verified" : ""}`} aria-label="Local enrollment status">
            <div><span className="gc-login-status-label">Local enrollment</span><p><strong>Enrollment: {ENROLLMENT_LABELS[data.enrollment_status] || data.enrollment_status}</strong></p></div>
            <dl><div><dt>Local origins</dt><dd>{savedOrigins.length ? savedOrigins.join(", ") : "None saved"}</dd></div><div><dt>Sign-in MFA policy</dt><dd>{MFA_POLICY_LABELS[savedPolicy]}</dd></div><AudienceIssuerRows audience={data.audience} issuer={data.issuer} /></dl>
        </section>
        <p className="gc-muted">Local enrollment lets this local application sign people in from your own machine while you develop. It is not proof that you own a domain, and it is separate from security reporting.</p>
        {data.enrollment_status === "revoked" ? <p role="note">This local enrollment was revoked. Gait cannot configure it again; create a new local application instead.</p> : null}
        {!appActive ? <p role="note">Reactivate this application before changing its local enrollment.</p> : null}
        {data.can_configure === true ? <form className="gc-login-form" aria-label="Local enrollment settings" onSubmit={(event) => { event.preventDefault(); if (canSave) onSave({ origins, mfa_policy: policy }); }}>
            <label htmlFor="gc-local-origins">Local origins (one per line, 1 to {MAX_LOCAL_ORIGINS})</label>
            <textarea id="gc-local-origins" className="gc-input" rows={3} value={text} onChange={(event) => { setText(event.target.value); setTouched(true); }} disabled={pending || !appActive} aria-describedby="gc-local-origins-help" />
            <p id="gc-local-origins-help" className="gc-muted">Where your front end runs locally, exactly <code>http://localhost:&lt;port&gt;</code> or <code>http://127.0.0.1:&lt;port&gt;</code>. No https, path, trailing slash or port 80.</p>
            {touched && problem ? <p role="alert" className="gc-form-error">{problem}</p> : null}
            <label htmlFor="gc-local-mfa">Sign-in MFA policy</label>
            <select id="gc-local-mfa" className="gc-input" value={policy} onChange={(event) => setPolicy(event.target.value)} disabled={pending || !appActive}>
                <option value="optional">Optional: people without two-step verification sign in with their password</option>
                <option value="required">Required: only people with two-step verification can sign in</option>
            </select>
            <p className="gc-muted">People who have two-step verification on are always asked for their code, whichever policy you choose.</p>
            {existing ? <div className="gc-warning gc-local-warning" role="note">
                <p><strong>Saving signs everyone out of this application.</strong> Any change to the origins or the MFA policy ends every session signed in through this enrollment and cancels unfinished two-step sign-ins. Everyone, including your testers, signs in again.</p>
                <label className="gc-checkbox"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} disabled={pending} /> <span>I understand saving signs out everyone signed in through this application.</span></label>
            </div> : null}
            <p className="gc-muted">Saving needs a sign-in from the last 5 minutes: your password, plus your authenticator code if two-step verification is on (staff and superuser accounts always need it).</p>
            <div className="gc-login-actions"><button type="submit" className="gc-button gc-button--primary" disabled={!canSave}>Save local enrollment</button></div>
        </form> : null}
        <RegistrationActionFeedback action="local" feedback={feedback} onSignIn={onSignIn} />
        {existing ? <section aria-label="Values for your server" className="gc-login-panel">
            <h3>Values for your server</h3>
            <p>Your server's sign-in client needs these, plus a connection key from this application. Keep the key in your server's secrets.</p>
            <dl className="gc-meta gc-login-pins">{values.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "Not supplied by Gait"}</dd></div>)}</dl>
        </section> : null}
        <p><a href="/docs/add-gait-sign-in#register-your-apps-sign-in">Application sign-in guide</a></p>
    </div>;
}

function unavailableMessage(status) {
    if (status === 503) return "Local sign-in enrollment is not turned on for this Gait. Nothing here can change that; it is a Gait setting.";
    return "Local enrollment is unavailable, or your role does not have access. No sign-in readiness is confirmed.";
}

/** Owner/Admin only, as Gait enforces. Server data only; nothing is persisted locally. */
export function LocalEnrollment({ organizationSlug, application, canManage, renderPublic }) {
    const navigate = useNavigate();
    const location = useLocation();
    const returnTo = safeReturnTo(location.pathname + location.search);
    const onSignIn = () => navigate("/login", { state: returnTo ? { returnTo } : undefined });
    const queryClient = useQueryClient();
    const key = ["console", organizationSlug, "all", "applications", application.id, "hosted-enrollment"];
    const query = useQuery({ queryKey: key, queryFn: () => fetchHostedEnrollment(organizationSlug, application.id), enabled: canManage, retry: false });
    const mutation = useMutation({
        mutationFn: (values) => saveHostedEnrollment(organizationSlug, application.id, values),
        onSuccess: (data) => {
            queryClient.setQueryData(key, data);
            // GAIT-48 (QA48-01): status and version changed; Sign-in settings reads both.
            queryClient.invalidateQueries({ queryKey: consoleKeys.oidcClient(organizationSlug, application.id), exact: true });
        },
    });
    const title = "Set up user sign-in";
    const subtitle = `${application.name} · Application environment: ${ENVIRONMENT_LABELS[application.environment] || application.environment}`;
    const error = query.error;
    if (canManage && error?.response?.status === 403 && error.response.data?.detail === "Local enrollment unavailable." && renderPublic) {
        // This local application already has a public registration.
        return renderPublic();
    }
    let body;
    if (!canManage) body = <p>Only Owners and Admins can view and manage local sign-in enrollment.</p>;
    else if (query.isLoading) body = <LoadingState label="Loading local enrollment…" />;
    else if (query.isError || !query.data) body = <><p role="alert">{unavailableMessage(error?.response?.status)}</p><button type="button" className="gc-button" onClick={() => query.refetch()}>Retry local enrollment</button></>;
    else if (query.data.local_enrollment_available !== true) body = <p role="note">Local enrollment is not available on this Gait. It needs a hosted development Gait with application sign-in turned on. A production Gait never accepts local origins.</p>;
    else body = <LocalEnrollmentSettings key={`${organizationSlug}/${application.id}/${query.data.version ?? "new"}/${query.data.enrollment_status}`} data={query.data} application={application} pending={mutation.isPending}
        onSave={(values) => mutation.mutate(values)} feedback={{ status: mutation.status, error: mutation.error }} onSignIn={onSignIn} />;
    return <Card title={title} subtitle={subtitle}>{body}</Card>;
}
