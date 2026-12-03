# MAC and MAD governance

## MAC — Master Admin Console
Privileged interface to control and configure the ULMS platform: tenant lifecycle and university provisioning; platform configuration; security policies and privileged access; integrations/providers; infrastructure and hosting orchestration; ecosystem governance; and demo-data lifecycle.

## MAD — Master Admin Dashboard
Central operational visibility into platform/service health, tenant activity and onboarding, service performance, resource utilization, financial metrics, alerts and trends. MAD is not an alternate ungoverned control plane.

## Shared foundations
MAC and MAD reuse identity, authorization policies, tenant/platform context, audit, eventing and observability. Example: a university provisioned through MAC must have onboarding progress, resource consumption, service health and operational status reflected in MAD from authoritative state and reliable events.

## Demo data
MAC controls enable/disable, hide/unhide and remove. Data must be synthetic, isolated, explicitly non-production and safely removable. Never automatically seed production. Lifecycle actions require scoped permissions, audit and safe impact handling.

**Status:** Governance model documented; screens, APIs and services are not claimed as implemented.
