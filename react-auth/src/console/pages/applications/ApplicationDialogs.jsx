import React, { useEffect, useRef, useState } from "react";
import { Dialog } from "../../components/ui/Dialog";
import { Field } from "../../components/ui/Field";
import { apiErrorMessage, apiFieldErrors } from "../../utils/apiErrors";
import { formatDateTime } from "../../utils/formatDate";
import {
    PURPOSE_OPTIONS,
    PURPOSE_QUESTION,
    PURPOSE_REQUIRED_MESSAGE,
    isIssuablePurpose,
    issuanceFieldErrorMessage,
    purposeLabel,
} from "../../../utils/credentialPurpose";

import { BackendSetupInstructions } from "../../../components/workspace/onboarding/BackendSetupInstructions";

const NAME_MAX = 160;
const LABEL_MAX = 80;
const RECENT_USE_MS = 24 * 60 * 60 * 1000;

function FormError({ error }) {
    return error ? <p className="gc-form-error" role="alert">{apiErrorMessage(error)}</p> : null;
}

function Buttons({ onCancel, confirmLabel, pendingLabel, pending, danger, disabled, form }) {
    return (
        <>
            <button type="button" className="gc-button gc-button--ghost" onClick={onCancel}>
                Cancel
            </button>
            <button
                type={form ? "submit" : "button"}
                form={form}
                className={`gc-button ${danger ? "gc-button--danger" : "gc-button--primary"}`}
                disabled={pending || disabled}
            >
                {pending ? pendingLabel : confirmLabel}
            </button>
        </>
    );
}

/** Rename: only the display name changes; slug and environment are identity. */
export function RenameDialog({ application, mutation, onClose }) {
    const [name, setName] = useState(application.name);
    const [touched, setTouched] = useState(false);
    const trimmed = name.trim();
    const error = !trimmed ? "Give the application a name." : name.length > NAME_MAX ? `Use ${NAME_MAX} characters or fewer.` : null;
    const fieldError = apiFieldErrors(mutation.error).name;

    const onSubmit = async (event) => {
        event.preventDefault();
        setTouched(true);
        if (error) return;
        try {
            await mutation.mutateAsync(trimmed);
            onClose();
        } catch {
            // shown below
        }
    };

    return (
        <Dialog
            title="Rename application"
            description="The slug and environment stay the same, so your software doesn't need any change."
            onClose={onClose}
            footer={<Buttons form="gc-rename" onCancel={onClose} confirmLabel="Rename" pendingLabel="Renaming…" pending={mutation.isPending} />}
        >
            <form id="gc-rename" onSubmit={onSubmit} noValidate className="gc-dialog-body">
                <Field label="Name" error={(touched && error) || fieldError}>
                    <input
                        className="gc-input"
                        value={name}
                        maxLength={NAME_MAX}
                        onChange={(event) => setName(event.target.value)}
                    />
                </Field>
                {mutation.isError && !fieldError ? <FormError error={mutation.error} /> : null}
            </form>
        </Dialog>
    );
}

const STATUS_COPY = {
    suspend: {
        title: "Suspend this application?",
        body: "All of its connection keys stop working immediately, so it can't report to Gait. Nothing is deleted, and you can reactivate it at any time.",
        confirm: "Suspend",
        pending: "Suspending…",
        danger: true,
    },
    reactivate: {
        title: "Reactivate this application?",
        body: "Its active connection keys work again straight away. Keys that were revoked stay revoked.",
        confirm: "Reactivate",
        pending: "Reactivating…",
        danger: false,
    },
};

/** Suspend / reactivate confirmation. */
export function StatusDialog({ action, application, mutation, onClose }) {
    const copy = STATUS_COPY[action];
    const onConfirm = async () => {
        try {
            await mutation.mutateAsync(action);
            onClose();
        } catch {
            // shown below
        }
    };
    return (
        <Dialog
            title={copy.title}
            description={`${application.name} · ${application.slug}`}
            onClose={onClose}
            footer={
                <>
                    <button type="button" className="gc-button gc-button--ghost" onClick={onClose}>Cancel</button>
                    <button
                        type="button"
                        className={`gc-button ${copy.danger ? "gc-button--danger" : "gc-button--primary"}`}
                        onClick={onConfirm}
                        disabled={mutation.isPending}
                    >
                        {mutation.isPending ? copy.pending : copy.confirm}
                    </button>
                </>
            }
        >
            <p className="gc-dialog-text">{copy.body}</p>
            <FormError error={mutation.error} />
        </Dialog>
    );
}

/** Retire (Owners only): permanent, revokes every key. Confirmed by typing the slug. */
export function RetireDialog({ application, mutation, onClose }) {
    const [typed, setTyped] = useState("");
    const matches = typed.trim() === application.slug;
    const onSubmit = async (event) => {
        event.preventDefault();
        if (!matches) return;
        try {
            await mutation.mutateAsync("retire");
            onClose();
        } catch {
            // shown below
        }
    };
    return (
        <Dialog
            title="Retire this application?"
            description={`${application.name} · ${application.environment}`}
            onClose={onClose}
            footer={
                <Buttons
                    form="gc-retire"
                    onCancel={onClose}
                    confirmLabel="Retire permanently"
                    pendingLabel="Retiring…"
                    pending={mutation.isPending}
                    danger
                    disabled={!matches}
                />
            }
        >
            <form id="gc-retire" onSubmit={onSubmit} noValidate className="gc-dialog-body">
                <p className="gc-warning">
                    <strong>This can't be undone.</strong> The application stops working and every one of its connection
                    keys is revoked. Its history stays visible.
                </p>
                <Field label={<>Type <code className="gc-code">{application.slug}</code> to confirm</>}>
                    <input
                        className="gc-input"
                        value={typed}
                        onChange={(event) => setTyped(event.target.value)}
                        autoComplete="off"
                        spellCheck="false"
                    />
                </Field>
                <FormError error={mutation.error} />
            </form>
        </Dialog>
    );
}

/**
 * Issue a key, then show it exactly once. The raw secret lives only in this
 * component's state: never in the query cache, storage, the URL or logs, and
 * it's dropped when the dialog closes.
 */
export function IssueKeyDialog({ organizationSlug, application, issue, onIssued, onClose }) {
    const [label, setLabel] = useState("");
    // No default purpose. The owner chooses; nothing is sent until they do.
    const [purpose, setPurpose] = useState(null);
    const [purposeMissing, setPurposeMissing] = useState(false);
    const [frameworkKey, setFrameworkKey] = useState("django");
    const [phase, setPhase] = useState("form");
    const [error, setError] = useState(null);
    const [issued, setIssued] = useState(null);
    const [copied, setCopied] = useState("idle");
    const [saved, setSaved] = useState(false);
    const secretRef = useRef(null);
    const active = useRef(true);
    useEffect(() => {
        active.current = true;
        return () => { active.current = false; };
    }, []);

    const close = () => {
        active.current = false;
        setIssued(null);
        onClose();
    };

    const onSubmit = async (event) => {
        event.preventDefault();
        if (label.length > LABEL_MAX) return;
        if (!isIssuablePurpose(purpose)) {
            setPurposeMissing(true);
            return;
        }
        setPhase("issuing");
        setError(null);
        try {
            const result = await issue(label.trim(), purpose);
            if (!active.current) return;
            // Show the purpose only as Gait reports it (an older Gait, without key purposes, returns none).
            setIssued({ secret: result.raw_secret, label: result.label, createdAt: result.created_at, purpose: result.purpose });
            setPhase("secret");
            onIssued();
        } catch (issueError) {
            if (!active.current) return;
            setError(issueError);
            setPhase("form");
        }
    };

    const onCopy = async () => {
        try {
            if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
            await navigator.clipboard.writeText(issued.secret);
            if (!active.current) return;
            setCopied("copied");
        } catch {
            if (!active.current) return;
            setCopied("failed");
            secretRef.current?.select();
        }
    };

    if (phase === "secret" && issued) {
        return (
            <Dialog
                title="Save this connection key now"
                description={`${application.name} · ${application.environment}${
                    purposeLabel(issued.purpose) ? ` · ${purposeLabel(issued.purpose)} key` : ""
                }${issued.label ? ` · ${issued.label}` : ""}`}
                onClose={close}
                closeOnBackdrop={false}
                footer={
                    <button type="button" className="gc-button gc-button--primary" onClick={close} disabled={!saved}>
                        Done
                    </button>
                }
            >
                <p className="gc-warning" role="note">
                    <strong>This key can't be shown again.</strong> Gait keeps only a fingerprint of it. Put it in your
                    backend’s ignored .env file for development or host secret settings for production as <code className="gc-code">GAIT_APPLICATION_CREDENTIAL</code>,
                    never in code or chat.
                </p>
                <Field label="Connection key">
                    <input
                        ref={secretRef}
                        className="gc-input gc-secret"
                        value={issued.secret}
                        readOnly
                        spellCheck="false"
                        autoComplete="off"
                        onFocus={(event) => event.target.select()}
                    />
                </Field>
                <div className="gc-secret-actions">
                    <button type="button" className="gc-button gc-button--ghost" onClick={onCopy}>
                        {copied === "copied" ? "Copied" : "Copy key"}
                    </button>
                    <span role="status" aria-live="polite" className={copied === "failed" ? "gc-field-error" : "gc-muted"}>
                        {copied === "copied" ? "Copied to clipboard." : copied === "failed" ? "Couldn't copy. The key is selected: copy it manually." : ""}
                    </span>
                </div>
                <BackendSetupInstructions frameworkKey={frameworkKey} onChoose={setFrameworkKey}
                    organizationSlug={organizationSlug} application={application} />
                <label className="gc-checkbox">
                    <input type="checkbox" checked={saved} onChange={(event) => setSaved(event.target.checked)} />
                    <span>I've saved this key somewhere safe</span>
                </label>
            </Dialog>
        );
    }

    return (
        <Dialog
            title="Issue a connection key"
            description={`${application.name} · ${application.environment}. You can have more than one active key, which makes rotation safe.`}
            onClose={close}
            footer={<Buttons form="gc-issue-key" onCancel={close} confirmLabel="Issue key" pendingLabel="Issuing…" pending={phase === "issuing"} />}
        >
            <form id="gc-issue-key" onSubmit={onSubmit} noValidate className="gc-dialog-body">
                <fieldset className="gc-purpose" aria-describedby={purposeMissing ? "gc-issue-key-purpose-error" : undefined}>
                    <legend>{PURPOSE_QUESTION}</legend>
                    {PURPOSE_OPTIONS.map((option) => (
                        <label key={option.value} className="gc-purpose-option">
                            <input
                                type="radio"
                                name="purpose"
                                value={option.value}
                                checked={purpose === option.value}
                                onChange={() => {
                                    setPurpose(option.value);
                                    setPurposeMissing(false);
                                }}
                            />
                            <span>{option.label}</span>
                        </label>
                    ))}
                    {purposeMissing ? (
                        <p id="gc-issue-key-purpose-error" className="gc-field-error" role="alert">
                            {PURPOSE_REQUIRED_MESSAGE}
                        </p>
                    ) : null}
                </fieldset>
                <Field label="Label (optional)" hint="Where this key will live, so you can tell keys apart later.">
                    <input
                        className="gc-input"
                        value={label}
                        maxLength={LABEL_MAX}
                        placeholder="e.g. prod server, Sept rotation"
                        onChange={(event) => setLabel(event.target.value)}
                    />
                </Field>
                {error ? (
                    <p className="gc-form-error" role="alert">
                        {issuanceFieldErrorMessage(error) || apiErrorMessage(error)}
                    </p>
                ) : null}
            </form>
        </Dialog>
    );
}

/** Revoke a key, showing when it was last used first. */
export function RevokeKeyDialog({ credential, mutation, onClose }) {
    const lastUsed = credential.last_used_at ? new Date(credential.last_used_at) : null;
    const usedRecently = lastUsed && Date.now() - lastUsed.getTime() < RECENT_USE_MS;
    const onConfirm = async () => {
        try {
            await mutation.mutateAsync(credential.credential_id);
            onClose();
        } catch {
            // shown below
        }
    };
    return (
        <Dialog
            title="Revoke this key?"
            description={credential.label || "Unlabelled key"}
            onClose={onClose}
            footer={
                <>
                    <button type="button" className="gc-button gc-button--ghost" onClick={onClose}>Cancel</button>
                    <button type="button" className="gc-button gc-button--danger" onClick={onConfirm} disabled={mutation.isPending}>
                        {mutation.isPending ? "Revoking…" : "Revoke key"}
                    </button>
                </>
            }
        >
            <p className="gc-dialog-text">
                <strong>Last used:</strong> {lastUsed ? formatDateTime(credential.last_used_at) : "never"}
            </p>
            {usedRecently ? (
                <p className="gc-warning" role="note">
                    This key was used in the last 24 hours, so something still depends on it. Deploy a new key first, or
                    that software stops reporting.
                </p>
            ) : null}
            <p className="gc-dialog-text">Revoking is immediate and permanent.</p>
            <FormError error={mutation.error} />
        </Dialog>
    );
}

export function DeleteUnusedDialog({ application, mutation, onClose, onDeleted }) {
    const [confirmation, setConfirmation] = useState("");
    const submit = async (event) => {
        event.preventDefault();
        if (application.can_delete !== true || confirmation !== application.slug || mutation.isPending) return;
        try { await mutation.mutateAsync(confirmation); onDeleted(); } catch { /* Error shown below. */ }
    };
    return <Dialog title="Delete unused application" description="Permanently remove this unused application. Applications with issued keys or security history must be retired instead." onClose={onClose}
        footer={<Buttons form="gc-delete-unused" onCancel={onClose} confirmLabel="Delete application" pendingLabel="Deleting…" pending={mutation.isPending} danger disabled={application.can_delete !== true || confirmation !== application.slug} />}>
        <form id="gc-delete-unused" className="gc-dialog-body" onSubmit={submit}>
            <Field label={`Type ${application.slug} to confirm`}><input className="gc-input" autoComplete="off" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} disabled={mutation.isPending} /></Field>
            <FormError error={mutation.error} />
        </form>
    </Dialog>;
}
