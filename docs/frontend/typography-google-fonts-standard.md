# ULMS typography system

## Ecosystem-wide font standard

All ULMS browser interfaces use **Inter**, delivered through Google Fonts, as the primary user-interface typeface. This applies consistently to the learner and faculty portals, academic and administrative workspaces, institutional services, Master Admin Console (MAC), Master Admin Dashboard (MAD), and future module workspaces.

The shared web application loads the Google Fonts CSS2 family with weights 400, 500, 600, 700 and 800, using `font-display: swap`. `Inter` is the root font family; system sans-serif fallbacks preserve legibility when Google Fonts cannot be reached. Native form controls inherit the same typography.

## Implementation rules

- Use the global typography tokens and inherited font; do not introduce module-specific font families.
- Use the same Inter family for headings, body copy, navigation, cards, tables, dialogs, forms and status labels.
- Use weight, size, line-height and spacing for hierarchy rather than introducing a second display font.
- Keep the fallback stack available for offline/PWA use and restricted networks.
- Do not embed credentials or require authenticated Google access for font delivery.
- If a deployment Content Security Policy is enabled, allow `fonts.googleapis.com` in `style-src` and `fonts.gstatic.com` in `font-src`; retain the local system fallback.
- Future independently deployed ULMS web clients must adopt the same family, supported weights and fallback behavior.

## Current implementation

- `apps/web/index.html`: Google Fonts preconnect and Inter stylesheet.
- `apps/web/src/styles.css`: Inter is the global root family; buttons, inputs, selects and textareas inherit it.

This change establishes the shared typography baseline. It does not claim that every separately deployed client or embedded external application has already been migrated; those surfaces must be checked against this standard during frontend parity acceptance.
