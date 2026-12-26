# ULMS University Gateway — Institutional OIDC Setup

This guide configures the public WordPress OIDC client and the matching ULMS API verifier. It contains no secrets. Complete this only in an institution-controlled identity-provider tenant and test environment.

## 1. Prepare WordPress

1. Use a supported, HTTPS-enabled WordPress installation. The plugin refuses to start institutional linking if the WordPress home URL is not HTTPS.
2. Install and activate the ULMS University Gateway development ZIP.
3. Create the WordPress user accounts that students, applicants and staff will use. The current integration links an existing WordPress account; it does not provision WordPress accounts from an identity-provider email address.
4. Configure a strong, stable set of WordPress authentication salts. The plugin derives its AES-256-GCM token-encryption key from the WordPress auth salt. Rotating salts invalidates stored tokens and requires users to reconnect.
5. Exclude pages containing [ulms_portal], [ulms_student_portal] or [ulms_applicant_portal] from CDN and external full-page caching. The plugin also sends no-cache headers and defines DONOTCACHEPAGE when it detects these shortcodes in a singular post.

## 2. Register the identity provider client

Create a **public OIDC client** for the WordPress integration:

- Client type: public; no client secret.
- Grant: Authorization Code.
- PKCE: require S256.
- Response type: code.
- Scope: openid only. The plugin does not request profile or email claims because it does not use them.
- Redirect URI: copy the exact HTTPS callback URL shown under Settings > ULMS University Gateway.
- API audience/resource: configure the resource indicator to match the ULMS API audience. The provider must issue an access token accepted by the API's OIDC audience validator.
- Signing: RS256 for ID tokens and access tokens.
- Access-token claims required by ULMS: iss, aud, sub, jti, iat and exp. The access-token sub must equal the ID-token sub. Token lifetime must not exceed one hour.

The plugin sends the RFC 8707 resource parameter with the configured ULMS API audience. Some providers require the client to be explicitly authorized for that resource. Do not add a client secret to the plugin.

## 3. Configure the WordPress plugin

Open Settings > ULMS University Gateway and enter:

- ULMS API base URL, for example the institution's HTTPS API hostname.
- Exact OIDC issuer identifier from the provider's discovery document.
- Public client ID.
- ULMS API token audience/resource identifier.

The plugin fetches the issuer's .well-known/openid-configuration document and verifies the issuer matches exactly. Authorization, token and JWKS endpoints must be HTTPS endpoints. The provider must advertise code response support and authorization-code grant support; if it advertises PKCE methods, S256 must be supported.

## 4. Configure the ULMS API verifier

Configure the API service with values matching the provider:

- OIDC_ISSUER: exact issuer identifier.
- OIDC_AUDIENCE: the audience/resource requested by the WordPress plugin.
- OIDC_JWKS_URI: provider JWKS URI from discovery metadata.

The existing ULMS OIDC credential resolver verifies access-token signature, issuer, audience, lifetime, revocation and trusted identity-directory membership. The identity directory must map each subject to its active institution memberships, roles and permissions. Student workflows additionally require the existing subject-to-student identity link.

Do not treat a successful WordPress liveness check as proof that these values match.

## 5. Publish the portal pages

Create WordPress pages and place the relevant shortcodes:

- [ulms_portal] — catalogue, published calendars and open admissions intake metadata.
- [ulms_student_portal] — authenticated student's own profile, enrollments, eligible offerings and released results.
- [ulms_applicant_portal] — open intake application submission and the authenticated applicant's own application history.

Keep these pages out of page caches. The API remains authoritative for all access decisions. The selected workspace is sourced from the authenticated ULMS session; each subsequent request includes that tenant selector and is re-authorized by ULMS.

## 6. Session lifecycle and limitations

- The plugin encrypts access tokens at rest using AES-256-GCM and never exposes them to browser JavaScript or URLs.
- It requests no refresh token. Users reconnect after access-token expiry.
- On WordPress logout or explicit unlink, the plugin calls the ULMS authenticated logout endpoint when the token is valid and the API is reachable, then clears the local token.
- Explicit unlink removes the WordPress issuer/subject mapping. WordPress logout retains the mapping for a later reconnect.
- Provider-initiated logout, OIDC single logout and refresh-token rotation are not implemented.
- No lecturer/staff self-service portal is included until ULMS has a trusted subject-to-lecturer mapping and self-scoped teaching-assignment APIs.

## 7. Required validation before production

1. Complete the CI matrix, isolated WordPress runtime tests and WordPress Plugin Check.
2. Test the exact registered public client against a real institutional provider in a non-production environment.
3. Verify API audience, issuer, JWKS key rotation, revocation and token expiry.
4. Verify tenant isolation and each self-specific permission with student, applicant and staff test identities.
5. Test account-link collisions, expired/revoked tokens, WordPress logout, explicit unlink, privacy export/erasure and page-cache exclusions.
6. Complete institutional privacy, accessibility, penetration and WordPress.org compliance reviews.

The current branch is a development implementation. It is not a production or WordPress.org release.
