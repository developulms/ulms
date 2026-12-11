# Domain workspace tab accessibility

The shared domain workspace tab strip follows the WAI-ARIA tab interaction pattern for its four sections:

- Overview
- Workflows
- Module scope
- Access and governance

The active tab is the only tab in the sequential keyboard tab order. Left/Right Arrow moves between tabs with wraparound; Home and End move to the first and last tab. Focus follows selection. Each active panel is focusable and references its tab through `aria-labelledby`. Tab state remains controlled by React.

This is an accessibility improvement to the shared workspace shell. It does not imply that domain APIs or the displayed planned workflows are already operational.
