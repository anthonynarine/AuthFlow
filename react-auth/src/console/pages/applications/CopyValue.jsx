import React, { useState } from "react";

/**
 * GAIT-48: a read-only value Gait supplied (audience, issuer) with its own
 * copy button. Without a value there is nothing to copy, so no button.
 */
export function CopyValue({ label, value, missing = "Not supplied by Gait" }) {
    const [status, setStatus] = useState("");
    if (typeof value !== "string" || !value) return <span className="gc-muted">{missing}</span>;
    const copy = async () => {
        try {
            if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
            await navigator.clipboard.writeText(value);
            setStatus(`${label} copied.`);
        } catch {
            setStatus("Clipboard unavailable. Select the value and copy it by hand.");
        }
    };
    return (
        <span className="gc-copy-value">
            <code className="gc-code">{value}</code>
            <button type="button" className="gc-button gc-button--small" onClick={copy} aria-label={`Copy ${label.toLowerCase()}`}>
                Copy
            </button>
            <span role="status" className="gc-cell-sub">{status}</span>
        </span>
    );
}

/** Audience and issuer rows for a status `<dl>`, beside the allowed origins. */
export function AudienceIssuerRows({ audience, issuer }) {
    return (
        <>
            <div><dt>Audience</dt><dd><CopyValue label="Audience" value={audience} missing="Assigned by Gait after registration" /></dd></div>
            <div><dt>Issuer</dt><dd><CopyValue label="Issuer" value={issuer} /></dd></div>
        </>
    );
}

export default CopyValue;
