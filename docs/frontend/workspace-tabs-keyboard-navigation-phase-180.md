# Workspace tab keyboard navigation contract — Phase 180

## Scope

Extract the workspace-tab keyboard selection rule into a small dependency-free helper and add executable regression tests. The React tab component continues to own focus movement, selection state and ARIA relationships; the helper owns only the deterministic next-enabled-tab calculation.

## Behavior covered

- ArrowRight advances through enabled tabs and wraps at the end.
- ArrowLeft moves backward through enabled tabs and wraps at the beginning.
- Home and End select the first and last enabled tabs.
- Disabled tabs are excluded by passing the component's enabled-tab sequence.
- Unsupported keys and empty tab sequences return no selection change.

## Boundary

These Node tests verify the pure navigation contract, not browser focus behavior, pointer interaction, screen-reader behavior or full React component rendering. The recovered frontend disposition register continues to track those browser/component interaction gaps as open. This phase does not claim to close the wider recovered UI test-parity work.

## Verification

Run pnpm --filter @ulms/web test, pnpm --filter @ulms/web typecheck, pnpm --filter @ulms/web build, and the repository-wide CI/security workflows against the exact PR head.
