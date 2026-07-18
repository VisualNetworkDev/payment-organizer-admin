# Payment Organizer administration

> **ARCHIVED / MIGRATED:** el panel mantenido fue trasladado a `https://visualnetworkdev.github.io/finanzas/admin/`. Este repositorio queda disponible temporalmente como respaldo de migración y no debe recibir funciones nuevas. Su sitio puede seguir respondiendo durante la transición, pero la seguridad continúa dependiendo del backend.

Independent legacy administration frontend for the Payment Organizer platform. The active source now lives in the consolidated `finanzas` repository under `/admin/`, while remaining unauthenticated from the public navigation and protected by the same server-side ADMIN checks.

## Security boundary

`noindex,nofollow` prevents indexing but is not access control. Every administrative request includes a short `ADMIN` bearer session, and Apps Script revalidates session type, expiry, revocation, token version, active/verified account, and role. Critical changes also require a session created within the previous 15 minutes.

The browser stores its session only in `sessionStorage`; closing the tab removes it. The frontend never contains administrator emails, Script Properties, spreadsheet IDs, token hashes, codes, private notes belonging to other contexts, or privileged authorization logic.

## Capabilities

- Administrator-only email and password login, verified exclusively by Apps Script.
- Dashboard metrics and recent administrative activity.
- User search/filter/detail, name, plan, state, role, session/device revocation, and private notes.
- App versions, minimum versions, release notes, downloads, and required-update state.
- Announcements by audience and schedule.
- Typed global settings.
- Audit log, safe system errors, and contact queue.

## Deployment

1. Create a separate private repository for this directory.
2. Copy `admin-config.example.js` to the approved deployment configuration and set only the new Apps Script `/exec` URL. The URL is public by nature and is not a secret.
3. Set the matching `ADMIN_SITE_ORIGIN` privately in Apps Script Properties.
4. Run the automated tests and review the repository for secrets.
5. Deploy on a different HTTPS URL from the public site.
6. Verify USER, expired, revoked, suspended, and non-allowlisted sessions receive no administrative data.

The administrator email is configured only in the backend `ADMIN_EMAILS` Script Property. Its keyed password verifier is stored in `ADMIN_PASSWORD_HASH`, and the account is created by running `provisionConfiguredAdministrators()` privately in Apps Script. Public registration cannot create administrators.
