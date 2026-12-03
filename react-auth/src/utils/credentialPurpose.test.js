import { issuanceFieldErrorMessage, purposeLabel } from "./credentialPurpose";

// Security review S-1: only the label table's own entries count.
test.each([
  ["sign_in", "Sign-in"],
  ["signals", "Signals"],
  ["legacy_any", "Any (legacy)"],
  ["__proto__", null],
  ["constructor", null],
  ["toString", null],
  ["hasOwnProperty", null],
  ["something_new", null],
  [undefined, null],
  [null, null],
  [{}, null],
])("purposeLabel(%p) is %p", (purpose, expected) => {
  expect(purposeLabel(purpose)).toBe(expected);
});

// QA O-1: Gait's field errors name the field in plain words.
const refusal = (data, status = 400) => ({ response: { status, data } });

test("a known field gets its plain name before Gait's text", () => {
  expect(issuanceFieldErrorMessage(refusal({ purpose: ["This field is required."] }))).toBe(
    "Purpose: This field is required."
  );
  expect(issuanceFieldErrorMessage(refusal({ label: ["Ensure this field has no more than 80 characters."] }))).toBe(
    "Label: Ensure this field has no more than 80 characters."
  );
});

test("several fields are all shown; an unknown field is named in plain words; non-field errors keep Gait's text", () => {
  expect(
    issuanceFieldErrorMessage(
      refusal({ purpose: ['"x" is not a valid choice.'], some_field: ["Bad."], non_field_errors: ["Nope."] })
    )
  ).toBe('Purpose: "x" is not a valid choice. Some field: Bad. Nope.');
});

test("an inherited name is not treated as a known field", () => {
  expect(issuanceFieldErrorMessage(refusal({ constructor: ["Bad."] }))).toBe("Constructor: Bad.");
});

test("anything that is not a 400 with field errors gives null (the general message applies)", () => {
  expect(issuanceFieldErrorMessage(refusal({ code: "APPLICATION_NOT_ACTIVE", detail: "Not active." }))).toBeNull();
  expect(issuanceFieldErrorMessage(refusal({ purpose: ["x"] }, 403))).toBeNull();
  expect(issuanceFieldErrorMessage(refusal(["x"]))).toBeNull();
  expect(issuanceFieldErrorMessage(refusal("x"))).toBeNull();
  expect(issuanceFieldErrorMessage(undefined)).toBeNull();
});
