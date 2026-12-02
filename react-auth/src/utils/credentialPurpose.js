/**
 * GAIT-41 (QA Q-3 on GAIT-40): every new connection key names its purpose.
 *
 * Gait's credential API (POST .../applications/<id>/credentials/) takes
 * `purpose`, `sign_in` or `signals`; once GAIT-40 is deployed it requires it
 * and answers 400 without it. Before GAIT-40 the backend's serializer ignores
 * unknown keys, so sending `purpose` is always safe.
 *
 * `legacy_any` exists only on keys issued before purposes existed. Gait never
 * issues it; the console shows it as "rotate to a single purpose".
 *
 * There is deliberately no default: the owner chooses, and nothing is sent
 * until they have.
 */
export const ISSUABLE_PURPOSES = Object.freeze(["sign_in", "signals"]);

export const PURPOSE_OPTIONS = Object.freeze([
    { value: "sign_in", label: "Sign-in key: your server signs users in through Gait." },
    { value: "signals", label: "Signals key: your app reports security checks." },
]);

export const PURPOSE_QUESTION = "What is this key for?";
export const PURPOSE_REQUIRED_MESSAGE = "Choose what this key is for: Sign-in key or Signals key.";

export const PURPOSE_LABELS = Object.freeze({
    sign_in: "Sign-in",
    signals: "Signals",
    legacy_any: "Any (legacy)",
});

export const LEGACY_PURPOSE_HINT = "Rotate to a single purpose";

export function isIssuablePurpose(purpose) {
    return typeof purpose === "string" && ISSUABLE_PURPOSES.includes(purpose);
}

/** Thrown, before any request, when code tries to issue a key without a valid purpose. */
export class MissingCredentialPurposeError extends Error {
    constructor() {
        super(PURPOSE_REQUIRED_MESSAGE);
        this.name = "MissingCredentialPurposeError";
    }
}
