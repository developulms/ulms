# Gradebook offering-scope change safety — Phase 113

## Finding

The Gradebook offering identifier remained editable after records were loaded or while a request was pending. Changing the field did not clear the previously loaded offering register, and an older request could restore its offering identifier after the user had begun selecting another offering.

## Changes

- Invalidate any pending assessment-list response when the offering identifier changes.
- Clear the previous offering's assessment records and loaded-offering state immediately when the identifier is edited.
- Clear stale status messaging and stop the old loading indicator when a new identifier is entered.
- Prevent changing the offering identifier while a create/open mutation is in progress.

## Integrity boundary

- Assessment mutations remain bound to the successfully loaded offering, not an unverified identifier in the input.
- The API continues to enforce active offering existence, tenant ownership and authorization.
- No assessment or tenant data is persisted by this change.

## Verification

Require exact-head frontend typecheck, production build/PWA verification, tests, CodeQL, dependency review and repository-governance checks before merge.
