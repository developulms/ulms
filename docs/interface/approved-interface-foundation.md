# Approved ULMS interface foundation

## Design commitment
Preserve the previously approved ULMS interface direction: clean, clear, professional, modular, multi-card and multi-tabbed, responsive across desktop/tablet/mobile, and suitable for web/PWA use. This foundation is an implementation scaffold and must not be mistaken for a complete representation of every planned screen.

## Layout foundation
- Persistent workspace navigation for primary areas.
- Clear page header with workspace context and status.
- Main content area composed from reusable domain cards and operational panels.
- Multi-tab navigation for switching between related workspaces without collapsing the broader application structure.
- Dedicated interfaces for specialised operational tasks where a dense workflow needs its own surface.
- Responsive collapse behavior: sidebar navigation becomes compact and horizontally navigable on narrow screens; card grids collapse to one column.

## Current scaffold
The initial React app at `apps/web` demonstrates:
- ULMS brand/workspace header.
- Primary workspace navigation.
- A platform welcome area.
- Multi-card domain overview.
- Separate MAC and MAD governance cards.
- Responsive layout behavior.
- Explicit “foundation preview / no live institutional data” labeling.

## Visual and interaction rules
- Maintain consistent spacing, typography, card surfaces, borders and status language.
- Use semantic headings, accessible controls and keyboard-operable navigation.
- Provide loading, empty, error, offline, stale-data and permission-denied states as domain screens are added.
- Never imply a metric is live when it is static sample content.
- Do not use synthetic data in production unless explicitly provisioned under MAC governance; no automatic production seeding.

## Future screen coverage
The interface roadmap must cover student, lecturer/faculty, staff, academic administration, registrar, finance, library, communication, tenant administration, MAC, MAD and specialised operational roles. Each screen specification must identify role, permissions, data scope, workflows, empty/error/offline states and acceptance criteria.

## Status
Initial visual shell committed. It is not a full implementation of the approved ULMS interface concept, and it contains no real tenant data or operational functionality.
