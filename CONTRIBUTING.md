# Contributing

## Product and architecture invariants
1. Preserve the approved ULMS architecture and approved interface direction.
2. MongoDB remains the native data platform.
3. Enforce tenant boundaries in all tenant-owned access paths, including jobs, events, reports and exports.
4. MAC controls/configures the platform; MAD provides operational visibility. Both use shared platform foundations.
5. Demo data is synthetic, isolated and non-production. Never automatically seed production.
6. Update documentation, module register and roadmap with implementation changes.

## Engineering workflow
- Use focused branches and pull requests for substantive work.
- State scope, acceptance criteria, security implications, migration/rollback approach and verification evidence.
- Add tests for behavior changes and keep changes reviewable.
- Never commit secrets, credentials, production data or real student/staff records.
- Do not mark placeholders, scaffolds or untested code complete.

## Pull request checklist
- [ ] Approved architecture and interface direction preserved.
- [ ] Tenant isolation and authorization considered and tested.
- [ ] Tests and quality checks pass.
- [ ] API, data and migration documentation updated.
- [ ] Roadmap and module status updated with evidence.
- [ ] No secrets or production demo-data seeding.

A module is verified only after its acceptance criteria, implementation, tests, security/tenant checks and documentation have been reviewed.
