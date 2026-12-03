/**
 * Every new connection key names its purpose.
 *
 * Gait's credential API (POST .../applications/<id>/credentials/) takes
 * `purpose`, `sign_in` or `signals`; a Gait with key purposes requires it and
 * answers 400 without it. An older Gait's serializer ignores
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

const hasOwn = (object, key) => typeof key === "string" && Object.prototype.hasOwnProperty.call(object, key);

/**
 * The plain label for a purpose Gait reported, or null for anything else.
 * Only the table's own entries count, so a value such as "constructor" or
 * "__proto__" is unknown rather than something inherited.
 */
export function purposeLabel(purpose) {
    return hasOwn(PURPOSE_LABELS, purpose) ? PURPOSE_LABELS[purpose] : null;
}

// Plain names for the fields of a key-issuance request, for Gait's field errors.
const FIELD_LABELS = Object.freeze({ purpose: "Purpose", label: "Label" });

/**
 * Gait's field errors on a 400 to a key-issuance request, each prefixed with
 * the field's plain name ("Purpose: This field is required."), or null when
 * the response carries none. Messages that are not about one field
 * (non_field_errors) keep Gait's text alone.
 */
export function issuanceFieldErrorMessage(error) {
    const data = error?.response?.status === 400 ? error.response.data : null;
    if (!data || typeof data !== "object" || Array.isArray(data)) return null;
    const parts = Object.keys(data)
        .filter((field) => field !== "detail" && field !== "code" && Array.isArray(data[field]))
        .map((field) => {
            const text = data[field].filter((message) => typeof message === "string").join(" ");
            if (!text) return null;
            if (field === "non_field_errors") return text;
            const name = hasOwn(FIELD_LABELS, field) ? FIELD_LABELS[field] : field.replace(/_/g, " ");
            return `${name.charAt(0).toUpperCase()}${name.slice(1)}: ${text}`;
        })
        .filter(Boolean);
    return parts.length ? parts.join(" ") : null;
}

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
