# Admissions form validation — frontend operationalization

**Status:** implementation committed to `frontend/admissions-input-validation`; awaiting CI and review.

## Scope

The admissions workspace now normalizes and validates applicant and intake form payloads before issuing API mutations.

### Intake creation
- Requires a valid selected programme identifier.
- Normalizes intake code and accepted qualification codes to uppercase.
- Enforces intake code and name lengths/formats.
- Requires parseable opening and closing timestamps and a strictly increasing window.
- Requires a finite minimum qualification score in the 0–100 range.
- Requires 1–30 valid qualification codes and removes duplicate codes.
- Serializes dates only after successful validation, avoiding invalid-date serialization exceptions.

### Applicant submission
- Requires a valid intake identifier.
- Trims and bounds applicant name.
- Validates contact email format.
- Normalizes and validates qualification code.
- Requires a finite qualification score in the 0–100 range.
- Emits only the five expected applicant-submission fields; it does not add a student identity, tenant identifier or other privileged context.

## Verification coverage

Pure-function unit tests cover valid normalization, boundary conditions, malformed dates, invalid identifiers, invalid numeric values, duplicate qualification codes, and malformed applicant details. Workspace regression coverage confirms both validators run before the corresponding API request.

Server-side admissions validation, authorization, tenant isolation and eligibility evaluation remain authoritative. Client validation is usability and defense-in-depth; it is not an authorization or eligibility control.
