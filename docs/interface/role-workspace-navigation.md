# Role workspace navigation

The faculty, academic administration, university management and platform operations workspaces now provide responsive, keyboard-accessible destination cards in their Overview tab.

The cards navigate to the corresponding existing ULMS domain workspaces through the application's central view state. They do not simulate transactions or claim that a destination API is connected. Each destination retains its own implementation status and authorization boundary.

The navigation map covers:
- Faculty: learning spaces, assessment, Gradebook, student support and academic records.
- Academic administration: calendars, organizations, courses/curriculum, enrolment, student records and grades/transcripts.
- University management: academic operations, people, records, finance, library and communications.
- Platform operations: tenant administration, integrations, developer portal and devices/offline.

The destination cards are responsive, use semantic buttons, expose focus-visible styling and collapse to a single column on narrow screens. MAC and MAD remain separate governance destinations; this navigation increment does not bypass their privileged controls.

## Scope boundary

This increment improves navigation between existing frontend workspaces. It does not implement missing domain APIs or mark the destination workspaces complete. The 91-module catalogue and frontend implementation status remain authoritative.
